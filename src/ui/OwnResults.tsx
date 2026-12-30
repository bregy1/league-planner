import { useTranslation } from 'react-i18next'
import { Tick } from './Tick'

interface Props<View> {
  view: View
  onView(view: View): void
}

/** Whether the own results count on SCR-counter. spec: CNTR-013.S4 */
export function OwnResults<View extends { ownResults: boolean }>({ view, onView }: Props<View>) {
  const { t } = useTranslation()
  return <Tick text={t('counter.ownResults')} meaning={t('counter.ownResults.meaning')} checked={view.ownResults} onChange={(ownResults) => onView({ ...view, ownResults })} />
}

/** Whether the results of the players count on SCR-facts and in the draft. spec: SCOUT-034 */
export function PlayerResults<View extends { ownResults: boolean }>({ view, onView }: Props<View>) {
  const { t } = useTranslation()
  return <Tick text={t('ana.ownResults')} meaning={t('ana.ownResults.meaning')} checked={view.ownResults} onChange={(ownResults) => onView({ ...view, ownResults })} />
}
