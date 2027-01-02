// The reality check: what is counted, what it adds up to, and which sentence stands beside a number. spec: REAL
import { CLASH_QUEUES, COUNTED_QUEUES, modeName } from './match'
import type { Champion, NormalsState } from './types'

/** What is added up and has sentences of its own, in the order of the chapter "Everything". Times are in seconds. spec: REAL-002 */
export const REALITY_NAMES = [
  ...(['time', 'dead', 'deaths', 'kills', 'assists', 'doubles', 'triples', 'quadras', 'pentas', 'soloKills', 'turrets', 'gold', 'minions'] as const),
  ...(['damage', 'casts', 'flash', 'dodged', 'wards', 'controlWards', 'stolen', 'pings', 'surrendered'] as const),
] as const
/** Those that stand in one chapter only. */
const MORE_NAMES = ['q', 'w', 'e', 'r', 'd', 'f', 'hit', 'outnumbered', 'narrow', 'onMyWay', 'getBack', 'assistMe'] as const
const ALL_NAMES = [...REALITY_NAMES, ...MORE_NAMES] as const
export const KEYS = ['q', 'w', 'e', 'r', 'd', 'f'] as const satisfies readonly (typeof MORE_NAMES)[number][]
export type RealityName = (typeof ALL_NAMES)[number]
export type ToldName = (typeof REALITY_NAMES)[number]
export const isTold = (name: RealityName): name is ToldName => REALITY_NAMES.some((each) => each === name)
export const NUMBER_NAMES: readonly [RealityName, ...RealityName[]] = ALL_NAMES

const DURATIONS: readonly RealityName[] = ['time', 'dead']
export const isDuration = (name: RealityName) => DURATIONS.includes(name)
const WITH_MOST: readonly RealityName[] = ['time', 'dead', 'deaths', 'kills', 'turrets', 'gold', 'minions', 'damage', 'casts', 'q', 'pings']

/** How the games are sorted here. "team": with a tournament code, Clash and Ranked 5s (A-460). spec: REAL-006.S1 */
export const PLAY_MODES = ['solo', 'flex', 'team', 'normal', 'aram', 'arena', 'other'] as const
export type PlayMode = (typeof PLAY_MODES)[number]
export function playMode({ queueId, tournament, place }: { queueId: number; tournament: boolean | null; place: number | null }): PlayMode {
  const ranked = COUNTED_QUEUES[queueId as keyof typeof COUNTED_QUEUES]
  if (ranked === 'solo' || ranked === 'flex') return ranked
  if (ranked || tournament || CLASH_QUEUES.includes(queueId)) return 'team'
  const mode = modeName(queueId, place)
  return mode === 'urf' ? 'other' : mode
}

/** The best of one game each. "deaths": in a game that was won anyway. spec: REAL-010 */
export const BEST_NAMES = ['time', 'kills', 'damage', 'minions', 'casts', 'deaths', 'pings'] as const
export type BestName = (typeof BEST_NAMES)[number]

/** What Riot sent for one player in one game. */
export type PlayerNumbers = Partial<Record<Exclude<RealityName, 'time'>, number>>

/** One game, as it is named on the page. */
export interface RealityMoment {
  match: string
  champion: Champion
  mode: PlayMode
  startedAt: number
  score: { kills: number; deaths: number; assists: number }
}

export interface PlayedGame {
  id: string
  mode: PlayMode
  startedAt: number
  seconds: number
  /** Fingerprints of everybody else in it, as far as Riot named them. spec: REAL-009 */
  people: string[]
  /** The own accounts in it, each with its id. */
  players: (PlayerNumbers & { account: string; champion: Champion; win: boolean })[]
}

export interface RealityNumber {
  name: RealityName
  sum: number
  /** Null where the page does not ask for it. */
  most: number | null
  /** In how many games it is known. */
  games: number
}

type Amount = { games: number; seconds: number }
/** The games in which the same own accounts played. What a game counts once stands apart from what each account did. */
export interface RealityGroup {
  games: number
  since: number
  modes: Partial<Record<PlayMode, Amount>>
  /** Seconds by weekday, from Monday, and hour: 7 × 24. */
  hours: number[]
  /** By day, such as "2026-06-06". */
  days: Record<string, Amount>
  /** Began between midnight and five. */
  night: number
  /** In how many of these games each of them was. */
  people: Record<string, number>
  players: {
    account: string
    numbers: (Omit<RealityNumber, 'most'> & { most: number })[]
    champions: (Amount & { champion: Champion })[]
    best: Partial<Record<BestName, RealityMoment & { value: number }>>
    /** The last ones, the newest first. */
    pentas: RealityMoment[]
  }[]
}

/** What a click keeps, so that any choice of accounts can be added up later without reading a game again. spec: REAL-001.S9 */
export interface RealitySums {
  /** The time of the click. */
  at: number
  groups: RealityGroup[]
  /** All mastery points of each account, where they are known. spec: REAL-011 */
  mastery: Record<string, number>
}

export interface RealityResult {
  /** The time of the click. */
  at: number
  games: number
  /** The start of the oldest game. */
  since: number
  /** Only those that are known in a game. */
  numbers: RealityNumber[]
  /** In the order of PLAY_MODES, without those that were not played. */
  modes: (Amount & { mode: PlayMode })[]
  /** The most played ones by time, and the others together. spec: REAL-007.S1 */
  champions: (Amount & { champion: Champion })[]
  otherChampions: { champions: number; seconds: number }
  pentas: RealityMoment[]
  best: (RealityMoment & { name: BestName; value: number })[]
  /** Seconds by weekday, from Monday, and hour: 7 × 24. spec: REAL-008 */
  hours: number[]
  days: { played: number; most: Amount & { day: string }; longestRun: number }
  night: number
  /** Null when Riot named nobody. spec: REAL-009 */
  people: { met: number; again: number; often: number; most: number } | null
  /** Null when there is nothing to guess. spec: REAL-011 */
  life: { points: number; games: number; seconds: number } | null
}

/** What the page shows. */
export interface RealityCheck {
  /** Games that would count now. */
  games: number
  /** Those of them that came after the last result. */
  fresh: number
  /** There is a result of a click. */
  worked: boolean
  /** How many own accounts there are, and the names of the ticked ones in their order. spec: REAL-004.S2 */
  own: number
  ticked: string[]
  /** Of the ticked accounts. Null without a click, and when none of them has a game in it. */
  result: RealityResult | null
  /** While it is worked out: how many games are read. */
  working: { done: number; all: number } | null
  /** The last try did not end with a result. */
  failed: boolean
  /** Games of other modes that Riot may still have. Null when no account is ticked. spec: REAL-012 */
  more: NormalsState | null
}

const HOUR = 3_600
const DAY = 24 * HOUR
/** So many champions have a picture, and so many pentas. */
const CHAMPIONS = 9
const PENTAS = 4
/** The night shift ends at this hour (A-458). */
export const NIGHT = 5
/** Met so many times is often. */
export const OFTEN = 10
/** The price of a Long Sword. It is one metre long (A-457). */
export const SWORD = 350

type Sum = { sum: number; most: number; games: number }
type Sums = Map<RealityName, Sum>

function addTo(numbers: Sums, name: RealityName, { sum, most, games }: Sum): void {
  const before = numbers.get(name) ?? { sum: 0, most: 0, games: 0 }
  numbers.set(name, { sum: before.sum + sum, most: Math.max(before.most, most), games: before.games + games })
}
function addAmount<K>(amounts: Map<K, Amount>, key: K, { games, seconds }: Amount): void {
  const before = amounts.get(key) ?? { games: 0, seconds: 0 }
  amounts.set(key, { games: before.games + games, seconds: before.seconds + seconds })
}
const addCount = (counts: Map<string, number>, key: string, n: number) => counts.set(key, (counts.get(key) ?? 0) + n)

const two = (n: number) => String(n).padStart(2, '0')
/** By the clock of this PC. */
const dayOf = (at: number) => {
  const day = new Date(at)
  return [day.getFullYear(), two(day.getMonth() + 1), two(day.getDate())].join('-')
}

/** Divides a game among the hours of the week it was played in. spec: REAL-008.S1 */
export function hoursOf(startedAt: number, seconds: number): [hour: number, seconds: number][] {
  const end = startedAt + seconds * 1_000
  const parts: [number, number][] = []
  for (let at = startedAt; at < end; ) {
    const now = new Date(at)
    const until = Math.min(end, new Date(at).setMinutes(60, 0, 0))
    parts.push([((now.getDay() + 6) % 7) * 24 + now.getHours(), (until - at) / 1_000])
    at = until
  }
  return parts
}

interface Player {
  numbers: Sums
  champions: Map<number, Amount & { champion: Champion }>
  best: RealityGroup['players'][number]['best']
  pentas: RealityMoment[]
}
interface Group {
  games: number
  since: number
  modes: Map<PlayMode, Amount>
  hours: number[]
  days: Map<string, Amount>
  night: number
  people: Map<string, number>
  players: Map<string, Player>
}
const newGroup = (): Group => ({ games: 0, since: Infinity, modes: new Map(), hours: Array<number>(7 * 24).fill(0), days: new Map(), night: 0, people: new Map(), players: new Map() })
const newPlayer = (): Player => ({ numbers: new Map(), champions: new Map(), best: {}, pentas: [] })

const newest = (pentas: RealityMoment[]) => pentas.toSorted((a, b) => b.startedAt - a.startedAt).slice(0, PENTAS)

/** Adds up one game after the other. spec: REAL-002 */
export function createSums() {
  const groups = new Map<string, Group>()

  return {
    add({ id, mode, startedAt, seconds, people, players }: PlayedGame): void {
      const key = players.map(({ account }) => account).sort().join()
      const group = groups.get(key) ?? newGroup()
      groups.set(key, group)
      const played = { games: 1, seconds }
      group.games++
      group.since = Math.min(group.since, startedAt)
      addAmount(group.modes, mode, played)
      for (const [hour, part] of hoursOf(startedAt, seconds)) group.hours[hour]! += part
      addAmount(group.days, dayOf(startedAt), played)
      if (new Date(startedAt).getHours() < NIGHT) group.night++
      for (const person of new Set(people)) addCount(group.people, person, 1)
      for (const player of players) {
        const { champion, win } = player
        const own = group.players.get(player.account) ?? newPlayer()
        group.players.set(player.account, own)
        for (const name of ALL_NAMES) {
          // In Arena Riot's number is often longer than the game itself. spec: REAL-002.S9
          const value = name === 'time' || (name === 'dead' && mode === 'arena') ? undefined : player[name]
          if (value !== undefined) addTo(own.numbers, name, { sum: value, most: value, games: 1 })
        }
        const before = own.champions.get(champion.id) ?? { champion, games: 0, seconds: 0 }
        own.champions.set(champion.id, { champion, games: before.games + 1, seconds: before.seconds + seconds })
        const moment = { match: id, champion, mode, startedAt, score: { kills: player.kills ?? 0, deaths: player.deaths ?? 0, assists: player.assists ?? 0 } }
        if (player.pentas) own.pentas = newest([...own.pentas, moment])
        for (const name of BEST_NAMES) {
          // In Arena "won" is the upper half. spec: REAL-010.S3
          if (name === 'deaths' && (!win || mode === 'arena')) continue
          const value = name === 'time' ? seconds : player[name]
          if (value && value > (own.best[name]?.value ?? 0)) own.best[name] = { ...moment, value }
        }
      }
    },
    /** Null without a game. */
    result(at: number, mastery: Record<string, number> = {}): RealitySums | null {
      if (groups.size === 0) return null
      return {
        ...{ at, mastery },
        groups: [...groups.values()].map(({ modes, hours, days, people, players, ...group }) => ({
          ...group,
          modes: Object.fromEntries(modes),
          // Whole seconds keep it short.
          hours: hours.map(Math.round),
          days: Object.fromEntries(days),
          people: Object.fromEntries(people),
          players: [...players].map(([account, { numbers, champions, best, pentas }]) => ({
            account,
            numbers: [...numbers].map(([name, number]) => ({ name, ...number })),
            champions: [...champions.values()],
            ...{ best, pentas },
          })),
        })),
      }
    },
  }
}

/** The longest row of days that follow each other. spec: REAL-008.S3 */
function longestRunOf(days: string[]): number {
  let longest = 0
  let run = 0
  let last = NaN
  for (const day of days.toSorted()) {
    const at = Date.parse(day)
    run = at - last === DAY * 1_000 ? run + 1 : 1
    longest = Math.max(longest, run)
    last = at
  }
  return longest
}

/** What one game brings on average, and how much more than what was counted a guess has to be (A-455). */
export const POINTS_A_GAME = 600
export const WORTH_A_GUESS = 1.1

/** spec: REAL-011.S1, REAL-011.S3 */
export function lifeOf(points: number, games: number, seconds: number): RealityResult['life'] {
  const guess = points / POINTS_A_GAME
  const time = guess * (seconds / games)
  return time >= seconds * WORTH_A_GUESS ? { points, games: Math.round(guess), seconds: Math.round(time) } : null
}

/**
 * Adds up the chosen accounts: a game of two of them counts its time once and everything else for both.
 * Null when none of them has a game. spec: REAL-002.S3, REAL-002.S6, REAL-002.S7
 */
export function resultOf({ at, groups, mastery }: RealitySums, chosen: readonly string[]): RealityResult | null {
  const numbers: Sums = new Map()
  const modes = new Map<PlayMode, Amount>()
  const champions = new Map<number, Amount & { champion: Champion }>()
  const days = new Map<string, Amount>()
  const people = new Map<string, number>()
  const hours = Array<number>(7 * 24).fill(0)
  const best: RealityGroup['players'][number]['best'] = {}
  let pentas: RealityMoment[] = []
  let games = 0
  let night = 0
  let since = Infinity
  for (const group of groups) {
    const players = group.players.filter(({ account }) => chosen.includes(account))
    if (players.length === 0) continue
    games += group.games
    night += group.night
    since = Math.min(since, group.since)
    for (const mode of PLAY_MODES) if (group.modes[mode]) addAmount(modes, mode, group.modes[mode])
    for (const [day, amount] of Object.entries(group.days)) addAmount(days, day, amount)
    for (const [person, n] of Object.entries(group.people)) addCount(people, person, n)
    group.hours.forEach((seconds, hour) => (hours[hour]! += seconds))
    const together: Sums = new Map()
    for (const player of players) {
      for (const number of player.numbers) addTo(together, number.name, number)
      for (const { champion, ...played } of player.champions) {
        const before = champions.get(champion.id) ?? { champion, games: 0, seconds: 0 }
        champions.set(champion.id, { champion, games: before.games + played.games, seconds: before.seconds + played.seconds })
      }
      for (const name of BEST_NAMES) if ((player.best[name]?.value ?? 0) > (best[name]?.value ?? 0)) best[name] = player.best[name]
      pentas = newest([...pentas, ...player.pentas])
    }
    // A game in which two of them have the number is still one game.
    for (const [name, number] of together) {
      const known = players.map((player) => player.numbers.find((each) => each.name === name)?.games ?? 0)
      addTo(numbers, name, { ...number, games: Math.max(...known) })
    }
  }
  if (games === 0) return null
  const seconds = [...modes.values()].reduce((sum, mode) => sum + mode.seconds, 0)
  addTo(numbers, 'time', { sum: seconds, most: best.time?.value ?? 0, games })
  const byTime = [...champions.values()].sort((a, b) => b.seconds - a.seconds)
  const others = byTime.slice(CHAMPIONS)
  const met = [...people.values()]
  const [most] = [...days].map(([day, amount]) => ({ day, ...amount })).sort((a, b) => b.games - a.games || b.seconds - a.seconds)
  const points = chosen.reduce((sum, account) => sum + (mastery[account] ?? 0), 0)
  return {
    ...{ at, games, since, hours, night, pentas },
    numbers: ALL_NAMES.flatMap((name) => {
      const number = numbers.get(name)
      return number ? { ...number, name, most: WITH_MOST.includes(name) ? number.most : null } : []
    }),
    modes: PLAY_MODES.flatMap((mode) => (modes.has(mode) ? { mode, ...modes.get(mode)! } : [])),
    champions: byTime.slice(0, CHAMPIONS),
    otherChampions: { champions: others.length, seconds: others.reduce((sum, each) => sum + each.seconds, 0) },
    best: BEST_NAMES.flatMap((name) => (best[name] ? { name, ...best[name] } : [])),
    days: { played: days.size, most: most!, longestRun: longestRunOf([...days.keys()]) },
    people: met.length === 0 ? null : { met: met.length, again: met.filter((n) => n > 1).length, often: met.filter((n) => n >= OFTEN).length, most: met.reduce((a, b) => Math.max(a, b)) },
    life: lifeOf(points, games, seconds),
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

/** What has sentences: the numbers that are added up, and the large number of each chapter that is none of them. */
export type SentenceName = ToldName | 'favourite' | 'people' | 'hour' | 'life'
/** spec: REAL-003.S1 */
export const SCALES: Record<SentenceName, Scale> = {
  time: {
    sizes: [0, 100 * HOUR, 500 * HOUR, 1_500 * HOUR],
    comparisons: {
      workDays: inPartsOf(8 * HOUR),
      workWeeks: inPartsOf(40 * HOUR),
      films: inPartsOf(2 * HOUR),
      // There and back.
      moon: inPartsOf(6 * DAY),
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
  soloKills: { sizes: [0, 100, 1_000] },
  // All turrets of a team.
  turrets: { sizes: [0, 200, 2_000], comparisons: { teams: inPartsOf(11) } },
  // 75 is the price of a control ward.
  gold: { sizes: [0, 2_500_000, 20_000_000], comparisons: { wards: inPartsOf(75), swords: inPartsOf(SWORD) } },
  minions: { sizes: [0, 30_000, 250_000], comparisons: { waves: inPartsOf(6) } },
  damage: { sizes: [0, 4_000_000, 30_000_000], comparisons: { bars: inPartsOf(2_000) } },
  casts: { sizes: [0, 50_000, 300_000] },
  // At five minutes until it is ready again.
  flash: { sizes: [0, 300, 3_000], comparisons: { days: inPartsOf(DAY / 300) } },
  dodged: { sizes: [0, 5_000, 40_000] },
  // At 90 seconds each.
  wards: { sizes: [0, 2_500, 15_000], comparisons: { hours: inPartsOf(HOUR / 90), days: inPartsOf(DAY / 90) } },
  controlWards: { sizes: [0, 400, 3_000], comparisons: { gold: each(75) } },
  stolen: { sizes: [0, 1, 10] },
  // At one second each, and at 1800 characters on a page.
  pings: { sizes: [0, 500, 5_000], comparisons: { minutes: inPartsOf(60), pages: inPartsOf(1_800) } },
  surrendered: { sizes: [0, 1, 20, 150] },
  // The hours of the champion played most.
  favourite: { sizes: [0, 20 * HOUR, 150 * HOUR] },
  people: { sizes: [0, 1_000, 10_000], comparisons: { buses: inPartsOf(50) } },
  // Night, morning, afternoon and evening, by the hour.
  hour: { sizes: [0, 6, 12, 18] },
  life: { sizes: [0, 1_000 * HOUR, 5_000 * HOUR] },
}

export const sizeOf = (name: SentenceName, value: number) => SCALES[name].sizes.findLastIndex((from) => value >= from)

export const comparisonsOf = (name: SentenceName, value: number): Record<string, number> =>
  Object.fromEntries(Object.entries(SCALES[name].comparisons ?? {}).map(([gap, compare]) => [gap, compare(value)]))

/** The key of a text. Always the same for the same click, and mixed anew with the next one. spec: REAL-003.S1, REAL-003.S2 */
export function sentenceOf(name: SentenceName, value: number, at: number): string {
  let mixed = at | 0
  for (const letter of name) mixed = Math.imul(mixed ^ letter.charCodeAt(0), 16_777_619)
  return `reality.${name}.${sizeOf(name, value)}.${(mixed >>> 16) % SENTENCES}`
}
