import type { KeyboardEvent, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { heldLast } from '../core/pool'
import { FEW, type MatchupRow, type Results } from '../core/types'
import { Box } from './Box'
import { Portrait } from './Champion'
import { oneDecimal } from './counters'
import { HeldMark } from './HeldMark'
import { Scroll } from './Scroll'
import { SortHeading, useSorting } from './SortHeading'
import { wholeNumber } from './time'
import { Difference, Points, show } from './values'
import { WinRate } from './WinRate'

/** So many points fill one half of the drawing. */
const WIDEST = 6

/** Both sources count mostly the same games (CNTR-005.S5). */
export const gamesOfAll = ({ sources }: MatchupRow) => Math.max(0, ...sources.map(({ games }) => games))

interface Props {
  title: string
  hint: string
  rows: MatchupRow[]
  results: Results
  chosen: MatchupRow
  onChoose(row: MatchupRow): void
  attempt: string
  locale: string
  /** Below the table. */
  children: ReactNode
}

/** My champions against one enemy. spec: CNTR-005, CNTR-008.S5, CNTR-009, CNTR-010.S4, CNTR-013 */
export function MatchupTable({ title, hint, rows, results, chosen, onChoose, attempt, locale, children }: Props) {
  const { t } = useTranslation()
  // spec: CNTR-013.S7
  const isPublic = results !== 'mine'
  const { sorted, by } = useSorting(
    {
      name: ({ champion }: MatchupRow) => champion.name,
      expect: ({ total }) => total,
      // The general strength alone says nothing about the pair. A column that is not there does not sort either.
      matchup: ({ lane, parts }) => (isPublic && parts.matchup !== null ? lane : null),
      seen: (row) => (isPublic && gamesOfAll(row)) || null,
      games: ({ wins, losses }) => wins + losses || null,
      skill: ({ parts }) => parts.champion,
      mark: ({ mark }) => mark && t(`counter.kind.${mark}`),
      note: ({ note }) => note || null,
    },
    { column: 'expect', descending: true },
  )
  // spec: POOL-012.S2
  const listed = heldLast(sorted(rows))

  /** One stop for the Tab key, so that the box with the parts is close; the arrow keys go through the rows. */
  function move(event: KeyboardEvent<HTMLElement>) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
    const next = step && (event.target as HTMLElement).dataset.row && listed[listed.indexOf(chosen) + step]
    if (!next) return
    event.preventDefault()
    onChoose(next)
    event.currentTarget.querySelector<HTMLElement>(`[data-row="${next.champion.id}"]`)?.focus()
  }
  const line = (row: MatchupRow) => {
    const { champion, total, lane, parts, wins, losses, mark, note } = row
    const games = wins + losses
    return (
      // The whole row takes the click; the button is there for the keyboard and for screen readers.
      <tr key={champion.id} className="choosable" onClick={() => onChoose(row)}>
        <th scope="row">
          <button
            className="champion"
            type="button"
            data-row={champion.id}
            title={champion.name}
            aria-current={row === chosen}
            tabIndex={row === chosen ? 0 : -1}
          >
            <Portrait champion={champion} attempt={attempt} />
            <span>{champion.name}</span>
          </button>
          <HeldMark held={row.held} />
        </th>
        <td className="number estimate">{show(t, locale, 'winRate', total)}</td>
        <td className="drawn">
          {total !== null && <Pull value={total - parts.average} />}
        </td>
        {isPublic && (
          <>
            <td className="number">
              {/* spec: CNTR-004.S3 — the general strength alone says nothing about the pair. */}
              {lane === null || parts.matchup === null ? <span className="missing">{t('counter.noPublic')}</span> : <Difference value={lane} digits={1} locale={locale} />}
            </td>
            <td className="number">{gamesOfAll(row) > 0 ? wholeNumber(locale, gamesOfAll(row)) : t('source.none')}</td>
          </>
        )}
        <td className={games < FEW ? 'number dim' : 'number'}>
          {games === 0 ? (
            t('source.none')
          ) : (
            <>
              <WinRate value={(100 * wins) / games} games={games} digits={0} locale={locale} /> {t('counter.games.of', { n: wholeNumber(locale, games) })}
            </>
          )}
        </td>
        <td className="number">
          <Points value={parts.champion} locale={locale} />
        </td>
        <td className={mark ? 'ownMark mine' : 'ownMark dim'}>{mark ? t(`counter.kind.${mark}`) : t('source.none')}</td>
        <td className="cut mine" title={note || undefined}>
          {note}
        </td>
      </tr>
    )
  }
  return (
    <Box className="champs" title={title} hint={hint}>
      <Scroll rows={rows.length} label={title}>
        <table className="games matchups" onKeyDown={move}>
          <thead>
            <tr>
              <SortHeading {...by} column="name" text={t('stat.by.champion')} rising />
              <SortHeading {...by} column="expect" text={t('counter.expect')} meaning={t(`counter.expect.${results}`)} className="number" />
              <td className="drawn" />
              {isPublic && (
                <>
                  <SortHeading {...by} column="matchup" text={t('counter.matchup')} meaning={t('counter.matchup.meaning')} className="number" />
                  <SortHeading {...by} column="seen" text={t('counter.seen')} meaning={t('counter.seen.meaning')} className="number" />
                </>
              )}
              <SortHeading {...by} column="games" text={t('counter.games')} meaning={t('counter.games.meaning', { few: FEW })} className="number" />
              <SortHeading
                {...by}
                column="skill"
                text={t(results === 'all' ? 'counter.general' : 'counter.skill')}
                meaning={t(results === 'all' ? 'counter.general.meaning' : 'counter.skill.meaning')}
                className="number"
              />
              <SortHeading {...by} column="mark" text={t('counter.mark')} rising className="ownMark" />
              <SortHeading {...by} column="note" text={t('counter.note')} rising />
            </tr>
          </thead>
          <tbody>{listed.map(line)}</tbody>
        </table>
      </Scroll>
      {children}
    </Box>
  )
}

/** To the right is better, to the left is worse. The number stands in the row. */
export function Pull({ value }: { value: number }) {
  const points = oneDecimal(value)
  return (
    <span className="pull" aria-hidden="true">
      <i className={points < 0 ? 'loss' : 'win'} style={{ width: `${Math.min(50, (50 * Math.abs(points)) / WIDEST)}%` }} />
    </span>
  )
}
