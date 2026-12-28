import { useTranslation } from 'react-i18next'
import type { Situation } from '../core/types'
import { decimal, wholeNumber } from './time'
import { Tip } from './Tip'
import { show } from './values'

interface Props {
  title: string
  hint?: string
  /** Heading of the first column. */
  heading: string
  rows: { name: string; note?: string; situation: Situation }[]
  /** Said in place of the table when no game counts. */
  none?: string
  locale: string
}

/** One row per situation: the dot is the win rate, the bar its likely range. spec: STAT-018, STAT-019 */
export function Situations({ title, hint, heading, rows, none, locale }: Props) {
  const { t } = useTranslation()
  return (
    <section className="panel flush splits" aria-label={title}>
      <header>
        <h2>{title}</h2>
        {hint && <span className="hint">{hint}</span>}
      </header>
      {none ? (
        <p className="note">{none}</p>
      ) : (
        <table className="games situations">
          <thead>
            <tr>
              <th scope="col">{heading}</th>
              <th scope="col" className="number">{t('stat.games')}</th>
              <th scope="col" className="number">{t('stat.record.short')}</th>
              <th scope="col" className="number">{t('stat.winRate')}</th>
              <th scope="col" className="number">
                <Tip className="sort" text={t('range.meaning')}>
                  {t('range')}
                </Tip>
              </th>
              <td className="axis" aria-hidden="true">
                {[0, 50, 100].map((value) => (
                  <span key={value}>{show(t, locale, 'winRate', value, 0)}</span>
                ))}
              </td>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ name, note, situation: { key, games, wins, losses, winRate, range } }) => (
              <tr key={key}>
                <th scope="row">
                  {name} {note && <span className="hint">{note}</span>}
                </th>
                <td className="number">{wholeNumber(locale, games)}</td>
                <td className="number">{`${wholeNumber(locale, wins)}–${wholeNumber(locale, losses)}`}</td>
                <td className="number">{show(t, locale, 'winRate', winRate, 0)}</td>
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
      )}
    </section>
  )
}
