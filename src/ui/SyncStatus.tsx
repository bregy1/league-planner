import type { TFunction } from 'i18next'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { SyncState } from '../core/types'
import { ago, sinceWhen, wholeNumber } from './time'
import { useNow } from './useNow'

interface Props {
  sync: SyncState
  locale: string
  /** What is being fetched, if anything is. spec: SET-028 */
  sign: ReactNode
  /** Since when an own account waits for somebody with a Riot key. spec: TEAM-005.S5 */
  waitsSince: number | null
}

/** What the update is doing, in the status bar. spec: ACC-008, ACC-009.S2, ACC-011.S2, ACC-012, ACC-014.S5 */
export function SyncStatus({ sync, locale, sign, waitsSince }: Props) {
  const { t } = useTranslation()
  const now = useNow(sync.waitingUntil === null ? 30_000 : 1_000)
  const count = (key: 'sync.missing' | 'sync.unavailable', n: number) =>
    n > 0 && <span>{t(key, { count: n, n: wholeNumber(locale, n) })}</span>
  /** The sign and the progress stay on one line. spec: SET-028.S1 */
  const beside = (progress: ReactNode) => (
    <span className="withSign">
      {sign}
      <span>{progress}</span>
    </span>
  )
  const gold = sync.gold && t('sync.gold', { progress: progress(t, sync.gold, locale), left: timeLeft(t, sync, now) })
  return (
    <>
      {!sync.running && !gold && sign}
      {sync.waitingUntil !== null && (
        <span>{t('sync.waiting', { n: Math.max(1, Math.ceil((sync.waitingUntil - now) / 1_000)) })}</span>
      )}
      {sync.running &&
        beside(
          sync.open === 0
            ? t('sync.checking')
            : t('sync.loading', { progress: progress(t, sync, locale), left: timeLeft(t, sync, now) }),
        )}
      {!sync.running && sync.lastAt !== null && <span>{t('sync.done', { ago: ago(t, sync.lastAt, now) })}</span>}
      {waitsSince !== null && <span>{t('sync.waits', { at: sinceWhen(locale, waitsSince, now) })}</span>}
      {gold && (sync.running ? <span>{gold}</span> : beside(gold))}
      {!sync.running && count('sync.missing', sync.open)}
      {count('sync.unavailable', sync.unavailable)}
      {sync.failed && <span className="error">{t('sync.failed')}</span>}
    </>
  )
}

/** "100 of 1,000 loaded" */
export function progress(t: TFunction, { stored, open }: Pick<SyncState, 'stored' | 'open'>, locale: string): string {
  return t('sync.progress', { n: wholeNumber(locale, stored), all: wholeNumber(locale, stored + open) })
}

function timeLeft(t: TFunction, { doneAt }: SyncState, now: number): string {
  const minutes = doneAt === null ? 0 : Math.round((doneAt - now) / 60_000)
  return minutes < 1 ? t('sync.left.soon') : t('sync.left', { n: minutes })
}
