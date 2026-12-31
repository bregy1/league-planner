import { DIVISIONS, rankValue, TIERS } from './rank'
import type { Rank, SoloRecord } from './types'

/** 'sure': as good as certain. 'likely': worth a look. */
export type SmurfSign = 'sure' | 'likely'

export interface Smurf {
  /** The surer one of what the level and the win rate say. */
  sign: SmurfSign
  /** Set when the level is low for the rank. */
  level: { sign: SmurfSign; level: number; rank: Rank } | null
  /** Set when the share of solo games won is far above normal. */
  wins: SoloRecord | null
}

/** The smurf marks of a player of a team. spec: SCOUT-036 */
export interface PlayerSmurf {
  /** Set while none of the accounts looks like the main one. */
  whole: Smurf | null
  /** Else the smurf accounts beside one that may be the main account. */
  beside: (Smurf & { name: string })[]
}

interface Known {
  rank: Rank | null
  /** Null as long as no match of the account is stored. */
  level: number | null
  solo: SoloRecord
}

/** Levels for each tier, a quarter of it for each division. The limit is 50 at Gold IV and stays at 250 from Master on. */
const PER_TIER = 50
const HIGHEST = 250
/** From Platinum on, a level below this can hardly be a first account. */
const SURE = 100
/** So many solo games make a win rate say something. */
const ENOUGH_GAMES = 20
/** Above these, in whole percent. */
const HIGH_WIN_RATE = 65
const SURE_WIN_RATE = 80

/** Up to this level an account is new for its rank. spec: ACC-015.S3 */
export function levelLimit({ tier, division }: Rank): number {
  const above = TIERS.indexOf(tier) - TIERS.indexOf('SILVER')
  if (above < 1) return 0
  // From Master on a division means nothing.
  if (TIERS.indexOf(tier) >= TIERS.indexOf('MASTER')) return HIGHEST
  return PER_TIER * (above + Math.max(0, DIVISIONS.indexOf(division)) / DIVISIONS.length)
}

function byLevel({ rank, level }: Pick<Known, 'rank' | 'level'>): Smurf['level'] {
  if (!rank || level === null || level > levelLimit(rank)) return null
  const sure = level < SURE && TIERS.indexOf(rank.tier) >= TIERS.indexOf('PLATINUM')
  return { sign: sure ? 'sure' : 'likely', level, rank }
}

/** spec: ACC-015.S7, ACC-015.S8 */
function byWins({ games, wins }: SoloRecord): SmurfSign | null {
  if (games < ENOUGH_GAMES) return null
  // As it is shown, without decimals.
  const rate = Math.round((100 * wins) / games)
  return rate > SURE_WIN_RATE ? 'sure' : rate > HIGH_WIN_RATE ? 'likely' : null
}

/** spec: ACC-015 */
export function smurfOf(account: Known): Smurf | null {
  const level = byLevel(account)
  const winSign = byWins(account.solo)
  if (!level && !winSign) return null
  const sign = level?.sign === 'sure' || winSign === 'sure' ? 'sure' : 'likely'
  return { sign, level, wins: winSign ? account.solo : null }
}

const surest = <Mark extends Smurf>(marks: Mark[]) => marks.find(({ sign }) => sign === 'sure') ?? marks[0] ?? null

/** The highest rank with the highest level of all accounts, which may both be of one player. */
function ofTogether(accounts: Known[]): Smurf | null {
  const levels = accounts.flatMap(({ level }) => level ?? [])
  // The one without a level may be the main account.
  if (levels.length < accounts.length || levels.length === 0) return null
  const ranks = accounts.flatMap(({ rank }) => rank ?? []).toSorted((a, b) => rankValue(b) - rankValue(a))
  return smurfOf({ rank: ranks[0] ?? null, level: Math.max(...levels), solo: { games: 0, wins: 0 } })
}

/** spec: SCOUT-036 */
export function smurfPlayer(accounts: (Known & { name: string })[]): PlayerSmurf {
  const marked = accounts.flatMap((account) => {
    const smurf = smurfOf(account)
    return smurf ? { ...smurf, name: account.name } : []
  })
  const together = ofTogether(accounts)
  // No account looks like the main one: all together say so, or each one by itself.
  if (together || (marked.length > 0 && marked.length === accounts.length)) {
    const { sign, level, wins } = surest([...(together ? [together] : []), ...marked])!
    return { whole: { sign, level, wins }, beside: [] }
  }
  return { whole: null, beside: marked }
}

/**
 * The account whose level says how experienced a player is: the main one, which is the one whose level fits its rank
 * (glossary), and of several or of none the one with the highest level. Null without any level. spec: STAT-028, STAT-031
 */
export function mainAccount<Account extends Known>(accounts: Account[]): Account | null {
  const known = accounts.filter(({ level }) => level !== null).toSorted((a, b) => b.level! - a.level!)
  return known.find((account) => !byLevel(account)) ?? known[0] ?? null
}

/** The sign of the quieter label, which stands for all the accounts it names. */
export const besideSign = (beside: PlayerSmurf['beside']): SmurfSign => surest(beside)?.sign ?? 'likely'
