import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import type { SyncState } from '../core/types'
import { ago, wholeNumber } from './time'
import { useNow } from './useNow'

interface Props {
  sync: SyncState
  locale: string
}

/** What the update is doing, in the status bar. spec: ACC-008, ACC-009.S2, ACC-011.S2, ACC-012, ACC-014.S5 */
export function SyncStatus({ sync, locale }: Props) {
  const { t } = useTranslation()
  const now = useNow(sync.waitingUntil === null ? 30_000 : 1_000)
  const count = (key: 'sync.missing' | 'sync.unavailable', n: number) =>
    n > 0 && <span>{t(key, { count: n, n: wholeNumber(locale, n) })}</span>
  return (
    <>
      {sync.waitingUntil !== null && (
        <span>{t('sync.waiting', { n: Math.max(1, Math.ceil((sync.waitingUntil - now) / 1_000)) })}</span>
      )}
      {sync.running && (
        <span>
          {sync.open === 0
            ? t('sync.checking')
            : t('sync.loading', { progress: progress(t, sync, locale), left: timeLeft(t, sync, now) })}
        </span>
      )}
      {!sync.running && sync.lastAt !== null && <span>{t('sync.done', { ago: ago(t, sync.lastAt, now) })}</span>}
      {sync.gold && (
        <span>{t('sync.gold', { progress: progress(t, sync.gold, locale), left: timeLeft(t, sync, now) })}</span>
      )}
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
