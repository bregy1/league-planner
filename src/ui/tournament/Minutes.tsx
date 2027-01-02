import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { TournamentPage } from '../../core/tournament'
import { timeLeft } from '../teams/progress'
import { count, wholeNumber } from '../time'
import { useNow } from '../useNow'
import type { Column } from './words'

interface Props extends Pick<TournamentPage, 'offer' | 'loading' | 'hasKey'> {
  teams: Column[]
  locale: string
  onLoad(): void
  onStop(): void
  /** The button that had the focus is gone. */
  onGone(): void
}

/** For how many games the minutes are known, and how to get the others. Nothing when all are there. spec: SCOUT-056.S5, SCOUT-056.S6 */
export function Minutes({ teams, offer, loading, hasKey, locale, onLoad, onStop, onGone }: Props) {
  const { t } = useTranslation()
  const now = useNow()
  const n = (value: number) => wholeNumber(locale, value)
  const busy = loading !== null && loading.state !== 'failed'
  const button = busy
    ? { text: t('profile.normals.stop'), act: onStop }
    : offer && hasKey
      ? { text: loading ? t('data.tryAgain') : t('tn.minutes.load', count(locale, offer.games)), act: onLoad }
      : null
  const pressed = useRef(false)
  const gone = !button
  useEffect(() => {
    if (!gone || !pressed.current) return
    pressed.current = false
    if (document.activeElement === document.body) onGone()
  }, [gone])

  const some = teams.filter(({ stats }) => stats.games > 0)
  if (!button && some.every(({ stats: { known, games } }) => known === games)) return null
  const known = some.map(({ name, stats }) => t('tn.minutes.of', { name, n: n(stats.known), all: n(stats.games) })).join(' · ')
  const line = loading
    ? loading.state === 'failed'
      ? t('profile.normals.failed')
      : [t('tn.minutes.left', count(locale, loading.left)), loading.state === 'waiting' ? t('strengths.killed.waiting') : loading.doneAt !== null && timeLeft(t, loading.doneAt, now)].filter(Boolean).join(', ')
    : offer && hasKey && t('tn.minutes.offer', { minutes: Math.max(1, Math.round(offer.ms / 60_000)) })
  return (
    <div className="tn-minutes">
      <span>{t('tn.minutes', { known })}</span>
      {button && (
        <button
          type="button"
          onClick={() => {
            pressed.current = true
            button.act()
          }}
        >
          {button.text}
        </button>
      )}
      {line && <span role={busy ? undefined : 'status'}>{line}</span>}
      {offer && !hasKey && <span role="status">{t('profile.normals.key')}</span>}
    </div>
  )
}
