// How the lead in a game moved, minute by minute. spec: GAME-005
import type { Course, Kill, Taken } from './match'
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
export type StoredMinutes = Stored | { state: 'open' | 'gone' }
interface Stored {
  state: 'stored'
  course: Pick<Course, 'times' | 'players'>
  /** What happened in these minutes. Without it the minutes are shown all the same. spec: GAME-012 */
  happened: {
    /**
     * `known`: all there is. `open`: Riot can be asked for the rest, which was not kept when the minutes were loaded. `gone`: Riot has
     * no more. `noKey`, `failed`: as for the minutes. spec: GAME-006.S7
     */
    state: 'known' | 'open' | 'gone' | 'noKey' | 'failed'
    /** Null: not known. */
    kills: Kill[] | null
    /** Only those that were checked. */
    taken: Taken[]
  }
}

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
export const minuteOf = ({ at }: Pick<Moment, 'at'>): number => Math.floor(at / MINUTE)

/** The moments of the table: each fifth minute, and the end. spec: GAME-005.S4 */
export function readings(moments: Moment[]): Moment[] {
  const end = moments.at(-1)
  if (!end) return []
  // A game that ends at 25:10 has no column for 25 minutes beside the end.
  const fifths = moments.filter((moment) => minuteOf(moment) > 0 && minuteOf(moment) % 5 === 0 && minuteOf(moment) < minuteOf(end))
  return [...fifths, end]
}

/** A side that led by less than this share of what the other one reached never really led. */
const WORTH_A_NAME = 0.1
/** The highest lead of my side and of the other one. Null for a side that never led, or by next to nothing. spec: GAME-005.S1 */
export function highest(moments: Moment[]): { mine: Moment | null; theirs: Moment | null } {
  const top = (sign: 1 | -1) => moments.reduce<Moment | null>((best, moment) => (sign * moment.lead > (best ? sign * best.lead : 0) ? moment : best), null)
  const [mine, theirs] = [top(1), top(-1)]
  const [a, b] = [mine?.lead ?? 0, -(theirs?.lead ?? 0)]
  return { mine: a >= b * WORTH_A_NAME ? mine : null, theirs: b >= a * WORTH_A_NAME ? theirs : null }
}

/** How high the graph is, and round numbers for its lines, with 0 among them. A side with next to nothing gets a narrow strip only. */
export function scaleOf(moments: Moment[], most = 5): { low: number; high: number; lines: number[] } {
  const all = moments.map(({ lead }) => lead)
  const [low, high] = [Math.min(0, ...all), Math.max(0, ...all)]
  const rough = (high - low) / (most - 1) || 1
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = Math.max(1, [1, 2, 5, 10].map((each) => each * power).find((each) => each >= rough)!)
  // A game without any difference still needs a height.
  if (low === high) return { low: -step, high: step, lines: [-step, 0, step] }
  /** In steps: whole ones, or a quarter when that is enough. */
  const reach = (n: number) => (n === 0 ? 0 : n <= step / 4 ? 0.25 : Math.ceil(n / step))
  const [below, above] = [reach(-low), reach(high)]
  const [from, to] = [0 - Math.floor(below), Math.floor(above)]
  return { low: 0 - below * step, high: above * step, lines: Array.from({ length: to - from + 1 }, (_, i) => (from + i) * step) }
}
