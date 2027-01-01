// The calls behind the part "AI analysis" of SCR-facts. Nothing is sent but a prompt to the own AI, on a click. spec: ASK-001 to ASK-006, ASK-008
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import {
  ALL_ASKED,
  ASK_LIMITS,
  ASK_QUESTIONS,
  buildPrompt,
  canAsk,
  roleWords,
  wordsOf,
  type AskAnswer,
  type Asked,
  type Asking,
  type AskPage,
  type AskSide,
  type KnownName,
  type PlayedBy,
  type PlayedRecord,
  type PromptData,
  type PromptGame,
  type PromptLane,
  type ReadResult,
  type StoredAnalysis,
} from '../core/ask'
import { pickedIn, type Fixture, type FixtureGame, type Side } from '../core/fixture'
import { BUILT_IN, labelsOf } from '../core/labels'
import { ROLES, seasonOf, type Role } from '../core/match'
import { heldBack } from '../core/pool'
import type { Game } from '../core/stats'
import { dayOf, daysBetween, matchOf } from '../core/team'
import type { AnalysisRow } from '../data/ask'
import type { Store } from '../data/store'
import type { StoredTeam } from '../data/teams'
import type { Clock } from '../sources/limiter'
import { AiError } from '../sources/ownAi'
import DE from '../ui/i18n/de.labels.json'
import EN from '../ui/i18n/en.labels.json'
import type { AiStore } from './aiStore'
import { readAnalysis, storedAnswer } from './askAnswer'
import type { LabelService } from './labels'
import { logError, logStep, logWord } from './log'
import { membersOfTeam, type Member } from './roster'

interface Parts {
  store: Store
  labels: Pick<LabelService, 'getLabels'>
  clock: Clock
  /** The own AI of the player. */
  ai: Pick<AiStore, 'connected'>
  changed(): void
  /** Milliseconds until the app stops waiting for the own AI. */
  patience?: number
}

/** spec: ASK-008.S5 */
const PATIENCE = 5 * 60 * 1000
/** So many prompts that were shown are known. Only one of them is ever sent. */
const KNOWN_PROMPTS = 10

const DAY = 24 * 60 * 60 * 1000
/** "New" looks at the last 14 days, as on SCR-facts. */
const RECENT = 14 * DAY
/** So many champions of each player are in the prompt. */
const MOST_PLAYED = 3
/** From so many games on a result into a champion is named. spec: ASK-001.S2 */
const INTO_GAMES = 5
/** True of nearly everybody, so it says nothing to a Diamond player. */
const UNSAID = ['ranged', 'melee', 'control-little']

const storedAsked = z.object({ bans: z.boolean(), firstPicks: z.boolean(), winConditions: z.boolean(), practise: z.boolean() })
const json = (text: string): unknown => {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

interface Pair {
  own: StoredTeam
  enemy: StoredTeam
  teams: StoredTeam[]
  members: Record<AskSide, Member[]>
  /** The one who plays each role, in the order of the roles. */
  five: Record<AskSide, (Member | undefined)[]>
}

/** A prompt that was shown, with what it asks and what it was made of. */
interface Shown {
  pair: Pair
  asked: Asked
  question: string
}

const inRole = (member: Member | undefined, role: Role) => (member ? member.games.filter((game) => game.role === role) : [])
const countOf = (pair: Pair, side: AskSide) => ROLES.reduce((sum, role, i) => sum + inRole(pair.five[side][i], role).length, 0)
const storedOf = (pair: Pair) => [...pair.members.us, ...pair.members.them].reduce((sum, { games }) => sum + games.length, 0)

/** The most played champions of one player in the role; of two with as many games the one played last. */
function mostPlayed(games: Game[]) {
  const found = new Map<number, Game[]>()
  for (const game of games) found.set(game.champion.id, [...(found.get(game.champion.id) ?? []), game])
  const latest = (list: Game[]) => Math.max(...list.map(({ startedAt }) => startedAt))
  return [...found.values()].sort((a, b) => b.length - a.length || latest(b) - latest(a) || a[0]!.champion.name.localeCompare(b[0]!.champion.name))
}

export function createAsk({ store, labels, clock, ai, changed, patience = PATIENCE }: Parts) {
  /** Deleted while the app runs, so that the page can bring one back. */
  const removed = new Map<string, AnalysisRow>()
  /** By their text. */
  const prompts = new Map<string, Shown>()
  /** What the own AI does, by the two teams. */
  const asking = new Map<string, { now: Asking; stop: AbortController; done: Promise<void> }>()
  const keyOf = ({ own, enemy }: Pair) => `${own.id} ${enemy.id}`

  /** Null without an own team, or when the other one is no enemy team any more. `lineup`: who takes the place of somebody. */
  async function pairOf(teamId: string, lineup: string[]): Promise<Pair | null> {
    const teams = await store.teams.list()
    const own = teams.find(({ kind }) => kind === 'own')
    const enemy = teams.find(({ kind, id }) => kind === 'enemy' && id === teamId)
    if (!own || !enemy) return null
    const chosen = new Set(lineup)
    const members = { us: await membersOfTeam(store, own), them: await membersOfTeam(store, enemy) }
    const playing = (side: AskSide) =>
      ROLES.map((role) => {
        const able = members[side].filter(({ place }) => place.role === role)
        return able.find(({ player }) => chosen.has(player.id)) ?? able.find(({ place }) => !place.substitute)
      })
    return { own, enemy, teams, members, five: { us: playing('us'), them: playing('them') } }
  }

  /** spec: ASK-001.S8 — everybody the app knows by name, and what is said instead. */
  async function knownNames(pair: Pair): Promise<KnownName[]> {
    const names: KnownName[] = []
    /** Single words of entered names, which count less than any whole name. */
    const words: KnownName[] = []
    const add = (instead: string, name: string, tag?: string) => {
      if (tag !== undefined) names.push({ name: `${name}#${tag}`, instead }, { name: `${name} #${tag}`, instead })
      names.push({ name, instead })
    }
    const addPlayer = (instead: string, name: string) => {
      add(instead, name)
      words.push(...wordsOf(name).map((word) => ({ name: word, instead, exact: true })))
    }
    for (const side of ['us', 'them'] as const) {
      const of = side === 'us' ? 'our' : 'their'
      for (const member of pair.members[side]) {
        const role = member.place.role
        const five = role !== null && pair.five[side][ROLES.indexOf(role)] === member
        const instead = role === null ? `a player of ${of} team` : five ? roleWords(side, role) : `${roleWords(side, role)} substitute`
        addPlayer(instead, member.player.name)
        for (const { name, tag } of member.accounts) add(instead, name, tag)
      }
    }
    add('our team', pair.own.name)
    add('their team', pair.enemy.name)
    for (const team of pair.teams) {
      if (team.id === pair.own.id || team.id === pair.enemy.id) continue
      add('another team', team.name)
      for (const player of team.players) {
        addPlayer('a player', player.name)
        for (const { name, tag } of player.accounts) add('a player', name, tag)
      }
    }
    // Also the accounts that were removed: their names are still known here.
    for (const { own, name, tag } of await store.allAccounts()) if (own) add('our team', name, tag)
    // Teams that were deleted still stand at their matches.
    for (const { team } of await store.fixtures.list()) if (team.id === null) add('another team', team.name)
    // The first entry of a name counts, so the closest one.
    return [...names, ...words]
  }

  /** What is never rewritten: the champions, and the labels that came with the app, in both languages. */
  async function keptWords(): Promise<string[]> {
    const labels = BUILT_IN.flatMap((label) => [EN, DE].flatMap((words) => (words as Record<string, string>)[`label.${label}`] ?? []))
    return [...(await store.champions()).map(({ name }) => name), ...labels]
  }

  /** The labels of every champion by ID, in English. spec: SCOUT-038, SCOUT-039 */
  async function labelNames(): Promise<Map<number, string[]>> {
    const page = await labels.getLabels()
    const words = EN as Record<string, string>
    const own = new Map(page.own.map(({ id, name }) => [id, name]))
    return new Map(
      page.champions.map((champion) => [
        champion.id,
        [...labelsOf(champion)].filter((label) => !UNSAID.includes(label)).flatMap((label) => words[`label.${label}`] ?? own.get(label) ?? []),
      ]),
    )
  }

  /** The match the prompt is about: the live one against them, else the next or the last one. A live one is never past. */
  async function matchAt(enemy: StoredTeam): Promise<{ fixture: Fixture; isLive: boolean } | null> {
    const fixtures = (await store.fixtures.list()).filter(({ team }) => team.id === enemy.id)
    const live = await store.fixtures.live()
    const today = dayOf(clock.now())
    const found = fixtures.find(({ id }) => id === live) ?? fixtures.find(({ id }) => id === matchOf(enemy.matches, today)?.id)
    return found ? { fixture: found, isLive: found.id === live } : null
  }

  async function promptData(pair: Pair): Promise<PromptData> {
    const champions = new Map((await store.champions()).map(({ id, name }) => [id, name]))
    const named = (ids: number[]) => ids.flatMap((id) => champions.get(id) ?? [])
    const said = await labelNames()
    const since = clock.now() - RECENT
    const lanes = (side: AskSide): (PromptLane | null)[] =>
      ROLES.map((role, i) => {
        const games = inRole(pair.five[side][i], role)
        if (games.length === 0) return null
        return {
          games: games.length,
          champions: mostPlayed(games)
            .slice(0, MOST_PLAYED)
            .map((list) => ({
              name: list[0]!.champion.name,
              games: list.length,
              wins: list.filter(({ win }) => win).length,
              recent: list.filter(({ startedAt }) => startedAt >= since).length,
              labels: said.get(list[0]!.champion.id) ?? [],
            })),
        }
      })

    // spec: ASK-001.S2 — our own results in the lane, into a champion that their player plays.
    const into = ROLES.flatMap((role, i) => {
      const theirs = new Set(inRole(pair.five.them[i], role).map(({ champion }) => champion.id))
      const found = new Map<string, PromptData['into'][number]>()
      for (const { champion, opponent, win } of inRole(pair.five.us[i], role)) {
        if (!opponent || !theirs.has(opponent.id)) continue
        const key = `${champion.id} ${opponent.id}`
        const row = found.get(key) ?? { role, ours: champion.name, theirs: opponent.name, games: 0, wins: 0 }
        found.set(key, { ...row, games: row.games + 1, wins: row.wins + Number(win) })
      }
      return [...found.values()].filter(({ games }) => games >= INTO_GAMES).sort((a, b) => b.games - a.games)
    })

    // spec: POOL-012.S6 — it stays among the most played ones, and is never to be suggested.
    const mine = pair.five.us.findIndex((member) => member?.player.me)
    const bad = mine < 0 ? [] : named([...heldBack(await store.poolEntries(), ['bad']).keys()]).sort((a, b) => a.localeCompare(b))

    // spec: ASK-001.S3
    const found = await matchAt(pair.enemy)
    const fixture = found?.fixture
    const daysLeft = fixture ? daysBetween(dayOf(clock.now()), fixture.date) : 0
    const isPlayed = (game: FixtureGame) => game.result !== null || pickedIn(game).length === 10
    const of = (game: FixtureGame, kind: 'ban' | 'pick', side: Side) =>
      named(game.log.flatMap((entry) => (entry.kind === kind && entry.side === side ? (entry.champion ?? []) : [])))
    const games = (fixture?.games ?? []).filter(isPlayed).map(
      (game): PromptGame => ({
        number: game.number,
        result: game.result,
        picks: { us: of(game, 'pick', 'us'), them: of(game, 'pick', 'them') },
        bans: { us: of(game, 'ban', 'us'), them: of(game, 'ban', 'them') },
      }),
    )
    const version = await store.championVersion()
    const newest = [...pair.members.us, ...pair.members.them].flatMap(({ games }) => games).sort((a, b) => b.startedAt - a.startedAt)[0]
    const patch = version ? version.split('.').slice(0, 2).join('.') : newest && seasonOf(newest.patch) !== null ? newest.patch : null
    return {
      patch,
      match: fixture ? { daysLeft, past: daysLeft < 0 && !found.isLive, fearless: fixture.fearless, games } : null,
      teams: { us: lanes('us'), them: lanes('them') },
      into,
      unwanted: bad.length > 0 ? { role: ROLES[mine]!, champions: bad } : null,
    }
  }

  async function wishNow(): Promise<{ asked: Asked; question: string }> {
    const stored = await store.ask.wish()
    const asked = storedAsked.safeParse(json(stored?.asked ?? '')).data ?? ALL_ASKED
    return { asked, question: stored?.question ?? '' }
  }

  /** A row that cannot be read is left out. */
  function toAnalysis(row: AnalysisRow, stored: number): StoredAnalysis[] {
    const answer = storedAnswer.safeParse(json(row.answer))
    const asked = storedAsked.safeParse(json(row.asked))
    if (!answer.success || !asked.success) return []
    const { id, createdAt, gamesUs, gamesThem, question, model } = row
    const games = { us: gamesUs, them: gamesThem }
    return [{ id, createdAt, games, fresh: Math.max(0, stored - row.stored), asked: asked.data, question, model, answer: answer.data }]
  }

  /** `model`: null for an answer that was pasted. */
  async function keep({ pair, asked, question }: Shown, answer: AskAnswer, model: string | null): Promise<string> {
    const id = randomUUID()
    const at = clock.now()
    await store.ask.keep(
      {
        ...{ id, updatedAt: at, createdAt: at, ownTeamId: pair.own.id, teamId: pair.enemy.id },
        ...{ gamesUs: countOf(pair, 'us'), gamesThem: countOf(pair, 'them'), stored: storedOf(pair) },
        ...{ asked: JSON.stringify(Object.fromEntries(ASK_QUESTIONS.map((each) => [each, asked[each]]))), question: question.trim() },
        answer: JSON.stringify(answer),
        model,
      },
      ASK_LIMITS.analyses,
    )
    return id
  }

  /** Waits for the own AI and reads what it wrote. Null: the analysis is stored. spec: ASK-008.S3 to ASK-008.S6 */
  async function answered(text: string, shown: Shown, { model, ask }: NonNullable<ReturnType<AiStore['connected']>>, stop: AbortSignal): Promise<Asking | null> {
    const late = AbortSignal.timeout(patience)
    try {
      const answer = await ask(text, AbortSignal.any([stop, late]))
      const read = readAnalysis(answer.text, shown.asked, shown.question)
      if ('problems' in read) return { kind: 'notRead', text: answer.text, problems: answer.isCut ? [{ kind: 'cutOff' }] : read.problems }
      logStep('ask', 'read', { length: answer.text.length })
      // Cancelled, or a team that was deleted meanwhile: there is no place for it any more.
      if (!stop.aborted && (await pairOf(shown.pair.enemy.id, []))?.own.id === shown.pair.own.id) await keep(shown, read.answer, model)
      return null
    } catch (error) {
      if (stop.aborted) return null
      if (!late.aborted && !(error instanceof AiError)) logError('ask', error)
      const { problem, said } = late.aborted ? new AiError('timeout') : error instanceof AiError ? error : new AiError('unexpected')
      logWord('ask', problem)
      return { kind: 'failed', model, problem, ...(said && { said }) }
    }
  }

  return {
    async getAsk(teamId: string, lineup: string[]): Promise<AskPage | null> {
      const pair = await pairOf(teamId, lineup)
      if (!pair) return null
      const players = (side: AskSide) =>
        pair.members[side].map((member): PlayedBy => {
          const record: PlayedRecord = {}
          for (const { champion, win } of member.games) {
            const entry = (record[champion.id] ??= { games: 0, wins: 0 })
            entry.games++
            entry.wins += Number(win)
          }
          const { id, name } = member.player
          return { id, name, role: member.place.role, playing: pair.five[side].includes(member), games: member.games.length, record }
        })
      const stored = storedOf(pair)
      return {
        ...(await wishNow()),
        games: { us: countOf(pair, 'us'), them: countOf(pair, 'them') },
        champions: await store.champions(),
        players: { us: players('us'), them: players('them') },
        analyses: (await store.ask.analyses(pair.own.id, pair.enemy.id)).flatMap((row) => toAnalysis(row, stored)),
        model: ai.connected()?.model ?? null,
        asking: asking.get(keyOf(pair))?.now ?? null,
      }
    },

    /** spec: ASK-002.S1 */
    async setAsk(asked: Asked, question: string): Promise<void> {
      await store.ask.saveWish(JSON.stringify(asked), question.slice(0, ASK_LIMITS.question), clock.now())
    },

    /** Null when there is nothing to ask or nobody to ask about. spec: ASK-001, ASK-002 */
    async getPrompt(teamId: string, lineup: string[], german: boolean): Promise<string | null> {
      const pair = await pairOf(teamId, lineup)
      const wish = await wishNow()
      if (!pair || !canAsk(wish)) return null
      const text = buildPrompt(await promptData(pair), { ...wish, german }, await knownNames(pair), await keptWords())
      prompts.delete(text)
      prompts.set(text, { pair, ...wish })
      for (const oldest of [...prompts.keys()].slice(0, -KNOWN_PROMPTS)) prompts.delete(oldest)
      return text
    },

    /**
     * Sends a text that `getPrompt` gave, as it is, once. How it goes stands in `getAsk`, so the page can be left
     * meanwhile. spec: ASK-008.S2, ASK-008.S6
     */
    async askOwnAi(text: string): Promise<void> {
      const shown = prompts.get(text)
      const own = ai.connected()
      if (!shown || !own) return
      const key = keyOf(shown.pair)
      if (asking.get(key)?.now.kind === 'writing') return
      const stop = new AbortController()
      logStep('ask', 'sent', { length: text.length })
      const done = answered(text, shown, own, stop.signal).then((next) => {
        if (stop.signal.aborted) return
        if (next) asking.set(key, { ...mine, now: next })
        else asking.delete(key)
        changed()
      })
      const mine = { now: { kind: 'writing' as const, model: own.model, since: clock.now() }, stop, done }
      asking.set(key, mine)
      changed()
    },

    /** Stops waiting, or takes the message about a failure away. */
    async cancelOwnAi(teamId: string): Promise<void> {
      const pair = await pairOf(teamId, [])
      if (!pair) return
      asking.get(keyOf(pair))?.stop.abort()
      asking.delete(keyOf(pair))
      changed()
    },

    /** Whether an answer would be lost if the data was closed now. spec: ASK-008.S7 */
    isWriting: (): boolean => [...asking.values()].some(({ now }) => now.kind === 'writing'),

    /** Before the data file is closed. */
    async stop(): Promise<void> {
      const all = [...asking.values()]
      asking.clear()
      for (const { stop } of all) stop.abort()
      await Promise.allSettled(all.map(({ done }) => done))
    },

    /** spec: ASK-005.S3 — only that it was copied, and how long it is. */
    promptCopied(length: number): void {
      logStep('ask', 'copied', { length })
    },

    /** spec: ASK-003 — nothing is stored unless all of it can be read. */
    async readAnswer(teamId: string, lineup: string[], pasted: string): Promise<ReadResult> {
      const pair = await pairOf(teamId, lineup)
      if (!pair) return { ok: false, problems: [{ kind: 'noTeams' }] }
      const wish = await wishNow()
      const read = readAnalysis(pasted, wish.asked, wish.question)
      if ('problems' in read) return { ok: false, problems: read.problems }
      const id = await keep({ pair, ...wish }, read.answer, null)
      // What the own AI left behind is answered by this.
      if (asking.get(keyOf(pair))?.now.kind !== 'writing') asking.delete(keyOf(pair))
      logStep('ask', 'read', { length: pasted.length })
      return { ok: true, id }
    },

    /** spec: ASK-005.S1 */
    async removeAnalysis(id: string): Promise<void> {
      const row = await store.ask.remove(id)
      if (row) removed.set(id, row)
    },

    async restoreAnalysis(id: string): Promise<void> {
      const row = removed.get(id)
      if (!row) return
      const teams = await store.teams.list()
      // spec: ASK-005.S2 — with its team it is gone for good.
      if (![row.ownTeamId, row.teamId].every((team) => teams.some((each) => each.id === team))) return
      // spec: ASK-005.S1 — bringing one back costs none: there can be one more until the next answer is read.
      await store.ask.keep(row, Number.MAX_SAFE_INTEGER)
      removed.delete(id)
    },
  }
}

export type AskService = Omit<ReturnType<typeof createAsk>, 'stop' | 'isWriting'>
