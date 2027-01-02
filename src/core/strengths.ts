// How a player compares with the direct lane opponents of the same games. spec: STAT-039 to STAT-044, SCOUT-050
import { MINUTE_15, type Kill, type QueueName, type Role } from './match'
import type { Statement } from './statements'
import type { Champion, Empty } from './types'

export const STRENGTH_GROUPS = ['lane', 'later', 'objectives', 'vision', 'fights'] as const
export type StrengthGroup = (typeof STRENGTH_GROUPS)[number]

/** What Riot's answer says of one player in one game, as it stands there. Null: it does not say it, which is never the same as 0. */
export interface Measured {
  /** 1 with Riot's own mark for a lane that was clearly won, in gold and experience, and 0 without it. */
  laneWon: number | null
  earlyTakedowns: number | null
  /** Minions and monsters in the first 10 minutes. */
  cs10: number | null
  soloKills: number | null
  /** Minions and monsters in the whole game. */
  cs: number | null
  vision: number | null
  controlWards: number | null
  wardsCleared: number | null
  deaths: number | null
  /** The share of the kills of the team, from 0 to 1. */
  killShare: number | null
  /** Takedowns. `voidMonsters` are grubs, heralds and Barons together, as Riot counts them. */
  dragons: number | null
  voidMonsters: number | null
  barons: number | null
  /** What the own team took. The early ones are grubs and heralds. */
  teamDragons: number | null
  teamEarly: number | null
  teamBarons: number | null
  wardsPlaced: number | null
}
type OfObjectives = 'dragons' | 'voidMonsters' | 'barons' | 'teamDragons' | 'teamEarly' | 'teamBarons'
/** Those of the objectives make one measure, and of `cs` only what comes after 10 minutes is compared. */
export type StrengthMeasure = Exclude<keyof Measured, 'cs' | OfObjectives> | 'csLater' | 'objectives'

type ByRole = Record<Role, number | null>
const byRole = (TOP: number | null, JUNGLE: number | null, MIDDLE: number | null, BOTTOM: number | null, UTILITY: number | null): ByRole => ({ TOP, JUNGLE, MIDDLE, BOTTOM, UTILITY })

interface Definition {
  group: StrengthGroup
  /** Win rate points that go with one usual spread of a single game, with the gold of the other four lanes held fixed. */
  points: number
  /** The usual spread of the difference in a single game. Null: it says nothing in this role. spec: STAT-040.S2 */
  spread: ByRole
  /** What is compared, in the unit of `spread`. */
  compared(player: Measured, minutes: number, role: Role): number | null
  /** What is shown, when that is another unit. */
  shown?(player: Measured): number | null
  /** Of how many `shown` is a share. Then it is shown of all games together and not as the average of their shares. */
  outOf?(player: Measured): number
  digits: number
  /** In percent. */
  percent?: true
  /** More of it held in the other games too seldom to be a strength. spec: STAT-040.S11 */
  behindOnly?: true
  /** Fewer is better. spec: STAT-040.S7 */
  lower?: true
  /** What is usual in the role, for a number that the one of the opponent says nothing about. */
  usual?: ByRole
  /** From so many games on it is judged, if the number of all the others is not enough. spec: STAT-040.S3 */
  games?: number
}

const scaled = (value: number | null, by: number) => (value === null ? null : value * by)
/** Long games have more of everything, so these are compared for each 10 minutes. */
const in10 = (value: number | null, minutes: number) => scaled(value, 10 / minutes)
/** A game that ends right after minute 10 says nothing about the minions after it. */
const LATER_FROM = 15

/**
 * What share of each kind a player in the role usually has a part in, of those that the own team takes. It is much the same in
 * won and in lost games. None for top, where too few games are stored, nor for the jungle, which is always there.
 * spec: STAT-047.S1, STAT-047.S2
 */
export const USUAL_PART: Partial<Record<Role, Record<'dragons' | 'early' | 'barons', number>>> = {
  MIDDLE: { dragons: 0.299, early: 0.136, barons: 0.575 },
  BOTTOM: { dragons: 0.46, early: 0.054, barons: 0.842 },
  UTILITY: { dragons: 0.514, early: 0.167, barons: 0.747 },
}
/** The objectives of the own team, and in how many of them the player had a part. Null: Riot's answer does not say it all. */
function partIn({ dragons, voidMonsters, barons, teamDragons, teamEarly, teamBarons }: Measured) {
  if (dragons === null || voidMonsters === null || barons === null || teamDragons === null || teamEarly === null || teamBarons === null) return null
  // Of one camp of grubs Riot counts more takedowns than the team has kills.
  const taken = { dragons: Math.min(teamDragons, dragons), early: Math.min(teamEarly, Math.max(0, voidMonsters - barons)), barons: Math.min(teamBarons, barons) }
  return { team: { dragons: teamDragons, early: teamEarly, barons: teamBarons }, taken, all: teamDragons + teamEarly + teamBarons, mine: taken.dragons + taken.early + taken.barons }
}

/**
 * The twelve measures with their fixed numbers. They come from `notes/2026-12-31-strengths.md`, and `objectives` and
 * `wardsPlaced` from `notes/2027-01-02-strengths-in-words.md`: worked out from about 20,000 pairs of lane opponents in about
 * 4,000 stored matches, at the end of season 16. spec: STAT-040.S1, STAT-040.S2
 */
export const STRENGTHS: Record<StrengthMeasure, Definition> = {
  laneWon: {
    ...{ group: 'lane', points: 11.5, digits: 0, percent: true },
    spread: byRole(0.6, 0.44, 0.48, 0.49, 0.41),
    compared: ({ laneWon }) => laneWon,
    shown: ({ laneWon }) => scaled(laneWon, 100),
  },
  earlyTakedowns: {
    ...{ group: 'lane', points: 11.3, digits: 1 },
    spread: byRole(3.33, 4.32, 4.04, 4.75, 4.91),
    compared: ({ earlyTakedowns }) => earlyTakedowns,
  },
  cs10: {
    ...{ group: 'lane', points: 12.1, digits: 1 },
    spread: byRole(20.18, 13.79, 16.56, 16.96, null),
    compared: ({ cs10 }) => cs10,
  },
  soloKills: {
    ...{ group: 'lane', points: 10, digits: 1 },
    // From 20 games only 68% of the statements were confirmed, from 40 it was 81%.
    games: 40,
    spread: byRole(2.32, null, 2.18, 1.27, null),
    compared: ({ soloKills }) => soloKills,
    usual: byRole(2.42, 1.35, 2.14, 0.89, 0.29),
  },
  csLater: {
    ...{ group: 'later', points: 21, digits: 1 },
    spread: byRole(2.13, 2.6, 2.04, 2.02, null),
    compared: ({ cs, cs10 }, minutes) => (cs === null || cs10 === null || minutes < LATER_FROM ? null : (cs - cs10) / (minutes - 10)),
  },
  objectives: {
    ...{ group: 'objectives', points: 4.1, digits: 0, percent: true },
    spread: byRole(null, null, 0.369, 0.344, 0.405),
    // By kind, because winners take more Barons, where nearly everybody is. spec: STAT-047.S1
    compared(player, _minutes, role) {
      const [part, usual] = [partIn(player), USUAL_PART[role]]
      if (!part || !usual || part.all === 0) return null
      return (['dragons', 'early', 'barons'] as const).reduce((sum, kind) => sum + part.taken[kind] - usual[kind] * part.team[kind], 0) / part.all
    },
    shown: (player) => scaled(partIn(player)!.mine / partIn(player)!.all, 100),
    outOf: (player) => partIn(player)!.all,
  },
  vision: {
    ...{ group: 'vision', points: 6.3, digits: 2 },
    spread: byRole(0.32, 0.42, 0.34, 0.32, 0.69),
    compared: ({ vision }, minutes) => scaled(vision, 1 / minutes),
  },
  wardsPlaced: {
    ...{ group: 'vision', points: 4.3, digits: 1, behindOnly: true },
    spread: byRole(1.2, 1.91, 1.53, 1.19, 3.22),
    compared: ({ wardsPlaced }, minutes) => in10(wardsPlaced, minutes),
    shown: ({ wardsPlaced }) => wardsPlaced,
  },
  controlWards: {
    ...{ group: 'vision', points: 2.3, digits: 1 },
    spread: byRole(0.43, 0.83, 0.58, 0.45, 1.33),
    compared: ({ controlWards }, minutes) => in10(controlWards, minutes),
    shown: ({ controlWards }) => controlWards,
  },
  wardsCleared: {
    ...{ group: 'vision', points: 3.5, digits: 1 },
    spread: byRole(1.62, 1.27, 0.8, 0.95, 1.57),
    compared: ({ wardsCleared }, minutes) => in10(wardsCleared, minutes),
    shown: ({ wardsCleared }) => wardsCleared,
  },
  deaths: {
    ...{ group: 'fights', points: 36, digits: 1, lower: true },
    spread: byRole(1.54, 1.59, 1.51, 1.54, 1.57),
    compared: ({ deaths }, minutes) => in10(deaths, minutes),
    shown: ({ deaths }) => deaths,
  },
  killShare: {
    ...{ group: 'fights', points: 15, digits: 0, percent: true },
    spread: byRole(21.28, 20.62, 21.01, 22.73, 20.75),
    compared: ({ killShare }) => scaled(killShare, 100),
  },
}
export const STRENGTH_MEASURES = Object.keys(STRENGTHS) as StrengthMeasure[]

/**
 * When something is a strength or a weakness, in a role and on one champion. Of the statements from 20 games in a role 87% were
 * confirmed by the other games of the same player, and 5.3% had the other sign; from 40 games it was 88% and 3.4%. On one champion
 * it was 96% and 2.3% (`notes/2026-12-31-strengths.md`). spec: STAT-040.S3, STAT-043
 */
export const STRENGTH_RULE = {
  /** Of a role, of a champion, and of every measure without a number of its own: see `gamesFor`. */
  games: 20,
  /** In usual spreads of a single game. */
  distance: 0.15,
  /** So many times as large as its own uncertainty. It is also how far the likely range goes to both sides. */
  errors: 2.5,
  /** In usual spreads, when won and lost games count the same. */
  level: 0.1,
  /** Won games and lost games, so that there is something to weigh against each other. As in the test. */
  each: 5,
}
/** From so many games on a measure is judged. spec: STAT-040.S3, STAT-040.S5 */
export const gamesFor = (measure: StrengthMeasure) => STRENGTHS[measure].games ?? STRENGTH_RULE.games
/** A loser also dies more and farms less, so of the points of a measure at most so many count. A judgement. spec: STAT-041.S1 */
export const MOST_POINTS = 15
/** spec: STAT-041 */
const FIRST = 3
/** The last games against all before. Twice the uncertainty: 19 of 20 players who did not change get no word. spec: STAT-040.S8 */
export const LATELY = { games: 30, errors: 2 }

export type StrengthVerdict = 'strength' | 'weakness' | 'even' | 'few'

/** spec: STAT-040.S8 — what was last, against the games before it. Both like `gap`. */
export interface StrengthChange {
  word: 'better' | 'worse' | 'none'
  last: number
  before: number
}

/** spec: STAT-040.S6 */
export interface StrengthRow {
  measure: StrengthMeasure
  /** In how many games it is known of both. */
  games: number
  /** The averages over these games. Null without a game. */
  mine: number | null
  theirs: number | null
  /** `usual`: an opponent has no such number to compare with, and `theirs` is what is usual in the role. */
  against: 'opponents' | 'usual'
  /** Between the two numbers as they are shown. More is always better, also with deaths. */
  gap: number | null
  /** In usual spreads of a single game, and where it most likely lies. */
  distance: number | null
  range: [from: number, to: number] | null
  /** Win rate points, below 0 when behind. Null with few games. */
  worth: number | null
  verdict: StrengthVerdict
  /** Only of a weakness, and with enough games before the last ones. */
  change: StrengthChange | null
}

/** One game with its lane opponent. */
export interface LaneGame {
  win: boolean
  seconds: number
  champion: Champion
  opponent: Champion
  /** Difference at 15 minutes. */
  gold: number | null
  mine: Measured
  theirs: Measured
}

export function rounded(value: number, digits: number): number {
  const factor = 10 ** digits
  // Half goes away from zero, so that a lead and the same deficit look the same. Without the sum there would be a -0.
  return (Math.sign(value) * Math.round(Math.abs(value) * factor + 1e-9)) / factor + 0
}
export const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length
function groupsOf<T>(items: T[], key: (item: T) => number): T[][] {
  const groups = new Map<number, T[]>()
  for (const item of items) {
    const same = groups.get(key(item))
    if (same) same.push(item)
    else groups.set(key(item), [item])
  }
  return [...groups.values()]
}
/** Numbers that are equal on paper may differ in the last place here. */
const reaches = (value: number, least: number) => value >= least - 1e-9

/** How far one game was from the middle, and whether it was won. More is better. */
export interface Distance {
  distance: number
  win: boolean
}

/** `enough`: with fewer games there is no verdict. `errors`: so many times its own uncertainty. spec: STAT-040.S3 to STAT-040.S5 */
export function judge(games: Distance[], enough: number, errors = STRENGTH_RULE.errors) {
  const distances = games.map(({ distance }) => distance)
  const distance = average(distances)
  /** Of a single game. With one game nobody knows it. */
  const spread = games.length < 2 ? null : Math.sqrt(distances.reduce((sum, each) => sum + (each - distance) ** 2, 0) / (games.length - 1))
  const error = spread === null ? null : spread / Math.sqrt(games.length)
  const sides = [true, false].map((win) => games.filter((game) => game.win === win).map((game) => game.distance))
  const level = sides.every(({ length }) => length >= STRENGTH_RULE.each) ? average(sides.map(average)) : 0
  const side = Math.sign(distance)
  const holds =
    error !== null &&
    reaches(Math.abs(distance), STRENGTH_RULE.distance) &&
    reaches(Math.abs(distance), errors * error) &&
    reaches(level * side, STRENGTH_RULE.level)
  const verdict: StrengthVerdict = games.length < enough ? 'few' : !holds ? 'even' : side > 0 ? 'strength' : 'weakness'
  return { distance, spread, error, verdict }
}

/** spec: STAT-040.S2 */
export const isCompared = (measure: StrengthMeasure, role: Role) => STRENGTHS[measure].spread[role] !== null
export const pointsOf = (measure: StrengthMeasure) => Math.min(STRENGTHS[measure].points, MOST_POINTS)

/** One game with a measure known of both, with the numbers as they are shown. */
export interface MeasuredGame extends Distance {
  mine: number
  theirs: number
  /** How much each of the two numbers counts in the average. */
  weights: { mine: number; theirs: number }
}
/** The number that is shown over these games. */
export const shownOver = (games: MeasuredGame[], whose: 'mine' | 'theirs') =>
  games.reduce((sum, game) => sum + game[whose] * game.weights[whose], 0) / games.reduce((sum, { weights }) => sum + weights[whose], 0)
/** The games in which the measure is known of both, in their order. Only for a role in which it says something. */
export function measured(measure: StrengthMeasure, role: Role, games: LaneGame[]): MeasuredGame[] {
  const { spread, compared, shown, outOf = () => 1, lower, usual } = STRENGTHS[measure]
  const better = lower ? -1 : 1
  return games.flatMap(({ win, seconds, mine, theirs }) => {
    const minutes = seconds / 60
    const [own, other] = [compared(mine, minutes, role), usual ? usual[role] : compared(theirs, minutes, role)]
    if (own === null || other === null) return []
    const numbers = { mine: shown ? shown(mine)! : own, theirs: shown && !usual ? shown(theirs)! : other }
    return [{ win, distance: (better * (own - other)) / spread[role]!, ...numbers, weights: { mine: outOf(mine), theirs: outOf(theirs) } }]
  })
}

function rowOf(measure: StrengthMeasure, role: Role, games: LaneGame[]): StrengthRow {
  const { digits, lower, usual, behindOnly } = STRENGTHS[measure]
  const better = lower ? -1 : 1
  const known = measured(measure, role, games)
  const row = { measure, games: known.length, against: usual ? ('usual' as const) : ('opponents' as const) }
  if (known.length === 0) return { ...row, mine: null, theirs: null, gap: null, distance: null, range: null, worth: null, verdict: 'few', change: null }

  const numbersOf = (some: typeof known) => {
    const [mine, theirs] = [rounded(shownOver(some, 'mine'), digits), rounded(shownOver(some, 'theirs'), digits)]
    // From the rounded values, so that it matches what the player can calculate from the screen.
    return { mine, theirs, gap: rounded(better * (mine - theirs), digits) }
  }
  const { distance, spread: own, error, verdict: judged } = judge(known, gamesFor(measure))
  const verdict = judged === 'strength' && behindOnly ? 'even' : judged
  const likely = error === null ? null : STRENGTH_RULE.errors * error

  /** spec: STAT-040.S8 */
  function changed(): StrengthChange | null {
    const [last, before] = [known.slice(0, LATELY.games), known.slice(LATELY.games)]
    if (verdict !== 'weakness' || before.length < LATELY.games) return null
    const step = average(last.map((game) => game.distance)) - average(before.map((game) => game.distance))
    const clear = Math.abs(step) > LATELY.errors * own! * Math.sqrt(1 / last.length + 1 / before.length)
    return { word: !clear ? 'none' : step > 0 ? 'better' : 'worse', last: numbersOf(last).gap, before: numbersOf(before).gap }
  }
  return {
    ...row,
    ...numbersOf(known),
    distance,
    range: likely === null ? null : [distance - likely, distance + likely],
    worth: verdict === 'few' ? null : rounded(distance * pointsOf(measure), 1),
    verdict,
    change: changed(),
  }
}

/** The measures that say something in this role, over its games, the newest first. spec: STAT-040 */
export const compareWithOpponents = (games: LaneGame[], role: Role): StrengthRow[] =>
  STRENGTH_MEASURES.filter((measure) => isCompared(measure, role)).map((measure) => rowOf(measure, role, games))

/** spec: STAT-041 */
export type WorkOnFirst =
  /** At most three, the one worth most first. */
  | { kind: 'weaknesses'; measures: StrengthMeasure[] }
  /** Within luck. Null when even that is a strength. */
  | { kind: 'none'; lowest: StrengthMeasure | null }
  /** What has enough games: this role over all stored games, and another role in this period. */
  | { kind: 'few'; missing: number; all: number | null; role: RoleGames | null }

export interface RoleGames {
  role: Role
  games: number
}

const weaknessesOf = (rows: StrengthRow[]) => byWorth(rows.filter(({ verdict }) => verdict === 'weakness'))
/** From the unrounded values, the worst first. spec: STAT-041.S1 */
const byWorth = (rows: StrengthRow[]) => rows.toSorted((a, b) => a.distance! * pointsOf(a.measure) - b.distance! * pointsOf(b.measure))

/** When these two are low, it was too often the other way round in the other games. spec: STAT-046.S3, STAT-046.S15 */
export const TURNS_TOO_OFTEN: readonly StrengthMeasure[] = ['soloKills', 'killShare']
/**
 * The measure that is furthest behind for its usual swing, of those in the table as a weakness if there are any. In the other
 * games it was in the lower half again in 93%. Null when even that is a strength. spec: STAT-041.S3, STAT-046.S15
 */
export function lowestOf(rows: StrengthRow[], games: number): StrengthRow | null {
  const contradicts = ({ verdict, gap, distance }: StrengthRow) => verdict === 'weakness' && gap! * distance! <= 0
  const isAhead = ({ measure, distance }: StrengthRow) => STRENGTHS[measure].behindOnly && distance! > 0
  const known = rows.filter((row) => row.games >= games && !TURNS_TOO_OFTEN.includes(row.measure) && !contradicts(row) && !isAhead(row))
  const behind = known.filter(({ verdict }) => verdict === 'weakness')
  const [lowest] = (behind.length > 0 ? behind : known).toSorted((a, b) => a.distance! - b.distance!)
  return lowest && lowest.verdict !== 'strength' ? lowest : null
}

/** `all`: the games in this role over all stored ones, or null when the period has them all. `roles`: those of the period. */
export function workOnFirst(rows: StrengthRow[], games: number, { role, all, roles }: { role: Role; all: number | null; roles: RoleGames[] }): WorkOnFirst {
  const enough = ({ games }: { games: number }) => games >= STRENGTH_RULE.games
  if (!enough({ games })) {
    // spec: STAT-041.S4
    const other = roles.filter((each) => each.role !== role && enough(each)).toSorted((a, b) => b.games - a.games)[0]
    return { kind: 'few', missing: STRENGTH_RULE.games - games, all: all !== null && enough({ games: all }) ? all : null, role: other ?? null }
  }
  const weaknesses = weaknessesOf(rows)
  if (weaknesses.length > 0) return { kind: 'weaknesses', measures: weaknesses.slice(0, FIRST).map(({ measure }) => measure) }
  return { kind: 'none', lowest: lowestOf(rows, STRENGTH_RULE.games)?.measure ?? null }
}

/** spec: STAT-042 — judgements, as shown in the mockup. */
export const AGAINST = {
  /** An opponent counts from so many games on. */
  games: 5,
  /** Each one is pulled to the average of the player as if there were so many average games more. */
  pull: 10,
  /** So much gold at 15 minutes weighs as much as one win rate point. */
  gold: 60,
  worst: 6,
  best: 3,
}

/** One lane opponent. `points` and `gold` are pulled to the average of the player. spec: STAT-042.S2 */
export interface MetOpponent {
  champion: Champion
  wins: number
  losses: number
  /** Win rate points away from the own win rate. */
  points: number
  /** Difference at 15 minutes. Null when no game has it. */
  gold: number | null
}
export interface MetOpponents {
  /** The own win rate over all games of the page. */
  winRate: number | null
  /** How many opponents were met often enough. spec: STAT-042.S4 */
  met: number
  worst: MetOpponent[]
  best: MetOpponent[]
}

/** spec: STAT-042.S1 */
export function opponentsMet(games: LaneGame[]): MetOpponents {
  if (games.length === 0) return { winRate: null, met: 0, worst: [], best: [] }
  const goldOf = (some: LaneGame[]) => some.flatMap(({ gold }) => gold ?? [])
  const winsOf = (some: LaneGame[]) => some.filter(({ win }) => win).length
  const winRate = winsOf(games) / games.length
  const lead = goldOf(games).length > 0 ? average(goldOf(games)) : 0
  const pulled = (sum: number, n: number, middle: number) => (sum + AGAINST.pull * middle) / (n + AGAINST.pull)

  const met = groupsOf(games, ({ opponent }) => opponent.id)
    .filter(({ length }) => length >= AGAINST.games)
    .map((some) => {
      const [wins, known] = [winsOf(some), goldOf(some)]
      const points = 100 * (pulled(wins, some.length, winRate) - winRate)
      const gold = known.length > 0 ? pulled(known.reduce((sum, each) => sum + each, 0), known.length, lead) : null
      const order = points + (gold === null ? 0 : (gold - lead) / AGAINST.gold)
      const row = { champion: some[0]!.opponent, wins, losses: some.length - wins, points: rounded(points, 0), gold: gold === null ? null : rounded(gold, 0) }
      return { order, row }
    })
    .sort((a, b) => a.order - b.order)
  // Who is below the average in one of the two and above it in the other is in no list.
  const worst = met.filter(({ order, row }) => order < 0 && row.points < 0).slice(0, AGAINST.worst)
  const best = met.filter(({ order, row }) => order > 0 && row.points > 0).toReversed().slice(0, AGAINST.best)
  return { winRate: rounded(100 * winRate, 1), met: met.length, worst: worst.map(({ row }) => row), best: best.map(({ row }) => row) }
}

/** spec: STAT-043 */
export interface ComparedChampion {
  champion: Champion
  games: number
  /** In the order of those of the role. With fewer games than a measure needs, it says "few". spec: STAT-043.S2 */
  measures: StrengthRow[]
}
/** Every champion played in the role, the most played first. */
export const championsCompared = (games: LaneGame[], role: Role): ComparedChampion[] =>
  groupsOf(games, ({ champion }) => champion.id)
    .sort((a, b) => b.length - a.length)
    .map((some) => ({ champion: some[0]!.champion, games: some.length, measures: compareWithOpponents(some, role) }))

/** Whether a strength or a weakness is there on each champion, or comes from a few of them. Only of those with enough games. */
export interface AcrossChampions {
  /** `none`: no champion has enough games. `even`: there is nothing to look for. */
  kind: 'none' | 'even' | 'known'
  /** Clear on these, gone on those, and nobody can say for the others. */
  on: Champion[]
  notOn: Champion[]
  open: Champion[]
}

/** `total`: the measure over all champions. spec: STAT-043 */
export function acrossChampions(total: StrengthRow, champions: ComparedChampion[]): AcrossChampions {
  const found: AcrossChampions = { kind: 'known', on: [], notOn: [], open: [] }
  const rows = champions.flatMap(({ champion, measures }) => {
    const row = measures.find(({ measure }) => measure === total.measure)
    return row && row.verdict !== 'few' ? [{ champion, row }] : []
  })
  if (rows.length === 0) return { ...found, kind: 'none' }
  if (total.verdict !== 'strength' && total.verdict !== 'weakness') return { ...found, kind: 'even' }
  for (const { champion, row } of rows) {
    const same = row.distance! * Math.sign(total.distance!)
    found[row.verdict === total.verdict ? 'on' : same < STRENGTH_RULE.distance ? 'notOn' : 'open'].push(champion)
  }
  return found
}

export const DEATH_KINDS = ['ganked', 'solo'] as const
export type DeathKind = (typeof DEATH_KINDS)[number]

/** A death before 15:00 that says something about the lane. spec: STAT-044.S1 */
export interface EarlyDeath {
  /** Riot's number of the player who died. */
  number: number
  kind: DeathKind
  /** Milliseconds since the start of the match. */
  at: number
  /** On Riot's map, from the bottom left. */
  x: number
  y: number
}

/** Riot's map of Summoner's Rift, in the unit of its places. */
const MAP = { x: 14_870, y: 14_980 }
const BLUE = 100

/** Null when a side has no jungler, or Riot names two: then nobody can say who ganked. spec: STAT-044.S1, STAT-044.S2 */
export function earlyDeaths(kills: Kill[], players: { number: number; side: number; role: Role | null }[]): EarlyDeath[] | null {
  const junglers = players.filter(({ role }) => role === 'JUNGLE')
  if (junglers.length !== 2 || junglers[0]!.side === junglers[1]!.side) return null
  const byNumber = new Map(players.map((player) => [player.number, player]))
  return kills.flatMap(({ at, x, y, killer, victim, helpers }) => {
    const dead = byNumber.get(victim)
    if (!dead || at >= MINUTE_15 * 1_000) return []
    const enemy = junglers.find(({ side }) => side !== dead.side)!.number
    const alone = killer !== null && helpers.length === 0
    const ganked = dead.role !== 'JUNGLE' && (killer === enemy || helpers.includes(enemy))
    if (!ganked && !alone) return []
    return [{ number: victim, kind: ganked ? ('ganked' as const) : ('solo' as const), at, x, y }]
  })
}

/** A game with known kills: the early deaths of the player and of the lane opponent. */
export interface DeathGame {
  win: boolean
  side: number
  mine: EarlyDeath[]
  theirs: EarlyDeath[]
}

/** spec: STAT-044.S3, STAT-044.S4 */
export interface DeathRow {
  kind: DeathKind
  /** Of the player, in all these games. */
  deaths: number
  /** In one game. */
  mine: number
  theirs: number
  /** What the player has of it, against the opponents. */
  verdict: 'more' | 'fewer' | 'even' | 'few'
  /** Deaths in each minute from 1 to 14. */
  minutes: number[]
  /** In percent of the deaths. Null without one. The others are in the own half. */
  enemyHalf: number | null
}

/** From 0 to 1, with the own base at the bottom left for both sides, and top lane on top. */
export interface DeathPlace {
  kind: DeathKind
  x: number
  y: number
}

/** So many of the newest games are on the map. spec: STAT-044.S3 */
const ON_MAP = 100
const MINUTES = 14

/** The red side is turned over the line of the river, so that each lane stays where it is. */
function placeOf({ x, y }: EarlyDeath, side: number): { x: number; y: number } {
  const inside = (value: number) => Math.min(1, Math.max(0, value))
  const [right, up] = [inside(x / MAP.x), inside(y / MAP.y)]
  const [ownX, ownY] = side === BLUE ? [right, up] : [1 - up, 1 - right]
  return { x: rounded(ownX, 3), y: rounded(ownY, 3) }
}

/** A jungler is not ganked. spec: STAT-044.S2 */
const kindsOf = (role: Role) => DEATH_KINDS.filter((kind) => kind !== 'ganked' || role !== 'JUNGLE')

/** spec: STAT-044.S3 */
export interface DeathsCompared {
  /** Empty without a game. */
  kinds: DeathRow[]
  /** Of the newest games, and how many these are. */
  places: DeathPlace[]
  placesOf: number
}

/** The newest first. spec: STAT-044.S3, STAT-044.S4 */
export function deathsCompared(games: DeathGame[], role: Role): DeathsCompared {
  if (games.length === 0) return { kinds: [], places: [], placesOf: 0 }
  const kinds = kindsOf(role).map((kind): DeathRow => {
    const of = (deaths: EarlyDeath[]) => deaths.filter((death) => death.kind === kind)
    const mine = games.flatMap(({ mine, side }) => of(mine).map((death) => ({ ...death, side })))
    const counts = games.map((game) => ({ win: game.win, mine: of(game.mine).length, theirs: of(game.theirs).length }))
    const minutes = Array<number>(MINUTES).fill(0)
    for (const { at } of mine) minutes[Math.max(1, Math.floor(at / 60_000)) - 1]!++
    const far = mine.filter((death) => {
      const { x, y } = placeOf(death, death.side)
      return x + y > 1
    })
    return {
      kind,
      deaths: mine.length,
      mine: rounded(average(counts.map((game) => game.mine)), 2),
      theirs: rounded(average(counts.map((game) => game.theirs)), 2),
      verdict: wordFor(counts.map((game) => ({ win: game.win, distance: game.theirs - game.mine }))),
      minutes,
      enemyHalf: mine.length > 0 ? rounded((100 * far.length) / mine.length, 0) : null,
    }
  })
  const shown = games.slice(0, ON_MAP)
  const places = shown.flatMap(({ mine, side }) => mine.map((death) => ({ kind: death.kind, ...placeOf(death, side) })))
  return { kinds, places, placesOf: shown.length }
}

/** So many minutes in a row are named. */
const STRETCH = 3
/**
 * The minutes in which most of these deaths are, both of them included: of several with equally many the ones around the
 * minute with the most. Null without a death. spec: STAT-044.S3
 */
export function busiest(minutes: number[]): [from: number, to: number] | null {
  const sums = minutes.slice(0, minutes.length - STRETCH + 1).map((_, i) => minutes.slice(i, i + STRETCH).reduce((sum, each) => sum + each, 0))
  const most = Math.max(...sums)
  if (most <= 0) return null
  const middle = (i: number) => minutes[i + (STRETCH - 1) / 2]!
  const best = sums.reduce((found, sum, i) => (sum === most && (found === -1 || middle(i) > middle(found)) ? i : found), -1)
  return [best + 1, best + STRETCH]
}

/** Nobody has measured how sure a word about these deaths is with fewer games. spec: STAT-044.S4 */
export const ENOUGH_FOR_DEATHS = 40
/** Nobody has measured how far these usually spread either, so it is measured with the own games. spec: STAT-044.S4 */
function wordFor(differences: Distance[]): DeathRow['verdict'] {
  const spread = judge(differences, ENOUGH_FOR_DEATHS).spread || 1
  const { verdict } = judge(differences.map(({ distance, win }) => ({ distance: distance / spread, win })), ENOUGH_FOR_DEATHS)
  return verdict === 'weakness' ? 'more' : verdict === 'strength' ? 'fewer' : verdict
}

/** One of the five roles of a team. spec: SCOUT-050.S1 */
export interface TeamStrengthRow {
  role: Role
  /** Null when nobody plays the role. */
  player: { id: string; name: string } | null
  /** In this role. */
  games: number
  /** Until the rule can say something. 0 with enough games. spec: SCOUT-050.S3 */
  missing: number
  /** The stored games that are still to go through, and are in none of the numbers. */
  waiting: number
  /** All of them in their order. Null: not measured in this role. spec: SCOUT-050.S4 */
  measures: (StrengthRow | null)[]
  /** What to work on first. Null when nothing stands out, or with too few games. */
  first: StrengthMeasure | null
}

export function teamRowOf(role: Role, player: TeamStrengthRow['player'], games: LaneGame[], waiting = 0): TeamStrengthRow {
  const rows = new Map(compareWithOpponents(games, role).map((row) => [row.measure, row]))
  return {
    role,
    player,
    games: games.length,
    missing: Math.max(0, STRENGTH_RULE.games - games.length),
    waiting,
    measures: STRENGTH_MEASURES.map((measure) => rows.get(measure) ?? null),
    first: weaknessesOf([...rows.values()])[0]?.measure ?? null,
  }
}

/** What more than one player is behind in: first what most of them are, then what is worth most. spec: SCOUT-050.S2 */
export function sharedWeaknesses(rows: TeamStrengthRow[]): { measure: StrengthMeasure; players: string[] }[] {
  return STRENGTH_MEASURES.map((measure) => ({
    measure,
    players: rows.flatMap(({ player, measures }) => (player && measures.some((row) => row?.measure === measure && row.verdict === 'weakness') ? [player.id] : [])),
  }))
    .filter(({ players }) => players.length > 1)
    .sort((a, b) => b.players.length - a.players.length || pointsOf(b.measure) - pointsOf(a.measure))
}

/** spec: STAT-044.S5, STAT-044.S6 */
export interface KillsState extends DeathsCompared {
  /** Of how many games the kills are known, and how many there are. */
  games: number
  of: number
  /** The stored courses that are still to be looked through. spec: STAT-044.S9 */
  unread: number
  /** Without a course that says anything, now and later: Riot has none, or they are older than a year. spec: STAT-044.S7 */
  gone: number
  /** What Riot can still be asked for: how many games, and how long that takes, in milliseconds. */
  offer: { games: number; ms: number } | null
  /** What was asked for and is not there yet, of these games. */
  loading: {
    left: number
    /** `waiting`: something more important is loaded first, or it has not begun yet. `failed`: Riot did not answer, and a click tries it again. */
    state: 'loading' | 'waiting' | 'failed'
    doneAt: number | null
  } | null
  /** False: without a key that Riot accepts nothing can be loaded. */
  hasKey: boolean
}

/** What can be chosen on the page, with the games it would have. spec: STAT-036, STAT-039.S1 */
interface Choices {
  /** Every role with a game that counts here in the chosen queue, in the order of the lanes. */
  roles: RoleGames[]
  /** The games in the shown role, whatever queue is chosen. */
  byQueue: Record<'all' | QueueName, number>
}

/** What the page Strengths shows. spec: STAT-039 */
export type StrengthsPage =
  /** `noOpponent`: games match the filters, but there is nobody to compare them with. spec: STAT-039.S6 */
  | ({ kind: 'empty'; reason: Empty['reason'] | 'noOpponent' } & Pick<Choices, 'roles' | 'byQueue'>)
  | (Choices & {
      kind: 'numbers'
      /** How many ticked accounts are counted together. */
      accounts: number
      role: Role
      /** The champion played most in these games. */
      mostPlayed: Champion
      /** Those in this role that were gone through. All numbers are of exactly these. */
      games: number
      /** So many more are still to be gone through, in the background. */
      waiting: number
      /** When the oldest of them began. Null without one. */
      since: number | null
      work: WorkOnFirst
      measures: StrengthRow[]
      against: MetOpponents
      champions: ComparedChampion[]
      /** Empty when nothing is clear enough, or with too few games. spec: STAT-046 */
      statements: Statement[]
      kills: KillsState
    })

/** spec: SCOUT-050 — null: the team does not exist any more. */
export interface TeamStrengths {
  rows: TeamStrengthRow[]
  shared: { measure: StrengthMeasure; players: string[] }[]
  /** Games of the five that are still to be gone through. */
  waiting: number
}
