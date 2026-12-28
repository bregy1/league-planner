// The questions of a draft, answered from both teams side by side. spec: DRAFT, ADR-0007
import { GOOD_ANSWER, mean, NEW_CHAMPION, round, type ComparePlayer } from './compare'
import type { Role } from './match'
import { FEW, type Game } from './stats'
import type { Answer, ComparisonPage, Lane, OurChampion, TheirChampion } from './team'
import { TIE, type Champion } from './types'

/** spec: DRAFT-001.S1 — in the order in which they are offered. */
export const QUESTIONS = ['ban', 'pair', 'counter', 'first', 'thin', 'lose', 'left'] as const
export type Question = (typeof QUESTIONS)[number]

/** spec: DRAFT-002 */
export const PAIRS = { bot: ['BOTTOM', 'UTILITY'], mid: ['JUNGLE', 'MIDDLE'], top: ['TOP', 'JUNGLE'] } as const satisfies Record<string, readonly [Role, Role]>
export type PairId = keyof typeof PAIRS
export const PAIR_IDS = Object.keys(PAIRS) as PairId[]

/** From so many matchup points on a lane is good, and from the opposite on hard. */
export const CLEAR_LANE = 2

/** Who plays a role, with all games of the player. */
export interface Playing {
  role: Role
  them: ComparePlayer | null
  us: ComparePlayer | null
}

/** Two champions that two players had on one side. */
export interface PlayedPair {
  champions: [Champion, Champion]
  games: number
  wins: number
}

export const FACT_KINDS = [
  ...(['one', 'unknown', 'fresh', 'offRole', 'noAnswer', 'duo', 'lose', 'practised', 'strong', 'away', 'wide', 'lost', 'won'] as const),
  ...(['safe', 'shared', 'bench', 'early', 'late'] as const),
] as const
export type FactKind = (typeof FACT_KINDS)[number]

/** Something worth knowing about the match. The screen makes the sentences. spec: DRAFT-008 */
export interface Fact {
  kind: FactKind
  about: 'them' | 'us' | 'both'
  /** The picture. Null when no champion of the player is known. */
  face: Champion | null
  /** All in the order in which the sentences name them. */
  players: string[]
  champions: Champion[]
  roles: Role[]
  /** From 0 to 1. */
  shares: number[]
  numbers: number[]
  /** Which second sentence, for those that have several. `answer` and `planB` name `ours`. */
  means: 'ban' | 'maybeBan' | 'answer' | 'planB' | 'none' | null
  ours: Champion[]
  /** Where it goes on. A pair stands against `foes`, which leave it free. */
  to: { ask: Question; foe?: { role: Role; champion: number }; pair?: PairId; foes?: Partial<Record<Role, number>> }
}

type Lanes = Pick<ComparisonPage, 'lanes'>

/** Champions of ours that are left and played enough to be judged. */
export const knownOurs = ({ us, ours }: Lane): (OurChampion & { estimate: number })[] =>
  us?.stage === 'games' ? ours.flatMap((use) => (use.gone || use.few || use.estimate === null ? [] : [{ ...use, estimate: use.estimate }])) : []
/** What they have left, the most played first. Empty until their games are there. */
export const leftOfThem = ({ them, theirs }: Lane): TheirChampion[] => (them?.stage === 'games' ? theirs.filter(({ gone }) => !gone) : [])
/** The answers of the lane that are no guess, the best first. */
const sureAnswers = ({ answers }: TheirChampion) => answers.filter(({ few }) => !few)
export const bestAnswer = (use: TheirChampion): Answer | undefined => sureAnswers(use)[0]
/** The best first. The one with the highest total can be another one, because it also counts how well it is played. */
export const goodAnswers = (use: TheirChampion) => sureAnswers(use).filter(({ known, matchup }) => known && matchup! >= GOOD_ANSWER)
/** Everything we can play is hard against it. */
export function isHopeless(use: TheirChampion): boolean {
  const sure = sureAnswers(use)
  return sure.length > 0 && sure.every(({ known, matchup }) => known && matchup! <= -CLEAR_LANE)
}

/** A matchup that nobody knows counts as 0, as in the total. */
const points = ({ matchup }: { matchup: number | null }) => matchup ?? 0
const byName = (a: Champion, b: Champion) => a.name.localeCompare(b.name)

/** One of our champions against everything the opponent has left, weighted by how often they play it. */
function againstAll({ against }: OurChampion, lane: Lane) {
  const games = new Map(leftOfThem(lane).map(({ champion, games }) => [champion.id, games]))
  return against.flatMap((pair) => (games.has(pair.champion.id) ? [{ ...pair, games: games.get(pair.champion.id)! }] : []))
}
const meanAgainst = (use: OurChampion, lane: Lane) => {
  const rows = againstAll(use, lane)
  return rows.length > 0 ? mean(rows, points) : 0
}

export interface PairRow {
  champions: [Champion, Champion]
  /** Mean of both own estimates, in percent. */
  own: number
  /** Mean of both matchups. */
  lane: number
  /** Something is known about both matchups. */
  known: boolean
  total: number
  /** Less than 2 points behind the best one. */
  tie: boolean
  /** Null when they never played it on one side. */
  together: PlayedPair | null
}

export interface PairAnswer {
  roles: readonly [Role, Role]
  /** For each of the two roles: what the opponent has left, and which one counts. Null when nothing is known. */
  against: { choice: Champion[]; foe: Champion | null }[]
  /** The best first. */
  rows: PairRow[]
}

/** spec: DRAFT-002 — `wanted`: the champions chosen for their two players, by role. */
export function pairsOf({ lanes, pairs }: Pick<ComparisonPage, 'lanes' | 'pairs'>, id: PairId, wanted: Partial<Record<Role, number>>): PairAnswer {
  const roles = PAIRS[id]
  const two = roles.map((role) => {
    const lane = lanes.find((each) => each.role === role)!
    const choice = lane.theirs.filter(({ gone }) => !gone).map(({ champion }) => champion)
    return { ours: knownOurs(lane), choice, foe: choice.find((champion) => champion.id === wanted[role]) ?? choice[0] ?? null }
  })
  const taken = new Set(two.map(({ foe }) => foe?.id))
  const rows: PairRow[] = []
  for (const a of two[0]!.ours) {
    for (const b of two[1]!.ours) {
      if (a.champion.id === b.champion.id || taken.has(a.champion.id) || taken.has(b.champion.id)) continue
      const lanesOf = [a, b].map(({ against }, i) => against.find(({ champion }) => champion.id === two[i]!.foe?.id))
      const own = round((a.estimate + b.estimate) / 2)
      const lane = round(lanesOf.reduce((sum, pair) => sum + (pair ? points(pair) : 0), 0) / 2)
      const played = pairs[id].find(({ champions: [x, y] }) => x.id === a.champion.id && y.id === b.champion.id)
      rows.push({
        ...{ champions: [a.champion, b.champion], own, lane, total: round(own + lane), tie: false, together: played ?? null },
        known: lanesOf.every((pair) => pair?.known === true),
      })
    }
  }
  rows.sort(
    (a, b) =>
      b.total - a.total ||
      (b.together?.games ?? 0) - (a.together?.games ?? 0) ||
      byName(a.champions[0], b.champions[0]) ||
      byName(a.champions[1], b.champions[1]),
  )
  return {
    roles,
    against: two.map(({ choice, foe }) => ({ choice, foe })),
    rows: rows.map((row, i) => ({ ...row, tie: i > 0 && round(rows[0]!.total - row.total) < TIE })),
  }
}

/**
 * Games two players had on one side. A match has one side that wins, so the same result means the same side.
 * `roles` limits it to games in these roles.
 */
export function sharedGames(a: Game[], b: Game[], roles?: readonly [Role, Role]): [Game, Game][] {
  const others = new Map(b.map((game) => [game.matchId, game]))
  return a.flatMap((game): [Game, Game][] => {
    const other = others.get(game.matchId)
    const fits = other && other.win === game.win && (!roles || (game.role === roles[0] && other.role === roles[1]))
    return fits ? [[game, other]] : []
  })
}

/** spec: DRAFT-002.S3 */
export function playedTogether(playing: Pick<Playing, 'role' | 'us'>[]): Record<PairId, PlayedPair[]> {
  const gamesOf = (wanted: Role) => playing.find(({ role }) => role === wanted)?.us?.games ?? []
  const of = (id: PairId) => {
    const roles = PAIRS[id]
    const found = new Map<string, PlayedPair>()
    for (const [a, b] of sharedGames(gamesOf(roles[0]), gamesOf(roles[1]), roles)) {
      const key = `${a.champion.id} ${b.champion.id}`
      const pair = found.get(key) ?? { champions: [a.champion, b.champion], games: 0, wins: 0 }
      found.set(key, { ...pair, games: pair.games + 1, wins: pair.wins + Number(a.win) })
    }
    return [...found.values()].sort((a, b) => b.games - a.games || b.wins - a.wins)
  }
  return Object.fromEntries(PAIR_IDS.map((id) => [id, of(id)])) as Record<PairId, PlayedPair[]>
}

/** A game with this champion on the other side. */
export interface GameAgainst {
  gameId: string
  championId: number
}

/** One of our players on one champion, in games with a champion of theirs on the other side. */
export interface Met {
  role: Role
  player: string
  champion: Champion
  foe: number
  games: number
  wins: number
}
/** spec: DRAFT-003.S1 */
const MET = 5

/** spec: DRAFT-003 — `met`: the games with these champions on the other side. */
export function resultsAgainst(playing: Pick<Playing, 'role' | 'us'>[], met: GameAgainst[]): Met[] {
  const played = new Map(
    playing.flatMap(({ role, us }) => (us?.games ?? []).flatMap((game) => (game.role === role ? [[game.id, { role, player: us!.name, game }] as const] : []))),
  )
  const found = new Map<string, Met>()
  for (const { gameId, championId } of met) {
    const one = played.get(gameId)
    if (!one) continue
    const { role, player, game } = one
    const key = `${role} ${game.champion.id} ${championId}`
    const result = found.get(key) ?? { role, player, champion: game.champion, foe: championId, games: 0, wins: 0 }
    found.set(key, { ...result, games: result.games + 1, wins: result.wins + Number(game.win) })
  }
  return [...found.values()].filter(({ games }) => games >= MET)
}

/** spec: DRAFT-003 — who else has done well against it, with what is left. Each counts against their own average (ADR-0007). */
export function helpAgainst({ lanes, met }: Pick<ComparisonPage, 'lanes' | 'met'>, role: Role, foe: number): Met[] {
  const isLeft = (each: Met) => lanes.some((lane) => lane.role === each.role && lane.ours.some(({ champion, gone }) => champion.id === each.champion.id && !gone))
  const value = ({ role, games, wins }: Met) => {
    const usual = lanes.find((lane) => lane.role === role)!.us!.average / 100
    return (wins + FEW * usual) / (games + FEW) - usual
  }
  return met
    .filter((each) => each.foe === foe && each.role !== role && isLeft(each))
    .sort((a, b) => value(b) - value(a) || b.games - a.games || byName(a.champion, b.champion))
}

/** One of our champions with the player and the role it belongs to. */
interface OfOurs {
  role: Role
  player: string
  champion: Champion
  games: number
}

export interface FirstPick extends OfOurs {
  /** Points above the average of this player. */
  own: number
  /** Against everything the opponent has left. */
  against: number
  /** Something is known about at least half of it. */
  known: boolean
  total: number
  /** Null when no matchup is known. */
  worst: { champion: Champion; matchup: number } | null
  /** So many of their champions are hard for it, out of so many we know something about. */
  hard: number
  of: number
}

/** spec: DRAFT-004 — the safest first. */
export function firstPicks({ lanes }: Lanes): FirstPick[] {
  return lanes
    .flatMap((lane) =>
      knownOurs(lane).flatMap((use): FirstPick[] => {
        const rows = againstAll(use, lane)
        if (rows.length === 0) return []
        const known = rows.filter((row) => row.known).toSorted((a, b) => points(a) - points(b) || byName(a.champion, b.champion))
        const own = round(use.estimate - lane.us!.average)
        const against = round(mean(rows, points))
        const [worst] = known
        return [
          {
            ...{ role: lane.role, player: lane.us!.name, champion: use.champion, games: use.games },
            ...{ own, against, total: round(own + against) },
            known: 2 * known.reduce((sum, { games }) => sum + games, 0) >= rows.reduce((sum, { games }) => sum + games, 0),
            worst: worst ? { champion: worst.champion, matchup: points(worst) } : null,
            hard: known.filter((row) => points(row) <= -CLEAR_LANE).length,
            of: known.length,
          },
        ]
      }),
    )
    .sort((a, b) => b.total - a.total || b.games - a.games || byName(a.champion, b.champion))
}

export interface Thin {
  role: Role
  player: string
  /** The most played champion that is left. Null when none is, or without a game in the role. */
  top: TheirChampion | null
  gamesInRole: number
  /** Champions with 10 games or more. */
  known: number
  /** Part of the games we have a good answer to, from 0 to 1. Null when nothing is known about ours against them. */
  answered: number | null
  /** Little is known about this player. */
  few: boolean
}

/** spec: DRAFT-005 — the one with the least to choose from first. */
export function thinOf({ lanes }: Lanes): Thin[] {
  return lanes
    .flatMap((lane): Thin[] => {
      const { them } = lane
      if (!them || them.stage === 'mastery') return []
      const uses = leftOfThem(lane)
      const isKnown = uses.some((use) => sureAnswers(use).some(({ known }) => known))
      return [
        {
          ...{ role: lane.role, player: them.name, top: uses[0] ?? null, gamesInRole: them.gamesInRole, few: them.few },
          known: uses.filter(({ few }) => !few).length,
          answered: isKnown ? uses.reduce((sum, use) => sum + (goodAnswers(use).length > 0 ? use.share : 0), 0) : null,
        },
      ]
    })
    .sort((a, b) => Number(a.few) - Number(b.few) || a.known - b.known || (b.top?.share ?? 1) - (a.top?.share ?? 1))
}

export interface Loss extends OfOurs {
  share: number
  /** What a ban takes from us, like the value of our bans (ADR-0007). */
  value: number
  /** The next best of the same player. */
  planB: Champion | null
}

/** spec: DRAFT-006 — what hurts most first. */
export function lossesOf({ lanes }: Lanes): Loss[] {
  return lanes
    .flatMap((lane) => {
      if (lane.us?.stage !== 'games') return []
      const rows = lane.ours
        .filter(({ gone, estimate }) => !gone && estimate !== null)
        .map((use) => ({ ...use, strength: use.estimate! + meanAgainst(use, lane) }))
      return rows
        .filter(({ few }) => !few)
        .map((row): Loss => {
          const others: { games: number; strength: number }[] = rows.filter((other) => other !== row)
          const played = others.reduce((sum, { games }) => sum + games, 0)
          // spec: SCOUT-014.S2 — hardly another champion: they would have to play something new.
          if (played < FEW) others.push({ games: FEW - played, strength: lane.us!.average - NEW_CHAMPION })
          const known = rows.filter((other) => other !== row && !other.few).toSorted((a, b) => b.strength - a.strength || b.games - a.games)
          return {
            ...{ role: lane.role, player: lane.us!.name, champion: row.champion, games: row.games, share: row.share },
            value: round(row.share * (row.strength - mean(others, ({ strength }) => strength))),
            planB: known[0]?.champion ?? null,
          }
        })
    })
    .sort((a, b) => b.value - a.value || b.share - a.share || byName(a.champion, b.champion))
}

export interface Left {
  role: Role
  us: { player: string; champions: Champion[] } | null
  them: { player: string; champions: Champion[] } | null
}

/** spec: DRAFT-007 — by role. Null where nobody plays, or the games are still to come. */
export function leftOf({ lanes }: Lanes): Left[] {
  return lanes.map((lane) => {
    const named = (uses: { champion: Champion }[]) => uses.map(({ champion }) => champion)
    return {
      role: lane.role,
      us: lane.us && lane.us.stage !== 'mastery' ? { player: lane.us.name, champions: named(knownOurs(lane)) } : null,
      them: lane.them && lane.them.stage !== 'mastery' ? { player: lane.them.name, champions: named(leftOfThem(lane).filter(({ few }) => !few)) } : null,
    }
  })
}
/** The one of ours with the fewest left. */
export const fewestLeft = (rows: Left[]) => rows.flatMap(({ us }) => us ?? []).toSorted((a, b) => a.champions.length - b.champions.length)[0]
