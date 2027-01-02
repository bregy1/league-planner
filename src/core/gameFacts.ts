// What no table of a game has, for an AI: lanes, swings, objectives, bans and every kill. spec: ASK-010.S1
import { opponentOf, type GameDetail, type GamePlayer } from './game'
import { lanesOfGame, type LaneLead } from './lanesOfGame'
import { LANES } from './laning'
import type { Kill } from './match'
import { leadOver, minuteOf, readings, type Minutes, type Moment } from './minutes'

export const OBJECTIVES = ['baron', 'dragon', 'riftHerald', 'horde', 'tower', 'inhibitor'] as const
export type Objective = (typeof OBJECTIVES)[number]
const OBJECTIVE_WORDS: Record<Objective, string> = { baron: 'barons', dragon: 'drakes', riftHerald: 'heralds', horde: 'voidgrubs', tower: 'towers', inhibitor: 'inhibitors' }

export interface TeamOfGame {
  side: number
  /** Names of champions. */
  bans: string[]
  objectives: Partial<Record<Objective, { count: number; first: boolean }>>
}
/** As far as it is stored. */
export interface MoreOfGame {
  teams: TeamOfGame[]
  /** Null: not known. */
  kills: Kill[] | null
}

/** Riot's map of Summoner's Rift, in the unit of its places. */
const MAP = { x: 14_870, y: 14_980 }
const PITS = [
  { name: 'Baron pit', right: 0.337, up: 0.699 },
  { name: 'drake pit', right: 0.663, up: 0.295 },
]
const NEAR_PIT = 0.11
const BASE = 0.33
const LANE_WIDTH = 0.17
const MID_WIDTH = 0.09
const BLUE = 100

/** In words, from the view of a side: what is `ours` lies on its half. */
export function placeName({ x, y }: { x: number; y: number }, side: number, [ours, theirs]: readonly [string, string]): string {
  const [right, up] = [x / MAP.x, y / MAP.y]
  const half = (blue: boolean) => (blue === (side === BLUE) ? ours : theirs)
  const pit = PITS.find((each) => Math.hypot(right - each.right, up - each.up) < NEAR_PIT)
  if (pit) return pit.name
  if (Math.hypot(right, up) < BASE) return `${half(true)} base`
  if (Math.hypot(1 - right, 1 - up) < BASE) return `${half(false)} base`
  if (Math.abs(right - up) < MID_WIDTH) return 'mid'
  const isTop = up > right
  if (isTop ? right < LANE_WIDTH || up > 1 - LANE_WIDTH : up < LANE_WIDTH || right > 1 - LANE_WIDTH) return isTop ? 'top' : 'bot'
  const part = isTop ? 'top side' : 'bot side'
  return Math.abs(right + up - 1) < MID_WIDTH ? `river ${part}` : `${half(right + up < 1)} jungle ${part}`
}

export interface Swing {
  /** Minutes. */
  from: number
  to: number
  /** In gold, from the view of my team. */
  change: number
  lead: number
}
const SWING = { minutes: 3, least: 1_000 }

/** The biggest changes of the lead within three minutes, none of them twice, in the order they happened. */
export function swingsOf(moments: Moment[], most = 3): Swing[] {
  const all = moments.flatMap((end, i) => {
    const start = moments[i - SWING.minutes]
    return start ? [{ from: minuteOf(start), to: minuteOf(end), change: end.lead - start.lead, lead: end.lead }] : []
  })
  const taken: Swing[] = []
  for (const swing of all.sort((a, b) => Math.abs(b.change) - Math.abs(a.change))) {
    if (taken.length === most || Math.abs(swing.change) < SWING.least) break
    if (taken.every(({ from, to }) => swing.to <= from || swing.from >= to)) taken.push(swing)
  }
  return taken.sort((a, b) => a.from - b.from)
}

const clockOf = (at: number) => `${Math.floor(at / 60_000)}:${String(Math.floor(at / 1_000) % 60).padStart(2, '0')}`
const LANE_WORDS: Record<(typeof LANES)[number], string> = { TOP: 'top', JUNGLE: 'jungle', MIDDLE: 'mid', BOTTOM: 'bot and support' }
const LEAD_WORDS: Record<LaneLead, string> = { farAhead: 'far ahead', ahead: 'ahead', even: 'even', behind: 'behind', farBehind: 'far behind' }

/** `words`: how both teams are called. Without anything known there is nothing. */
export function gameFacts(game: GameDetail, me: GamePlayer, minutes: Minutes | null, more: MoreOfGame | null, words: readonly [ours: string, theirs: string]): [name: string, value: unknown][] {
  const course = minutes?.state === 'stored' ? minutes.course : null
  const lanes = course && lanesOfGame(game, me, course)
  const over = (value: 'gold' | 'cs' | 'xp') => (course && opponentOf(game, me) ? readings(leadOver(game, me, course, value, 'lane')) : [])
  const [gold, cs, xp] = [over('gold'), over('cs'), over('xp')]
  const swings = course ? swingsOf(leadOver(game, me, course, 'gold', 'teams')) : []
  const teamOf = (own: boolean) => more?.teams.find(({ side }) => (side === me.side) === own)
  const both = <Value>(value: (team: TeamOfGame) => Value | null) => {
    const [mine, theirs] = [teamOf(true), teamOf(false)].map((team) => (team ? value(team) : null))
    return mine && theirs ? { [words[0]]: mine, [words[1]]: theirs } : null
  }
  const objectives = both(({ objectives }) => {
    const known = OBJECTIVES.filter((name) => objectives[name])
    if (known.length === 0) return null
    const first = known.filter((name) => objectives[name]!.first).map((name) => OBJECTIVE_WORDS[name])
    return { ...Object.fromEntries(known.map((name) => [OBJECTIVE_WORDS[name], objectives[name]!.count])), 'first of': first }
  })
  const bans = both((team) => (team.bans.length > 0 ? team.bans : null))
  const called = (number: number) => {
    const player = game.players.find((each) => each.number === number)
    return player ? `${player.side === me.side ? words[0] : words[1]} ${player.champion.name}` : 'somebody'
  }
  const kills = (more?.kills ?? []).map(({ at, x, y, killer, victim, helpers }) => {
    const by = killer === null ? 'no champion' : [killer, ...helpers].map(called).join(' + ')
    return `${clockOf(at)} ${by} > ${called(victim)}, ${placeName({ x, y }, me.side, words)}`
  })
  const facts: [string, unknown][] = [
    [
      'lanes',
      lanes && {
        'at minute': lanes.minute,
        ...Object.fromEntries(lanes.lanes.map(({ lane, gold, cs, xp, lead }) => [LANE_WORDS[lane], { gold, cs, xp, we: LEAD_WORDS[lead] }])),
      },
    ],
    ['own lane by minute', gold.length > 0 ? gold.map((moment, i) => ({ minute: minuteOf(moment), gold: moment.lead, cs: cs[i]?.lead, xp: xp[i]?.lead })) : null],
    ['biggest swings of team gold', swings.length > 0 ? swings.map(({ from, to, change, lead }) => ({ 'from minute': from, 'to minute': to, change, 'lead after it': lead })) : null],
    ['objectives', objectives],
    ['bans', bans],
    ['kills', kills.length > 0 ? kills : null],
  ]
  return facts.filter(([, value]) => value !== null)
}
