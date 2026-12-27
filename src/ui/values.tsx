import type { TFunction } from 'i18next'
import { MEASURES } from '../core/stats'
import type { Account, Group, Grouping, Measure } from '../core/types'
import { shownName } from '../core/rules'
import { decimal } from './time'

/** A value as the player reads it. Gold always has a sign, because it is a difference. */
export function show(t: TFunction, locale: string, measure: Measure, value: number | null, digits = MEASURES[measure].digits): string {
  if (value === null) return t('source.none')
  return t(`stat.value.${measure}`, { n: decimal(locale, value, digits, measure === 'gold') })
}

const colourOf = (value: number | null) => (value === null || value === 0 ? '' : value > 0 ? 'good' : 'bad')

/** A difference: the colour repeats the sign. */
export function Difference({ value, digits, locale }: { value: number; digits: number; locale: string }) {
  return <span className={`mono difference ${colourOf(value)}`}>{decimal(locale, value, digits, true)}</span>
}

/** spec: STAT-009 */
export function Gold({ value, t, locale }: { value: number | null; t: TFunction; locale: string }) {
  return <span className={colourOf(value)}>{show(t, locale, 'gold', value)}</span>
}

/** The name of a row of the breakdown. spec: STAT-012.S3 */
export function groupName(t: TFunction, accounts: Account[], grouping: Grouping, { key, champion }: Group): string {
  if (grouping === 'account') return shownName(key, accounts)
  if (grouping === 'queue') return t(`queue.${key}`)
  if (grouping === 'role') return key ? t(`role.${key}`) : t('stat.noRole')
  return champion?.name ?? t('stat.noOpponent')
}
