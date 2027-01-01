import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BACK_DAYS, type BackKind, type DeletedEntry } from '../../core/entry'
import { matchDay, matchName } from '../matches/words'
import { date, wholeNumber } from '../time'
import { useAnswer } from '../useAnswer'

interface Props {
  kind: BackKind
  changes: unknown[]
  onBack(entry: DeletedEntry): void
  locale: string
}

/** What anybody can bring back. Only there when there is something. spec: TEAM-007.S4 */
export function Deleted({ kind, changes, onBack, locale }: Props) {
  const { t, i18n } = useTranslation()
  const [isOpen, setOpen] = useState(false)
  const [failed, setFailed] = useState<DeletedEntry | null>(null)
  const deleted = useAnswer(() => window.api.getDeleted(kind), [kind, ...changes])
  if (!deleted || deleted.length === 0) return null

  async function bringBack(entry: DeletedEntry) {
    setFailed(null)
    try {
      await window.api.bringBackEntry(kind, entry.id)
      onBack(entry)
    } catch {
      setFailed(entry)
    }
  }
  return (
    <section className="deleted" aria-label={t('entries.deleted', { n: BACK_DAYS })}>
      <button className="quiet" type="button" aria-expanded={isOpen} onClick={() => setOpen(!isOpen)}>
        {isOpen ? t('entries.deleted.hide') : t('entries.deleted.show', { n: wholeNumber(locale, deleted.length) })}
      </button>
      {failed && (
        <p className="error" role="alert">
          {t('entries.deleted.failed', { name: failed.name })}
        </p>
      )}
      {isOpen && (
        <>
          <h2>{t('entries.deleted', { n: BACK_DAYS })}</h2>
          <ul>
            {deleted.map((entry) => {
              const { id, name, date: day, by, at } = entry
              const who = by === null ? t('entries.deleted.me') : t('entries.deleted.by', { name: by })
              return (
                <li key={id}>
                  <b>{name}</b>
                  <small>{[day && matchDay(i18n.language, day), who, at !== null && date(locale, at)].filter(Boolean).join(' · ')}</small>
                  <button type="button" aria-label={t('entries.deleted.back.label', { name: day ? matchName(t, i18n.language, { team: { id: null, name }, date: day }) : name })} onClick={() => void bringBack(entry)}>
                    {t('entries.deleted.back')}
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </section>
  )
}
