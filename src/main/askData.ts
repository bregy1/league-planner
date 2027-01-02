// What a text to an AI is made of: the teams, their stored games, and every name that must not be in it. spec: ASK-001, ASK-010
import { roleWords, wordsOf, type AskSide, type KnownName, type PromptData, type PromptGame, type PromptLane } from '../core/ask'
import { pickedIn, type Fixture, type FixtureGame, type Side } from '../core/fixture'
import { BUILT_IN, labelsOf } from '../core/labels'
import { ROLES, seasonOf, type Role } from '../core/match'
import { heldBack } from '../core/pool'
import type { Game } from '../core/stats'
import { dayOf, daysBetween, matchOf } from '../core/team'
import type { Store } from '../data/store'
import type { StoredTeam } from '../data/teams'
import type { Clock } from '../sources/limiter'
import DE from '../ui/i18n/de.labels.json'
import EN from '../ui/i18n/en.labels.json'
import type { LabelService } from './labels'
import { membersOfTeam, type Member } from './roster'

interface Parts {
  store: Store
  labels: Pick<LabelService, 'getLabels'>
  clock: Clock
}

const DAY = 24 * 60 * 60 * 1000
/** "New" looks at the last 14 days, as on SCR-facts. */
const RECENT = 14 * DAY
/** From so many games on a result into a champion is named. spec: ASK-001.S2 */
const INTO_GAMES = 5
/** True of nearly everybody, so it says nothing to a Diamond player. */
const UNSAID = ['ranged', 'melee', 'control-little']

export interface TeamSide {
  team: StoredTeam
  members: Member[]
  /** The one who plays each role, in the order of the roles. */
  five: (Member | undefined)[]
}
/** The teams a text is about. */
export interface Sides extends Record<AskSide, TeamSide | null> {
  /** All that are stored. */
  teams: StoredTeam[]
}
export interface Pair extends Sides {
  us: TeamSide
  them: TeamSide
}
export const isPair = (sides: Sides): sides is Pair => sides.us !== null && sides.them !== null

/** Somebody a text can be about without a team. */
export interface Somebody {
  name: string
  tag?: string
  instead: string
}

export const inRole = (member: Member | undefined, role: Role) => (member ? member.games.filter((game) => game.role === role) : [])

/** The most played champions of one player in the role; of two with as many games the one played last. */
function mostPlayed(games: Game[]) {
  const found = new Map<number, Game[]>()
  for (const game of games) found.set(game.champion.id, [...(found.get(game.champion.id) ?? []), game])
  const latest = (list: Game[]) => Math.max(...list.map(({ startedAt }) => startedAt))
  return [...found.values()].sort((a, b) => b.length - a.length || latest(b) - latest(a) || a[0]!.champion.name.localeCompare(b[0]!.champion.name))
}

export function createAskData({ store, labels, clock }: Parts) {
  /** `lineup`: who takes the place of somebody. */
  async function sideOf(team: StoredTeam, lineup: string[]): Promise<TeamSide> {
    const chosen = new Set(lineup)
    const members = await membersOfTeam(store, team)
    const five = ROLES.map((role) => {
      const able = members.filter(({ place }) => place.role === role)
      return able.find(({ player }) => chosen.has(player.id)) ?? able.find(({ place }) => !place.substitute)
    })
    return { team, members, five }
  }

  /** `team`: the other side, or none. Without an own team, or when that one is no enemy team any more, its side is null. */
  async function sidesOf(team: string | null, lineup: string[]): Promise<Sides> {
    const teams = await store.teams.list()
    const own = teams.find(({ kind }) => kind === 'own')
    const enemy = teams.find(({ kind, id }) => kind === 'enemy' && id === team)
    return { teams, us: own ? await sideOf(own, lineup) : null, them: enemy ? await sideOf(enemy, lineup) : null }
  }

  /**
   * Everybody the app knows by name, and what is said instead. `first`: who is called otherwise in this text than by their
   * place in a team. spec: ASK-001.S8, ASK-009.S7
   */
  async function knownNames(sides: Sides, first: Somebody[] = []): Promise<KnownName[]> {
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
    for (const { instead, name, tag } of first) add(instead, name, tag)
    for (const side of ['us', 'them'] as const) {
      const shown = sides[side]
      const of = side === 'us' ? 'our' : 'their'
      for (const member of shown?.members ?? []) {
        const role = member.place.role
        const isPlaying = role !== null && shown!.five[ROLES.indexOf(role)] === member
        const instead = role === null ? `a player of ${of} team` : isPlaying ? roleWords(side, role) : `${roleWords(side, role)} substitute`
        addPlayer(instead, member.player.name)
        for (const { name, tag } of member.accounts) add(instead, name, tag)
      }
    }
    if (sides.us) add('our team', sides.us.team.name)
    if (sides.them) add('their team', sides.them.team.name)
    for (const team of sides.teams) {
      if (team.id === sides.us?.team.id || team.id === sides.them?.team.id) continue
      // The own team is none of the two in a chat about something else. spec: ASK-010.S5
      add(team.kind === 'own' ? 'our team' : 'another team', team.name)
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
    const ownWords = BUILT_IN.flatMap((label) => [EN, DE].flatMap((words) => (words as Record<string, string>)[`label.${label}`] ?? []))
    return [...(await store.champions()).map(({ name }) => name), ...ownWords]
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

  /** `most`: so many champions of each player. */
  async function lanesOf(side: TeamSide, most: number): Promise<(PromptLane | null)[]> {
    const said = await labelNames()
    const since = clock.now() - RECENT
    return ROLES.map((role, i) => {
      const games = inRole(side.five[i], role)
      if (games.length === 0) return null
      return {
        games: games.length,
        champions: mostPlayed(games)
          .slice(0, most)
          .map((list) => ({
            name: list[0]!.champion.name,
            games: list.length,
            wins: list.filter(({ win }) => win).length,
            recent: list.filter(({ startedAt }) => startedAt >= since).length,
            labels: said.get(list[0]!.champion.id) ?? [],
          })),
      }
    })
  }

  /** The chosen match, or the live one against them, else the next or the last one. A live one is never past. */
  async function matchAt(enemy: StoredTeam, chosen?: string): Promise<{ fixture: Fixture; isLive: boolean } | null> {
    const fixtures = (await store.fixtures.list()).filter(({ team }) => team.id === enemy.id)
    const live = await store.fixtures.live()
    const today = dayOf(clock.now())
    const of = (id: string | null | undefined) => fixtures.find((fixture) => fixture.id === id)
    const found = of(chosen) ?? of(live) ?? of(matchOf(enemy.matches, today)?.id)
    return found ? { fixture: found, isLive: found.id === live } : null
  }

  async function patchNow(games: Game[]): Promise<string | null> {
    const version = await store.championVersion()
    const newest = games.toSorted((a, b) => b.startedAt - a.startedAt)[0]
    return version ? version.split('.').slice(0, 2).join('.') : newest && seasonOf(newest.patch) !== null ? newest.patch : null
  }

  /** Of the player of this app in the own team. spec: POOL-012.S6 — it stays among the most played ones, and is never to be suggested. */
  async function unwantedOf(us: TeamSide): Promise<PromptData['unwanted']> {
    const mine = us.five.findIndex((member) => member?.player.me)
    if (mine < 0) return null
    const bad = heldBack(await store.poolEntries(), ['bad'])
    const champions = (await store.champions()).flatMap(({ id, name }) => (bad.has(id) ? [name] : [])).sort((a, b) => a.localeCompare(b))
    return champions.length > 0 ? { role: ROLES[mine]!, champions } : null
  }

  /** `match`: one of their matches, else the one that `matchAt` finds. */
  async function promptData({ us, them }: Pair, most: number, match?: string): Promise<PromptData> {
    const champions = new Map((await store.champions()).map(({ id, name }) => [id, name]))
    const named = (ids: number[]) => ids.flatMap((id) => champions.get(id) ?? [])

    // spec: ASK-001.S2 — our own results in the lane, into a champion that their player plays.
    const into = ROLES.flatMap((role, i) => {
      const theirs = new Set(inRole(them.five[i], role).map(({ champion }) => champion.id))
      const found = new Map<string, PromptData['into'][number]>()
      for (const { champion, opponent, win } of inRole(us.five[i], role)) {
        if (!opponent || !theirs.has(opponent.id)) continue
        const key = `${champion.id} ${opponent.id}`
        const row = found.get(key) ?? { role, ours: champion.name, theirs: opponent.name, games: 0, wins: 0 }
        found.set(key, { ...row, games: row.games + 1, wins: row.wins + Number(win) })
      }
      return [...found.values()].filter(({ games }) => games >= INTO_GAMES).sort((a, b) => b.games - a.games)
    })

    // spec: ASK-001.S3
    const found = await matchAt(them.team, match)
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
    return {
      patch: await patchNow([...us.members, ...them.members].flatMap((member) => member.games)),
      match: fixture ? { daysLeft, past: daysLeft < 0 && !found.isLive, fearless: fixture.fearless, games } : null,
      teams: { us: await lanesOf(us, most), them: await lanesOf(them, most) },
      into,
      unwanted: await unwantedOf(us),
    }
  }

  return { sidesOf, sideOf, knownNames, keptWords, lanesOf, unwantedOf, matchAt, patchNow, promptData }
}

export type AskData = ReturnType<typeof createAskData>
