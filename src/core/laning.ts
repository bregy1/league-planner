// Who wins which lane, as far as the champions say it: stored matches and labels. spec: SCOUT-042
// The numbers are measured in notes/2026-12-31-laning-tested.md.
import type { Side } from './fixture'
import { labelsOf, SNOWBALL, sourceLabels } from './labels'
import { ROLES, type Role } from './match'
import type { Kit, LabelChange } from './traits'

/** Ranked solo, flex and Ranked 5s. */
export const LANE_QUEUES: readonly number[] = [420, 440, 710]
/** So many games are added to the ones with the champion, for the lanes won and for the minions. */
export const PULL = { won: 100, minions: 20 } as const
/** With fewer games in the role nothing is said about a champion. */
export const ENOUGH = 20
/** Points between the two chances from which on a lane is winning, and hard winning. */
export const CALL = { winning: 4, hard: 9 } as const
/** Minions at 10 minutes from which on a side shoves. */
export const SHOVES = 5
/**
 * A lane with two or more champions that snowball is volatile: it is won clearly so many times as often as the average one.
 * The jungle is not, and is missing here. Measured: notes/2026-12-31-laning-tested.md, "Second test".
 */
export const VOLATILE: Partial<Record<Lane, number>> = { TOP: 1.5, MIDDLE: 1.5, BOTTOM: 1.25 }
/** Not tested in the jungle, so nothing is said there about who shoves. */
const SHOVED: ReadonlySet<Lane> = new Set(['TOP', 'MIDDLE', 'BOTTOM'])

export const LANES = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM'] as const
export type Lane = (typeof LANES)[number]
/** Bot is one 2v2. */
export const rolesOf = (lane: Lane): readonly Role[] => (lane === 'BOTTOM' ? ['BOTTOM', 'UTILITY'] : [lane])

/** `tested`: checked against stored matches. `label`: what somebody says about a champion. */
export type Origin = 'tested' | 'label'
export interface Said<T> {
  value: T
  origin: Origin
}

/** Champion and role, added up over the stored matches. */
export interface LaneSum {
  championId: number
  role: Role
  games: number
  won: number
  lost: number
  /** Minions ahead of the lane opponent at 10 minutes, added up. */
  ahead: number
}

/** What Riot's answer says about one player. */
export interface LaneAnswer {
  teamId: number
  teamPosition: string
  championId: number
  challenges?: { laningPhaseGoldExpAdvantage?: number; laneMinionsFirst10Minutes?: number; jungleCsBefore10Minutes?: number }
}

/**
 * What one match adds, one game for each player. Null: the match counts for nothing, because the ten do not play ten
 * different places, or because Riot says too little about one of them.
 */
export function laneSumsOf(players: LaneAnswer[]): Omit<LaneSum, 'games'>[] | null {
  const places = new Map(players.map((player) => [`${player.teamId} ${player.teamPosition}`, player]))
  if (players.length !== 10 || places.size !== 10 || new Set(players.map((player) => player.teamId)).size !== 2) return null
  const found = players.flatMap((player) => {
    const role = ROLES.find((each) => each === player.teamPosition)
    const other = players.find((each) => each.teamId !== player.teamId && each.teamPosition === player.teamPosition)
    if (!role || !other) return []
    const minions = ({ challenges }: LaneAnswer) => (role === 'JUNGLE' ? challenges?.jungleCsBefore10Minutes : challenges?.laneMinionsFirst10Minutes)
    const [mark, theirMark] = [player, other].map(({ challenges }) => challenges?.laningPhaseGoldExpAdvantage)
    const [mine, their] = [minions(player), minions(other)]
    if (mark === undefined || theirMark === undefined || mine === undefined || their === undefined) return []
    return [{ championId: player.championId, role, won: mark === 1 ? 1 : 0, lost: theirMark === 1 ? 1 : 0, ahead: mine - their }]
  })
  return found.length === 10 ? found : null
}

/** The labels these statements rest on. */
export type DraftLabel = 'scales' | 'snowball' | 'hard-cc' | 'front' | 'protect'
export type DraftLabels = ReadonlyMap<number, ReadonlySet<DraftLabel>>

/** Which label that comes with the app means what. */
const BUILT: Partial<Record<string, DraftLabel>> = { late: 'scales', snowball: 'snowball', 'control-strong': 'hard-cc', front: 'front', protect: 'protect' }

/** What each champion has, with the changes by hand, as on the page of the labels. */
export function draftLabelsOf(kits: Kit[], changes: LabelChange[]): DraftLabels {
  const sourced = new Map(kits.map((kit) => [kit.championId, sourceLabels(kit)]))
  const ids = new Set([...sourced.keys(), ...SNOWBALL, ...changes.map(({ championId }) => championId)])
  return new Map(
    [...ids].map((id) => {
      const of = (value: LabelChange['value']) => changes.filter((change) => change.championId === id && change.value === value).map(({ label }) => label)
      const labels = labelsOf({ source: sourced.get(id) ?? sourceLabels(undefined, id), added: of('yes'), removed: of('no') })
      return [id, new Set([...labels].flatMap((label) => BUILT[label] ?? []))] as const
    }),
  )
}

/** Of one champion in one role. Null: fewer than 20 games. */
export interface LaneValue {
  games: number
  /** Lanes won clearly minus lanes lost clearly, as a share of the games. */
  diff: number | null
  /** Minions ahead at 10 minutes. */
  ahead: number | null
}

/** The stored sums and the labels, prepared once for any number of questions. */
export interface Laning {
  value(championId: number, role: Role): LaneValue
  /** 0 to 1: how often the lane is won clearly by either side. */
  often: Record<Lane, number>
  labels: DraftLabels
}

export function laningOf(sums: LaneSum[], labels: DraftLabels): Laning {
  const rows = new Map(sums.map((sum) => [`${sum.championId} ${sum.role}`, sum]))
  const roles = new Map(
    ROLES.map((role) => {
      const total = { games: 0, won: 0, lost: 0, ahead: 0 }
      for (const sum of sums) if (sum.role === role) for (const key of ['games', 'won', 'lost', 'ahead'] as const) total[key] += sum[key]
      return [role, total]
    }),
  )
  const often = Object.fromEntries(
    LANES.map((lane) => {
      // For bot it is the mark of the carry. Every clear lane is one player who won it and one who lost it.
      const { games, won, lost } = roles.get(lane)!
      return [lane, games === 0 ? 0 : (won + lost) / games]
    }),
  ) as Record<Lane, number>
  return {
    often,
    labels,
    value(championId, role) {
      const sum = rows.get(`${championId} ${role}`)
      if (!sum || sum.games < ENOUGH) return { games: sum?.games ?? 0, diff: null, ahead: null }
      const all = roles.get(role)!
      const pulled = (own: number, total: number, pull: number) => (own + (pull * total) / all.games) / (sum.games + pull)
      return { games: sum.games, diff: pulled(sum.won - sum.lost, all.won - all.lost, PULL.won), ahead: pulled(sum.ahead, all.ahead, PULL.minions) }
    },
  }
}

/** Kept inside what is possible at all. */
const within = (value: number, from: number, to: number) => Math.min(to, Math.max(from, value))

/**
 * The chance of each side to win the lane hard, in whole percent, from how often anybody does (`often`) and how far we are
 * ahead of them (`difference`, ours minus theirs), both 0 to 1.
 * A lane ends in one of three ways: we win it hard, they do, or nobody does. In an even one each side has half of `often`.
 * A better side multiplies its odds by a factor u and divides those of the other by it; u is the one value for which
 * ours − theirs is exactly the difference. So both chances stay above 0 and below 100 %, also when the difference is larger
 * than `often`: then more of the lanes are won hard by somebody.
 */
export function chancesOf(difference: number, often: number): Record<Side, number> {
  const share = within(often, 0.01, 0.99)
  const even = share / (2 * (1 - share))
  const gap = within(difference, -0.99, 0.99)
  const u = (gap + Math.sqrt(gap ** 2 + 4 * even ** 2 * (1 - gap ** 2))) / (2 * even * (1 - gap))
  const all = 1 + even * u + even / u
  return { us: Math.round((100 * even * u) / all), them: Math.round((100 * even) / u / all) }
}

export type Call = 'hard-winning' | 'winning' | 'even' | 'losing' | 'hard-losing'

/** From the two chances as they are shown. */
export function callOf({ us, them }: Record<Side, number>): Call {
  const gap = us - them
  if (gap >= CALL.hard) return 'hard-winning'
  if (gap >= CALL.winning) return 'winning'
  if (gap <= -CALL.hard) return 'hard-losing'
  return gap <= -CALL.winning ? 'losing' : 'even'
}

/** The champions that are picked, by the role they play. */
export type Picks = Partial<Record<Role, number>>

export interface LaneState {
  lane: Lane
  /** The champions of the lane that are picked, in the order of the roles. */
  ours: number[]
  theirs: number[]
  /** `open`: nobody. `waiting`: not all. `few`: all, but one of them has fewer than 20 games. */
  state: 'open' | 'waiting' | 'few' | 'called'
  /** Null unless `called`, like the next two. Tested. */
  call: Call | null
  chance: Record<Side, number> | null
  /** Ours minus theirs in points, not rounded. */
  difference: number | null
  /** Who shoves until 10 minutes. Null: nobody, not known, or the jungle. */
  shoves: Said<Side | null>
  /** False as long as champions are missing, like the next one is null. Never in the jungle. Tested. */
  volatile: Said<boolean>
  outscales: Said<Side | null>
}

const more = (ours: number, theirs: number): Side | null => (ours > theirs ? 'us' : theirs > ours ? 'them' : null)

/** spec: SCOUT-042 — of one lane, with any picks. */
export function laneState(laning: Laning, lane: Lane, ours: Picks, theirs: Picks): LaneState {
  const roles = rolesOf(lane)
  const [mine, other] = [ours, theirs].map((picks) => roles.flatMap((role) => (picks[role] === undefined ? [] : [{ role, id: picks[role] }]))) as [Seat[], Seat[]]
  const state: LaneState = {
    lane,
    ours: mine.map(({ id }) => id),
    theirs: other.map(({ id }) => id),
    state: mine.length + other.length === 0 ? 'open' : 'waiting',
    call: null,
    chance: null,
    difference: null,
    shoves: { value: null, origin: 'tested' },
    volatile: { value: false, origin: 'tested' },
    outscales: { value: null, origin: 'label' },
  }
  if (mine.length < roles.length || other.length < roles.length) return state

  const having = (seats: Seat[], label: DraftLabel) => seats.filter(({ id }) => laning.labels.get(id)?.has(label)).length
  const factor = VOLATILE[lane]
  state.volatile.value = factor !== undefined && having([...mine, ...other], 'snowball') >= 2
  state.outscales.value = more(having(mine, 'scales'), having(other, 'scales'))

  const values = [mine, other].map((seats) => seats.map(({ id, role }) => laning.value(id, role)))
  if (values.flat().some(({ diff }) => diff === null)) return { ...state, state: 'few' }
  // The champions of a side count together, for both numbers.
  const [diff, minions] = (['diff', 'ahead'] as const).map((key) => {
    const [us, them] = values.map((side) => side.reduce((sum, each) => sum + each[key]!, 0)) as [number, number]
    return us - them
  }) as [number, number]
  const chance = chancesOf(diff, laning.often[lane] * (state.volatile.value ? factor! : 1))
  state.shoves.value = SHOVED.has(lane) && Math.abs(minions) >= SHOVES ? more(minions, 0) : null
  return { ...state, state: 'called', chance, call: callOf(chance), difference: 100 * diff }
}

interface Seat {
  role: Role
  id: number
}

/** spec: SCOUT-042.S6 — of the complete lanes the one whose last champion was picked last. `order`: the champions as they were picked. */
export function lastCompleted(states: LaneState[], order: number[]): LaneState | undefined {
  const at = ({ ours, theirs }: LaneState) => Math.max(...[...ours, ...theirs].map((id) => order.indexOf(id)))
  return states.filter(({ state }) => state === 'called' || state === 'few').toSorted((a, b) => at(b) - at(a))[0]
}

/** spec: SCOUT-042 — the four lanes of the map. */
export const lanesOf = (laning: Laning, ours: Picks, theirs: Picks): LaneState[] => LANES.map((lane) => laneState(laning, lane, ours, theirs))
