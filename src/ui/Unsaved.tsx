import { useTranslation } from 'react-i18next'
import type { Entries } from './useEntries'

/**
 * What could not be stored, on whatever page the player is by now. It lies over the page, so that nothing moves away
 * under the mouse. spec: CNTR-010.S2
 */
export function Unsaved({ entries: { failed, enter } }: { entries: Entries }) {
  const { t } = useTranslation()
  return (
    <div role="alert" className="unsaved">
      {failed.map((entry) => {
        const text = 'mark' in entry.change ? 'counter.mark.failed' : 'counter.note.failed'
        return (
          <p key={`${text} ${entry.champion.id} ${entry.opponent.id}`} className="error">
            {t(text, { champion: entry.champion.name, opponent: entry.opponent.name })}{' '}
            <button className="small" type="button" onClick={() => enter(entry, entry.change)}>
              {t('data.tryAgain')}
            </button>
          </p>
        )
      })}
    </div>
  )
}
