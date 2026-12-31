import type { TFunction } from 'i18next'
import type { Role } from '../../core/match'
import { rankShort } from '../../core/rules'
import type { ComparisonPage, Lane, OurChampion, TheirChampion } from '../../core/team'
import type { Rank } from '../../core/types'
import type { Side } from '../teams'

/** Both the draft and the overview have these. */
export type Lanes = Pick<ComparisonPage, 'lanes'>

export const laneOf = ({ lanes }: Lanes, role: Role): Lane => lanes.find((lane) => lane.role === role)!
export const usesOf = (lane: Lane, side: Side): (TheirChampion | OurChampion)[] => (side === 'them' ? lane.theirs : lane.ours)

/** Nobody is in the lane, because the role of a player is not known yet. spec: SCOUT-011.S5 */
export const isOpen = (page: Pick<ComparisonPage, 'unplaced'>, lane: Lane, side: Side) => lane[side] === null && page.unplaced[side].length > 0

/** "Granitkopf (Top)". spec: DRAFT-008 */
export const called = (t: TFunction, { name, role }: { name: string; role: Role | null }) => (role ? t('over.called', { name, role: t(`role.${role}`) }) : name)

/** "Emerald II". The tiers above Diamond have no divisions. */
export function rankName(t: TFunction, rank: Rank | null | undefined): string {
  if (!rank) return t('comparison.rank.none')
  // Riot may add a tier one day.
  const tier = t(`rank.${rank.tier}`, { defaultValue: rank.tier })
  const { division } = rankShort(rank)
  const name = division ? t('comparison.rank', { tier, division }) : tier
  // spec: STAT-033.S5 — an old one names its year.
  return rank.year ? `${name} ${t('rank.old', { year: rank.year })}` : name
}

/** Whose value it is when several enemies play the same champion. spec: SCOUT-015.S5 */
export const allOf = (t: TFunction, players: number) => t(`comparison.value.of${players}`)

/** Rounded as it is shown, and never "-0". */
export const whole = (value: number) => Math.round(value) + 0

/** "A and B" in the language of the page, which is not always the one of its numbers. */
export const listed = (language: string, parts: string[], type: Intl.ListFormatType = 'conjunction') => new Intl.ListFormat(language, { type }).format(parts)
