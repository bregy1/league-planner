import { useTranslation } from 'react-i18next'
import { bestChampions } from '../core/stats'
import type { Champion as ChampionData, Group } from '../core/types'
import { Champion } from './Champion'
import { count } from './time'
import { WinRate } from './WinRate'

interface Props {
  /** Every champion of the shown games. */
  played: Group[]
  attempt: string
  onOpen(champion: ChampionData): void
  locale: string
}

/** One row, and none at all when no champion stands above the average. spec: STAT-027 */
export function BestChampions({ played, attempt, onOpen, locale }: Props) {
  const { t } = useTranslation()
  const best = bestChampions(played)
  if (best.length === 0) return null
  return (
    <section className="panel bestChampions" aria-label={t('stat.best')}>
      <h2 title={t('stat.best.meaning')}>{t('stat.best')}</h2>
      <ol>
        {best.map(({ key, champion, winRate, games }) => (
          <li key={key}>
            <Champion champion={champion!} attempt={attempt} onOpen={onOpen} />
            <span className="dim">
              <WinRate value={winRate} games={games} locale={locale} /> {t('stat.games', count(locale, games))}
            </span>
          </li>
        ))}
      </ol>
      <p className="said">{t('stat.best.meaning')}</p>
    </section>
  )
}
