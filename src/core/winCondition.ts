// With all ten picked: where the jungler goes, and how the game is won or lost. spec: SCOUT-043, SCOUT-044, SCOUT-026
// The measured numbers are from notes/2026-12-31-laning-tested.md.
import { matchupsOf, type AdviceInput, type DraftAdvice, type MatchupOf, type Place } from './advice'
import { sideOf } from './compare'
import type { Side } from './fixture'
import { ENOUGH, laneState, lanesOf, rolesOf, type Call, type DraftLabel, type Lane, type LaneState, type Laning, type Origin, type Picks } from './laning'
import { ROLES, type Role } from './match'
import type { FoundPlan } from './plan'
import { plansOfTen } from './tenPicks'
import type { Traits } from './traits'

/** Percent of the matches won with so many more lanes won clearly than the others: one, two, three. */
export const LANES_WON = [69, 86, 94] as const
/** Percent of the matches won with 0, 1, 2, 3 and 4 or more dragons. */
export const DRAKES = [5, 24, 56, 71, 88] as const
/** The first drake: how much each lane counts, and from so many points on in so many percent it is right. */
export const FIRST_DRAKE = {
  weights: { BOTTOM: 1, JUNGLE: 0.9, MIDDLE: 0.4 },
  right: [
    [14, 61],
    [8, 59],
    [4, 57],
  ],
} as const
/** From so many points on, with better matchups, somebody can carry a game alone. */
export const CAN_CARRY = 4
/** A player is only judged with own results, or with public numbers against so many of the five. */
const ENOUGH_MATCHUPS = 3
/** And the best of a side is only named when so many of it can be judged, or all there are. */
const ENOUGH_JUDGED = 3

const LANERS = ['TOP', 'MIDDLE', 'BOTTOM'] as const

/** A champion somebody has picked, for a text. The page has the names in its places. */
export interface Picked {
  side: Side
  role: Role
  championId: number
}

export interface Reason {
  /** `their-prio`: they shove, so the lane is long. `enemy-setup`, `cc`: hard CC in the lane. `carry`: our laner carries late. */
  key: 'losing' | 'enemy-setup' | 'their-prio' | 'volatile' | 'cc' | 'carry'
  origin: Origin
  /** Whom it is about. Empty for `losing` and `their-prio`, which are about the lane. */
  who: Picked[]
}

export interface Way {
  lane: Lane
  /** `free`: only if free. Null: too little is known to say anything. */
  call: 'countergank' | 'gank' | 'cover' | 'free' | null
  reasons: Reason[]
  /** The lane has too few games, and the line says so also when the labels give a call (SCOUT-043.S6). */
  few: boolean
}

export interface Jungle {
  /** Top, mid and bot, the one that is worth the time most first. */
  ways: Way[]
  /** Who of the two junglers wins early, `side` null when neither. Null: too few games. */
  early: { side: Side | null; call: Call; origin: Origin } | null
  /** `side` and `right` (percent) null: a coinflip. Null as a whole: too few games. */
  firstDrake: { side: Side | null; right: number | null; origin: Origin } | null
}

const losing = (call: Call | null) => call === 'losing' || call === 'hard-losing'
const winning = (call: Call | null) => call === 'winning' || call === 'hard-winning'

function wayFor(laning: Laning, state: LaneState, ours: Picks, theirs: Picks): Way {
  const having = (side: Side, label: DraftLabel): Picked[] =>
    rolesOf(state.lane).flatMap((role) => {
      const championId = (side === 'us' ? ours : theirs)[role]
      return championId !== undefined && laning.labels.get(championId)?.has(label) ? [{ side, role, championId }] : []
    })
  const volatile: Reason[] = state.volatile.value ? [{ key: 'volatile', origin: 'tested', who: [...having('us', 'snowball'), ...having('them', 'snowball')] }] : []
  const setup = having('them', 'hard-cc')
  const against: Reason[] = [...volatile, ...(setup.length > 0 ? [{ key: 'enemy-setup', origin: 'label', who: setup } as const] : [])]
  const few = state.state === 'few'
  // Into a lane the map calls lost the jungler is only sent to counter their gank. spec: SCOUT-043.S4
  if (losing(state.call)) {
    const lost: Reason = { key: 'losing', origin: 'tested', who: [] }
    return against.length > 0 ? { lane: state.lane, call: 'countergank', reasons: [lost, ...against], few } : { lane: state.lane, call: 'free', reasons: [lost], few }
  }
  const [cc, carry] = [having('us', 'hard-cc'), having('us', 'scales')]
  const reasons: Reason[] = [
    ...(state.shoves.value === 'them' ? [{ key: 'their-prio', origin: 'tested', who: [] } satisfies Reason] : []),
    ...volatile,
    ...(cc.length > 0 ? [{ key: 'cc', origin: 'label', who: cc } satisfies Reason] : []),
    ...(carry.length > 0 ? [{ key: 'carry', origin: 'label', who: carry } satisfies Reason] : []),
  ]
  const call = reasons.length >= 2 ? 'gank' : state.shoves.value === 'us' ? 'cover' : state.state === 'called' ? 'free' : null
  return { lane: state.lane, call, reasons, few }
}

/** How much speaks for going there. That a lane is lost does not, unless it is to counter. */
const speaksFor = ({ call, reasons }: Way) => (call === 'countergank' ? reasons.length : reasons.filter(({ key }) => key !== 'losing').length)

/** spec: SCOUT-043 — `ours` and `theirs` with all five. */
export function jungleOf(laning: Laning, ours: Picks, theirs: Picks): Jungle {
  const lane = (each: Lane) => laneState(laning, each, ours, theirs)
  const states = LANERS.map(lane)
  const rank = { countergank: 3, gank: 2, cover: 1, free: 0 }
  const ways = states
    .map((state) => ({ way: wayFor(laning, state, ours, theirs), difference: state.difference ?? 0 }))
    .sort((a, b) => {
      const [one, two] = [a.way, b.way].map(({ call }) => (call ? rank[call] : -1)) as [number, number]
      // Of two with the same call the one with more reasons, then the surer gank, or the lane in more danger.
      const surer = a.way.call === 'countergank' ? a.difference - b.difference : b.difference - a.difference
      return two - one || speaksFor(b.way) - speaksFor(a.way) || surer
    })
    .map(({ way }) => way)

  const own = lane('JUNGLE')
  const early: Jungle['early'] = own.call && { side: winning(own.call) ? 'us' : losing(own.call) ? 'them' : null, call: own.call, origin: 'tested' }

  const weighed = (['BOTTOM', 'JUNGLE', 'MIDDLE'] as const).map((each) => {
    const { difference } = lane(each)
    return difference === null ? null : FIRST_DRAKE.weights[each] * difference
  })
  const sum = weighed.every((each) => each !== null) ? weighed.reduce((sum, each) => sum + each!, 0) : null
  const right = sum === null ? null : (FIRST_DRAKE.right.find(([from]) => Math.abs(sum) >= from)?.[1] ?? null)
  const firstDrake: Jungle['firstDrake'] = sum === null ? null : { side: right === null ? null : sum > 0 ? 'us' : 'them', right, origin: 'tested' }
  return { ways, early, firstDrake }
}

export interface Best extends Picked {
  playerId: string | null
  /** Points above an even game: the strength of the champion, or with a record the win rate to expect of the player on it, and the matchups against all five. */
  value: number
  /** The matchups alone. */
  matchups: number
  /** No other of the five has better matchups, and these are good ones. spec: SCOUT-044.S2 */
  bestMatchups: boolean
  /** The own games on it in the role. Null: fewer than 20, or results are left out; then they do not count in `value` either. */
  record: { games: number; wins: number } | null
  canCarry: boolean
}

type Input = Pick<AdviceInput, 'lanes' | 'values' | 'strength' | 'champions' | 'now' | 'ownResults'>
type Places = DraftAdvice['places']

/** spec: SCOUT-044.S2, SCOUT-044.S4 — the best of one side. Null: too little is known about it. `losing`: nobody is left (SCOUT-044.S11). */
function bestOf(input: Input, places: Places, laning: Laning, side: Side, matchup: MatchupOf): Best | 'losing' | null {
  const other = places[side === 'us' ? 'them' : 'us']
  const matchupsOfPick = ({ role, champion }: Place) => other.flatMap((foe) => matchup(champion!.id, role)(foe.champion!.id, foe.role) ?? [])
  const sumOf = (points: number[]) => points.reduce((sum, each) => sum + each, 0)
  const most = Math.max(...places[side].map((place) => sumOf(matchupsOfPick(place))))
  // A champion without labels is neither.
  const eligible = places[side].filter(({ champion }) => !laning.labels.get(champion!.id)?.has('front') && !laning.labels.get(champion!.id)?.has('protect'))
  /** Who has lost more than half of enough games on the pick: nobody would believe in them. spec: SCOUT-044.S11 */
  const out = new Set<Role>()
  const judged = eligible.flatMap((place): Best[] => {
    const { role, champion } = place as Place & { champion: NonNullable<Place['champion']> }
    const player = input.lanes.find((lane) => lane.role === role)?.[side]
    const found = matchupsOfPick(place)
    const matchups = sumOf(found)
    let record: Best['record'] = null
    let own = input.strength.of(champion.id, role) ?? 0
    if (player && input.ownResults) {
      // Nothing is gone any more: these are the picks. As in the plan (SCOUT-026.S9).
      const { uses, estimates } = sideOf(player, role, { ...input, gone: new Set() }, false)
      const use = uses.find((each) => each.champion.id === champion.id)
      const estimate = estimates.get(champion.id)
      // Fewer games than that say nothing about who is the best.
      if (use && use.games >= ENOUGH && estimate !== undefined) {
        record = { games: use.games, wins: use.wins }
        own = estimate - 50
        if (2 * use.wins < use.games) out.add(role)
      }
    }
    if (!record && found.length < ENOUGH_MATCHUPS) return []
    const value = own + matchups
    const canCarry = value >= CAN_CARRY && matchups > 0
    return [{ side, role, championId: champion.id, playerId: place.player?.id ?? null, value, matchups, bestMatchups: matchups > 0 && matchups >= most, record, canCarry }]
  })
  if (eligible.length > 0 && eligible.every(({ role }) => out.has(role))) return 'losing'
  if (judged.length < Math.min(ENOUGH_JUDGED, eligible.length)) return null
  const left = judged.filter(({ role }) => !out.has(role))
  return left.toSorted((a, b) => b.value - a.value || ROLES.indexOf(a.role) - ROLES.indexOf(b.role))[0] ?? null
}

export type WinPoint =
  /** `side` null: as many on both, then one lane more is what it takes (`winRate`). */
  /** `despite`: our plan is to protect a carry, and they have more who scale all the same (SCOUT-044.S10). */
  | { kind: 'scaling'; origin: 'label'; side: Side | null; who: Picked[]; winRate: number | null; despite: boolean }
  | { kind: 'through'; origin: 'tested'; best: Best }
  | { kind: 'best-lane'; origin: 'tested'; lane: Lane; call: Call }

export type LosePoint =
  /** This lane and a second one lost: so many percent of such games are still won. */
  | { kind: 'two-lanes'; origin: 'tested'; lane: Lane; left: number }
  /** The first drake is theirs as clearly as there is: what three drakes and four are worth to them. */
  | { kind: 'drakes'; origin: 'tested'; three: number; soul: number }
  | { kind: 'stop'; origin: 'label'; plan: FoundPlan }

export interface WinCondition {
  jungle: Jungle
  win: {
    /** `plan`: the clear plan of SCOUT-026, with its reasons and what to do when it fails. */
    headline: { kind: 'plan'; plan: FoundPlan } | { kind: 'outscale' | 'tempo' | 'one-lane' }
    points: WinPoint[]
  }
  lose: {
    /** Their best player, fed. Null: too little is known about them. */
    headline: { kind: 'fed'; best: Best } | null
    points: LosePoint[]
  }
  /** What could not be said (SCOUT-044.S6): for lack of numbers, or `losing` because nobody of the side wins on the pick. */
  unknown: ('our-best' | 'their-best' | 'our-losing' | 'their-losing' | 'lanes')[]
}

/** spec: SCOUT-043, SCOUT-044, SCOUT-026 — null as long as a place is open. */
export function winConditionOf(input: Input, places: Places, traits: Traits, laning: Laning): WinCondition | null {
  const plans = plansOfTen(input, places, traits, laning)
  if (!plans) return null
  const [ours, theirs] = (['us', 'them'] as const).map((side) => Object.fromEntries(places[side].map(({ role, champion }) => [role, champion!.id])) as Picks) as [Picks, Picks]
  const lanes = lanesOf(laning, ours, theirs)
  const jungle = jungleOf(laning, ours, theirs)
  const matchup = matchupsOf(input.values)
  const [ourSide, theirSide] = (['us', 'them'] as const).map((side) => bestOf(input, places, laning, side, matchup)) as [Best | 'losing' | null, Best | 'losing' | null]

  const [ourBest, theirBest] = [ourSide, theirSide].map((found) => (found === 'losing' ? null : found)) as [Best | null, Best | null]

  const scaling = (['us', 'them'] as const).map((side) =>
    places[side].filter(({ champion }) => laning.labels.get(champion!.id)?.has('scales')).map(({ role, champion }): Picked => ({ side, role, championId: champion!.id })),
  ) as [Picked[], Picked[]]
  const side: Side | null = scaling[0].length > scaling[1].length ? 'us' : scaling[1].length > scaling[0].length ? 'them' : null

  const called = lanes.filter(({ state }) => state === 'called').toSorted((a, b) => b.difference! - a.difference!)
  const [best, worst] = [called[0], called.at(-1)]

  const win: WinPoint[] = [
    { kind: 'scaling', origin: 'label', side, who: side === null ? [] : scaling[side === 'us' ? 0 : 1], winRate: side === null ? LANES_WON[0] : null, despite: side === 'them' && plans.ours.clear && plans.ours.plan?.kind === 'carry' },
    ...(ourBest ? [{ kind: 'through', origin: 'tested', best: ourBest } as const] : []),
    ...(best && winning(best.call) ? [{ kind: 'best-lane', origin: 'tested', lane: best.lane, call: best.call! } as const] : []),
  ]
  const lose: LosePoint[] = [
    ...(worst && losing(worst.call) ? [{ kind: 'two-lanes', origin: 'tested', lane: worst.lane, left: 100 - LANES_WON[1] } as const] : []),
    ...(jungle.firstDrake?.side === 'them' && jungle.firstDrake.right === FIRST_DRAKE.right[0][1] ? [{ kind: 'drakes', origin: 'tested', three: DRAKES[3], soul: DRAKES[4] } as const] : []),
    ...(plans.theirs.clear && plans.theirs.plan ? [{ kind: 'stop', origin: 'label', plan: plans.theirs } as const] : []),
  ]
  return {
    jungle,
    win: {
      headline: plans.ours.clear && plans.ours.plan ? { kind: 'plan', plan: plans.ours } : { kind: side === 'us' ? 'outscale' : side === 'them' ? 'tempo' : 'one-lane' },
      points: win,
    },
    lose: { headline: theirBest && { kind: 'fed', best: theirBest }, points: lose },
    unknown: [
      ...(ourSide === 'losing' ? ['our-losing' as const] : ourSide ? [] : ['our-best' as const]),
      ...(theirSide === 'losing' ? ['their-losing' as const] : theirSide ? [] : ['their-best' as const]),
      ...(called.length < lanes.length ? ['lanes' as const] : []),
    ],
  }
}
