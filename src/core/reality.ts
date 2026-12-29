// The reality check: what is added up, and which sentence stands beside a number. spec: REAL

/** What is added up, in the order of the page. Times are in seconds. spec: REAL-002 */
export const REALITY_NAMES = [
  ...(['time', 'dead', 'deaths', 'kills', 'assists', 'doubles', 'triples', 'quadras', 'pentas', 'turrets', 'gold', 'minions'] as const),
  ...(['damage', 'wards', 'controlWards', 'stolen', 'pings', 'surrendered'] as const),
] as const
export type RealityName = (typeof REALITY_NAMES)[number]

const DURATIONS: readonly RealityName[] = ['time', 'dead']
export const isDuration = (name: RealityName) => DURATIONS.includes(name)
const WITH_MOST: readonly RealityName[] = ['time', 'dead', 'deaths', 'kills', 'turrets', 'gold', 'minions', 'damage', 'pings']

/** What Riot sent for one player in one game. */
export type PlayerNumbers = Partial<Record<Exclude<RealityName, 'time'>, number>>

export interface PlayedGame {
  startedAt: number
  seconds: number
  /** The own accounts in it. */
  players: PlayerNumbers[]
}

export interface RealityNumber {
  name: RealityName
  sum: number
  /** Null where the page does not ask for it. */
  most: number | null
  /** In how many games it is known. */
  games: number
}

export interface RealityResult {
  /** The time of the click. */
  at: number
  games: number
  /** The start of the oldest game. */
  since: number
  /** Only those that are known in a game. */
  numbers: RealityNumber[]
}

/** What the page shows. */
export interface RealityCheck {
  /** Games that would count now. */
  games: number
  /** Those of them that came after the last result. */
  fresh: number
  result: RealityResult | null
  /** While it is worked out: how many games are read. */
  working: { done: number; all: number } | null
  /** The last try did not end with a result. */
  failed: boolean
}

/** Adds up one game after the other. spec: REAL-002 */
export function createSums() {
  const numbers = new Map<RealityName, { sum: number; most: number; games: number }>()
  let games = 0
  let since = Infinity

  function add(name: RealityName, values: number[]): void {
    if (values.length === 0) return
    const before = numbers.get(name) ?? { sum: 0, most: 0, games: 0 }
    numbers.set(name, {
      sum: values.reduce((sum, value) => sum + value, before.sum),
      most: Math.max(before.most, ...values),
      games: before.games + 1,
    })
  }

  return {
    add({ startedAt, seconds, players }: PlayedGame): void {
      games++
      since = Math.min(since, startedAt)
      // spec: REAL-002.S3 — nobody lives twice, but both accounts died.
      add('time', [seconds])
      for (const name of REALITY_NAMES) if (name !== 'time') add(name, players.flatMap((player) => player[name] ?? []))
    },
    /** Null without a game. */
    result(at: number): RealityResult | null {
      if (games === 0) return null
      return {
        ...{ at, games, since },
        numbers: REALITY_NAMES.flatMap((name) => {
          const number = numbers.get(name)
          return number ? { ...number, name, most: WITH_MOST.includes(name) ? number.most : null } : []
        }),
      }
    },
  }
}

export type DurationUnit = 'days' | 'hours' | 'minutes'
/** The two largest units that are not zero, in whole minutes. Empty below one minute. spec: REAL-002.S5 */
export function durationParts(seconds: number): [unit: DurationUnit, amount: number][] {
  const minutes = Math.floor(seconds / 60)
  const parts: [DurationUnit, number][] = [
    ['days', Math.floor(minutes / 1_440)],
    ['hours', Math.floor(minutes / 60) % 24],
    ['minutes', minutes % 60],
  ]
  return parts.filter(([, amount]) => amount > 0).slice(0, 2)
}

const HOUR = 3_600
const DAY = 24 * HOUR
/** So many sentences each size of a number has. */
export const SENTENCES = 2

type Comparison = (value: number) => number
/** Only whole ones count. */
const inPartsOf =
  (size: number): Comparison =>
  (value) =>
    Math.floor(value / size)
const each =
  (worth: number): Comparison =>
  (value) =>
    value * worth

interface Scale {
  /** Where each size begins. Made for about 100 to 5,000 games. */
  sizes: readonly [number, number, number, ...number[]]
  /** What the sentences compare the number with, by the name of the gap in the text. spec: REAL-003.S3 */
  comparisons?: Record<string, Comparison>
}

/** spec: REAL-003.S1 */
export const SCALES: Record<RealityName, Scale> = {
  time: {
    sizes: [0, 100 * HOUR, 500 * HOUR, 1_500 * HOUR],
    comparisons: {
      workDays: inPartsOf(8 * HOUR),
      workWeeks: inPartsOf(40 * HOUR),
      films: inPartsOf(2 * HOUR),
      // There and back.
      moon: inPartsOf(6 * DAY),
      languages: inPartsOf(600 * HOUR),
    },
  },
  dead: { sizes: [0, 10 * HOUR, 60 * HOUR], comparisons: { eggs: inPartsOf(HOUR / 10), workDays: inPartsOf(8 * HOUR) } },
  // What a kill brings without a bounty, and the players of a team.
  deaths: { sizes: [0, 1_000, 7_500], comparisons: { gold: each(300), aces: inPartsOf(5) } },
  kills: { sizes: [0, 1_000, 7_500], comparisons: { gold: each(300), aces: inPartsOf(5) } },
  assists: { sizes: [0, 1_500, 10_000] },
  doubles: { sizes: [0, 100, 1_000], comparisons: { kills: each(2) } },
  triples: { sizes: [0, 20, 150], comparisons: { kills: each(3) } },
  quadras: { sizes: [0, 1, 10] },
  pentas: { sizes: [0, 1, 2, 10], comparisons: { kills: each(5) } },
  // All turrets of a team.
  turrets: { sizes: [0, 200, 2_000], comparisons: { teams: inPartsOf(11) } },
  // The prices of a control ward and of a Long Sword.
  gold: { sizes: [0, 2_500_000, 20_000_000], comparisons: { wards: inPartsOf(75), swords: inPartsOf(350) } },
  minions: { sizes: [0, 30_000, 250_000], comparisons: { waves: inPartsOf(6) } },
  damage: { sizes: [0, 4_000_000, 30_000_000], comparisons: { bars: inPartsOf(2_000) } },
  // At 90 seconds each.
  wards: { sizes: [0, 2_500, 15_000], comparisons: { hours: inPartsOf(HOUR / 90), days: inPartsOf(DAY / 90) } },
  controlWards: { sizes: [0, 400, 3_000], comparisons: { gold: each(75) } },
  stolen: { sizes: [0, 1, 10] },
  // At one second each, and at 1800 characters on a page.
  pings: { sizes: [0, 500, 5_000], comparisons: { minutes: inPartsOf(60), pages: inPartsOf(1_800) } },
  surrendered: { sizes: [0, 1, 20, 150] },
}

export const sizeOf = (name: RealityName, value: number) => SCALES[name].sizes.findLastIndex((from) => value >= from)

export const comparisonsOf = (name: RealityName, value: number): Record<string, number> =>
  Object.fromEntries(Object.entries(SCALES[name].comparisons ?? {}).map(([gap, compare]) => [gap, compare(value)]))

/** The key of a text. Always the same for the same click, and mixed anew with the next one. spec: REAL-003.S1, REAL-003.S2 */
export function sentenceOf({ name, sum }: Pick<RealityNumber, 'name' | 'sum'>, at: number): string {
  let mixed = at | 0
  for (const letter of name) mixed = Math.imul(mixed ^ letter.charCodeAt(0), 16_777_619)
  return `reality.${name}.${sizeOf(name, sum)}.${(mixed >>> 16) % SENTENCES}`
}
