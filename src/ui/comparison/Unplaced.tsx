import { useTranslation } from 'react-i18next'
import type { AnalysedTeam } from '../../core/analysis'
import type { ComparisonPage } from '../../core/team'

/** Who is in no lane yet. spec: SCOUT-011.S5 */
export function Unplaced({ names, teams }: { names: ComparisonPage['unplaced']; teams: Pick<AnalysedTeam, 'own' | 'side'>[] }) {
  const { t } = useTranslation()
  const missing = teams.filter(({ side }) => names[side].length > 0)
  if (missing.length === 0) return null
  return (
    <p className="unplaced">
      {[...missing.map(({ own, side }) => t(`comparison.unplaced.${own ? 'us' : 'them'}`, { names: names[side].join(', ') })), t('comparison.unplaced.how')].join(' ')}
    </p>
  )
}
