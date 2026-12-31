import { RANK_QUEUES, type QueueName, type RankQueue } from './match'
import type { Account, Rank, Ranks } from './types'

/** From the lowest to the highest. */
export const TIERS = ['IRON', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'EMERALD', 'DIAMOND', 'MASTER', 'GRANDMASTER', 'CHALLENGER']
export const DIVISIONS = ['IV', 'III', 'II', 'I']

/** Only to compare two ranks. From Master on a division means nothing. spec: STAT-024.S2 */
export function rankValue({ tier, division, points }: Rank): number {
  const divided = TIERS.indexOf(tier) < TIERS.indexOf('MASTER')
  return TIERS.indexOf(tier) * 1_000_000 + (divided ? DIVISIONS.indexOf(division) * 100_000 : 0) + points
}

export interface ShownRank {
  rank: Rank
  queue: RankQueue
}

/**
 * The rank in the chosen queue. With all queues, and for tournament games, which have none, the highest of any.
 * spec: ACC-007, STAT-024.S4, STAT-024.S6
 */
export function shownRank(ranks: Ranks, chosen: QueueName | null): ShownRank | null {
  const wanted = RANK_QUEUES.filter((queue) => queue === chosen)
  const found = (wanted.length > 0 ? wanted : RANK_QUEUES).flatMap((queue) => {
    const rank = ranks[queue]
    return rank ? [{ rank, queue }] : []
  })
  return found.toSorted((a, b) => rankValue(b.rank) - rankValue(a.rank))[0] ?? null
}

/** The chosen account that stands highest in the chosen queue now. spec: STAT-024 */
export function highestRank(accounts: Account[], chosen: QueueName | null): (ShownRank & { account: Account }) | null {
  const ranked = accounts.flatMap((account) => {
    const shown = account.selected ? shownRank(account.ranks, chosen) : null
    return shown ? [{ ...shown, account }] : []
  })
  return ranked.toSorted((a, b) => rankValue(b.rank) - rankValue(a.rank))[0] ?? null
}
