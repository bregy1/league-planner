import { useState, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { sortBy } from '../../core/sort'
import type { Account, Champion as ChampionData, Group, Overview } from '../../core/types'
import { Champion } from '../Champion'
import { Scroll } from '../Scroll'
import { SortHeading, useSorting } from '../SortHeading'
import { wholeNumber } from '../time'
import { Gold, points, ScoreLine, show } from '../values'
import { WinRate } from '../WinRate'
import { CombinedMark } from './Combined'

/** Champions listed before all are asked for. */
const FIRST = 8

const ORDERS = ['mostPlayed', 'mastery'] as const
type Order = (typeof ORDERS)[number]
/** For every profile, until the app is closed. spec: STAT-011.S7 */
let chosenOrder: Order = 'mostPlayed'
const listeners = new Set<() => void>()
function listen(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
function choose(order: Order) {
  chosenOrder = order
  for (const listener of listeners) listener()
}

interface Row {
  champion: ChampionData
  /** Null for one without a counted game. */
  group: Group | null
}

interface Props extends Pick<Extract<Overview, { kind: 'numbers' }>, 'mostPlayed' | 'mastery' | 'unplayed'> {
  ticked: Account[]
  attempt: string
  locale: string
  onOpen(champion: ChampionData): void
  /** Opens the statistics by champion. Only the own ones have them. spec: STAT-011.S2 */
  onAll?(): void
}

/** The champions of a profile, by games or by mastery. spec: STAT-011 */
export function Champions({ mostPlayed, mastery, unplayed, ticked, attempt, locale, onOpen, onAll }: Props) {
  const { t } = useTranslation()
  const order = useSyncExternalStore(listen, () => chosenOrder)
  const [all, setAll] = useState(false)
  const played = mostPlayed.map((group): Row => ({ champion: group.champion!, group }))
  // spec: STAT-011.S6
  const rows = order === 'mastery' ? sortBy([...played, ...unplayed.map((champion): Row => ({ champion, group: null }))], ({ champion }) => mastery[champion.id] || null, true) : played
  const canExpand = rows.length > FIRST
  return (
    <section className="panel flush champs" aria-label={t('profile.champions')}>
      <header>
        <h2>{t('profile.champions')}</h2>
        <CombinedMark {...{ ticked, locale }} />
        <span className="toggle" role="group" aria-label={t('profile.order')}>
          {ORDERS.map((each) => (
            <button key={each} type="button" aria-pressed={each === order} onClick={() => choose(each)}>
              {t(`stat.${each}`)}
            </button>
          ))}
        </span>
        {(canExpand || onAll) && (
          <span className="end">
            {canExpand && (
              <button className="quiet" type="button" aria-expanded={all} onClick={() => setAll(!all)}>
                {all ? t('stat.mostPlayed.fewer') : t('stat.mostPlayed.all', { n: wholeNumber(locale, rows.length) })}
              </button>
            )}
            {onAll && (
              <button className="quiet" type="button" onClick={onAll}>
                {t('stat.mostPlayed.open')}
              </button>
            )}
          </span>
        )}
      </header>
      {/* With the other order the table begins anew, sorted by it. */}
      <Table key={order} rows={all ? rows : rows.slice(0, FIRST)} {...{ order, mastery, attempt, locale, onOpen }} />
    </section>
  )
}

interface TableProps extends Pick<Props, 'mastery' | 'attempt' | 'locale' | 'onOpen'> {
  rows: Row[]
  order: Order
}

function Table({ rows, order, mastery, attempt, locale, onOpen }: TableProps) {
  const { t } = useTranslation()
  // No points are missing points, so that they are last in both directions.
  const pointsOf = ({ champion }: Row) => mastery[champion.id] || null
  const { sorted, by } = useSorting(
    {
      name: ({ champion }: Row) => champion.name,
      games: ({ group }) => group && group.games,
      winRate: ({ group }) => group && group.winRate,
      kda: ({ group }) => group && group.kda,
      gold: ({ group }) => group && group.gold,
      mastery: pointsOf,
    },
    { column: order === 'mastery' ? 'mastery' : 'games', descending: true },
  )
  return (
    <Scroll rows={rows.length} label={t('profile.champions')}>
      <table className="games">
        <thead>
          <tr>
            <SortHeading {...by} column="name" text={t('stat.by.champion')} rising />
            {(['games', 'winRate', 'kda', 'gold'] as const).map((column) => (
              <SortHeading key={column} {...by} column={column} text={t(`stat.${column}`)} className="number" />
            ))}
            <SortHeading {...by} column="mastery" text={t('pool.mastery')} meaning={t('pool.mastery.meaning')} className="number" />
          </tr>
        </thead>
        <tbody>
          {sorted(rows).map((row) => (
            <tr key={row.champion.id}>
              <th scope="row">
                <Champion champion={row.champion} attempt={attempt} onOpen={onOpen} />
              </th>
              <Numbers group={row.group} locale={locale} />
              <td className="number">{points(t, locale, pointsOf(row))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Scroll>
  )
}

/** Without a counted game each of them is "–". */
function Numbers({ group, locale }: { group: Group | null; locale: string }) {
  const { t } = useTranslation()
  if (!group) return Array.from({ length: 4 }, (_, i) => <td key={i} className="number">{t('source.none')}</td>)
  return (
    <>
      <td className="number">{wholeNumber(locale, group.games)}</td>
      <td className="number">
        <WinRate value={group.winRate} games={group.games} locale={locale} />
      </td>
      <td className="number withScore">
        {show(t, locale, 'kda', group.kda)} <ScoreLine score={group.score} digits={1} locale={locale} />
      </td>
      <td className="number">
        <Gold value={group.gold} t={t} locale={locale} />
      </td>
    </>
  )
}
