import { useTranslation } from 'react-i18next'
import type { TeamProps } from '../teams'

/** SCR-teams. spec: SCOUT-001 to SCOUT-009, SCOUT-011 */
export function Teams(_props: TeamProps) {
  const { t } = useTranslation()
  return <h1>{t('teams.title')}</h1>
}
