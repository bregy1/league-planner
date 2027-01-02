// The pictures of the reality check, to the scale of their numbers. spec: REAL-006, REAL-007
import type { PlayMode, RealityResult } from './reality'

const HOUR = 3_600
/** A column is a day and a night when a square is an hour. */
export const SQUARES_HIGH = 24

/** How much time a square is. spec: REAL-006.S2 */
export const squareOf = (seconds: number) => (seconds < 60 * HOUR ? HOUR / 6 : seconds <= 1_800 * HOUR ? HOUR : 10 * HOUR)

/** How many squares each mode has. Together they are as many as the whole time has. spec: REAL-006 */
export function squaresOf(modes: RealityResult['modes'], square: number): { mode: PlayMode; squares: number }[] {
  let seconds = 0
  let before = 0
  return modes.map(({ mode, seconds: own }) => {
    seconds += own
    const until = Math.round(seconds / square)
    const squares = until - before
    before = until
    return { mode, squares }
  })
}

/** How many one figure stands for: 1, 2, 5, 10, 20, 50, 100 and so on. spec: REAL-007.S5 */
export function figureOf(count: number, most: number): number {
  for (let ten = 1; ; ten *= 10) for (const step of [1, 2, 5]) if (count / (ten * step) <= most) return ten * step
}

export interface Box {
  x: number
  y: number
  w: number
  h: number
}
/**
 * Divides a box, in percent, so that each area is as large as its share, and as close to a square as possible: row by row along the
 * shorter side of what is left, each as long as its boxes get better by it. The largest first. `aspect`: how much wider than high the box is.
 * spec: REAL-007.S1
 */
export function shares(values: number[], aspect: number): Box[] {
  const boxes: Box[] = []
  const sumOf = (some: number[]) => some.reduce((sum, value) => sum + value, 0)
  let [x, y, w, h] = [0, 0, aspect, 1]
  let rest = values
  while (rest.length > 0) {
    const scale = (w * h) / Math.max(sumOf(rest), Number.MIN_VALUE)
    const side = Math.min(w, h)
    /** How far the worst box of such a row is from a square. */
    const worst = (row: number[]) => {
      const depth = (sumOf(row) * scale) / side
      return Math.max(...row.map((value) => (value * scale) / depth).flatMap((length) => [length / depth, depth / length]))
    }
    let n = 1
    while (n < rest.length && worst(rest.slice(0, n + 1)) <= worst(rest.slice(0, n))) n++
    const row = rest.slice(0, n)
    rest = rest.slice(n)
    const depth = (sumOf(row) * scale) / side
    let along = 0
    for (const value of row) {
      const length = (value * scale) / depth
      boxes.push(h <= w ? { x, y: y + along, w: depth, h: length } : { x: x + along, y, w: length, h: depth })
      along += length
    }
    if (h <= w) [x, w] = [x + depth, w - depth]
    else [y, h] = [y + depth, h - depth]
  }
  return boxes.map((box) => ({ x: (100 * box.x) / aspect, y: 100 * box.y, w: (100 * box.w) / aspect, h: 100 * box.h }))
}

/** Below this share of them a champion has no picture of its own, because nobody could see it. */
const SEEN = 0.03
/** Who gets a picture, and what the others have together. spec: REAL-007.S1 */
export function pictured({ champions, otherChampions }: Pick<RealityResult, 'champions' | 'otherChampions'>) {
  const all = champions.reduce((sum, { seconds }) => sum + seconds, 0)
  const shown = champions.filter(({ seconds }) => seconds >= all * SEEN)
  const small = champions.slice(shown.length)
  return { shown, others: { champions: otherChampions.champions + small.length, seconds: otherChampions.seconds + small.reduce((sum, { seconds }) => sum + seconds, 0) } }
}

/** What a Long Sword costs. Each is a metre long (A-457). */
const SWORD = 350
export const LANDMARKS = [
  ...([['giraffe', 5], ['liberty', 93], ['eiffel', 330], ['burj', 828], ['matterhorn', 4_478]] as const),
  ...([['everest', 8_849], ['airliner', 11_000], ['jump', 39_000], ['space', 100_000]] as const),
] as const
export type Landmark = (typeof LANDMARKS)[number][0]
/** So that their names do not lie on each other, and so many at most. */
const APART = 0.075
const MOST_MARKS = 4

/** The tower of all Long Swords, and what stands beside it, the highest first. spec: REAL-007.S4 */
export function towerOf(gold: number): { metres: number; marks: { name: Landmark; metres: number; share: number }[] } {
  const metres = Math.floor(gold / SWORD)
  const marks: { name: Landmark; metres: number; share: number }[] = []
  for (const [name, height] of LANDMARKS.toReversed()) {
    const share = height / metres
    if (share > 1 || share < 0.02 || marks.length === MOST_MARKS) continue
    if (marks.every((mark) => mark.share - share >= APART)) marks.push({ name, metres: height, share })
  }
  return { metres, marks }
}

/** The day has four parts when there are only a few games. spec: REAL-008.S2 */
const FEW_GAMES = 50
/** The hours by weekday, from Monday, in 24 or in 4 parts. */
export function weekOf({ hours, games }: Pick<RealityResult, 'hours' | 'games'>): { parts: number; days: number[][]; top: { day: number; part: number; seconds: number } } {
  const parts = games < FEW_GAMES ? 4 : 24
  const size = 24 / parts
  const days = Array.from({ length: 7 }, (_, day) =>
    Array.from({ length: parts }, (_, part) => hours.slice(day * 24 + part * size, day * 24 + (part + 1) * size).reduce((sum, seconds) => sum + seconds, 0)),
  )
  const top = { day: 0, part: 0, seconds: -1 }
  days.forEach((row, day) => row.forEach((seconds, part) => seconds > top.seconds && Object.assign(top, { day, part, seconds })))
  return { parts, days, top }
}

/** Is this place inside a large "?", 100 wide and 150 high? An open ring, a stem and a dot. */
function inQuestionMark(x: number, y: number): boolean {
  const ring = Math.hypot(x - 50, y - 46)
  if (ring <= 45 && ring >= 21 && (x >= 50 || y <= 46)) return true
  return (x >= 38 && x <= 62 && y >= 67 && y <= 106) || Math.hypot(x - 50, y - 132) <= 15
}
/** Exactly so many places inside a large "?", and how far apart they are: as far as they can be. spec: REAL-007.S5 */
export function questionMark(count: number): { places: [x: number, y: number][]; wide: number; high: number } {
  for (let wide = 24; ; wide *= 0.96) {
    const high = wide * 1.3
    const places: [number, number][] = []
    for (let y = high / 2; y < 150; y += high) for (let x = (100 % wide) / 2 + wide / 2; x < 100; x += wide) if (inQuestionMark(x, y)) places.push([x, y])
    // What is too much is taken out all over the picture, and not at its end.
    if (places.length >= count) return { wide, high, places: places.filter((_, i) => Math.floor(((i + 1) * count) / places.length) > Math.floor((i * count) / places.length)) }
  }
}
