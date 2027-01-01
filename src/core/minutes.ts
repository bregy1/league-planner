// How the lead in a game moved, minute by minute. spec: GAME-005
import type { Course } from './match'
import { opponentOf, type NumbersOfGame, type PlayerOfGame } from './game'

export const MINUTE_VALUES = ['gold', 'xp', 'cs'] as const
export type MinuteValue = (typeof MINUTE_VALUES)[number]
/** Both teams, or me and my lane opponent. */
export const SIDES_OF_LEAD = ['teams', 'lane'] as const
export type SidesOfLead = (typeof SIDES_OF_LEAD)[number]

/**
 * The minutes of a game, or why there are none. `open`: Riot can be asked for them. `noKey`: only with a key. `gone`: Riot has them
 * no longer. `failed`: no answer just now. spec: GAME-006
 */
export type Minutes = StoredMinutes | { state: 'noKey' | 'failed' }
/** What is known without asking whether Riot can be asked. */
export type StoredMinutes = { state: 'stored'; course: Pick<Course, 'times' | 'players'> } | { state: 'open' | 'gone' }

/** The numbers of both sides at one moment. */
export interface Moment {
  /** Milliseconds since the start of the game. */
  at: number
  mine: number
  theirs: number
  lead: number
}

/** Every minute and the end, or nothing when one of the sides is not in the course. */
export function leadOver(game: NumbersOfGame, me: PlayerOfGame, course: Pick<Course, 'times' | 'players'>, value: MinuteValue, sides: SidesOfLead): Moment[] {
  const opponent = opponentOf(game, me)
  const players = sides === 'teams' ? game.players : opponent ? [me, opponent] : []
  const numbersOf = (own: boolean) =>
    players.filter(({ side }) => (side === me.side) === own).map(({ number }) => course.players.find((player) => player.number === number)?.[value])
  const [mine, theirs] = [numbersOf(true), numbersOf(false)]
  if (mine.length === 0 || theirs.length === 0 || [...mine, ...theirs].includes(undefined)) return []
  const sum = (numbers: (number[] | undefined)[], i: number) => numbers.reduce((all, each) => all + each![i]!, 0)
  return course.times.map((at, i) => {
    const [a, b] = [sum(mine, i), sum(theirs, i)]
    return { at, mine: a, theirs: b, lead: a - b }
  })
}

const MINUTE = 60_000
/** Riot's minutes are a few milliseconds late and never early. */
export const minuteOf = ({ at }: Moment): number => Math.floor(at / MINUTE)

/** The moments of the table: each fifth minute, and the end. spec: GAME-005.S4 */
export function readings(moments: Moment[]): Moment[] {
  const end = moments.at(-1)
  if (!end) return []
  // A game that ends at 25:10 has no column for 25 minutes beside the end.
  const fifths = moments.filter((moment) => minuteOf(moment) > 0 && minuteOf(moment) % 5 === 0 && minuteOf(moment) < minuteOf(end))
  return [...fifths, end]
}

/** The highest lead of my side and of the other one. Null for a side that never led. spec: GAME-005.S1 */
export function highest(moments: Moment[]): { mine: Moment | null; theirs: Moment | null } {
  const top = (sign: 1 | -1) => moments.reduce<Moment | null>((best, moment) => (sign * moment.lead > (best ? sign * best.lead : 0) ? moment : best), null)
  return { mine: top(1), theirs: top(-1) }
}

/** Round numbers for the lines of the graph, from below the lowest to above the highest, with 0 among them. */
export function scaleOf(moments: Moment[], lines = 5): number[] {
  const all = moments.map(({ lead }) => lead)
  const [low, high] = [Math.min(0, ...all), Math.max(0, ...all)]
  const rough = (high - low) / (lines - 1) || 1
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = Math.max(1, [1, 2, 5, 10].map((each) => each * power).find((each) => each >= rough)!)
  const [from, to] = [Math.floor(low / step), Math.ceil(high / step)]
  const found = Array.from({ length: to - from + 1 }, (_, i) => (from + i) * step)
  // A game without any difference still needs a height.
  return found.length > 1 ? found : [-step, 0, step]
}
