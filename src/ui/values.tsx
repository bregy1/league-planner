import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { MEASURES } from '../core/stats'
import type { Account, Group, Grouping, Measure, Score } from '../core/types'
import { shownName } from '../core/rules'
import { decimal, wholeNumber } from './time'

/** A value as the player reads it. Gold always has a sign, because it is a difference. */
export function show(t: TFunction, locale: string, measure: Measure, value: number | null, digits = MEASURES[measure].digits): string {
  if (value === null) return t('source.none')
  return t(`stat.value.${measure}`, { n: decimal(locale, value, digits, measure === 'gold') })
}

/** Kills, deaths and assists of one game, or on average. spec: STAT-005, STAT-025 */
export function ScoreLine({ score: { kills, deaths, assists }, digits = 0, locale }: { score: Score; digits?: number; locale: string }) {
  return <span className="kda">{[kills, deaths, assists].map((value) => decimal(locale, value, digits)).join(' / ')}</span>
}

const colourOf = (value: number | null) => (value === null || value === 0 ? '' : value > 0 ? 'good' : 'bad')

/** A difference: the colour repeats the sign. */
export function Difference({ value, digits, locale }: { value: number; digits: number; locale: string }) {
  return <span className={`mono difference ${colourOf(value)}`}>{decimal(locale, value, digits, true)}</span>
}

/** A part of a win rate to expect. Null when it is unknown. spec: CNTR-008 */
export function Points({ value, locale }: { value: number | null; locale: string }) {
  const { t } = useTranslation()
  return value === null ? t('source.none') : <Difference value={value} digits={1} locale={locale} />
}

/** spec: STAT-009 */
export function Gold({ value, t, locale }: { value: number | null; t: TFunction; locale: string }) {
  return <span className={colourOf(value)}>{show(t, locale, 'gold', value)}</span>
}

/** What a record such as "5–1" sorts by: how many more were won than lost. Without a game it is missing. */
export const balance = ({ wins, losses }: { wins: number; losses: number }) => (wins + losses > 0 ? wins - losses : null)

/** Mastery in short, such as "312k". spec: POOL-009 */
export function points(t: TFunction, locale: string, value: number | null): string {
  if (!value) return t('source.none')
  if (value < 1_000) return wholeNumber(locale, value)
  // Above this, the rounded number would be "1,000k".
  if (value < 999_500) return t('pool.mastery.thousands', { n: decimal(locale, value / 1_000, 0) })
  return t('pool.mastery.millions', { n: decimal(locale, value / 1_000_000, 1) })
}

/** The name of a row of the breakdown. spec: STAT-012.S3 */
export function groupName(t: TFunction, accounts: Account[], grouping: Grouping, { key, champion }: Group): string {
  if (grouping === 'account') return shownName(key, accounts)
  if (grouping === 'queue') return t(`queue.${key}`)
  if (grouping === 'role') return key ? t(`role.${key}`) : t('stat.noRole')
  return champion?.name ?? t('stat.noOpponent')
}
