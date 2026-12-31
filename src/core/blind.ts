// How likely a champion is to be countered when it is picked before its opponent. spec: SCOUT-029, DRAFT-018, A-139
import { winRateAt, type PublicValue } from './counters'
import type { Role } from './match'
import type { Champion, Held } from './types'

/** So many points behind what both are worth in general, and it is countered. */
export const COUNTERED = -2
/** With fewer games of a champion in its role nobody can say how far its matchups are apart. */
export const ENOUGH = 10_000
/** So many champions somebody plays in general. */
export const POOL = 7
/** What chance alone does to a win rate, in points squared, for one game. */
export const LUCK = 2_500
/** How many widths of a bell curve the highest of seven random values lies above its middle, on average. */
export const HIGHEST_OF_POOL = 1.35218
/** Without a spread of its own a matchup is pulled to 0 as in the advice: with 1000 games it counts half. */
export const USUAL = LUCK / 1_000
/** In whole percent, as it is shown. Below the first one it is a blind pick, from the second one on it waits. */
export const LIMITS = { blind: 35, wait: 65 }

export interface Blind {
  /** Against somebody who plays seven champions as often as everybody does. Null: too few games are known. */
  general: number | null
  /** Against somebody who plays exactly these. Null: none of them, or nothing is known about one. */
  against(opponents: number[]): number | null
  /** The games of everybody that are behind it. */
  games: number
  /** In points, what to expect against the worst and against the best of seven champions. Null like `general`. */
  range: { worst: number; best: number } | null
  /** In points, what to expect when they answer with the worst one for it. Null like `against`. */
  worstOf(opponents: number[]): number | null
}

/** Win rates in percent, with one decimal, from the numbers of everybody. spec: SCOUT-035, CNTR-015 */
export interface BlindRates {
  /** All of them are null when nobody says how strong the champion is in the role. */
  usual: number | null
  /** They answer with the best of seven. Null: too few games are known. */
  blind: number | null
  /** It answers itself, against the best of seven for it. */
  answer: number | null
  /** They answer with the best one the opponent of the role knows. Null: nobody, or not known. */
  foe: number | null
}
/** A champion in a table about blind picks. */
export interface BlindRow {
  champion: Champion
  role: Role
  /** Who plays it. Null: the person using the app. */
  player: string | null
  games: number
  /** 0 to 1: how likely it is countered. */
  chance: number | null
  rates: BlindRates
  /** The player is bad at it: at the end. spec: POOL-012.S2 */
  held?: Held
}

/** `strong`: how strong the champion is in general, in points. `opponents`: what the opponent of the role knows. */
export function blindRates(strong: number | null, { range, worstOf }: Blind, opponents: number[]): BlindRates {
  const rate = (points: number | null) => (points === null || strong === null ? null : Math.round(10 * winRateAt(strong + points)) / 10)
  return { usual: rate(0), blind: rate(range && range.worst), answer: rate(range && range.best), foe: rate(worstOf(opponents)) }
}
export type BlindOf = (championId: number, role: Role) => Blind

export type BlindWord = 'blind' | 'wait' | null
/** spec: SCOUT-029.S3 */
export function blindWord(chance: number | null): BlindWord {
  const shown = chance === null ? null : Math.round(100 * chance)
  return shown === null ? null : shown < LIMITS.blind ? 'blind' : shown >= LIMITS.wait ? 'wait' : null
}

/** Below these, a ban is not spent on a blind pick in the role. Top and mid matter most. spec: DRAFT-021.S5, DRAFT-014.S4 */
export const PROTECT_FROM: Record<Role, number> = { TOP: 0, MIDDLE: 0, UTILITY: 50, JUNGLE: LIMITS.wait, BOTTOM: LIMITS.wait }
export function needsProtection(role: Role, chance: number | null): boolean {
  return PROTECT_FROM[role] === 0 || (chance !== null && Math.round(100 * chance) >= PROTECT_FROM[role])
}

/** The part of the bell curve below z, right to six digits (Abramowitz and Stegun 7.1.26). */
function below(z: number): number {
  const x = Math.abs(z) / Math.SQRT2
  const t = 1 / (1 + 0.3275911 * x)
  const tail = (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x)) / 2
  return z < 0 ? tail : 1 - tail
}
/** How likely something around `mean` is a counter. */
export const counterChance = (mean: number, variance: number) => (variance > 0 ? below((COUNTERED - mean) / Math.sqrt(variance)) : Number(mean <= COUNTERED))
/** At least one of them. */
const anyOf = (chances: number[]) => 1 - chances.reduce((none, chance) => none * (1 - chance), 1)

/** A value that is only roughly known. */
interface Guess {
  mean: number
  variance: number
}
const STEPS = 100
/** The lowest of them, on average: the sum of the chances that all of them lie above a value, over all values. */
function lowestOf(guesses: Guess[]): number {
  const width = ({ variance }: Guess) => 5 * Math.sqrt(variance)
  const from = Math.min(...guesses.map((guess) => guess.mean - width(guess)))
  const step = (Math.min(...guesses.map((guess) => guess.mean + width(guess))) - from) / STEPS
  const above = (value: number) => guesses.reduce((all, { mean, variance }) => all * (variance > 0 ? below((mean - value) / Math.sqrt(variance)) : Number(value < mean)), 1)
  return Array.from({ length: STEPS }, (_, i) => above(from + (i + 0.5) * step)).reduce((sum, chance) => sum + chance * step, from)
}

interface Matchup {
  games: number
  points: number
}

/** The sources count mostly the same games, so the larger one says how many there are (CNTR-003). */
function merged(values: PublicValue[]): Matchup {
  const all = values.reduce((sum, { games }) => sum + games, 0)
  return { games: Math.max(...values.map(({ games }) => games)), points: values.reduce((sum, { games, edge }) => sum + games * edge, 0) / all }
}

export interface Spread extends Guess {
  games: number
  /** How far the matchups are apart as they are seen, and the part of it that chance does: both as squares. */
  seen: number
  luck: number
}

/** The mean of all matchups of a champion and how far they are apart, without what chance does. Null with too few games. */
export function spreadOf(matchups: Matchup[]): Spread | null {
  const games = matchups.reduce((sum, matchup) => sum + matchup.games, 0)
  if (games < ENOUGH) return null
  const mean = matchups.reduce((sum, { games, points }) => sum + games * points, 0) / games
  const seen = matchups.reduce((sum, { games, points }) => sum + games * (points - mean) ** 2, 0) / games
  const luck = (LUCK * matchups.length) / games
  return { mean, variance: Math.max(0, seen - luck), games, seen, luck }
}

/** Prepared once. What is worked out for a champion is kept. */
export function blindOf(values: PublicValue[]): BlindOf {
  /** By champion and role, and in it by opponent. */
  const lanes = new Map<string, Map<number, PublicValue[]>>()
  const put = (key: string, opponent: number, value: PublicValue) => {
    const lane = lanes.get(key) ?? new Map<number, PublicValue[]>()
    lane.set(opponent, [...(lane.get(opponent) ?? []), value])
    lanes.set(key, lane)
  }
  for (const value of values) if (value.opponentRole === value.role && value.games > 0) put(`${value.role} ${value.championId}`, value.opponentId, value)

  const known = new Map<string, Blind>()
  function find(championId: number, role: Role): Blind {
    const own = new Map([...(lanes.get(`${role} ${championId}`) ?? [])].map(([id, values]) => [id, merged(values)]))
    const spread = spreadOf([...own.values()])
    const usual = spread && counterChance(spread.mean, spread.variance)
    /** The page of the opponent says the same, seen from there. */
    const from = (opponent: number): Matchup | null => {
      const found = own.get(opponent)
      const other = found ? undefined : lanes.get(`${role} ${opponent}`)?.get(championId)
      if (!other) return found ?? null
      const { games, points } = merged(other)
      return { games, points: -points }
    }
    function one(opponent: number): Guess | null {
      const matchup = from(opponent)
      if (!matchup) return spread
      const { mean, variance } = spread ?? { mean: 0, variance: USUAL }
      const luck = LUCK / matchup.games
      return { mean: (matchup.points * variance + mean * luck) / (variance + luck), variance: (variance * luck) / (variance + luck) }
    }
    function all(opponents: number[]): Guess[] | null {
      // Once we take it, they cannot.
      const guesses = opponents.filter((id) => id !== championId).map(one)
      return guesses.length === 0 || guesses.includes(null) ? null : (guesses as Guess[])
    }
    const apart = spread && HIGHEST_OF_POOL * Math.sqrt(spread.variance)
    return {
      general: usual === null ? null : anyOf(Array<number>(POOL).fill(usual)),
      against(opponents) {
        const guesses = all(opponents)
        return guesses && anyOf(guesses.map(({ mean, variance }) => counterChance(mean, variance)))
      },
      games: [...own.values()].reduce((sum, { games }) => sum + games, 0),
      range: spread && { worst: spread.mean - apart!, best: spread.mean + apart! },
      worstOf(opponents) {
        const guesses = all(opponents)
        return guesses && lowestOf(guesses)
      },
    }
  }
  return (championId, role) => {
    const key = `${role} ${championId}`
    const found = known.get(key) ?? find(championId, role)
    known.set(key, found)
    return found
  }
}
