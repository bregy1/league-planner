import { useTranslation } from 'react-i18next'
import { shownName } from '../core/rules'
import type { Account, Champion as ChampionData, RecentGame } from '../core/types'
import { Champion } from './Champion'
import { day } from './time'
import { useNow } from './useNow'
import { Gold, show } from './values'

/** Games shown at first, and more with every click. */
export const PAGE = 20

interface Props {
  title: string
  games: RecentGame[]
  /** How many there are altogether. */
  all: number
  onMore(): void
  /** Opens the page of the own champion. Without it, all games are with the same one and it is not listed (STAT-022). */
  onChampion?(champion: ChampionData): void
  accounts: Account[]
  attempt: string
  locale: string
}

/** spec: STAT-005, STAT-022 */
export function GameList({ title, games, all, onMore, onChampion, accounts, attempt, locale }: Props) {
  const { t } = useTranslation()
  const now = useNow()
  const none = t('source.none')
  return (
    <>
      <section className="panel flush" aria-label={title}>
        <header>
          <h2>{title}</h2>
        </header>
        <table className="games recent">
          <thead>
            <tr>
              <th scope="col">{t('stat.recent.result')}</th>
              {onChampion && <th scope="col">{t('stat.recent.champion')}</th>}
              <th scope="col">{t('stat.recent.opponent')}</th>
              <th scope="col">{t('stat.recent.role')}</th>
              <th scope="col" className="number">{t('stat.recent.score')}</th>
              <th scope="col" className="number">{t('stat.kda')}</th>
              <th scope="col" className="number">{t('stat.cs')}</th>
              <th scope="col" className="number">{t('stat.gold')}</th>
              <th scope="col" className="number">{t('stat.vision')}</th>
              <th scope="col">{t('stat.recent.queue')}</th>
              <th scope="col">{t('stat.recent.account')}</th>
              <th scope="col" className="number">{t('stat.recent.when')}</th>
            </tr>
          </thead>
          <tbody>
            {games.map((game) => (
              <tr key={game.id} className={game.win ? 'won' : 'lost'}>
                <td>
                  <abbr className={game.win ? 'result good' : 'result bad'} title={t(game.win ? 'stat.win' : 'stat.loss')}>
                    {t(game.win ? 'stat.win.short' : 'stat.loss.short')}
                  </abbr>
                </td>
                {onChampion && (
                  <td>
                    <Champion champion={game.champion} attempt={attempt} onOpen={onChampion} />
                  </td>
                )}
                <td>{game.opponent ? <Champion champion={game.opponent} attempt={attempt} /> : none}</td>
                <td>{game.role ? t(`role.${game.role}`) : none}</td>
                <td className="number score">{`${game.kills} / ${game.deaths} / ${game.assists}`}</td>
                <td className="number">{show(t, locale, 'kda', game.kda)}</td>
                <td className="number">{show(t, locale, 'cs', game.cs)}</td>
                <td className="number">
                  <Gold value={game.gold} t={t} locale={locale} />
                </td>
                <td className="number">{show(t, locale, 'vision', game.vision)}</td>
                <td>{t(`queue.${game.queue}`)}</td>
                <td className="account" title={shownName(game.accountId, accounts)}>
                  {shownName(game.accountId, accounts)}
                </td>
                <td className="number">{day(t, locale, game.startedAt, now)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      {games.length < all && (
        <button className="showMore" type="button" onClick={onMore}>
          {t('stat.showMore', { n: PAGE })}
        </button>
      )}
    </>
  )
}
