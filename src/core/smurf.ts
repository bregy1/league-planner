import { DIVISIONS, rankValue, TIERS } from './rank'
import type { Rank } from './types'

/** 'sure': as good as certain. 'likely': worth a look. */
export type SmurfSign = 'sure' | 'likely'

export interface Smurf {
  sign: SmurfSign
  level: number
  rank: Rank
}

interface Known {
  rank: Rank | null
  /** Null as long as no match of the account is stored. */
  level: number | null
}

/** Levels for each tier, a quarter of it for each division. The limit is 50 at Gold IV and stays at 250 from Master on. */
const PER_TIER = 50
const HIGHEST = 250
/** From Platinum on, a level below this can hardly be a first account. */
const SURE = 100

/** Up to this level an account is new for its rank. spec: ACC-015.S3 */
export function levelLimit({ tier, division }: Rank): number {
  const above = TIERS.indexOf(tier) - TIERS.indexOf('SILVER')
  if (above < 1) return 0
  // From Master on a division means nothing.
  if (TIERS.indexOf(tier) >= TIERS.indexOf('MASTER')) return HIGHEST
  return PER_TIER * (above + Math.max(0, DIVISIONS.indexOf(division)) / DIVISIONS.length)
}

/** spec: ACC-015 */
export function smurfOf({ rank, level }: Known): Smurf | null {
  if (!rank || level === null || level > levelLimit(rank)) return null
  const sure = level < SURE && TIERS.indexOf(rank.tier) >= TIERS.indexOf('PLATINUM')
  return { sign: sure ? 'sure' : 'likely', level, rank }
}

/** The player behind these accounts: their highest rank with their highest level. spec: SCOUT-036 */
export function smurfPlayer(accounts: Known[]): Smurf | null {
  const levels = accounts.flatMap(({ level }) => level ?? [])
  // The one without a level may be the main account.
  if (levels.length < accounts.length) return null
  const ranks = accounts.flatMap(({ rank }) => rank ?? []).toSorted((a, b) => rankValue(b) - rankValue(a))
  return smurfOf({ rank: ranks[0] ?? null, level: levels.length > 0 ? Math.max(...levels) : null })
}
