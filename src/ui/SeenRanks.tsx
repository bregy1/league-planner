import { useTranslation } from 'react-i18next'
import { shownName } from '../core/rules'
import type { RankHistory } from '../core/seen'
import type { Account } from '../core/types'
import { rankName } from './comparison/chosen'
import { date, wholeNumber } from './time'

interface Props {
  history: RankHistory
  accounts: Account[]
  locale: string
}

/** The highest rank seen this season, and the seasons before as far as the app has seen them. spec: STAT-033.S4, STAT-033.S6 */
export function SeenRanks({ history: { queue, since, peak, past }, accounts, locale }: Props) {
  const { t } = useTranslation()
  const name = t(`queue.${queue}`)
  const several = accounts.filter(({ selected }) => selected).length > 1
  const of = (accountId: string) => shownName(accountId, accounts)
  return (
    <section className="seen" aria-label={t('seen.label', { queue: name })}>
      {peak ? (
        <>
          <span className="term">{t('seen.peak', { queue: name })}</span>
          <strong>{rankName(t, peak.rank)}</strong>
          <small>{t('seen.peak.detail', { n: wholeNumber(locale, peak.rank.points), date: date(locale, peak.rank.at), name: of(peak.accountId) })}</small>
        </>
      ) : (
        <span className="term">{t('seen.label', { queue: name })}</span>
      )}
      {past.length > 0 && (
        <table>
          <thead>
            <tr>
              <th scope="col">{t('seen.season')}</th>
              <th scope="col">{t('seen.highest')}</th>
              <th scope="col">{t('seen.end')}</th>
            </tr>
          </thead>
          <tbody>
            {past.map(({ year, peak, end }) => (
              <tr key={year}>
                <th scope="row">{year}</th>
                {[peak, end].map(({ accountId, rank }, i) => (
                  <td key={i} title={t('seen.peak.detail', { n: wholeNumber(locale, rank.points), date: date(locale, rank.at), name: of(accountId) })}>
                    {rankName(t, rank)}
                    {several && <small> {of(accountId)}</small>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <small>{t('seen.since', { date: date(locale, since) })}</small>
    </section>
  )
}
