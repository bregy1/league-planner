import type { TFunction } from 'i18next'
import type { Role } from '../../core/match'
import { rankShort } from '../../core/rules'
import type { Ban, ChampionUse, ComparisonPage, Lane, OurChampion, TheirChampion } from '../../core/team'
import type { Rank } from '../../core/types'
import type { Chosen, Side } from '../teams'

export type { Chosen, Side }
export const SIDES: Side[] = ['them', 'us']

/** Also the ID of its button on the board. */
export const idOf = ({ side, role, champion }: Chosen) => `${side}-${role}-${champion}`
export const same = (a: Chosen | null, b: Chosen | null) => a !== null && b !== null && idOf(a) === idOf(b)

export const laneOf = ({ lanes }: ComparisonPage, role: Role): Lane => lanes.find((lane) => lane.role === role)!
export const usesOf = (lane: Lane, side: Side): (TheirChampion | OurChampion)[] => (side === 'them' ? lane.theirs : lane.ours)
export const usesIn = (page: ComparisonPage, side: Side) =>
  page.lanes.flatMap((lane) => usesOf(lane, side).map((use) => ({ side, role: lane.role, champion: use.champion.id, use })))

/** One place for each enemy who plays it. spec: SCOUT-015.S5 */
export const placesOf = ({ roles, champion }: Ban) => roles.map((role): Chosen => ({ side: 'them', role, champion: champion.id }))

/** Nobody is in the lane, because the role of a player is not known yet. spec: SCOUT-011.S5 */
export const isOpen = (page: ComparisonPage, lane: Lane, side: Side) => lane[side] === null && page.unplaced[side].length > 0

export const useOf = (page: ComparisonPage, wanted: Chosen | null) => (wanted ? usesIn(page, wanted.side).find((each) => same(each, wanted))?.use : undefined)

/** The champion to counter: the chosen one as long as it is on the board, or else the most valuable ban. spec: SCOUT-016.S4 */
export function foeIn(page: ComparisonPage, wanted: Chosen | null): Chosen | null {
  if (useOf(page, wanted)) return wanted
  const all = usesIn(page, 'them')
  // Somebody else plays there now (SCOUT-020).
  const near = all.filter(({ role }) => role === wanted?.role)
  const from = near.length > 0 ? near : all
  const amount = ({ gone, games, mastery }: ChampionUse) => [gone ? 0 : 1, games, mastery ?? 0]
  const [most] = from.toSorted((a, b) => {
    const [x, y] = [amount(a.use), amount(b.use)]
    return y[0]! - x[0]! || y[1]! - x[1]! || y[2]! - x[2]!
  })
  const ban = page.bans.flatMap(placesOf).find((each) => from.some((one) => same(one, each)))
  if (ban) return ban
  return most ? { side: most.side, role: most.role, champion: most.champion } : null
}

/** "Emerald II". The tiers above Diamond have no divisions. */
export function rankName(t: TFunction, rank: Rank | null | undefined): string {
  if (!rank) return t('comparison.rank.none')
  // Riot may add a tier one day.
  const tier = t(`rank.${rank.tier}`, { defaultValue: rank.tier })
  const { division } = rankShort(rank)
  return division ? t('comparison.rank', { tier, division }) : tier
}

/** Whose value it is when several enemies play the same champion. spec: SCOUT-015.S5 */
export const allOf = (t: TFunction, players: number) => t(`comparison.value.of${players}`)

/** Rounded as it is shown, and never "-0". */
export const whole = (value: number) => Math.round(value) + 0

/** "A and B" in the language of the page, which is not always the one of its numbers. */
export const listed = (language: string, parts: string[], type: Intl.ListFormatType = 'conjunction') => new Intl.ListFormat(language, { type }).format(parts)
