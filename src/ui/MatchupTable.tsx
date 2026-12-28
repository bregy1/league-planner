import type { KeyboardEvent, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { FEW, type MatchupRow } from '../core/types'
import { Box } from './Box'
import { Portrait } from './Champion'
import { oneDecimal } from './counters'
import { wholeNumber } from './time'
import { Tip } from './Tip'
import { Difference, Gold, Points, show } from './values'

const COLUMNS = 8
/** So many points fill one half of the drawing. */
const WIDEST = 6

interface Props {
  title: string
  hint: string
  /** Whose names begin the rows. The other one is the same in all of them. */
  by: 'champion' | 'opponent'
  /** Without a title the rows stand for themselves. */
  groups: { title?: string; rows: MatchupRow[] }[]
  /** They count, or only the public numbers (CNTR-013). */
  ownResults: boolean
  /** The points that are drawn. */
  drawn(row: MatchupRow): number
  chosen: MatchupRow
  onChoose(row: MatchupRow): void
  attempt: string
  locale: string
  /** Below the table. */
  children: ReactNode
}

/** spec: CNTR-005, CNTR-007, CNTR-008.S5, CNTR-009, CNTR-010.S4, CNTR-013 */
export function MatchupTable({ title, hint, by, groups, ownResults, drawn, chosen, onChoose, attempt, locale, children }: Props) {
  const { t } = useTranslation()
  const rows = groups.flatMap((group) => group.rows)

  /** One stop for the Tab key, so that the box with the parts is close; the arrow keys go through the rows. */
  function move(event: KeyboardEvent<HTMLElement>) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
    const next = step && (event.target as HTMLElement).dataset.row && rows[rows.indexOf(chosen) + step]
    if (!next) return
    event.preventDefault()
    onChoose(next)
    event.currentTarget.querySelector<HTMLElement>(`[data-row="${next[by].id}"]`)?.focus()
  }
  const line = (row: MatchupRow) => {
    const { [by]: named, total, lane, parts, wins, losses, gold, mark, note } = row
    const games = wins + losses
    return (
      // The whole row takes the click; the button is there for the keyboard and for screen readers.
      <tr key={named.id} className="choosable" onClick={() => onChoose(row)}>
        <th scope="row">
          <button
            className="champion"
            type="button"
            data-row={named.id}
            title={named.name}
            aria-current={row === chosen}
            tabIndex={row === chosen ? 0 : -1}
          >
            <Portrait champion={named} attempt={attempt} />
            <span>{named.name}</span>
          </button>
        </th>
        <td className="number estimate">{show(t, locale, 'winRate', total)}</td>
        <td className="drawn">
          <Pull value={drawn(row)} />
        </td>
        <td className="number">
          {/* spec: CNTR-004.S3 — the general strength alone says nothing about the pair. */}
          {lane === null || parts.matchup === null ? <span className="missing">{t('counter.noPublic')}</span> : <Difference value={lane} digits={1} locale={locale} />}
        </td>
        <td className={games < FEW ? 'number dim' : 'number'}>
          {games === 0
            ? t('source.none')
            : t('counter.games.record', { share: show(t, locale, 'winRate', (100 * wins) / games, 0), n: wholeNumber(locale, games) })}
        </td>
        <td className="number">
          {by === 'champion' ? (
            <Points value={parts.champion} locale={locale} />
          ) : (
            <Gold value={gold} t={t} locale={locale} />
          )}
        </td>
        <td className={mark ? 'ownMark mine' : 'ownMark dim'}>{mark ? t(`counter.kind.${mark}`) : t('source.none')}</td>
        <td className="cut mine" title={note || undefined}>
          {note}
        </td>
      </tr>
    )
  }
  const heading = (text: string, meaning: string) => (
    <th scope="col" className="number">
      <Tip className="sort" text={meaning}>
        {text}
      </Tip>
    </th>
  )
  return (
    <Box className={by === 'champion' ? 'champs' : 'foes'} title={title} hint={hint}>
      <table className="games matchups" onKeyDown={move}>
        <thead>
          <tr>
            <th scope="col">{t(by === 'champion' ? 'stat.by.champion' : 'stat.by.opponent')}</th>
            {heading(t('counter.expect'), t(ownResults ? 'counter.expect.meaning' : 'counter.expect.public'))}
            <td className="drawn" />
            {heading(t('counter.matchup'), t('counter.matchup.meaning'))}
            {heading(t('counter.games'), t('counter.games.meaning', { few: FEW }))}
            {by === 'champion'
              ? heading(t(ownResults ? 'counter.skill' : 'counter.general'), t(ownResults ? 'counter.skill.meaning' : 'counter.general.meaning'))
              : heading(t('stat.gold'), t('counter.gold.meaning'))}
            <th scope="col" className="ownMark">{t('counter.mark')}</th>
            <th scope="col">{t('counter.note')}</th>
          </tr>
        </thead>
        <tbody>
          {groups.flatMap((group) => [
            group.title && (
              <tr key={group.title} className="divider">
                <th colSpan={COLUMNS} scope="rowgroup">
                  {group.title}
                </th>
              </tr>
            ),
            ...group.rows.map(line),
          ])}
        </tbody>
      </table>
      {children}
    </Box>
  )
}

/** To the right is better, to the left is worse. The number stands in the row. */
function Pull({ value }: { value: number }) {
  const points = oneDecimal(value)
  return (
    <span className="pull" aria-hidden="true">
      <i className={points < 0 ? 'loss' : 'win'} style={{ width: `${Math.min(50, (50 * Math.abs(points)) / WIDEST)}%` }} />
    </span>
  )
}
