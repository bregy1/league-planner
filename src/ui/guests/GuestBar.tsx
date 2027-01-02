import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { GUEST_DAYS, type GuestInfo } from '../../core/guest'
import { focusTitle, isFocusLost } from '../comparison/focus'
import { matchDay } from '../matches/words'
import { count } from '../time'
import { useNow } from '../useNow'
import { DeleteGuest } from './Dialogs'
import { Keep } from './Keep'
import { leftOf, loadedOf, untilOf } from './words'

interface Props {
  id: string
  name: string
  guest: GuestInfo
  locale: string
  onDeleted(): void
}

/** Above the profile of a guest: that it is one, how long it stays, and how far its games are. spec: LOOK-002, LOOK-004.S2, LOOK-001.S1 */
export function GuestBar({ id, name, guest: { stay, load }, locale, onDeleted }: Props) {
  const { t, i18n } = useTranslation()
  const now = useNow()
  const [deleting, setDeleting] = useState(false)
  const until = load && untilOf(t, load, now)
  return (
    <div className="gu-head">
      <section className="gu-bar" aria-label={t('guests.bar')}>
        <b>{t('guests.guest')}</b>
        <span>{t('guests.notCounted')}</span>
        {stay.kept ? (
          <span>{t('guests.stays')}</span>
        ) : (
          <span title={t('guests.stay.meaning', { n: GUEST_DAYS })}>{t('guests.goes', { date: matchDay(i18n.language, stay.goes, now), left: leftOf(t, locale, stay) })}</span>
        )}
        <div>
          <Keep guest={{ id, name, stay }} />
          <button type="button" onClick={() => setDeleting(true)}>
            {t('guests.remove')}
          </button>
        </div>
      </section>
      {load && (
        <div className="gu-load">
          <span>{loadedOf(t, locale, load)}</span>
          <progress {...(load.open > 0 ? { value: load.loaded, max: load.loaded + load.open } : {})} aria-label={t('guests.loading.label')} />
          {until && <span>{until}</span>}
        </div>
      )}
      {deleting && <DeleteGuest guest={{ id, name }} onDeleted={onDeleted} onClose={() => setDeleting(false)} />}
    </div>
  )
}

/** At the last games: the gold at 15 minutes, which costs as many requests as the games did. spec: LOOK-002.S4 */
export function LoadGold({ id, gold: { open, loading, seconds }, locale }: { id: string; gold: GuestInfo['gold']; locale: string }) {
  const { t } = useTranslation()
  const clicked = useRef(false)
  useEffect(() => {
    // It goes when all is loaded, and may have had the keyboard.
    if (open > 0 || !clicked.current) return
    clicked.current = false
    if (isFocusLost()) focusTitle()
  }, [open])
  if (open === 0) return null
  const minutes = Math.round(seconds / 60)
  return (
    <button
      className="gu-gold"
      type="button"
      title={t('guests.gold.meaning')}
      onClick={() => {
        clicked.current = true
        void window.api.loadGuestGold(id, !loading)
      }}
    >
      {t(loading ? 'guests.gold.stop' : 'guests.gold', {
        games: t('stat.games', count(locale, open)),
        time: minutes < 1 ? t('guests.minutes.under') : t('guests.minutes', { n: minutes }),
      })}
    </button>
  )
}
