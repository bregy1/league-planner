import { useTranslation } from 'react-i18next'
import type { PageMatch } from '../../core/leaguePage'

/** Asked once: from then on the app knows how the league calls our team. spec: IMP-002.S5 */
export function WhichIsOurs({ match, onChoose }: { match: PageMatch; onChoose(ours: 0 | 1): void }) {
  const { t } = useTranslation()
  return (
    <div className="ours" role="group" aria-label={t('league.ours')}>
      <span>{t('league.ours')}</span>
      {match.teams.map(({ name }, i) => (
        <button key={i} type="button" onClick={() => onChoose(i as 0 | 1)}>
          {name}
        </button>
      ))}
    </div>
  )
}
