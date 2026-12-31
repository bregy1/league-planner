import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { RANK_QUEUES, type QueueName } from '../../core/match'
import { highestRank } from '../../core/rank'
import type { RankHistory } from '../../core/seen'
import { smurfOf } from '../../core/smurf'
import type { Account } from '../../core/types'
import { rankName } from '../comparison/chosen'
import { Crest } from '../Crest'
import { RankName } from '../RankName'
import { SmurfLabel } from '../Smurf'
import { date, wholeNumber } from '../time'
import { CombinedMark, OnlyAccount } from './Combined'

interface Props {
  accounts: Account[]
  /** The queue of the page. */
  chosen: QueueName | null
  locale: string
}

/** The highest of each queue that has one. */
const byQueue = (accounts: Account[]) => RANK_QUEUES.flatMap((queue) => highestRank(accounts, queue) ?? [])
/** Tournament games have none. spec: STAT-024.S6 */
const hasRank = (chosen: QueueName | null) => RANK_QUEUES.some((queue) => queue === chosen)

interface OneProps extends Props {
  history?: RankHistory
  /** The record. */
  children: ReactNode
}

/** One account: its best rank large, the others below it, its record and its peak. spec: STAT-024, STAT-035 */
export function RanksOfOne({ accounts, chosen, history, locale, children }: OneProps) {
  const { t } = useTranslation()
  const best = highestRank(accounts, chosen)
  const others = chosen === null ? byQueue(accounts).filter(({ queue }) => queue !== best?.queue) : []
  return (
    <section className="panel flush rankCard" aria-label={t('profile.rankAndRecord')}>
      {best ? (
        <div className="bestRank">
          <Crest tier={best.rank.tier} />
          <div>
            <span className="dim">{t(`queue.${best.queue}`)}</span>
            <strong title={best.rank.year ? t('rank.highest.meaning.old', { year: best.rank.year }) : undefined}>
              <RankName rank={best.rank} />
            </strong>
            <span className="mono">{t('profile.points', { n: wholeNumber(locale, best.rank.points) })}</span> <SmurfLabel smurf={smurfOf(best.account)} />
          </div>
        </div>
      ) : (
        <p className="noRank">{t(hasRank(chosen) ? 'rank.none.queue' : history?.past.years.length ? 'rank.none.season' : 'rank.none.yet')}</p>
      )}
      {others.length > 0 && (
        <ul className="otherRanks">
          {others.map(({ queue, rank }) => (
            <li key={queue}>
              <Crest tier={rank.tier} />
              <span className="dim">{t(`queue.${queue}`)}</span>
              <b>
                <RankName rank={rank} />
              </b>
              <span className="mono">{t('profile.points', { n: wholeNumber(locale, rank.points) })}</span>
            </li>
          ))}
        </ul>
      )}
      {children}
      {history?.peak && (
        <p className="peak">
          <span>
            {t('profile.peak', { queue: t(`queue.${history.queue}`) })}{' '}
            <b>
              {rankName(t, history.peak)}, {t('profile.points', { n: wholeNumber(locale, history.peak.points) })}
            </b>
          </span>
          {/* spec: STAT-030.S4 — what the app has seen itself is only as old as its first look. */}
          {history.since !== null ? (
            <span>{t('seen.since', { date: date(locale, history.since) })}</span>
          ) : (
            history.peak.at !== null && <span>{date(locale, history.peak.at)}</span>
          )}
        </p>
      )}
    </section>
  )
}

/** Several accounts: the highest rank of each queue, and whose it is. spec: STAT-024, STAT-037.S2, STAT-037.S8 */
export function RanksOfSeveral({ accounts, chosen, locale, onOnly }: Props & { onOnly(id: string): void }) {
  const { t } = useTranslation()
  const highest = highestRank(accounts, chosen)
  const lines = chosen === null ? byQueue(accounts) : highest ? [highest] : []
  return (
    <section className="panel flush" aria-label={t('profile.ranks')}>
      <header>
        <h2>{t('profile.ranks')}</h2>
        <CombinedMark ticked={accounts.filter(({ selected }) => selected)} ranks locale={locale} />
      </header>
      {lines.length === 0 ? (
        <p className="noRank">{t(hasRank(chosen) ? 'rank.none.queue' : 'rank.none.yet')}</p>
      ) : (
        <ul className="highestRanks">
          {lines.map(({ queue, rank, account }) => (
            <li key={queue}>
              <Crest tier={rank.tier} />
              <strong title={rank.year ? t('rank.highest.meaning.old', { year: rank.year }) : undefined}>
                <RankName rank={rank} />
              </strong>
              <span className="mono">{t('profile.points', { n: wholeNumber(locale, rank.points) })}</span>
              <span className="dim">
                {t(`queue.${queue}`)}, <OnlyAccount id={account.id} {...{ accounts, onOnly }} /> <SmurfLabel smurf={smurfOf(account)} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
