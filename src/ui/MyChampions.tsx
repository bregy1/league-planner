import { useTranslation } from 'react-i18next'
import type { Role } from '../core/match'
import { sortPool } from '../core/pool'
import { POOL_STATUSES, RATING_STEPS, type Champion as ChampionData, type PoolColumn, type PoolNumbers, type PoolRow, type PoolStatus } from '../core/types'
import { Box } from './Box'
import { Champion } from './Champion'
import { plain } from './ChampionSearch'
import { Choice } from './Choice'
import { Rating } from './Rating'
import { Scroll } from './Scroll'
import { sortedBy, SortHeading, type Sorting } from './SortHeading'
import { day, wholeNumber } from './time'
import { Tip } from './Tip'
import { useNow } from './useNow'
import { Difference, points, show } from './values'
import { WinRate } from './WinRate'

/** What the player has chosen here. It stays while the app is open. */
export interface PoolView {
  /** Null: the order of the page. */
  sorting: Sorting<PoolColumn> | null
  /** The parked champions are listed (POOL-001.S3). */
  parked: boolean
  /** Only champions with this in their name (POOL-013). */
  filter: string
  /** The lane of the box about opponents without an answer. Null: the one played most lately (POOL-014.S6). */
  lane: Role | null
}
export const FIRST_POOL_VIEW: PoolView = { sorting: null, parked: false, filter: '', lane: null }
/** The most played first. */
const FIRST_SORTING: Sorting<PoolColumn> = { column: 'games', descending: true }

/** What the choice in a row can say. Null is the app's own sorting. */
export type StatusChoice = PoolStatus | 'learning' | null
const CHOICES = ['main', 'playing', 'learning', 'bad', 'parked'] as const

const COLUMNS = 12

interface Props extends Pick<PoolNumbers, 'rows' | 'average'> {
  /** Only champions with this main role (POOL-001.S4). */
  role: Role | null
  view: PoolView
  onView(view: PoolView): void
  onChampion(champion: ChampionData): void
  onRate(row: PoolRow, rating: number | null): void
  onStatus(row: PoolRow, status: StatusChoice): void
  onAdd(): void
  attempt: string
  locale: string
}

/** spec: POOL-001, POOL-002, POOL-004 to POOL-006, POOL-009, POOL-011, POOL-012.S1, POOL-013 */
export function MyChampions({ rows, average, role, view, onView, onChampion, onRate, onStatus, onAdd, attempt, locale }: Props) {
  const { t } = useTranslation()
  const now = useNow()
  const { filter } = view
  const by = sortedBy(view.sorting, (sorting) => onView({ ...view, sorting }), FIRST_SORTING)
  const sorting = by.sorting!
  const wanted = plain(filter)
  // spec: POOL-013.S2
  const parked = view.parked || wanted !== ''
  const axis = axisOf(rows, average)
  const listed = rows.filter((row) => (!role || row.role === role) && plain(row.champion.name).includes(wanted))
  const shown = sortPool(listed, sorting.column, sorting.descending)

  const heading = (column: PoolColumn, text: string, meaning?: string, className = 'number') => (
    <SortHeading rising={column === 'name' || column === 'role'} {...by} {...{ column, text, meaning, className }} />
  )
  const line = (row: PoolRow) => (
    <tr key={row.champion.id}>
      <th scope="row">
        {/* Without a game there is no page about this champion. */}
        <Champion champion={row.champion} attempt={attempt} onOpen={row.games > 0 ? onChampion : undefined} />
      </th>
      <td className="role" title={row.role ? t(`role.${row.role}`) : undefined}>
        {row.role ? t(`role.${row.role}`) : t('source.none')}
      </td>
      <td className={row.games > 0 ? 'number' : 'number none'}>{row.games > 0 ? wholeNumber(locale, row.games) : t('pool.games.none')}</td>
      <td className="number">
        <WinRate value={row.winRate} games={row.games} locale={locale} />
      </td>
      <td className="number estimate">{show(t, locale, 'winRate', row.games > 0 ? row.estimate : null)}</td>
      <td className="number less">
        {/* Rounded first, so that 0.0 has no colour. */}
        {row.difference === null ? t('source.none') : <Difference value={Math.round(row.difference * 10) / 10} digits={1} locale={locale} />}
      </td>
      <td className="scale">
        {row.games > 0 ? <Range {...{ row, average, axis, locale }} /> : t('source.none')}
      </td>
      <td className="number late">{row.lastPlayedAt === null ? t('source.none') : day(t, locale, row.lastPlayedAt, now)}</td>
      <td className="number">{points(t, locale, row.mastery)}</td>
      <td>
        <Rating name={row.champion.name} value={row.rating} locale={locale} onChange={(rating) => onRate(row, rating)} />
      </td>
      <td className={row.check === 'above' || row.check === 'below' ? 'check' : 'check dim'}>{t(`pool.check.${row.check}`)}</td>
      <td>
        {/* The group says what the status is, and this whether the app or the player chose it. */}
        <Choice
          opensFirst
          className={row.chosen ? 'mine' : undefined}
          label={t('pool.status.of', { name: row.champion.name })}
          value={row.chosen ? row.status : ''}
          options={[
            ...CHOICES.map((status) => [status, t(`pool.status.${status}`)] as const),
            ['', t(row.games > 0 ? 'pool.status.automatic' : 'pool.status.remove')],
          ]}
          onChange={(status) => onStatus(row, status || null)}
        />
      </td>
    </tr>
  )
  return (
    <Box
      className="champs pool"
      title={t('pool.mine')}
      hint={t('pool.mine.hint')}
      button={
        <>
          {rows.length > 0 && (
            <input
              type="search"
              autoComplete="off"
              aria-label={t('pool.mine.filter')}
              placeholder={t('pool.mine.filter')}
              value={filter}
              onChange={(event) => onView({ ...view, filter: event.target.value })}
              onKeyDown={(event) => event.key === 'Escape' && onView({ ...view, filter: '' })}
            />
          )}
          <button className="quiet" type="button" onClick={onAdd}>
            {t('pool.add')}
          </button>
        </>
      }
    >
      {shown.length === 0 ? (
        <p className="note">{t(rows.length === 0 ? 'pool.mine.none' : wanted ? 'pool.mine.noneNamed' : 'pool.mine.noneInRole')}</p>
      ) : (
        <>
          {/* spec: POOL-005.S4 */}
          <p className="legend">
            {t('pool.rating.legend', { worst: t('pool.rating.step.1'), same: t('pool.rating.step.3'), best: t('pool.rating.step.5') })}
          </p>
          <Scroll rows={shown.filter((row) => parked || row.status !== 'parked').length} label={t('pool.mine')}>
            <table className="games">
              <thead>
                <tr>
                  {heading('name', t('stat.by.champion'), t('stat.sort.name'), '')}
                  {heading('role', t('stat.by.role'), t('pool.role.meaning'), '')}
                  {heading('games', t('stat.games'), t('pool.games.meaning'))}
                  {heading('winRate', t('stat.winRate'), t('stat.winRate.meaning'))}
                  {heading('estimate', t('pool.estimate'), t('pool.estimate.meaning'))}
                  {heading('difference', t('pool.difference'), t('pool.difference.meaning'), 'number less')}
                  <td className="scale">
                    <span className="marks" aria-hidden="true">
                      {axis.marks.map((mark) => (
                        <span key={mark} style={{ left: axis.at(mark) }}>
                          {show(t, locale, 'winRate', mark, 0)}
                        </span>
                      ))}
                    </span>
                  </td>
                  {heading('lastPlayedAt', t('pool.lastPlayedAt'), t('pool.lastPlayedAt.meaning'), 'number late')}
                  {heading('mastery', t('pool.mastery'), t('pool.mastery.meaning'))}
                  {heading('rating', t('pool.rating'), t('pool.rating.meaning'), '')}
                  {heading('check', t('pool.check'), undefined, '')}
                  {heading('status', t('pool.status'), undefined, '')}
                </tr>
              </thead>
              {/* All in one, so that a row that changes its group stays the same one and keeps the focus. */}
              <tbody>
                {POOL_STATUSES.flatMap((status) => {
                  const group = shown.filter((row) => row.status === status)
                  if (group.length === 0) return []
                  const closed = status === 'parked' && !parked
                  const title = (
                    <tr key={status} className="divider">
                      <th colSpan={COLUMNS} scope="rowgroup">
                        {t('pool.group', { status: t(`pool.status.${status}`), n: wholeNumber(locale, group.length) })}
                        {status === 'parked' && !wanted && (
                          <button className="quiet" type="button" onClick={() => onView({ ...view, parked: !parked })}>
                            {t(parked ? 'pool.parked.hide' : 'pool.parked.show')}
                          </button>
                        )}
                      </th>
                    </tr>
                  )
                  return [title, ...(closed ? [] : group.map(line))]
                })}
              </tbody>
            </table>
          </Scroll>
        </>
      )}
    </Box>
  )
}

/** Every range has room between two multiples of 5. It is the same for every filter, so that rows can be compared. */
function axisOf(rows: PoolRow[], average: number) {
  const ranged = rows.filter(({ games }) => games > 0)
  const from = 5 * Math.floor(Math.min(average, ...ranged.map(({ range }) => range[0])) / 5)
  const to = 5 * Math.ceil(Math.max(average, ...ranged.map(({ range }) => range[1])) / 5)
  const step = to - from <= 20 ? 5 : to - from <= 40 ? 10 : 20
  const marks: number[] = []
  for (let mark = step * Math.floor(from / step) + step; mark < to; mark += step) marks.push(mark)
  return { marks, at: (value: number) => `${(100 * (value - from)) / (to - from)}%` }
}

interface RangeProps {
  row: PoolRow
  average: number
  axis: ReturnType<typeof axisOf>
  locale: string
}

/** The dot is the estimate, the bar its likely range, the dashed line the average. spec: POOL-002.S4 */
function Range({ row: { estimate, range }, average, axis, locale }: RangeProps) {
  const { t } = useTranslation()
  const difference = estimate - average
  const [low, high] = range
  const percent = (value: number) => show(t, locale, 'winRate', value)
  const text = t('pool.range', { estimate: percent(estimate), low: percent(low), high: percent(high), average: percent(average) })
  return (
    <Tip className="range" label={t('range')} text={text}>
      <span className="average" style={{ left: axis.at(average) }} />
      <b style={{ left: axis.at(low), right: `calc(100% - ${axis.at(high)})` }} />
      <i className={Math.abs(difference) <= RATING_STEPS.even ? 'even' : difference > 0 ? 'win' : 'loss'} style={{ left: axis.at(estimate) }} />
    </Tip>
  )
}
