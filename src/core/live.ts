// The running game: who plays which lane, what stands out, and what to do in my lane. spec: LIVE-002 to LIVE-005
import { CLASH_QUEUES, COUNTED_QUEUES, modeName, ROLES, type Mode, type RankQueue, type Role } from './match'
import { DIVISIONS, TIERS } from './rank'
import { smurfOf, type Smurf, type SmurfSign } from './smurf'
import { RATING_STEPS, type Champion, type MatchupRow, type Rank } from './types'
import type { RegionId } from './regions'

/** Riot's numbers of the spells that say something about the lane. */
export const SMITE = 11
const FLASH = 4
/**
 * How often the second spell, the one that is not Flash, was played in each lane: in steps of 5%, from 31,980 players of
 * 7,995 stored teams, the junglers left out. At least 1, so that nothing is impossible. spec: A-480
 */
export const SPELL_LANES: Partial<Record<number, Record<Exclude<Role, 'JUNGLE'>, number>>> = {
  1: { TOP: 1, MIDDLE: 5, BOTTOM: 90, UTILITY: 1 },
  3: { TOP: 15, MIDDLE: 10, BOTTOM: 25, UTILITY: 50 },
  6: { TOP: 55, MIDDLE: 25, BOTTOM: 20, UTILITY: 1 },
  7: { TOP: 1, MIDDLE: 1, BOTTOM: 1, UTILITY: 100 },
  12: { TOP: 40, MIDDLE: 55, BOTTOM: 10, UTILITY: 1 },
  14: { TOP: 35, MIDDLE: 30, BOTTOM: 1, UTILITY: 30 },
  21: { TOP: 1, MIDDLE: 5, BOTTOM: 95, UTILITY: 1 },
}
/** Of the lanes of those teams so many percent are right, and in so many percent of the teams all five. */
export const TESTED = { lanes: 96, teams: 90 }
/** A lane that is less sure than this has a "?". spec: LIVE-003.S2 */
export const SURE_LANE = 0.8
/** A champion that was never seen in a lane may be there all the same. */
const NEVER = 0.002

export interface LaneGuess {
  role: Role
  sure: boolean
  /** How sure, from 0 to 1. */
  chance: number
  /** The lane it is in otherwise. */
  other: Role | null
}

/** How often a champion is played in each role. */
export type Plays = ReadonlyMap<number, Partial<Record<Role, number>>>

const orders = (rest: readonly Role[]): Role[][] => (rest.length === 0 ? [[]] : rest.flatMap((role) => orders(rest.filter((each) => each !== role)).map((more) => [role, ...more])))
const ORDERS = orders(ROLES)

/** How much speaks for a player in a lane. */
export function laneWeight({ championId, spells }: { championId: number; spells: readonly number[] }, role: Role, plays: Plays): number {
  const games = plays.get(championId)
  const all = Object.values(games ?? {}).reduce((sum, value) => sum + value, 0)
  const share = all === 0 ? 1 / ROLES.length : (games![role] ?? 0) / all + NEVER
  const lanes = SPELL_LANES[spells.find((spell) => spell !== FLASH) ?? 0]
  return share * (lanes ? (role === 'JUNGLE' ? 1 : lanes[role]) : 1)
}

/** The best of all 120 ways to put five players in five lanes. Null when they are not five. spec: LIVE-003.S1, LIVE-003.S2 */
export function guessLanes(team: { championId: number; spells: readonly number[] }[], plays: Plays): LaneGuess[] | null {
  if (team.length !== ROLES.length) return null
  const smites = team.flatMap(({ spells }, i) => (spells.includes(SMITE) ? [i] : []))
  const jungler = smites.length === 1 ? smites[0]! : null
  const weights = team.map((player) => new Map(ROLES.map((role) => [role, laneWeight(player, role, plays)])))
  const chances = team.map(() => new Map<Role, number>())
  let best: { weight: number; order: Role[] } = { weight: -1, order: [] }
  let sum = 0
  for (const order of ORDERS) {
    if (jungler !== null && order[jungler] !== 'JUNGLE') continue
    const weight = order.reduce((product, role, i) => product * weights[i]!.get(role)!, 1)
    sum += weight
    order.forEach((role, i) => chances[i]!.set(role, (chances[i]!.get(role) ?? 0) + weight))
    if (weight > best.weight) best = { weight, order }
  }
  return best.order.map((role, i) => {
    const chance = chances[i]!.get(role)! / sum
    const other = [...chances[i]!].filter(([each]) => each !== role).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
    return { role, chance, sure: chance >= SURE_LANE, other: chance >= SURE_LANE ? null : other }
  })
}

/** The queue of games with a tournament code, and of those somebody made by hand. */
const TOURNAMENT = 3130
const CUSTOM = 0
/** What the queue of a running game is called. */
export type LiveQueue = RankQueue | Mode | 'clash' | 'tournament' | 'custom'
export function liveQueue(queueId: number | null, mode: string): LiveQueue {
  if (mode === 'CHERRY') return 'arena'
  if (queueId === null || queueId === CUSTOM) return 'custom'
  if (queueId === TOURNAMENT) return 'tournament'
  return COUNTED_QUEUES[queueId as keyof typeof COUNTED_QUEUES] ?? (CLASH_QUEUES.includes(queueId) ? 'clash' : modeName(queueId))
}
/** The ranked queue whose rank counts in this game, or null. */
export const rankedQueue = (queue: LiveQueue): RankQueue | null => (queue === 'solo' || queue === 'flex' || queue === 'fives' ? queue : null)

/** A rank with its record of this season, when Riot says it. */
export interface Standing extends Rank {
  wins: number | null
  losses: number | null
}
export type Standings = Partial<Record<RankQueue, Standing>>

/** The rank in the queue of the game, and else that of solo or flex with its name. spec: LIVE-002.S3 */
export function shownStanding(standings: Standings, queue: LiveQueue): { queue: RankQueue; standing: Standing } | null {
  const own = rankedQueue(queue) ?? 'solo'
  const found = [own, ...(['solo', 'flex'] as const)].find((each) => standings[each])
  return found ? { queue: found, standing: standings[found]! } : null
}

/** A tier has four of these, and from Master on 100 LP are one. spec: LIVE-005.S5 */
export const PER_TIER = DIVISIONS.length
export function stepsOf({ tier, division, points }: Rank): number {
  const isDivided = TIERS.indexOf(tier) < TIERS.indexOf('MASTER')
  return isDivided ? PER_TIER * TIERS.indexOf(tier) + Math.max(0, DIVISIONS.indexOf(division)) + Math.min(points, 100) / 100 : PER_TIER * TIERS.indexOf('MASTER') + points / 100
}
/** With fewer known ranks nobody is above or below the others. */
export const ENOUGH_RANKS = 5
/** The one in the middle of the ranks of a game. Null with too few of them. */
export function middleRank(ranks: Rank[]): number | null {
  if (ranks.length < ENOUGH_RANKS) return null
  const steps = ranks.map(stepsOf).sort((a, b) => a - b)
  const half = Math.floor(steps.length / 2)
  return steps.length % 2 === 1 ? steps[half]! : (steps[half - 1]! + steps[half]!) / 2
}

/** spec: LIVE-005.S1 */
export const ONE_TRICK_LIVE = { share: 0.5, points: 100_000 }
/** spec: LIVE-005.S2 */
export const NEW_TO_IT = 2_000
const MOST_LABELS = 2

export type LiveLabel = { kind: 'smurf'; sign: SmurfSign; smurf: Smurf } | { kind: 'oneTrick'; share: number } | { kind: 'above' | 'below'; steps: number } | { kind: 'new' }

export interface LiveNumbers {
  /** Null: Riot did not say. */
  standings: Standings | null
  level: number | null
  /** On the champion of this game, and on all together. */
  mastery: { champion: number; all: number } | null
}

/** In the order of LIVE-005.S6, and at most two. `middle`: of the ranks in the queue of this game. */
export function liveLabels({ standings, level, mastery }: LiveNumbers, queue: LiveQueue, middle: number | null): LiveLabel[] {
  const labels: LiveLabel[] = []
  const solo = standings?.solo
  const smurf = smurfOf({ rank: solo ?? null, level, solo: { games: (solo?.wins ?? 0) + (solo?.losses ?? 0), wins: solo?.wins ?? 0 } })
  if (smurf) labels.push({ kind: 'smurf', sign: smurf.sign, smurf })
  if (mastery && mastery.champion >= ONE_TRICK_LIVE.points && mastery.champion >= ONE_TRICK_LIVE.share * mastery.all) labels.push({ kind: 'oneTrick', share: mastery.champion / mastery.all })
  const ranked = rankedQueue(queue)
  const here = ranked && standings?.[ranked]
  const steps = here && middle !== null ? stepsOf(here) - middle : 0
  if (Math.abs(steps) >= PER_TIER) labels.push({ kind: steps > 0 ? 'above' : 'below', steps: Math.abs(steps) })
  if (mastery && mastery.champion < NEW_TO_IT) labels.push({ kind: 'new' })
  return labels.slice(0, MOST_LABELS)
}

/** So much gold at 15 minutes is a lane that is won or lost. spec: LIVE-004.S1 */
export const LANE_GOLD = 100
export interface LaneCall {
  matchup: 'easy' | 'even' | 'hard' | null
  lane: 'won' | 'even' | 'lost' | null
}
/** `points`: of the matchup, as the page shows them. `gold`: my lead at 15 minutes. spec: LIVE-004.S1, LIVE-004.S2 */
export function laneCall(points: number | null, gold: number | null): LaneCall {
  const rounded = points === null ? null : Math.round(10 * points) / 10
  return {
    matchup: rounded === null ? null : rounded >= RATING_STEPS.even ? 'easy' : rounded <= -RATING_STEPS.even ? 'hard' : 'even',
    lane: gold === null ? null : Math.round(gold) >= LANE_GOLD ? 'won' : Math.round(gold) <= -LANE_GOLD ? 'lost' : 'even',
  }
}

/** What to do in the lane, by who wins it early and by the matchup. Several say the same. spec: LIVE-004.S1, LIVE-004.S2 */
export const CALLS: Record<NonNullable<LaneCall['lane']> | 'none', Record<NonNullable<LaneCall['matchup']> | 'none', string>> = {
  won: { easy: 'won', even: 'won', hard: 'won.hard', none: 'won' },
  even: { easy: 'even.easy', even: 'even', hard: 'even.hard', none: 'even' },
  lost: { easy: 'lost.easy', even: 'lost', hard: 'lost.hard', none: 'lost' },
  none: { easy: 'matchup.easy', even: 'matchup.even', hard: 'matchup.hard', none: 'none' },
}
export const callOf = ({ lane, matchup }: LaneCall): string => CALLS[lane ?? 'none'][matchup ?? 'none']

/** The enemies I meet in my lane, the one of my own role first. spec: LIVE-004.S5 */
export const laneMates: Record<Role, Role[]> = { TOP: ['TOP'], JUNGLE: ['JUNGLE'], MIDDLE: ['MIDDLE'], BOTTOM: ['BOTTOM', 'UTILITY'], UTILITY: ['UTILITY', 'BOTTOM'] }

/** In which order the players are asked for: my lane, the other enemies, my team, and me. spec: LIVE-002.S1 */
export function loadOrder<Player extends { side: number; role: Role | null }>(players: Player[], me: Player | null): Player[] {
  if (!me) return players
  const lane = me.role ? laneMates[me.role] : []
  const place = (player: Player) => {
    if (player === me) return 9
    if (player.side === me.side) return 8
    const at = player.role ? lane.indexOf(player.role) : -1
    return at < 0 ? 7 : at
  }
  return players.toSorted((a, b) => place(a) - place(b))
}

export interface LivePlayer {
  /** The place in Riot's answer, which stays the same. */
  number: number
  side: number
  champion: Champion
  /** Null when the game has no lanes. */
  lane: LaneGuess | null
  isMe: boolean
  /** Riot does not say who it is. spec: LIVE-007 */
  isHidden: boolean
  isBot: boolean
  /** Null: nobody has said it. */
  name: string | null
  tag: string
  /** `waiting`: it is being asked. `failed`: some of it is missing, and it is asked for again. */
  state: 'waiting' | 'there' | 'failed'
  shown: { queue: RankQueue; standing: Standing } | null
  numbers: LiveNumbers
  labels: LiveLabel[]
  /** Of a team in this app. spec: LIVE-008.S1 */
  known: { playerId: string; name: string } | null
}

/** One enemy of my lane. */
export interface LiveEnemy {
  champion: Champion
  role: Role
  /** My matchup with it: my record and my note, and the public numbers when it has my own role. */
  row: MatchupRow
  /** My lead at 15 minutes. */
  gold: number | null
  call: LaneCall
  /** It has my role, so there are numbers for it. */
  isMine: boolean
  /** Its numbers are still being fetched. */
  isLoading: boolean
}

export interface LiveGame {
  id: string
  /** `rift`: five lanes. `lists`: two teams without lanes. `arena`: nobody knows who plays with whom. */
  kind: 'rift' | 'lists' | 'arena'
  queue: LiveQueue
  account: { id: string; name: string; tag: string; region: RegionId }
  /** Null while it loads. */
  startedAt: number | null
  isOver: boolean
  /** My team first. With `isMine` false nobody knows which one it is. */
  sides: number[]
  isMine: boolean
  /** By lane, and else as Riot lists them. */
  players: LivePlayer[]
  /** Of how many players everything is there, and of how many something can be asked. */
  done: number
  askable: number
}

/** spec: LIVE-006 */
export const LIVE_SITES = ['opgg', 'porofessor'] as const
export type LiveSite = (typeof LIVE_SITES)[number]
/** Whose page: one player of the game, one of the ticked accounts, or the whole game. */
export type LiveWhom = { player: number } | { account: string } | null

export type LiveState = 'noAccount' | 'noneTicked' | 'noKey' | 'rejected' | 'looking' | 'pausing' | 'stopped' | 'found'
export interface LiveGamePage {
  state: LiveState
  /** Why Riot could not be asked the last time. */
  problem: 'offline' | 'refused' | 'server' | null
  /** How often all accounts were asked. */
  looks: number
  /** When it asks again, and until when it does so by itself. */
  nextAt: number | null
  until: number | null
  accounts: { id: string; name: string; tag: string; region: RegionId; lastGameAt: number | null; state: 'asking' | 'none' | 'failed' | 'open' }[]
  game: LiveGame | null
  /** The enemies of my lane. None without a lane. */
  lane: LiveEnemy[]
}
