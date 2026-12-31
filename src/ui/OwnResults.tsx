import { useTranslation } from 'react-i18next'
import { RESULTS, type Results } from '../core/types'
import { Tick } from './Tick'

interface ChoiceProps {
  results: Results
  onChange(results: Results): void
}

/** Whose results count on SCR-counter. spec: CNTR-013 */
export function ResultsChoice({ results, onChange }: ChoiceProps) {
  const { t } = useTranslation()
  return (
    <div className="choice" role="group" aria-label={t('counter.results')}>
      {RESULTS.map((each) => (
        <button key={each} type="button" title={t(`counter.results.${each}.meaning`)} aria-pressed={results === each} onClick={() => onChange(each)}>
          {t(`counter.results.${each}`)}
        </button>
      ))}
    </div>
  )
}

interface Props<View> {
  view: View
  onView(view: View): void
}

/** Whether the results of the players count on SCR-facts and in the draft. spec: SCOUT-034 */
export function PlayerResults<View extends { ownResults: boolean }>({ view, onView }: Props<View>) {
  const { t } = useTranslation()
  return <Tick text={t('ana.ownResults')} meaning={t('ana.ownResults.meaning')} checked={view.ownResults} onChange={(ownResults) => onView({ ...view, ownResults })} />
}
