import { useId, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { GUEST_DAYS, type GuestResult } from '../../core/guest'
import type { RegionId } from '../../core/regions'
import { TEAM_GAMES } from '../../core/team'
import { RiotIdFields } from '../AddAccount'
import { wholeNumber } from '../time'
import { wrongOf } from './words'

export interface Wanted {
  riotId: string
  region: RegionId
  kept: boolean
}

interface Props {
  wanted: Wanted
  onWanted(wanted: Wanted): void
  busy: boolean
  wrong: Extract<GuestResult, { ok: false }> | null
  onLookUp(): void
  /** To the own profile. */
  onOwn(): void
  locale: string
}

/** The field for somebody new. spec: LOOK-001, LOOK-004.S1 */
export function LookUp({ wanted, onWanted, busy, wrong, onLookUp, onOwn, locale }: Props) {
  const { t } = useTranslation()
  const id = useId()
  const said = wrong && wrongOf(t, wrong)
  function submit(event: FormEvent) {
    event.preventDefault()
    if (!busy) onLookUp()
  }
  const stays = (kept: boolean, text: string) => (
    <label>
      <input type="radio" name={`${id}-stays`} checked={wanted.kept === kept} onChange={() => onWanted({ ...wanted, kept })} />
      {text}
    </label>
  )
  return (
    <section className="panel flush gu-look" aria-label={t('guests.lookUp')}>
      <header>
        <h2>{t('guests.lookUp')}</h2>
      </header>
      <form noValidate onSubmit={submit}>
        <RiotIdFields
          id={id}
          riotId={wanted.riotId}
          region={wanted.region}
          onRiotId={(riotId) => onWanted({ ...wanted, riotId })}
          onRegion={(region) => onWanted({ ...wanted, region })}
          invalid={said?.typed ?? false}
          describedBy={`${id}-hint ${id}-error`}
        />
        <fieldset aria-label={t('guests.lookUp.stays')}>
          {stays(false, t('guests.lookUp.days', { n: GUEST_DAYS }))}
          {stays(true, t('guests.lookUp.kept'))}
        </fieldset>
        {/* Not disabled while it is busy: a disabled button would lose the focus. */}
        <button className="gu-go" type="submit" aria-disabled={busy}>
          {t(busy ? 'account.add.busy' : 'guests.lookUp.submit')}
        </button>
      </form>
      <div className="gu-said" id={`${id}-error`} role="alert">
        {said && <p className={wrong!.reason === 'mine' ? undefined : 'error'}>{said.text}</p>}
        {/* spec: LOOK-001.S3 */}
        {wrong?.reason === 'mine' && (
          <button type="button" onClick={onOwn}>
            {t('guests.mine.open')}
          </button>
        )}
      </div>
      <p className="gu-hint" id={`${id}-hint`}>
        {t('guests.lookUp.hint', { n: wholeNumber(locale, TEAM_GAMES) })}
      </p>
    </section>
  )
}
