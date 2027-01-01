// What is strong in a patch: the ratings of OP.GG and the strongest pairs. spec: SYN-012, SYN-013
import type { Role } from './match'
import type { LaneId, Sureness } from './synergy'
import type { Champion } from './types'

/** How strong a champion is in a role in a patch, as OP.GG rates it. */
export interface ChampionTier {
  patch: string
  role: Role
  championId: number
  /** 0 and 1 are "OP", 2 is "strong", 5 is weak. */
  tier: number
  rank: number
  /** The place in the patch before. Null when it was not listed then. */
  rankBefore: number | null
  games: number
  wins: number
  /** From 0 to 1, as OP.GG rounds them: to whole percent. */
  pickRate: number
  banRate: number
}

/** One of the strongest pairs of a patch that is over. The champion plays the first role of the two. */
export interface PatchPair {
  patch: string
  championId: number
  role: Role
  partnerId: number
  partnerRole: Role
  games: number
  wins: number
  together: number
}

export const RATINGS = ['op', 'strong', 'good', 'average', 'weak'] as const
export type Rating = (typeof RATINGS)[number]
/** OP.GG has a 0 above its 1, which its interface does not describe (checked 2026-12-31). Both are "OP". */
export const ratingOf = (tier: number): Rating => RATINGS[Math.min(Math.max(tier, 1), RATINGS.length) - 1]!

/** So many champions stand there for each role, even if fewer are "OP" or "strong". spec: SYN-012.S1 */
const LEAST_CHAMPIONS = 5
/** So many pairs are shown. spec: SYN-012.S3 */
export const STRONG_PAIRS = 10
/** So many of each two roles are kept of a patch that is over. spec: SYN-013.S2 */
export const KEPT_PAIRS = 30
/** So many champions of a role are asked for because a page is open. spec: SYN-012.S6, CNTR-018 */
export const MOST_PLAYED = 15

/** Of one role and one patch: all that are "OP" or "strong", the best first. spec: SYN-012.S1 */
export function strongest(tiers: ChampionTier[]): ChampionTier[] {
  const inOrder = tiers.toSorted((a, b) => a.rank - b.rank)
  const rated = inOrder.filter(({ tier }) => tier <= 2)
  return rated.length >= LEAST_CHAMPIONS ? rated : [...rated, ...inOrder.filter(({ tier }) => tier > 2)].slice(0, LEAST_CHAMPIONS)
}

/** The newest first. */
export const patchesOf = (rows: { patch: string }[]): string[] =>
  [...new Set(rows.map(({ patch }) => patch))].sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))

export interface StrongQuery {
  lane: LaneId
  /** Null: the newest one. */
  patch: string | null
  /** Only what our team plays. */
  ours: boolean
}

export interface StrongChampion {
  champion: Champion
  rating: Rating
  /** So many places better than in the patch before, below 0 worse. Null: not listed then. spec: SYN-012.S2 */
  moved: number | null
  games: number
  /** In percent. The rates come rounded: 0 is less than half a percent. */
  winRate: number
  pickRate: number
  banRate: number
  /** Those of us who play it in this role. */
  players: string[]
}

export interface StrongPair {
  a: Champion
  b: Champion
  /** In percent. */
  winRate: number
  games: number
  together: number
  sure: Sureness
  /** Those of us who play it, for each champion. Null unless both have somebody. spec: SYN-012.S4 */
  players: [string[], string[]] | null
}

export interface StrongPage {
  /** All that can be chosen, the newest first. */
  patches: string[]
  /** The one that is shown. Null: nothing is loaded yet. */
  patch: string | null
  /** The patch of the game, when its ratings are not there yet. `few`: it has too few games for a verdict. spec: SYN-012.S7 */
  waits: { patch: string; few: boolean } | null
  /** `onlyBad`: none is left of ours, because the player of the app is bad at what we play of them. spec: POOL-012.S7 */
  roles: { role: Role; champions: StrongChampion[]; onlyBad: boolean }[]
  pairs: StrongPair[]
  /** The same for the pairs. */
  onlyBadPairs: boolean
  /** The patches the pairs are from, the oldest and the newest. Null without a pair. */
  pairPatches: [string, string] | null
  /** Of the most played champions of the first role: how many have their pairs with the second one. Null for a patch that is over. */
  progress: { loaded: number; wanted: number; loading: boolean } | null
  /** There is a team of one's own. */
  team: boolean
  /** OP.GG failed at its last request. */
  failing: boolean
}
