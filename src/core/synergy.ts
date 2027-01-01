// Which champions go together, what answers a pair, and our players together. spec: SYN-002, SYN-004, SYN-005, SYN-008
import { LUCK } from './blind'
import { winRateAt } from './counters'
import type { Role } from './match'
import type { Game } from './stats'
import type { TeamCheck } from './teamCheck'
import type { PublicState, Champion, Held } from './types'

/** With so many games the own result of a pair counts half. */
export const SYNERGY_HALF = 2_000
/** How far real pairs lie apart, as a square: the number of games at which half is luck says it. */
export const TRUE_VARIANCE = LUCK / SYNERGY_HALF
/** From so many pairs on two labels have an average of their own. */
export const LABEL_PAIRS = 3
/** So many pairs without any difference pull the average of two labels to 0. spec: A-261 */
export const LABEL_PULL = 3
/**
 * spec: SYN-002.S3, A-261 — the labels that say what a champion does in a fight: only they count for the average and
 * stand beside a pair. Broad ones ("Ranged", "AP") would pull every pair towards the same number; own ones are for
 * rules (A-163).
 */
export const FIGHT_LABELS: readonly string[] = ['fight', 'front', 'protect', 'afar', 'catch', 'dive', 'late']
export const fightLabels = (labels: Iterable<string>): string[] => [...labels].filter((id) => FIGHT_LABELS.includes(id))
export const SURE = { solid: 0.9, leaning: 0.75 }
export const PAGE = 10

/** The two roles of a pair. The first ones are those most asked for. spec: A-262 */
export const LANES = [
  ['BOTTOM', 'UTILITY'],
  ['JUNGLE', 'MIDDLE'],
  ['JUNGLE', 'UTILITY'],
  ['TOP', 'JUNGLE'],
  ['MIDDLE', 'UTILITY'],
  ['TOP', 'MIDDLE'],
  ['TOP', 'BOTTOM'],
  ['TOP', 'UTILITY'],
  ['JUNGLE', 'BOTTOM'],
  ['MIDDLE', 'BOTTOM'],
] as const satisfies readonly (readonly [Role, Role])[]
export type Lane = (typeof LANES)[number]
export const LANE_IDS = LANES.map(([a, b]) => `${a}+${b}`) as LaneId[]
export type LaneId = `${Role}+${Role}`
export const laneOf = (id: LaneId): Lane => LANES[LANE_IDS.indexOf(id)]!

/** What OP.GG says about one champion with a partner, as it was asked. */
export interface SynergyStat {
  championId: number
  role: Role
  partnerId: number
  partnerRole: Role
  games: number
  wins: number
  patch: string
}

/** `a` plays the first role of the lane, `b` the second. */
export interface PairRecord {
  a: number
  b: number
  games: number
  wins: number
  patch: string
}

/** The pairs of two roles. One that was answered from both sides counts as the one with more games. */
export function pairRecords(stats: SynergyStat[], [first, second]: Lane): PairRecord[] {
  const found = new Map<string, PairRecord>()
  for (const { championId, role, partnerId, partnerRole, games, wins, patch } of stats) {
    const turned = role === second && partnerRole === first
    if (!turned && !(role === first && partnerRole === second)) continue
    const [a, b] = turned ? [partnerId, championId] : [championId, partnerId]
    const before = found.get(`${a} ${b}`)
    if (!before || games > before.games) found.set(`${a} ${b}`, { a, b, games, wins, patch })
  }
  return [...found.values()]
}

export type Sureness = 'solid' | 'leaning' | 'luck' | 'few'
/** With fewer own games a pair is never called solid or leaning: the average of the labels could carry it alone. spec: SYN-002.S3, A-281 */
export const FEW_PAIR = 500

export interface Worked extends PairRecord {
  /** Win rate in percent that both champions have anyway. */
  expected: number
  /** Points of win rate above that. */
  seen: number
  byLabels: number
  /** 0 to 1: how much its own games count. */
  share: number
  together: number
  /** 0.5 to 1: that the direction is right. */
  chance: number
}

/** The part of the bell curve below z (Abramowitz and Stegun 7.1.26). */
function below(z: number): number {
  const x = Math.abs(z) / Math.SQRT2
  const t = 1 / (1 + 0.3275911 * x)
  const tail = (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x)) / 2
  return z < 0 ? tail : 1 - tail
}

/** How likely the direction of a pair is right, from what it comes to and its own games. */
export const chanceOf = (together: number, games: number) => below(Math.abs(together) / Math.sqrt((TRUE_VARIANCE * SYNERGY_HALF) / (games + SYNERGY_HALF)))

export const sureness = (chance: number, games: number): Sureness =>
  games < FEW_PAIR ? 'few' : chance >= SURE.solid ? 'solid' : chance >= SURE.leaning ? 'leaning' : 'luck'

/** Pairs that are no longer asked for leave the lists once their numbers are so old and there are newer ones. spec: SYN-003.S6, A-282 */
export const STALE = 30 * 24 * 60 * 60 * 1000
const later = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true }) > 0

/** The stored numbers that still count. Without anything of a newer patch, all of them do (SYN-003.S3). */
export function currentStats(
  stats: SynergyStat[],
  loads: { championId: number; role: Role; partnerRole: Role; loadedAt: number | null }[],
  now: number,
): SynergyStat[] {
  const loaded = new Map(loads.map((load) => [`${load.championId} ${load.role} ${load.partnerRole}`, load.loadedAt ?? 0]))
  const newest = stats.reduce((found, { patch }) => (later(patch, found) ? patch : found), '')
  return stats.filter(({ championId, role, partnerRole, patch }) => !later(newest, patch) || now - (loaded.get(`${championId} ${role} ${partnerRole}`) ?? 0) <= STALE)
}

/** What two champions win anyway, from the points of each. */
export const expectedRate = (a: number, b: number) => winRateAt(a + b)

export type LabelsOf = (championId: number) => ReadonlySet<string>

interface Input {
  records: PairRecord[]
  /** Points above or below 50% of a champion in its role. Null: nobody says. */
  strength(championId: number, role: Role): number | null
  lane: Lane
  labels: LabelsOf
}

/**
 * spec: "How a pair is worked out" — every pair is pulled to what pairs with its labels have, and its own games move it
 * away from there. A champion has several labels, so the average is that over every two of them (A-261). A pair with a
 * champion of unknown strength is left out: nobody can say what both win anyway.
 */
export function workOut({ records, strength, lane: [first, second], labels }: Input) {
  const usable = records.flatMap((record) => {
    const [a, b] = [strength(record.a, first), strength(record.b, second)]
    if (a === null || b === null || record.games <= 0) return []
    const expected = expectedRate(a, b)
    return [{ ...record, expected, seen: (100 * record.wins) / record.games - expected }]
  })
  const groups = new Map<string, { weights: number; sum: number; pairs: number }>()
  const keysOf = (a: number, b: number) => fightLabels(labels(a)).flatMap((one) => fightLabels(labels(b)).map((other) => `${one} ${other}`))
  for (const { a, b, games, seen } of usable) {
    const weight = games / (games + SYNERGY_HALF)
    for (const key of keysOf(a, b)) {
      const group = groups.get(key) ?? { weights: 0, sum: 0, pairs: 0 }
      groups.set(key, { weights: group.weights + weight, sum: group.sum + weight * seen, pairs: group.pairs + 1 })
    }
  }
  function byLabels(a: number, b: number): number {
    const averages = keysOf(a, b).map((key) => {
      const group = groups.get(key)
      return group && group.pairs >= LABEL_PAIRS ? group.sum / (group.weights + LABEL_PULL) : 0
    })
    return averages.length > 0 ? averages.reduce((sum, value) => sum + value, 0) / averages.length : 0
  }
  const list: Worked[] = usable.map((record) => {
    const average = byLabels(record.a, record.b)
    const share = record.games / (record.games + SYNERGY_HALF)
    const together = average + share * (record.seen - average)
    return { ...record, byLabels: average, share, together, chance: chanceOf(together, record.games) }
  })
  list.sort((x, y) => y.together - x.together || y.games - x.games)
  /** Whether pairs with these labels tell anything. */
  const labelled = (a: number, b: number) => keysOf(a, b).some((key) => (groups.get(key)?.pairs ?? 0) >= LABEL_PAIRS)
  return { list, byLabels, labelled }
}

/** The points of two champions of one team. Null: neither their own numbers nor their labels tell anything. */
export type PairPoints = (a: number, aRole: Role, b: number, bRole: Role) => { points: number; byLabels: boolean } | null

/** For the draft, where any two roles can meet. spec: SYN-010, SYN-010.S6 */
export function pairPointsOf({ stats, strength, labels }: { stats: SynergyStat[] } & Pick<Input, 'strength' | 'labels'>): PairPoints {
  const worked = new Map<Lane, ReturnType<typeof workOut> & { pairs: Map<string, number> }>()
  return (a, aRole, b, bRole) => {
    const lane = LANES.find(([x, y]) => (x === aRole && y === bRole) || (x === bRole && y === aRole))
    if (!lane) return null
    let found = worked.get(lane)
    if (!found) {
      const result = workOut({ records: pairRecords(stats, lane), lane, strength, labels })
      found = { ...result, pairs: new Map(result.list.map((each) => [`${each.a} ${each.b}`, each.together])) }
      worked.set(lane, found)
    }
    const [one, two] = lane[0] === aRole ? [a, b] : [b, a]
    const own = found.pairs.get(`${one} ${two}`)
    if (own !== undefined) return { points: own, byLabels: false }
    return found.labelled(one, two) ? { points: found.byLabels(one, two), byLabels: true } : null
  }
}

export interface LuckCheck {
  pairs: number
  /** How many times as far apart as luck alone would put them. */
  times: number
  /** False: nothing stands out. */
  real: boolean
}

/** spec: SYN-002.S5 — how far the pairs lie apart, against what luck alone would give each with its games. */
export function againstLuck(records: { games: number; seen: number }[]): LuckCheck | null {
  const games = records.reduce((sum, record) => sum + record.games, 0)
  if (records.length < 2 || games === 0) return null
  const mean = records.reduce((sum, record) => sum + record.games * record.seen, 0) / games
  const square = records.reduce((sum, record) => sum + (record.games * (record.seen - mean) ** 2) / LUCK, 0) / records.length
  return { pairs: records.length, times: Math.sqrt(square), real: square > 1 + 2 * Math.sqrt(2 / records.length) }
}

/* ---- Rules ---- */

/** spec: SYN-005 — "they have these labels, we want these". */
export interface AnswerRule {
  id: string
  they: string[]
  we: string[]
  /** `guides`: came with the app. */
  from: 'guides' | 'own'
}

/** As it is stored. `deleted`: of one that came with the app, it is gone until it is brought back. */
export interface StoredRule {
  id: string
  they: string[]
  we: string[]
  deleted: boolean
}

/** spec: SYN-005.S1 — the two on which the guides agree. */
export const BUILT_IN_RULES: readonly AnswerRule[] = [
  { id: 'engage-answers-range', they: ['afar'], we: ['fight'], from: 'guides' },
  { id: 'protect-answers-engage', they: ['fight'], we: ['protect'], from: 'guides' },
]
export const isBuiltInRule = (id: string) => BUILT_IN_RULES.some((rule) => rule.id === id)

export function rulesNow(stored: StoredRule[]): AnswerRule[] {
  const gone = new Set(stored.filter(({ deleted }) => deleted).map(({ id }) => id))
  const own = stored.filter(({ id, deleted }) => !deleted && !isBuiltInRule(id)).map(({ id, they, we }): AnswerRule => ({ id, they, we, from: 'own' }))
  return [...BUILT_IN_RULES.filter(({ id }) => !gone.has(id)), ...own]
}

/** spec: SYN-005.S3 — every label of a side has to be there, in one champion or in two. */
export function ruleMet({ they, we }: Pick<AnswerRule, 'they' | 'we'>, theirs: ReadonlySet<string>[], ours: ReadonlySet<string>[]): boolean {
  const has = (team: ReadonlySet<string>[], label: string) => team.some((labels) => labels.has(label))
  return they.every((label) => has(theirs, label)) && we.every((label) => has(ours, label))
}

/* ---- Answers to a pair ---- */

export interface Matchup {
  ours: number
  theirs: number
  /** In points, one decimal. Null: no public numbers. */
  points: number | null
}

export interface Answer {
  a: number
  b: number
  matchups: Matchup[]
  /** Half of the sum of the four. */
  answer: number
  together: number
  total: number
}

const round = (value: number) => Math.round(value * 10) / 10 + 0

/**
 * spec: SYN-004 — every part is rounded before it is added, so that the parts shown add up. `points`: what `ours` has
 * against `theirs`, both with the place in their pair, which tells the role.
 */
export function answerTo(
  [a, b]: readonly [number, number],
  theirs: readonly [number, number],
  together: number,
  points: (ours: number, ourPlace: 0 | 1, their: number, theirPlace: 0 | 1) => number | null,
): Answer {
  const places = [0, 1] as const
  const matchups = places.flatMap((mine) =>
    places.map((other) => {
      const ours = mine === 0 ? a : b
      const found = points(ours, mine, theirs[other], other)
      return { ours, theirs: theirs[other], points: found === null ? null : round(found) }
    }),
  )
  const answer = round(matchups.reduce((sum, matchup) => sum + (matchup.points ?? 0), 0) / 2)
  return { a, b, matchups, answer, together: round(together), total: round(answer + round(together)) }
}

/* ---- Our players together ---- */

export const DUO_QUEUES = ['all', 'solo', 'flex'] as const
export type DuoQueue = (typeof DUO_QUEUES)[number]
/** With fewer games a field has no colour. spec: SYN-008.S4 */
export const DUO_COLOURED = 10
/** So many games each needs without the other before the two together are compared with anything. spec: SYN-008.S2 */
export const DUO_ALONE = 10

export interface Tally {
  games: number
  wins: number
}
export interface Duo {
  /** Places in the list of players, the lower one first. */
  a: number
  b: number
  solo: Tally
  flex: Tally
  /** Of the chosen queue. */
  together: Tally
  /** What each of the two wins without the other. */
  alone: [Tally, Tally]
  /** In percent: the mean of both. Null: one of them has fewer than DUO_ALONE games without the other. */
  expected: number | null
  /** In percent: the true value probably lies between these. Null without a game. */
  range: [number, number] | null
  /** Above or below what both win anyway, or neither for sure. Null: nothing to compare with. */
  verdict: 'stands' | 'below' | 'luck' | null
}
export interface Group {
  players: number[]
  games: number
  wins: number
}

/** The range that holds in 95 of 100 cases (Wilson), in percent. */
export function rangeOf({ games, wins }: Tally): [number, number] {
  const z = 1.96
  const p = wins / games
  const d = 1 + (z * z) / games
  const middle = p + (z * z) / (2 * games)
  const span = z * Math.sqrt((p * (1 - p)) / games + (z * z) / (4 * games * games))
  return [(100 * (middle - span)) / d, (100 * (middle + span)) / d]
}

type Played = Pick<Game, 'matchId' | 'queue' | 'win'>

const recordOf = (games: Played[]): Tally => ({ games: games.length, wins: games.filter(({ win }) => win).length })

/**
 * spec: SYN-008 — ranked games of solo and flex. A game counts once for a player with several accounts, and a game of
 * two is one in which both were on the same side. `players`: the games of each, without remakes.
 */
export function duosOf(players: Played[][], queue: DuoQueue) {
  const ranked = players.map((games) => new Map(games.filter((game) => game.queue === 'solo' || game.queue === 'flex').map((game) => [game.matchId, game])))
  const chosen = (games: Played[]) => (queue === 'all' ? games : games.filter((game) => game.queue === queue))
  const each = ranked.map((games) => recordOf(chosen([...games.values()])))
  const duos: Duo[] = []
  for (let a = 0; a < players.length; a++) {
    for (let b = a + 1; b < players.length; b++) {
      const [one, other] = [ranked[a]!, ranked[b]!]
      const shared = [...one.values()].filter((game) => other.get(game.matchId)?.win === game.win)
      const of = (wanted: 'solo' | 'flex') => recordOf(shared.filter((game) => game.queue === wanted))
      const together = recordOf(chosen(shared))
      // In a game on opposite sides neither plays without the other.
      const alone = (mine: Map<string, Played>, theirs: Map<string, Played>) => recordOf(chosen([...mine.values()].filter((game) => !theirs.has(game.matchId))))
      const without: [Tally, Tally] = [alone(one, other), alone(other, one)]
      const expected = without.every(({ games }) => games >= DUO_ALONE) ? without.reduce((sum, { games, wins }) => sum + (50 * wins) / games, 0) : null
      const range = together.games > 0 ? rangeOf(together) : null
      const verdict = range === null || expected === null ? null : range[0] > expected ? 'stands' : range[1] < expected ? 'below' : 'luck'
      duos.push({ a, b, solo: of('solo'), flex: of('flex'), together, alone: without, expected, range, verdict })
    }
  }
  /** spec: SYN-008.S5 — three and more of us, each set of them on its own. */
  const matches = new Map<string, { players: number[]; win: boolean }[]>()
  ranked.forEach((games, player) => {
    for (const game of chosen([...games.values()])) {
      const sides = matches.get(game.matchId) ?? []
      matches.set(game.matchId, sides)
      const side = sides.find(({ win }) => win === game.win)
      if (side) side.players.push(player)
      else sides.push({ players: [player], win: game.win })
    }
  })
  const groups = new Map<string, Group>()
  for (const { players: together, win } of [...matches.values()].flat()) {
    if (together.length < 3) continue
    const group = groups.get(together.join()) ?? { players: together, games: 0, wins: 0 }
    groups.set(together.join(), { ...group, games: group.games + 1, wins: group.wins + Number(win) })
  }
  return { each, duos, groups: [...groups.values()].sort((a, b) => b.games - a.games || b.wins - a.wins) }
}

/* ---- What the pages show ---- */

/** How the public numbers stand. */
export interface SynergyNumbers {
  /** Champions of us whose pairs are not all there yet. */
  toCome: number
  loading: boolean
  /** The oldest and the newest of the patches behind what is shown. Null: nothing is shown. */
  patch: string | null
  newest: string | null
  /** There is a team of one's own, and there is at least an account or a team. */
  team: boolean
  entered: boolean
  /** The source failed at its last request. */
  failing: boolean
  /** Without a team and without a pool there is nobody to load for. */
  wanted: number
}

export interface PairRow {
  a: Champion
  b: Champion
  labels: [string[], string[]]
  together: number
  games: number
  sure: Sureness
}
export interface AnswerRow extends Omit<Answer, 'a' | 'b' | 'matchups'> {
  a: Champion
  b: Champion
  matchups: { ours: Champion; theirs: Champion; points: number | null }[]
  /** So many of the four matchups have public numbers. */
  known: number
  /** Nothing is loaded about these two together: what their labels say counts alone. */
  unknownPair: boolean
  rules: AnswerRule[]
}
export interface PairPlayer {
  name: string
  games: number
  wins: number
  /** The player of the app is bad at it. spec: POOL-012.S6 */
  held?: Held
}
export interface ChosenPair extends PairRow {
  expected: number
  won: number
  seen: number
  byLabels: number
  /** In percent. */
  share: number
  chance: number
  answers: AnswerRow[]
  /** For the answers: ours were asked for, and each has a champion the player of the app is bad at. So none is shown. spec: POOL-012.S7 */
  onlyBad: boolean
  /** For each of the two: those of us in its role and what they did with it. */
  players: [PairPlayer[], PairPlayer[]]
}

export interface PairsQuery {
  lane: LaneId
  /** Only pairs with this champion. */
  champion: number | null
  ours: boolean
  worst: boolean
  count: number
  chosen: [number, number] | null
}
export interface PairsPage {
  rows: PairRow[]
  total: number
  /** Ours were asked for, and each has a champion the player of the app is bad at. So none is shown. spec: POOL-012.S7 */
  onlyBad: boolean
  /** Every champion that stands in a pair of these roles, by name. */
  champions: Champion[]
  luck: LuckCheck | null
  chosen: ChosenPair | null
  numbers: SynergyNumbers
}

export interface AnswersQuery {
  lane: LaneId
  theirs: [number, number] | null
  ours: boolean
  count: number
}
export interface AnswersPage {
  /** Where the matchups are from. spec: SYN-004.S7 */
  public: PublicState
  /** Null: nothing is known about any champion. */
  theirs: { a: Champion; b: Champion; labels: [string[], string[]]; together: number | null } | null
  choices: [Champion[], Champion[]]
  rows: AnswerRow[]
  total: number
  /** Ours were asked for, and each has a champion the player of the app is bad at. So none is shown. spec: POOL-012.S7 */
  onlyBad: boolean
  numbers: SynergyNumbers
}

export interface RulesPage {
  rules: AnswerRule[]
  /** So many that came with the app were removed. */
  removed: number
  checks: { check: TeamCheck; on: boolean }[]
}

export interface DuosPage {
  /** Match histories of ours are still coming in. spec: SYN-008.S7 */
  loading: boolean
  players: { id: string; name: string; games: number; wins: number }[]
  duos: Duo[]
  groups: Group[]
}
