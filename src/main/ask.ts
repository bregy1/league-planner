// The calls behind the part "AI analysis" of SCR-facts. Nothing is sent but a prompt to the own AI, on a click. spec: ASK-001 to ASK-006, ASK-008
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import {
  ALL_ASKED,
  ASK_LIMITS,
  ASK_QUESTIONS,
  buildPrompt,
  canAsk,
  hideNames,
  type AskAnswer,
  type Asked,
  type Asking,
  type AskPage,
  type AskSide,
  type PlayedBy,
  type PlayedRecord,
  type ReadResult,
  type StoredAnalysis,
} from '../core/ask'
import type { Feedback } from '../core/feedback'
import { ROLES } from '../core/match'
import type { PromptVersion } from '../core/prompts'
import type { AnalysisRow } from '../data/ask'
import type { Store } from '../data/store'
import type { Clock } from '../sources/limiter'
import { failureOf, type AiStore } from './aiStore'
import { readAnalysis, storedAnswer } from './askAnswer'
import { inRole, isPair, type AskData, type Pair } from './askData'
import type { RatedAnswer } from './feedback'
import { logStep } from './log'
import { promptOf } from './prompts'

interface Parts {
  store: Store
  data: AskData
  clock: Clock
  /** The own AI of the player. */
  ai: Pick<AiStore, 'connected'>
  changed(): void
  /** Milliseconds until the app stops waiting for the own AI. */
  patience?: number
}

/** spec: ASK-008.S5 */
export const PATIENCE = 5 * 60 * 1000
/** So many prompts that were shown are known. Only one of them is ever sent. */
const KNOWN_PROMPTS = 10

/** So many champions of each player are in the prompt. */
const MOST_PLAYED = 3
const storedAsked = z.object({ bans: z.boolean(), firstPicks: z.boolean(), winConditions: z.boolean(), practise: z.boolean() })
const json = (text: string): unknown => {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

/** A prompt that was shown, with what it asks and what it was made of. */
interface Shown {
  pair: Pair
  asked: Asked
  question: string
  prompt: PromptVersion
}

const countOf = (pair: Pair, side: AskSide) => ROLES.reduce((sum, role, i) => sum + inRole(pair[side].five[i], role).length, 0)
const storedOf = ({ us, them }: Pair) => [...us.members, ...them.members].reduce((sum, { games }) => sum + games.length, 0)

export function createAsk({ store, data, clock, ai, changed, patience = PATIENCE }: Parts) {
  /** Deleted while the app runs, so that the page can bring one back. */
  const removed = new Map<string, AnalysisRow>()
  /** By their text. */
  const prompts = new Map<string, Shown>()
  /** What the own AI does, by the two teams. */
  const asking = new Map<string, { now: Asking; stop: AbortController; done: Promise<void> }>()
  const keyOf = ({ us, them }: Pair) => `${us.team.id} ${them.team.id}`

  /** Null without an own team, or when the other one is no enemy team any more. */
  async function pairOf(teamId: string, lineup: string[]): Promise<Pair | null> {
    const sides = await data.sidesOf(teamId, lineup)
    return isPair(sides) ? sides : null
  }

  async function wishNow(): Promise<{ asked: Asked; question: string }> {
    const stored = await store.ask.wish()
    const asked = storedAsked.safeParse(json(stored?.asked ?? '')).data ?? ALL_ASKED
    return { asked, question: stored?.question ?? '' }
  }

  /** A row that cannot be read is left out. */
  function toAnalysis(row: AnalysisRow, stored: number, rated: Map<string, Feedback>): StoredAnalysis[] {
    const answer = storedAnswer.safeParse(json(row.answer))
    const asked = storedAsked.safeParse(json(row.asked))
    if (!answer.success || !asked.success) return []
    const { id, createdAt, gamesUs, gamesThem, question, model } = row
    const games = { us: gamesUs, them: gamesThem }
    return [{ id, createdAt, games, fresh: Math.max(0, stored - row.stored), asked: asked.data, question, model, answer: answer.data, feedback: rated.get(id) ?? null }]
  }

  /** `model`: null for an answer that was pasted. */
  async function keep({ pair, asked, question, prompt }: Shown, answer: AskAnswer, model: string | null): Promise<string> {
    const id = randomUUID()
    const at = clock.now()
    await store.ask.keep(
      {
        ...{ id, updatedAt: at, createdAt: at, ownTeamId: pair.us.team.id, teamId: pair.them.team.id },
        ...{ gamesUs: countOf(pair, 'us'), gamesThem: countOf(pair, 'them'), stored: storedOf(pair) },
        ...{ asked: JSON.stringify(Object.fromEntries(ASK_QUESTIONS.map((each) => [each, asked[each]]))), question: question.trim() },
        answer: JSON.stringify(answer),
        model,
        prompt,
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
      if (!stop.aborted && (await pairOf(shown.pair.them.team.id, []))?.us.team.id === shown.pair.us.team.id) await keep(shown, read.answer, model)
      return null
    } catch (error) {
      if (stop.aborted) return null
      return failureOf(error, model, late.aborted)
    }
  }

  return {
    async getAsk(teamId: string, lineup: string[]): Promise<AskPage | null> {
      const pair = await pairOf(teamId, lineup)
      if (!pair) return null
      const players = (side: AskSide) =>
        pair[side].members.map((member): PlayedBy => {
          const record: PlayedRecord = {}
          for (const { champion, win } of member.games) {
            const entry = (record[champion.id] ??= { games: 0, wins: 0 })
            entry.games++
            entry.wins += Number(win)
          }
          const { id, name } = member.player
          return { id, name, role: member.place.role, playing: pair[side].five.includes(member), games: member.games.length, record }
        })
      const stored = storedOf(pair)
      const rows = await store.ask.analyses(pair.us.team.id, pair.them.team.id)
      const rated = await store.feedback.of(rows.map(({ id }) => id))
      return {
        ...(await wishNow()),
        games: { us: countOf(pair, 'us'), them: countOf(pair, 'them') },
        champions: await store.champions(),
        players: { us: players('us'), them: players('them') },
        analyses: rows.flatMap((row) => toAnalysis(row, stored, rated)),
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
      const { text: how, version: prompt } = await promptOf(store, 'faceoff')
      const text = buildPrompt(await data.promptData(pair, MOST_PLAYED), { ...wish, german }, await data.knownNames(pair), await data.keptWords(), how)
      prompts.delete(text)
      prompts.set(text, { pair, ...wish, prompt })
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
      const id = await keep({ pair, ...wish, prompt: (await promptOf(store, 'faceoff')).version }, read.answer, null)
      // What the own AI left behind is answered by this.
      if (asking.get(keyOf(pair))?.now.kind !== 'writing') asking.delete(keyOf(pair))
      logStep('ask', 'read', { length: pasted.length })
      return { ok: true, id }
    },

    /** What a rating keeps of an analysis. Null: there is none with this ID. spec: ASK-016.S4 */
    async answerOnFacts(id: string): Promise<RatedAnswer | null> {
      const row = await store.ask.get(id)
      if (!row) return null
      const sides = await data.sidesOf(row.teamId, [])
      const [names, keep] = [await data.knownNames(sides), await data.keptWords()]
      return { kind: 'faceoff', version: row.prompt ?? 'old', model: row.model, lookUps: [], clear: (text) => hideNames(text, names, keep) }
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

export type AskService = Omit<ReturnType<typeof createAsk>, 'stop' | 'isWriting' | 'answerOnFacts'>
