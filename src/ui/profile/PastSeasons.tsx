import { useTranslation } from 'react-i18next'
import { rankValue } from '../../core/rank'
import { rankShort } from '../../core/rules'
import type { RankHistory } from '../../core/seen'
import { rankName } from '../comparison/chosen'
import { Crest } from '../Crest'
import { date, wholeNumber } from '../time'

/** The seasons before of one account, as far as something is known about them. spec: STAT-033.S4, STAT-033.S6 */
export function PastSeasons({ history: { queue, past }, locale }: { history: RankHistory; locale: string }) {
  const { t } = useTranslation()
  if (past.length === 0) return null
  return (
    <section className="panel flush" aria-label={t('profile.past')}>
      <header>
        <h2>{t('profile.past')}</h2>
        <span className="hint">{t('profile.past.what', { queue: t(`queue.${queue}`) })}</span>
      </header>
      <ul className="pastSeasons">
        {past.map(({ year, peak, end }) => (
          <li key={year}>
            <Crest tier={end.tier} />
            <span className="mono">{year}</span>
            <b>{rankName(t, end)}</b>
            {rankValue(peak) > rankValue(end) && (
              <span className="dim" title={t('profile.past.peak.day', { rank: rankName(t, peak), n: wholeNumber(locale, peak.points), date: date(locale, peak.at) })}>
                {t('profile.past.peak', { rank: rankShort(peak).text })}
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
