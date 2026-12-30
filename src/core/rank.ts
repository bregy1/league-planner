import type { Account, Rank } from './types'

/** From the lowest to the highest. */
export const TIERS = ['IRON', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'EMERALD', 'DIAMOND', 'MASTER', 'GRANDMASTER', 'CHALLENGER']
export const DIVISIONS = ['IV', 'III', 'II', 'I']

/** Only to compare two ranks. From Master on a division means nothing. spec: STAT-024.S2 */
export function rankValue({ tier, division, points }: Rank): number {
  const divided = TIERS.indexOf(tier) < TIERS.indexOf('MASTER')
  return TIERS.indexOf(tier) * 1_000_000 + (divided ? DIVISIONS.indexOf(division) * 100_000 : 0) + points
}

/** The chosen account that stands highest in solo queue now. spec: STAT-024 */
export function highestRank(accounts: Account[]): (Account & { rank: Rank }) | null {
  const ranked = accounts.flatMap((account) => (account.selected && account.rank ? [{ ...account, rank: account.rank }] : []))
  return ranked.toSorted((a, b) => rankValue(b.rank) - rankValue(a.rank))[0] ?? null
}
