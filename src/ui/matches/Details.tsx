import { useContext } from 'react'
import { useTranslation } from 'react-i18next'
import type { MatchGames } from '../../core/tournament'
import { opensPlayer } from '../comparison/openPlayers'
import { OpensTabs } from '../comparison/PlayerName'
import { gameOpened } from '../tournament/opensGame'

/** Opens the game that is shown, when it came from Riot and is on this PC. spec: MATCH-014 */
export function Details({ found, number }: { found: MatchGames | undefined; number: number }) {
  const { t } = useTranslation()
  const open = useContext(OpensTabs)
  const from = found?.games.find((game) => game.number === number)?.from
  if (!found || !from) return null
  const champions = new Map(found.champions.map((champion) => [champion.id, champion]))
  const entries = found.games.map((game) => game.from)
  return (
    <button type="button" title={t('game.open.hint')} {...opensPlayer((behind) => open(gameOpened(entries, from.id, champions), behind))}>
      {t('match.details')}
    </button>
  )
}
