import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ComparisonPage } from '../../core/team'
import { SIDES } from './chosen'

/**
 * Who is in no lane yet. Once shown, the line keeps its height until the page is left: the board below it must not
 * move under the mouse when a role becomes known. spec: SCOUT-011.S5
 */
export function Unplaced({ names }: { names: ComparisonPage['unplaced'] }) {
  const { t } = useTranslation()
  const sides = SIDES.filter((side) => names[side].length > 0)
  const said = [...sides.map((side) => t(`comparison.unplaced.${side}`, { names: names[side].join(', ') })), t('comparison.unplaced.how')].join(' ')
  const [longest, setLongest] = useState('')
  if (sides.length > 0 && said.length > longest.length) setLongest(said)
  if (!longest) return null
  return (
    <p className="unplaced">
      <span>{sides.length > 0 ? said : t('comparison.unplaced.done')}</span>
      <span aria-hidden="true">{longest}</span>
    </p>
  )
}
