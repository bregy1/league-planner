import { useTranslation } from 'react-i18next'
import { POOL_STATUSES } from '../../core/types'
import type { SharedPoolRow } from '../../core/entry'
import { Champion } from '../Champion'
import { SortHeading, useSorting } from '../SortHeading'
import { wholeNumber } from '../time'
import { useAnswer } from '../useAnswer'

/** In the order of the own pool: what is learned stands behind what is played. */
const ORDER = ['main', 'playing', 'learning', ...POOL_STATUSES.slice(2), null] as const
const statusOf = ({ status, plan }: SharedPoolRow) => (plan ? 'learning' : status)

interface Props {
  player: string
  changes: unknown[]
  /** See `Champion`. */
  attempt: string
  locale: string
}

/** What another player of the own team entered about their champions. Only to read. spec: TEAM-007.S3 */
export function SharedPool({ player, changes, attempt, locale }: Props) {
  const { t } = useTranslation()
  const pool = useAnswer(() => window.api.getSharedPool(player), [player, ...changes])
  const { sorted, by } = useSorting(
    {
      champion: ({ champion }: SharedPoolRow) => champion.name,
      status: (row) => ORDER.indexOf(statusOf(row)),
      rating: ({ rating }) => rating,
    },
    { column: 'status', descending: false },
  )
  if (!pool || pool.length === 0) return null
  return (
    <section className="panel flush sharedPool" aria-label={t('entries.pool.champions')}>
      <header>
        <h2>{t('entries.pool.champions')}</h2>
      </header>
      <table className="games">
        <thead>
          <tr>
            <SortHeading {...by} column="champion" text={t('stat.by.champion')} rising />
            <SortHeading {...by} column="status" text={t('pool.status')} rising />
            <SortHeading {...by} column="rating" text={t('entries.pool.rating')} meaning={t('entries.pool.rating.meaning')} className="number" />
          </tr>
        </thead>
        <tbody>
          {sorted(pool).map((row) => {
            const status = statusOf(row)
            return (
              <tr key={row.champion.id}>
                <th scope="row">
                  <Champion champion={row.champion} attempt={attempt} />
                </th>
                <td>{[status && t(`pool.status.${status}`), row.role && t(`role.${row.role}`), row.plan && t('entries.pool.goal', { n: wholeNumber(locale, row.plan.goal) })].filter(Boolean).join(', ')}</td>
                <td className="number">{row.rating !== null && t('entries.pool.rating.value', { n: row.rating })}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}
