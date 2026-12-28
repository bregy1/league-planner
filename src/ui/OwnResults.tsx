import { useTranslation } from 'react-i18next'
import type { CounterProps } from './counters'

/** Whether the own results count on SCR-counter and SCR-matchups. spec: CNTR-013.S4 */
export function OwnResults({ view, onView }: Pick<CounterProps, 'view' | 'onView'>) {
  const { t } = useTranslation()
  return (
    <label className="tick" title={t('counter.ownResults.meaning')}>
      <input type="checkbox" checked={view.ownResults} onChange={({ target }) => onView({ ...view, ownResults: target.checked })} />
      {t('counter.ownResults')}
    </label>
  )
}
