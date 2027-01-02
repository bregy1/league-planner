// What the games of a role clearly say, to be put into sentences. spec: STAT-046
import type { Role } from './match'
import {
  acrossChampions,
  average,
  judge,
  LATELY,
  measured,
  pointsOf,
  rounded,
  STRENGTHS,
  type ComparedChampion,
  type Distance,
  type LaneGame,
  type StrengthGroup,
  type StrengthMeasure,
  type StrengthRow,
} from './strengths'
import type { Champion } from './types'

/**
 * Stricter than the table: of the weaknesses 96% were there again in the other games of the same player, and of the strengths 97%
 * (`notes/2027-01-02-strengths-in-words.md`). spec: STAT-046.S1
 */
export const STATEMENT_RULE = {
  /** In the role, and with the measure. */
  games: 40,
  /** So many times as large as its own uncertainty. */
  errors: 3,
  /** spec: STAT-046.S2 */
  weaknesses: 3,
  all: 5,
}
/** In won games alone and in lost games alone: so far on the same side, in so many games of each. spec: STAT-046.S5 */
const ALIKE = { distance: 0.15, each: 8 }

/** About the solo kills of both lane opponents together. None of them is good or bad. */
export const LANE_MOODS = ['volatile', 'quiet'] as const
export type LaneMood = (typeof LANE_MOODS)[number]
export type StatementAbout = StrengthMeasure | 'soloBalance' | LaneMood

type Lanes = Partial<Record<Role, number>>
/** From the same games as `STRENGTHS`. A jungler and a support have hardly any solo kills. */
const SOLO = {
  /** Win rate points for one usual spread of the difference. */
  points: 14.2,
  spread: { TOP: 2.32, MIDDLE: 2.18, BOTTOM: 1.27 } as Lanes,
  both: { usual: { TOP: 4.82, MIDDLE: 4.24, BOTTOM: 1.77 } as Lanes, spread: { TOP: 3.03, MIDDLE: 3.03, BOTTOM: 1.85 } as Lanes },
}

/** One sentence: what it is about, and the numbers that go into it. */
export interface Statement {
  about: StatementAbout
  kind: 'weakness' | 'strength' | 'neutral'
  /** Its row in the table. */
  measure: StrengthMeasure
  games: number
  /** In one game, as in the table. Of a mood: the solo kills of both together, and what is usual. */
  mine: number
  theirs: number
  /** In won and in lost games. spec: STAT-046.S5 */
  alike: boolean
  /** Only when it is there on some champions and gone on others. spec: STAT-046.S6 */
  champions: { on: Champion[]; notOn: Champion[] } | null
  /** Clearly more in the last games than before: my own numbers. spec: STAT-046.S7 */
  lately: { last: number; before: number } | null
}

/** Low kill participation and few own solo kills were the other way round in the other games too often. spec: STAT-046.S3 */
export const SAID: Record<Exclude<Statement['kind'], 'neutral'>, readonly StrengthMeasure[]> = {
  weakness: ['laneWon', 'earlyTakedowns', 'cs10', 'csLater', 'vision', 'controlWards', 'wardsCleared', 'deaths'],
  strength: ['laneWon', 'earlyTakedowns', 'cs10', 'csLater', 'vision', 'controlWards', 'wardsCleared', 'killShare', 'deaths'],
}
/** Of these it was there again in won games and in lost games. Of the others it is partly the result of the game. */
const ALIKE_IN: readonly StrengthMeasure[] = ['controlWards', 'wardsCleared', 'killShare', 'cs10']

function isAlike(games: Distance[], side: number): boolean {
  const sides = [true, false].map((win) => games.filter((game) => game.win === win).map(({ distance }) => distance * side))
  return sides.every((some) => some.length >= ALIKE.each && average(some) >= ALIKE.distance)
}

interface Found extends Statement {
  group: StrengthGroup
  /** Win rate points, without a sign. */
  worth: number
}

/** As in the test of the trends. spec: STAT-046.S7 */
const LATELY_ERRORS = 2.5

function ofMeasure(row: StrengthRow, role: Role, games: LaneGame[], champions: ComparedChampion[]): Found | null {
  const { measure, verdict, mine, theirs, gap } = row
  if (verdict !== 'strength' && verdict !== 'weakness') return null
  const known = measured(measure, role, games)
  const { distance, spread, verdict: strict } = judge(known, STATEMENT_RULE.games, STATEMENT_RULE.errors)
  // Judged per minute and shown per game: a sentence whose numbers say the opposite helps nobody.
  if (strict !== verdict || !SAID[verdict].includes(measure) || gap! * distance <= 0) return null
  const side = Math.sign(distance)
  const across = acrossChampions(row, champions)

  function lately(): Statement['lately'] {
    const [last, before] = [known.slice(0, LATELY.games), known.slice(LATELY.games)]
    if (measure !== 'controlWards' || before.length < LATELY.games) return null
    const of = (some: typeof known, what: 'mine' | 'distance') => average(some.map((game) => game[what]))
    const clear = of(last, 'distance') - of(before, 'distance') >= LATELY_ERRORS * spread! * Math.sqrt(1 / last.length + 1 / before.length)
    const numbers = { last: rounded(of(last, 'mine'), STRENGTHS[measure].digits), before: rounded(of(before, 'mine'), STRENGTHS[measure].digits) }
    return clear && numbers.last > numbers.before ? numbers : null
  }
  return {
    ...{ about: measure, kind: verdict, measure, games: known.length, mine: mine!, theirs: theirs! },
    alike: ALIKE_IN.includes(measure) && isAlike(known, side),
    champions: across.on.length > 0 && across.notOn.length > 0 ? { on: across.on, notOn: across.notOn } : null,
    lately: lately(),
    ...{ group: STRENGTHS[measure].group, worth: Math.abs(distance) * pointsOf(measure) },
  }
}
/** The solo kills of me and of the lane opponent, as a difference and together. spec: STAT-046.S4, STAT-046.S8 */
function ofSoloKills(role: Role, games: LaneGame[]): Found[] {
  const [spread, usual, both] = [SOLO.spread[role], SOLO.both.usual[role], SOLO.both.spread[role]]
  if (spread === undefined || usual === undefined || both === undefined) return []
  const known = games.flatMap(({ win, mine, theirs }) => (mine.soloKills === null || theirs.soloKills === null ? [] : [{ win, mine: mine.soloKills, theirs: theirs.soloKills }]))
  if (known.length === 0) return []
  const of = (distance: (game: (typeof known)[number]) => number) => judge(known.map((game) => ({ win: game.win, distance: distance(game) })), STATEMENT_RULE.games, STATEMENT_RULE.errors)
  const [mine, theirs] = [average(known.map((game) => game.mine)), average(known.map((game) => game.theirs))]
  const found = { measure: 'soloKills' as const, games: known.length, alike: false, champions: null, lately: null, group: 'lane' as const }

  const balance = of((game) => (game.mine - game.theirs) / spread)
  const together = of((game) => (game.mine + game.theirs - usual) / both)
  const mood: LaneMood | null = together.verdict === 'strength' ? 'volatile' : together.verdict === 'weakness' ? 'quiet' : null
  return [
    // Being ahead was confirmed too rarely to be said.
    ...(balance.verdict === 'weakness' ? [{ ...found, about: 'soloBalance' as const, kind: 'weakness' as const, mine: rounded(mine, 1), theirs: rounded(theirs, 1), worth: -balance.distance * SOLO.points }] : []),
    ...(mood ? [{ ...found, about: mood, kind: 'neutral' as const, mine: rounded(mine + theirs, 1), theirs: rounded(usual, 1), worth: 0 }] : []),
  ]
}

/** The strongest of each group first, because those of one group say much the same. Then in the order of their worth. spec: STAT-046.S2 */
function strongest(found: Found[], most: number): Found[] {
  // Nearly everybody dies less than the opponents, so that says least. spec: STAT-046.S2
  const rank = ({ kind, about, worth }: Found) => (kind === 'strength' && about === 'deaths' ? 0 : worth)
  const byWorth = found.toSorted((a, b) => rank(b) - rank(a))
  const first = byWorth.filter((each, i) => byWorth.findIndex(({ group }) => group === each.group) === i)
  const chosen = [...first, ...byWorth.filter((each) => !first.includes(each))].slice(0, most)
  return byWorth.filter((each) => chosen.includes(each))
}

/** Weaknesses, then strengths, then how the lanes are. `rows` and `champions` are of these games, the newest first. spec: STAT-046 */
export function statementsOf(games: LaneGame[], role: Role, rows: StrengthRow[], champions: ComparedChampion[]): Statement[] {
  const found = [...rows.flatMap((row) => ofMeasure(row, role, games, champions) ?? []), ...ofSoloKills(role, games)]
  const of = (kind: Statement['kind']) => found.filter((each) => each.kind === kind)
  const weaknesses = strongest(of('weakness'), STATEMENT_RULE.weaknesses)
  return [...weaknesses, ...strongest(of('strength'), STATEMENT_RULE.all - weaknesses.length), ...of('neutral')].map(({ group: _group, worth: _worth, ...statement }) => statement)
}
