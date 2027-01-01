// Which opponents of a lane no champion of the player is good into, and who would close the gap. spec: POOL-014, POOL-015
import type { Role } from './match'
import { estimateOf, heldBack, mainRole, RECENT, weigh, type PoolInput, type PoolMember } from './pool'
import type { Game } from './stats'
import type { Champion, Empty, MatchupRow, PoolNumbers, PublicState } from './types'

/** In points, the public matchup and the own games into it together. spec: A-380 */
export const ANSWER = 1
/** An answer that loses more often than not is none. In percent. spec: POOL-014.S2 */
export const EVEN = 50
/** From so many own games in the lane on a champion counts. spec: A-381 */
export const COUNTS_FROM = 10
/** What AD or AP that the player lacks is worth, in percent of the games. spec: A-382 */
export const DAMAGE_WORTH = 3
/** Played less than that in the lane, in percent of the games, a kind of damage is not missing. spec: POOL-015.S5 */
export const DAMAGE_PLAYED = 20
/** With a lower win rate of everybody in the lane nobody is suggested. spec: POOL-015.S2 */
export const WEAK = 49
export const SUGGESTED = 3
/** When a label says what beats the open opponents, and what it is worth for a champion. spec: POOL-015.S3, POOL-015.S1 */
export const TYPICAL = { pairs: 5, share: 40, times: 1.5, most: 4, worth: 0.5 }
/** Of so many opponents without an answer the numbers are loaded. spec: POOL-016 */
export const LOOKED_UP = 10

/** It says what a champion lacks and not what it is. spec: A-385 */
const NO_TYPE = 'control-little'

/**
 * `counts`: an answer can be expected from it. `few`: too few games in the lane. `plan`: in the learning plan. `rests`: the app
 * has parked it, because it was hardly played lately. `held`: the player has parked it, or is bad at it.
 */
export type Standing = 'counts' | 'few' | 'plan' | 'rests' | 'held'
/** `games`: those in this lane. */
export interface OwnInLane extends PoolMember {
  standing: Standing
}

const DAMAGES = ['physical', 'magic'] as const
export type Damage = (typeof DAMAGES)[number]

interface Into {
  champion: Champion
  /** The public matchup and the own games into it together, in points. */
  edge: number
  /** The win rate to expect, in percent. */
  total: number
}

export interface GapOpponent {
  champion: Champion
  /** In percent of the games in the lane. */
  share: number
  /** `unknown`: no champion that counts has a public number against it. */
  state: 'open' | 'answered' | 'unknown'
  /** The best answer, or for an open one the best there is. Null: nobody. */
  best: Into | null
  /** They are good into it and need games. spec: POOL-014.S3 */
  nearly: { champion: Champion; games: number }[]
}

export interface GapSuggestion {
  champion: Champion
  /** `more`: the player has begun with it. spec: POOL-015.S4 */
  kind: 'more' | 'new'
  inPlan: boolean
  /** Own games in the lane. */
  games: number
  /** The open opponents it is good into, without those of the suggestions before it. */
  answers: { champion: Champion; share: number }[]
  /** What these are played in, in percent of the games. */
  share: number
  /** AD or AP that the player lacks. */
  brings: Damage[]
  /** The typical labels it has. */
  labels: string[]
  /** What it is sorted by: `share`, DAMAGE_WORTH when it brings something, and TYPICAL.worth for each label. */
  points: number
}

export interface Gaps {
  /** Those without an answer first, then the most played. */
  opponents: GapOpponent[]
  answered: number
  open: number
  unknown: number
  /** In how many percent of the games the open ones are played. */
  openShare: number
  /** The labels of what beats the open ones, the most frequent first. */
  typical: string[]
  suggestions: GapSuggestion[]
}

/** What the box on SCR-pool shows. */
export interface GapsPage extends Gaps {
  kind: 'gaps'
  role: Role
  /** How many own champions count in the lane. */
  counting: number
  /** The names of own labels among `typical`. */
  names: Record<string, string>
  /** `loaded` and `wanted` are the most played of the open opponents. spec: POOL-016.S1 */
  public: PublicState
}
export type GapsAnswer = Empty | GapsPage

/** One decimal, as it is shown, so that the sums add up. Never "-0". */
const one = (value: number) => Math.round(value * 10) / 10 + 0
const sum = (values: number[]) => one(values.reduce((all, value) => all + value, 0))

/** The lane played most in the last 90 days. spec: POOL-014.S6 */
export const laneNow = (games: Game[], now: number): Role => mainRole(games.filter(({ startedAt }) => startedAt >= now - RECENT)) ?? mainRole(games) ?? 'TOP'

/**
 * The champions of the player that say something about a lane: played in it, added for it, or learned and played in it by others.
 * And those that are never named. Games in this lane count, whatever the main role is. spec: POOL-014.S2, POOL-014.S3, A-383
 */
export function ownIn(role: Role, { games, entries, now, strength = () => 0 }: PoolInput, { rows, average }: Pick<PoolNumbers, 'rows' | 'average'>, isPlayedThere: (championId: number) => boolean): OwnInLane[] {
  const played = new Map<number, Game[]>()
  for (const game of games) {
    const same = played.get(game.champion.id)
    if (same) same.push(game)
    else played.set(game.champion.id, [game])
  }
  const held = heldBack(entries)
  const rowOf = new Map(rows.map((row) => [row.champion.id, row]))
  const planned = new Set(entries.flatMap(({ champion, plan }) => (plan ? [champion.id] : [])))
  const all = new Map([...entries, ...rows].map(({ champion }) => [champion.id, champion]))
  return [...all.values()].flatMap((champion): OwnInLane[] => {
    const own = played.get(champion.id) ?? []
    const here = own.filter((game) => game.role === role).length
    const row = rowOf.get(champion.id)
    const isHere = here > 0 || (planned.has(champion.id) ? isPlayedThere(champion.id) : row?.role === role)
    if (!isHere && !held.has(champion.id)) return []
    const standing = held.has(champion.id) ? 'held' : planned.has(champion.id) ? 'plan' : here < COUNTS_FROM ? 'few' : row?.status === 'parked' ? 'rests' : 'counts'
    const weighted = weigh(own, now)
    const { estimate } = estimateOf(weighted.wins, weighted.games, average, own.length, strength(champion.id, role))
    return [{ champion, role, games: here, estimate, standing }]
  })
}

export interface GapInput {
  role: Role
  /** The champions of the lane, the most played first. In percent: the share of the games there, and the win rate of everybody. */
  lane: { champion: Champion; share: number; winRate: number }[]
  own: OwnInLane[]
  /** What all these have against one enemy, as on SCR-counter. spec: CNTR-003, CNTR-004 */
  into(members: PoolMember[], enemy: Champion): MatchupRow[]
  /** With the changes by hand. */
  labels(championId: number): ReadonlySet<string>
}

export function findGaps({ role, lane, own, into, labels }: GapInput): Gaps {
  const standing = new Map(own.map((each) => [each.champion.id, each.standing]))
  const counting = own.filter((each) => each.standing === 'counts')
  const others = lane.filter(({ champion }) => !standing.has(champion.id)).map(({ champion }): PoolMember => ({ champion, role, games: 0, estimate: EVEN }))
  const everybody = [...own, ...others]
  const gamesOf = new Map(own.map(({ champion, games }) => [champion.id, games]))

  const met = lane.map(({ champion: enemy, share }) => {
    // Without a public number nothing is said about a pair. The sum is that of the two numbers as they are shown.
    const known = into(everybody, enemy).flatMap(({ champion, parts, total }): Into[] => (parts.matchup === null ? [] : [{ champion, edge: one(parts.matchup + (parts.own ?? 0)), total: total ?? EVEN }]))
    const good = known.filter(({ edge }) => edge >= ANSWER)
    const mine = known.filter(({ champion }) => standing.get(champion.id) === 'counts')
    const answers = mine.filter(({ edge, total }) => edge >= ANSWER && total >= EVEN)
    // Without anybody else who counts nothing is unknown: there is no answer. spec: A-384
    const isOpen = mine.length > 0 || counting.every(({ champion }) => champion.id === enemy.id)
    const nearly = good
      .filter(({ champion }) => ['few', 'plan'].includes(standing.get(champion.id) ?? ''))
      .map(({ champion }) => ({ champion, games: gamesOf.get(champion.id)! }))
      .toSorted((a, b) => b.games - a.games)
    const opponent: GapOpponent = { champion: enemy, share, state: answers.length > 0 ? 'answered' : isOpen ? 'open' : 'unknown', best: answers[0] ?? mine[0] ?? null, nearly }
    return { opponent, good: new Set(good.map(({ champion }) => champion.id)) }
  })
  const open = met.filter(({ opponent }) => opponent.state === 'open')
  const inLane = new Set(lane.map(({ champion }) => champion.id))
  const typical = typicalLabels(
    open.flatMap(({ good }) => [...good].filter((id) => inLane.has(id))),
    [...inLane],
    labels,
  )
  const count = (state: GapOpponent['state']) => met.filter(({ opponent }) => opponent.state === state).length
  return {
    opponents: [...open, ...met.filter((each) => !open.includes(each))].map(({ opponent }) => opponent),
    answered: count('answered'),
    open: open.length,
    unknown: count('unknown'),
    openShare: sum(open.map(({ opponent }) => opponent.share)),
    typical,
    suggestions: suggest(),
  }

  /** spec: POOL-015.S1, POOL-015.S2, POOL-015.S4, POOL-015.S5 */
  function suggest(): GapSuggestion[] {
    const winRate = new Map(lane.map((each) => [each.champion.id, each.winRate]))
    const isWeak = ({ champion }: { champion: Champion }) => (winRate.get(champion.id) ?? EVEN) < WEAK
    const begun = own.filter((each) => (each.standing === 'few' || each.standing === 'plan') && !isWeak(each))
    const fresh = lane.filter((each) => [undefined, 'rests'].includes(standing.get(each.champion.id)) && !isWeak(each))
    let rest = open
    const sharedBy = (kind: Damage) => sum(lane.filter(({ champion }) => damageOf(labels(champion.id)).includes(kind)).map(({ share }) => share))
    let missing = DAMAGES.filter((kind) => sharedBy(kind) >= DAMAGE_PLAYED && !counting.some(({ champion }) => damageOf(labels(champion.id)).includes(kind)))

    function worth(champion: Champion, kind: GapSuggestion['kind']): GapSuggestion {
      const has = labels(champion.id)
      const answers = rest.filter(({ good }) => good.has(champion.id)).map(({ opponent }) => ({ champion: opponent.champion, share: opponent.share }))
      const share = sum(answers.map((each) => each.share))
      const brings = damageOf(has).filter((each) => missing.includes(each))
      const fitting = typical.filter((label) => has.has(label))
      return {
        ...{ champion, kind, inPlan: standing.get(champion.id) === 'plan', games: gamesOf.get(champion.id) ?? 0, answers, share, brings, labels: fitting },
        points: one(share + (brings.length > 0 ? DAMAGE_WORTH : 0) + TYPICAL.worth * fitting.length),
      }
    }
    const found: GapSuggestion[] = []
    for (const [kind, list] of [['more', begun], ['new', fresh]] as const) {
      while (rest.length > 0 && found.length < SUGGESTED) {
        const best = list
          .filter(({ champion }) => !found.some((each) => each.champion.id === champion.id))
          .map(({ champion }) => worth(champion, kind))
          // What the player has begun is worth it for its damage alone.
          .filter(({ answers, brings }) => answers.length > 0 || (kind === 'more' && brings.length > 0))
          .toSorted((a, b) => b.points - a.points || b.share - a.share || (winRate.get(b.champion.id) ?? 0) - (winRate.get(a.champion.id) ?? 0) || a.champion.name.localeCompare(b.champion.name))[0]
        if (!best) break
        found.push(best)
        // What it answers and brings is taken out, and the next one is found for the rest.
        rest = rest.filter(({ good }) => !good.has(best.champion.id))
        missing = missing.filter((each) => !best.brings.includes(each))
      }
    }
    return found
  }
}

/** Mixed damage has a real share of both. */
const damageOf = (labels: ReadonlySet<string>): Damage[] => DAMAGES.filter((kind) => labels.has(`damage-${kind}`) || labels.has('damage-mixed'))

/**
 * What the champions that beat the open opponents have in common. `beating` has one of them for each open opponent it is good
 * into, so one that beats three of them counts three times. spec: POOL-015.S3
 */
export function typicalLabels(beating: number[], lane: number[], labels: (championId: number) => ReadonlySet<string>): string[] {
  if (beating.length < TYPICAL.pairs) return []
  /** In percent of these champions. */
  const often = (ids: number[], label: string) => (100 * ids.filter((id) => labels(id).has(label)).length) / ids.length
  return [...new Set(beating.flatMap((id) => [...labels(id)]))]
    .filter((label) => label !== NO_TYPE)
    .map((label) => ({ label, share: often(beating, label), times: often(beating, label) / often(lane, label) }))
    .filter(({ share, times }) => share >= TYPICAL.share && times >= TYPICAL.times)
    .toSorted((a, b) => b.share - a.share || b.times - a.times || a.label.localeCompare(b.label))
    .slice(0, TYPICAL.most)
    .map(({ label }) => label)
}
