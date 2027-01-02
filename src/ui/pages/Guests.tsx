import { useContext, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { GUEST_DAYS, type GoneGuest, type GuestResult } from '../../core/guest'
import { OpensTabs } from '../comparison/PlayerName'
import { GuestTable } from '../guests/GuestTable'
import { LookUp, type Wanted } from '../guests/LookUp'
import { pictureAttempt, type PageProps } from '../PageBar'
import { PageName } from '../PageName'
import { profileOf } from '../teams'
import { stays } from '../stays'
import { count, date, wholeNumber } from '../time'
import { useAnswer } from '../useAnswer'

interface Props extends Pick<PageProps, 'accounts' | 'sync' | 'status' | 'locale'> {
  /** To the own profile. */
  onOwn(): void
  /** The tab of this guest goes as well. */
  onDeleted(id: string): void
}

/** SCR-guests: the accounts of other people, which count nowhere else. spec: LOOK-001 to LOOK-006 */
export function Guests({ accounts, sync, status, locale, onOwn, onDeleted }: Props) {
  const { t } = useTranslation()
  const openTab = useContext(OpensTabs)
  const page = useAnswer(() => window.api.getGuests(), [accounts, sync, status])
  const [wanted, setWanted] = useState<Wanted>({ riotId: '', region: accounts[0]?.region ?? 'euw1', kept: false })
  const [busy, setBusy] = useState(false)
  const [wrong, setWrong] = useState<Extract<GuestResult, { ok: false }> | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  // What was clicked went with the row or the line.
  const shown = page && page.guests.length + page.gone.length
  const before = useRef(shown)
  useEffect(() => {
    const fewer = shown !== undefined && before.current !== undefined && shown < before.current
    before.current = shown
    if (fewer && document.activeElement === document.body) heading.current?.focus({ preventScroll: true })
  }, [shown])
  if (!page) return null
  const { guests, gone } = page

  /** spec: LOOK-001.S1, LOOK-001.S2 */
  async function lookUp(whom: Wanted) {
    setBusy(true)
    setWrong(null)
    const result = await window.api.lookUpGuest(whom.riotId, whom.region, whom.kept).catch((): GuestResult => ({ ok: false, reason: 'fault' }))
    setBusy(false)
    if (!result.ok) return setWrong(result)
    setWanted((now) => ({ ...now, riotId: '', kept: false }))
    // Whoever went somewhere else meanwhile stays there.
    openTab(profileOf(result.id, result.name), !heading.current?.checkVisibility())
  }
  /** spec: LOOK-004.S3 */
  function again({ name, tag, region }: GoneGuest) {
    const whom = { riotId: `${name}#${tag}`, region, kept: false }
    setWanted(whom)
    void lookUp(whom)
  }
  const kept = guests.filter(({ stay }) => stay.kept).length
  return (
    <>
      <header ref={stays} className="bar">
        <div className="top">
          <PageName page="guests" heading={heading} />
          <p className="hint">{guests.length === 0 ? t('guests.none.short') : t('guests.short', { ...count(locale, guests.length), kept: wholeNumber(locale, kept) })}</p>
          {guests.length > 0 && (
            <div className="filters">
              <button type="button" title={t('guests.update.meaning')} onClick={() => void window.api.updateGuests()}>
                {t('guests.update')}
              </button>
            </div>
          )}
        </div>
      </header>
      <LookUp
        {...{ wanted, busy, wrong, locale, onOwn }}
        onWanted={(next) => {
          setWanted(next)
          if (next.riotId !== wanted.riotId || next.region !== wanted.region) setWrong(null)
        }}
        onLookUp={() => void lookUp(wanted)}
      />
      {gone.length > 0 && (
        // spec: LOOK-004.S3
        <section className="gu-gone" aria-label={t('guests.gone.list')}>
          <ul>
            {gone.map((guest) => (
              <li key={guest.id}>
                <span>{t('guests.gone', { name: guest.name, n: wholeNumber(locale, GUEST_DAYS), date: date(locale, guest.goneAt) })}</span>
                <button type="button" aria-label={t('guests.gone.again.of', { name: guest.name })} onClick={() => !busy && again(guest)}>
                  {t('guests.gone.again')}
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => void window.api.closeGone()}>
            {t('guests.gone.close')}
          </button>
        </section>
      )}
      {guests.length === 0 ? (
        <section className="panel gu-nobody">
          <p>{t('guests.nobody')}</p>
        </section>
      ) : (
        <GuestTable guests={guests} attempt={pictureAttempt(status, sync)} locale={locale} onDeleted={onDeleted} />
      )}
    </>
  )
}
