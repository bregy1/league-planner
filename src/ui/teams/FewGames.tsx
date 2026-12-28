import { useTranslation } from 'react-i18next'
import { FEW_IN_ROLE, type TeamPlayer } from '../../core/team'
import { wholeNumber } from '../time'
import { isOpen } from './progress'

/** Only when nothing is left to load, also for somebody with an account that Riot does not know. spec: SCOUT-007.S3 */
export function FewGames({ player, locale }: { player: TeamPlayer; locale: string }) {
  const { t } = useTranslation()
  const { role, games, gamesInRole } = player
  if (isOpen(player) || !role || games === 0 || gamesInRole >= FEW_IN_ROLE) return null
  return <span className="teams-flag">{t('teams.few', { n: wholeNumber(locale, gamesInRole) })}</span>
}
