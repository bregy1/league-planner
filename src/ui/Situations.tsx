import { useTranslation } from 'react-i18next'
import type { Situation } from '../core/types'
import { Scroll } from './Scroll'
import { SortHeading, useSorting } from './SortHeading'
import { decimal, wholeNumber } from './time'
import { balance, show } from './values'
import { WinRate } from './WinRate'

interface Row {
  name: string
  note?: string
  situation: Situation
}

interface Props {
  title: string
  hint?: string
  /** Heading of the first column. */
  heading: string
  rows: Row[]
  /** Said in place of the table when no game counts. */
  none?: string
  locale: string
  /** On the profile of somebody else. */
  ofOther?: boolean
}

/** One row per situation: the dot is the win rate, the bar its likely range. spec: STAT-018, STAT-019 */
export function Situations({ title, hint, heading, rows, none, locale, ofOther }: Props) {
  const { t } = useTranslation()
  const { sorted, by } = useSorting({
    // From ahead to behind and from short to long, which the alphabet does not know.
    name: ({ situation }: Row) => rows.findIndex((row) => row.situation.key === situation.key),
    games: ({ situation }) => situation.games,
    record: ({ situation }) => balance(situation),
    winRate: ({ situation }) => situation.winRate,
    range: ({ situation }) => situation.range && situation.range[0],
  })
  return (
    <section className="panel flush splits" aria-label={title}>
      <header>
        <h2>{title}</h2>
        {hint && <span className="hint">{hint}</span>}
      </header>
      {none ? (
        <p className="note">{none}</p>
      ) : (
        <Scroll rows={rows.length} label={title}>
          <table className="games situations">
            <thead>
              <tr>
                <SortHeading {...by} column="name" text={heading} rising />
                <SortHeading {...by} column="games" text={t('stat.games')} className="number" />
                <SortHeading {...by} column="record" text={t('stat.record.short')} className="number" />
                <SortHeading {...by} column="winRate" text={t('stat.winRate')} className="number" />
                <SortHeading {...by} column="range" text={t('range')} meaning={t('range.meaning', { context: ofOther ? 'profile' : undefined })} className="number" />
                <td className="axis" aria-hidden="true">
                  {[0, 50, 100].map((value) => (
                    <span key={value}>{show(t, locale, 'winRate', value, 0)}</span>
                  ))}
                </td>
              </tr>
            </thead>
            <tbody>
              {sorted(rows).map(({ name, note, situation: { key, games, wins, losses, winRate, range } }) => (
                <tr key={key}>
                  <th scope="row">
                    {name} {note && <span className="hint">{note}</span>}
                  </th>
                  <td className="number">{wholeNumber(locale, games)}</td>
                  <td className="number">{`${wholeNumber(locale, wins)}–${wholeNumber(locale, losses)}`}</td>
                  <td className="number">
                    <WinRate value={winRate} games={games} digits={0} locale={locale} />
                  </td>
                  <td className="number">
                    {range ? t('range.value', { low: decimal(locale, range[0], 0), high: decimal(locale, range[1], 0) }) : t('source.none')}
                  </td>
                  <td className="plot" aria-hidden="true">
                    <span className="track">
                      {range && (
                        <>
                          <b style={{ left: `${range[0]}%`, width: `${range[1] - range[0]}%` }} />
                          <i className={winRate! >= 50 ? 'win' : 'loss'} style={{ left: `${winRate}%` }} />
                        </>
                      )}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Scroll>
      )}
    </section>
  )
}
