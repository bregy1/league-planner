// Which few minutes decided a game, and what happened in them. spec: GAME-010 to GAME-013
import { OBJECTIVES, type Kill, type Objective, type Taken } from './match'
import { minuteOf, type Moment } from './minutes'
import { placeOf, type Place } from './places'

/**
 * How a lead in team gold turns into a chance to win: x is `steep` times the lead in thousands, divided by the root of the minute
 * plus `early`. Measured on 894 stored games, and it held on games it was not made from: of those at 75%, 72% were won
 * (notes/2027-01-02-deciding-moments.md).
 */
export const CHANCE = { steep: 1.9, early: 2 }
/** What was seen in those games: of the ones it gave so much, so many were won. */
export const HELD = { games: 894, given: [0.55, 0.65, 0.75, 0.85, 0.95], won: [0.53, 0.62, 0.72, 0.82, 0.94] }
/** 0 to 1, for the side with this lead. `minute` can lie between two minutes. spec: GAME-013 */
export const chanceOf = (lead: number, minute: number): number => 1 / (1 + Math.exp((-CHANCE.steep * lead) / 1_000 / Math.sqrt(minute + CHANCE.early)))

const MINUTE = 60_000
/** In minutes; `least` in chance, `edge` as the part that the first and the last minute of a moment have to bring. */
export const MOMENT = { from: 2, longest: 3, least: 0.1, edge: 0.2, most: 5 }

/** All from the view of my team. */
export interface Deciding {
  /** Milliseconds since the start of the game. */
  start: number
  end: number
  /** What the lead changed by. */
  gold: number
  /** After it. */
  lead: number
  before: number
  after: number
  /** The game ends with it, mostly between two full minutes. */
  toEnd: boolean
}

/** `moments`: the lead of my team in gold, at every minute. spec: GAME-010.S1, GAME-010.S4 */
export function decidingMoments(moments: Moment[]): Deciding[] {
  const chances = moments.map(({ at, lead }) => chanceOf(lead, at / MINUTE))
  const found: (Deciding & { first: number; last: number; change: number })[] = []
  for (const [first, { at: start, lead: from }] of moments.entries()) {
    if (start < MOMENT.from * MINUTE) continue
    for (let last = first + 1; last <= Math.min(moments.length - 1, first + MOMENT.longest); last++) {
      const change = chances[last]! - chances[first]!
      const isPart = (minute: number) => Math.sign(change) * (chances[minute]! - chances[minute - 1]!) >= MOMENT.edge * Math.abs(change)
      if (Math.abs(change) < MOMENT.least || !isPart(first + 1) || !isPart(last)) continue
      const { at: end, lead } = moments[last]!
      found.push({ first, last, change, start, end, gold: lead - from, lead, before: chances[first]!, after: chances[last]!, toEnd: last === moments.length - 1 })
    }
  }
  const taken: typeof found = []
  for (const each of found.sort((a, b) => Math.abs(b.change) - Math.abs(a.change))) {
    if (taken.length === MOMENT.most) break
    if (taken.every(({ first, last }) => each.last <= first || each.first >= last)) taken.push(each)
  }
  return taken.sort((a, b) => a.start - b.start).map(({ first: _first, last: _last, change: _change, ...moment }) => moment)
}

export const STORY = { start: 3, thrown: 0.75 }
export interface Story {
  /** `from`: ahead to the end since this minute. `start`: since the first minutes. `behind`: the winner had less gold at the end. */
  kind: 'from' | 'start' | 'behind'
  minute: number
  /** When `from`: the moment the last change of sides lies in, by its place in the list. spec: GAME-011.S1 */
  snowball: number | null
  /** The highest chance of the side that lost, when it was high. spec: GAME-011.S4 */
  lost: { chance: number; minute: number } | null
}

/** `won`: my team. Null when nobody did, as after a remake. spec: GAME-011 */
export function storyOf(moments: Moment[], deciding: Deciding[], won: boolean | null): Story | null {
  const end = moments.at(-1)
  if (!end || won === null) return null
  const ahead = ({ lead }: Moment) => (won ? lead > 0 : lead < 0)
  const since = moments[moments.findLastIndex((moment) => !ahead(moment)) + 1]
  const best = moments
    .filter(({ at }) => at >= MOMENT.from * MINUTE)
    .map((moment) => ({ minute: minuteOf(moment), chance: chanceOf(won ? -moment.lead : moment.lead, moment.at / MINUTE) }))
    .reduce<Story['lost']>((most, each) => (most && most.chance >= each.chance ? most : each), null)
  const lost = best && best.chance >= STORY.thrown ? best : null
  if (!since) return { kind: 'behind', minute: minuteOf(end), snowball: null, lost }
  const minute = minuteOf(since)
  if (minute <= STORY.start) return { kind: 'start', minute, snowball: null, lost }
  const at = deciding.findIndex(({ start, end }) => start < since.at && since.at <= end)
  return { kind: 'from', minute, snowball: at === -1 ? null : at, lost }
}

export interface PlayerOnSide {
  number: number
  side: number
}
export interface Happened {
  /** In the order they happened. */
  kills: Kill[]
  taken: Taken[]
  /** Kills of champions by champions. */
  mine: number
  theirs: number
  /** Where at least half of the deaths were, and more than anywhere else. */
  place: Place | null
}

/** What fell between two minutes. A minute has the gold of everything up to it. spec: GAME-010.S2 */
export function happenedIn({ start, end }: Pick<Deciding, 'start' | 'end'>, kills: Kill[], taken: Taken[], players: PlayerOnSide[], side: number): Happened {
  const isIn = ({ at }: { at: number }) => at > start && at <= end
  const here = kills.filter(isIn)
  const isOurs = (number: number) => players.find((player) => player.number === number)?.side === side
  const by = (own: boolean) => here.filter(({ killer }) => killer !== null && isOurs(killer) === own).length
  const places = here.map((kill) => placeOf(kill, side))
  const isMost = (place: Place) => 2 * countOf(places, place) >= places.length && places.every((each) => each === place || countOf(places, each) < countOf(places, place))
  return { kills: here, taken: taken.filter(isIn), mine: by(true), theirs: by(false), place: places.find(isMost) ?? null }
}
const countOf = (places: Place[], wanted: Place) => places.filter((place) => place === wanted).length

/** By side and kind, as Riot says it about the whole game. */
export type Totals = { side: number; objectives: Partial<Record<Objective, { count: number }>> }[]
/** Only the kinds whose number is right for both teams: how Riot writes them in the minutes is not documented. spec: GAME-012.S3 */
export function trueTaken(taken: Taken[], totals: Totals): Taken[] {
  const isTrue = (what: Objective) => totals.length === 2 && totals.every(({ side, objectives }) => objectives[what]?.count === taken.filter((each) => each.what === what && each.side === side).length)
  const kinds = OBJECTIVES.filter(isTrue)
  return taken.filter(({ what }) => kinds.includes(what))
}

/** Voidgrubs that fell this close together are one line. */
const ONE_GO = 45_000
export type Event = { kind: 'kill'; at: number; kill: Kill } | { kind: 'taken'; at: number; taken: Taken; count: number }
/** spec: GAME-012.S1, GAME-012.S2 */
export function eventsOf({ kills, taken }: Pick<Happened, 'kills' | 'taken'>): Event[] {
  const fallen: (Event & { kind: 'taken' })[] = []
  for (const each of taken) {
    const before = fallen.findLast((event) => event.taken.what === each.what && event.taken.side === each.side)
    if (each.what === 'horde' && before && each.at - before.at <= ONE_GO) before.count++
    else fallen.push({ kind: 'taken', at: each.at, taken: each, count: 1 })
  }
  return [...kills.map((kill): Event => ({ kind: 'kill', at: kill.at, kill })), ...fallen].sort((a, b) => a.at - b.at)
}
