import { useTranslation } from 'react-i18next'
import type { Result } from '../../core/fixture'
import { Entering } from './writer'

/** The same button again takes the result back. spec: MATCH-003 */
export function Results({ result, onResult }: { result: Result | null; onResult(pressed: Result): void }) {
  const { t } = useTranslation()
  return (
    <Entering className="filter" label={t('match.result')}>
      {(['won', 'lost'] as const).map((each) => (
        <button key={each} type="button" data-result={each} aria-pressed={result === each} onClick={() => onResult(each)}>
          {t(`match.result.${each}`)}
        </button>
      ))}
    </Entering>
  )
}
