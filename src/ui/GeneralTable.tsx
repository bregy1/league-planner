import { useTranslation } from 'react-i18next'
import { heldLast } from '../core/pool'
import type { Champion as ChampionData, CounterPick, GeneralRow } from '../core/types'
import { Box } from './Box'
import { Champion } from './Champion'
import { HeldMark } from './HeldMark'
import { gamesOfAll, Pull } from './MatchupTable'
import { PublicSources } from './PublicNumbers'
import { Scroll } from './Scroll'
import { SortHeading, useSorting } from './SortHeading'
import { count, wholeNumber } from './time'
import { Difference, Points, show } from './values'

type Props = NonNullable<CounterPick['general']> & {
  enemy: ChampionData
  /** The answer is from before the numbers of the enemy were asked for. */
  isStale: boolean
  /** The current one. */
  patch: string | null
  attempt: string
  locale: string
}

/** Every champion of the role against one enemy, with everybody's numbers. spec: CNTR-016 */
export function GeneralTable({ rows, public: state, enemy, isStale, patch, attempt, locale }: Props) {
  const { t } = useTranslation()
  const { sorted, by } = useSorting(
    {
      name: ({ champion }: GeneralRow) => champion.name,
      expect: ({ total }) => total,
      // The general strength alone says nothing about the pair.
      matchup: ({ lane, parts }) => (parts.matchup === null ? null : lane),
      seen: (row) => gamesOfAll(row) || null,
      general: ({ parts }) => parts.champion,
    },
    { column: 'expect', descending: true },
  )
  const title = t('counter.everybody.list', { name: enemy.name })
  // spec: CNTR-016.S5
  const isLoading = rows.length === 0 ? state.loading || isStale : state.loading && state.sources.some(({ loadedAt }) => loadedAt === null)

  const line = (row: GeneralRow) => {
    const { champion, total, lane, parts, played, sources } = row
    return (
      <tr key={champion.id} className={played === null ? undefined : 'played'}>
        <th scope="row">
          <Champion champion={champion} attempt={attempt} />
          <HeldMark held={row.held} />
          {/* spec: CNTR-016.S3 */}
          {played !== null && <small>{t('counter.everybody.own', count(locale, played))}</small>}
        </th>
        <td className="number estimate">{show(t, locale, 'winRate', total)}</td>
        <td className="drawn">{total !== null && <Pull value={total - parts.average} />}</td>
        <td className="number">
          {lane === null || parts.matchup === null ? <span className="missing">{t('counter.noPublic')}</span> : <Difference value={lane} digits={1} locale={locale} />}
        </td>
        <td className="number">{sources.length > 0 ? wholeNumber(locale, gamesOfAll(row)) : t('source.none')}</td>
        <td className="number">
          <Points value={parts.champion} locale={locale} />
        </td>
      </tr>
    )
  }
  return (
    <Box className="champs" title={title}>
      {isLoading && (
        <p className="note" role="status">
          {t('counter.everybody.loading', { name: enemy.name })}
        </p>
      )}
      {!isLoading && rows.length === 0 && <p className="note">{t('counter.everybody.none', { name: enemy.name })}</p>}
      {rows.length > 0 && (
        <Scroll rows={rows.length} label={title}>
          <table className="games matchups everybody">
            <thead>
              <tr>
                <SortHeading {...by} column="name" text={t('stat.by.champion')} rising />
                <SortHeading {...by} column="expect" text={t('counter.expect')} meaning={t('counter.everybody.expect.meaning')} className="number" />
                <td className="drawn" />
                <SortHeading {...by} column="matchup" text={t('counter.matchup')} meaning={t('counter.matchup.meaning')} className="number" />
                <SortHeading {...by} column="seen" text={t('counter.seen')} meaning={t('counter.seen.meaning')} className="number" />
                <SortHeading {...by} column="general" text={t('counter.general')} meaning={t('counter.everybody.general.meaning')} className="number" />
              </tr>
            </thead>
            {/* spec: POOL-012.S2 */}
            <tbody>{heldLast(sorted(rows)).map(line)}</tbody>
          </table>
        </Scroll>
      )}
      <PublicSources state={state} patch={patch} />
    </Box>
  )
}
