import { useTranslation } from 'react-i18next'
import type { ComparisonPage } from '../../core/team'
import { SIDES } from './chosen'

/** Who is in no lane yet. spec: SCOUT-011.S5 */
export function Unplaced({ names }: { names: ComparisonPage['unplaced'] }) {
  const { t } = useTranslation()
  const sides = SIDES.filter((side) => names[side].length > 0)
  if (sides.length === 0) return null
  return (
    <p className="unplaced">
      {[...sides.map((side) => t(`comparison.unplaced.${side}`, { names: names[side].join(', ') })), t('comparison.unplaced.how')].join(' ')}
    </p>
  )
}
