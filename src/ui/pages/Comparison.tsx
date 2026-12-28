import { useTranslation } from 'react-i18next'
import type { TeamProps } from '../teams'

/** SCR-comparison. spec: SCOUT-012 to SCOUT-020 */
export function Comparison(_props: TeamProps) {
  const { t } = useTranslation()
  return <h1>{t('comparison.title')}</h1>
}
