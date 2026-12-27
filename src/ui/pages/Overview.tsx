import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { shownName } from '../../core/rules'
import type { Account, Group, KeyNumber, RecentGame } from '../../core/types'
import { Edge } from '../Breakdown'
import { Champion } from '../Champion'
import { NoNumbers } from '../NoNumbers'
import { PageBar, pictureAttempt, type PageProps } from '../PageBar'
import { count, day, wholeNumber } from '../time'
import { Tip } from '../Tip'
import { TrendChart } from '../TrendChart'
import { useAnswer } from '../useAnswer'
import { useNow } from '../useNow'
import { Difference, Gold, show } from '../values'

const PAGE = 20

interface Props extends PageProps {
  /** Opens the statistics by champion (STAT-011.S2). */
  onAllChampions(): void
}

/** SCR-overview. spec: STAT-001 to STAT-011, ACC-009.S1 */
export function Overview({ onAllChampions, ...page }: Props) {
  const { t } = useTranslation()
  const { accounts, sync, status, locale, filters } = page
  const [recent, setRecent] = useState(PAGE)
  const data = useAnswer(() => window.api.getOverview(filters, recent), [filters, recent, accounts, sync])
  if (!data) return null
  const attempt = pictureAttempt(status, sync)
  return (
    <>
      <PageBar {...page} title={t('overview.title')} scope={data} />
      {data.kind === 'empty' ? (
        <NoNumbers {...page} reason={data.reason} />
      ) : (
        <>
          <section className="panel numbers" aria-label={t('stat.numbers')}>
            <Number term="record" value={`${wholeNumber(locale, data.wins)}–${wholeNumber(locale, data.losses)}`}>
              {t('stat.record.note')}
            </Number>
            {data.numbers.map((number) => (
              <Number key={number.measure} term={number.measure} value={show(t, locale, number.measure, number.all)}>
                <Comparison number={number} games={data.games} locale={locale} />
              </Number>
            ))}
          </section>
          <div className="pair">
            <section className="panel flush" aria-label={t('stat.trend.winRate')}>
              <header>
                <h2>{t('stat.trend.winRate')}</h2>
                <span className="hint">{t('stat.trend.note')}</span>
              </header>
              <TrendChart trend={data.trend} locale={locale} />
            </section>
            <section className="panel flush" aria-label={t('stat.mostPlayed')}>
              <header>
                <h2>{t('stat.mostPlayed')}</h2>
                <button className="quiet" type="button" onClick={onAllChampions}>
                  {t('stat.mostPlayed.all')}
                </button>
              </header>
              <MostPlayed groups={data.mostPlayed} attempt={attempt} locale={locale} />
            </section>
          </div>
          <Recent games={data.recent} accounts={accounts} attempt={attempt} locale={locale} />
          {data.recent.length < data.games && (
            <button className="showMore" type="button" onClick={() => setRecent(recent + PAGE)}>
              {t('stat.showMore', { n: PAGE })}
            </button>
          )}
        </>
      )}
    </>
  )
}

function Number({ term, value, children }: { term: 'record' | KeyNumber['measure']; value: string; children: ReactNode }) {
  const { t } = useTranslation()
  return (
    <div>
      <Tip className="term" text={t(`stat.${term}.meaning`)}>
        <span>{t(`stat.${term}`)}</span> <strong>{value}</strong>
      </Tip>
      <small>{children}</small>
    </div>
  )
}

/** spec: STAT-004, STAT-009.S2, STAT-009.S3 */
function Comparison({ number, games, locale }: { number: KeyNumber; games: number; locale: string }) {
  const { t } = useTranslation()
  const { measure, digits, all, last, difference } = number
  if (all === null) return t('stat.unknown')
  return (
    <>
      {last !== null && (
        <>
          {t('stat.last20')} <span className="mono">{show(t, locale, measure, last)}</span>{' '}
        </>
      )}
      {difference === null ? t('stat.tooFewGames') : <Difference value={difference} digits={digits} locale={locale} />}
      {number.games < games && (
        <span className="part">{t('stat.part', { n: wholeNumber(locale, number.games), ...count(locale, games, 'all') })}</span>
      )}
    </>
  )
}

/** spec: STAT-011 */
function MostPlayed({ groups, attempt, locale }: { groups: Group[]; attempt: string; locale: string }) {
  const { t } = useTranslation()
  return (
    <table className="games">
      <thead>
        <tr>
          <th scope="col">{t('stat.by.champion')}</th>
          <th scope="col" className="number">{t('stat.games')}</th>
          <th scope="col" className="number">{t('stat.winRate')}</th>
          <th scope="col" className="number">{t('stat.kda')}</th>
          <th scope="col" className="number">{t('stat.gold')}</th>
        </tr>
      </thead>
      <tbody>
        {groups.map(({ key, champion, games, winRate, kda, gold }) => (
          <tr key={key}>
            <td>
              <Champion champion={champion!} attempt={attempt} />
            </td>
            <td className="number">{wholeNumber(locale, games)}</td>
            <td className="number">
              {show(t, locale, 'winRate', winRate)} <Edge winRate={winRate} />
            </td>
            <td className="number">{show(t, locale, 'kda', kda)}</td>
            <td className="number">
              <Gold value={gold} t={t} locale={locale} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

interface RecentProps {
  games: RecentGame[]
  accounts: Account[]
  attempt: string
  locale: string
}

/** spec: STAT-005 */
function Recent({ games, accounts, attempt, locale }: RecentProps) {
  const { t } = useTranslation()
  const now = useNow()
  const none = t('source.none')
  return (
    <section className="panel flush">
      <header>
        <h2>{t('stat.recent')}</h2>
      </header>
      <table className="games recent">
        <thead>
          <tr>
            <th scope="col">{t('stat.recent.result')}</th>
            <th scope="col">{t('stat.recent.champion')}</th>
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
            <tr key={game.id}>
              <td>
                <abbr className={game.win ? 'result good' : 'result bad'} title={t(game.win ? 'stat.win' : 'stat.loss')}>
                  {t(game.win ? 'stat.win.short' : 'stat.loss.short')}
                </abbr>
              </td>
              <td>
                <Champion champion={game.champion} attempt={attempt} />
              </td>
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
  )
}
