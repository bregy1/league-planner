import { useState, type CSSProperties, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { QUEUES, type QueueName } from '../core/match'
import type { PlayedGames, PlayedSpan } from '../core/types'
import { count, date, decimal, wholeNumber } from './time'
import { show } from './values'
import { WinRate } from './WinRate'

interface Props {
  played: PlayedGames
  /** The queue filter of the page, which the box follows when it changes. */
  queue: QueueName | null
  /** The queues with a stored game. */
  stored: Set<QueueName>
  locale: string
}

/** Month names begin where there is room for them. */
const ROOM = 0.07
const HOUR = 3600

/** Games won and lost by week or month, on a profile. spec: STAT-029 */
export function PlayedBox({ played, queue, stored, locale }: Props) {
  const { t, i18n } = useTranslation()
  const [box, setBox] = useState<'all' | QueueName>(queue ?? 'all')
  const [table, setTable] = useState(false)
  const [chosen, setChosen] = useState<number | null>(null)
  // Not in an effect: that runs again when a hidden page is shown, and the box is to stay as it was left.
  const [followed, setFollowed] = useState(queue)
  if (followed !== queue) {
    setFollowed(queue)
    setBox(queue ?? 'all')
  }
  const { by, choices } = played
  const numbers = choices[box]
  const offered = QUEUES.filter((each) => each === 'solo' || each === 'flex' || each === box || stored.has(each))
  const spans = numbers?.spans ?? []
  const at = chosen !== null && chosen < spans.length ? chosen : spans.length - 1
  const n = (value: number) => wholeNumber(locale, value)
  const hours = (seconds: number) => decimal(locale, seconds / HOUR, 1)
  const rate = (wins: number, games: number) => show(t, locale, 'winRate', (100 * wins) / games, 0)
  // Month names are words, so they are in the language of the texts.
  const month = (time: number, form: 'short' | 'long', year?: 'numeric') => new Intl.DateTimeFormat(i18n.language, { month: form, year }).format(time)

  /** Its dates, or its month. */
  function name({ from }: PlayedSpan): string {
    if (by === 'month') return month(from, 'long', 'numeric')
    const last = new Date(from)
    last.setDate(last.getDate() + 6)
    return `${date(locale, from)} – ${date(locale, last.getTime())}`
  }
  const line = (span: PlayedSpan) =>
    span.games === 0
      ? t('played.line.none', { name: name(span) })
      : t('played.line', {
          ...count(locale, span.games, 'games'),
          name: name(span),
          wins: n(span.wins),
          losses: n(span.games - span.wins),
          rate: rate(span.wins, span.games),
          hours: hours(span.seconds),
        })

  function move(event: KeyboardEvent) {
    const last = spans.length - 1
    const next = { ArrowLeft: Math.max(0, at - 1), ArrowRight: Math.min(last, at + 1), Home: 0, End: last }[event.key]
    if (next === undefined) return
    event.preventDefault()
    setChosen(next)
  }

  const most = Math.max(1, ...spans.map((span) => Math.max(span.wins, span.games - span.wins)))
  const height = (value: number) => ({ '--share': value / most }) as CSSProperties
  let marked = -1
  return (
    <section className="panel flush played" aria-label={t('played.title')}>
      <header>
        <h2>{t('played.title')}</h2>
        {stored.size > 0 && (
          <>
            <span className="toggle" role="group" aria-label={t('played.queue')}>
              {(['all', ...offered] as const).map((each) => (
                <button key={each} type="button" aria-pressed={box === each} onClick={() => setBox(each)}>
                  {t(each === 'all' ? 'played.all' : `queue.${each}`)}
                </button>
              ))}
            </span>
            <button className="asTable" type="button" aria-pressed={table} onClick={() => setTable(!table)}>
              {t('played.table')}
            </button>
          </>
        )}
      </header>
      {!numbers ? (
        <p className="nothing">{t('played.none')}</p>
      ) : (
        <div className="in">
          <div className="shown">
            {table ? (
              <div className="rows" tabIndex={0} role="region" aria-label={t(`played.per.${by}`)}>
                <table>
                  <thead>
                    <tr>
                      <th scope="col">{t(`played.${by}`)}</th>
                      <th scope="col" className="number">{t('played.games')}</th>
                      <th scope="col" className="number">{t('played.wins')}</th>
                      <th scope="col" className="number">{t('played.losses')}</th>
                      <th scope="col" className="number">{t('played.winRate')}</th>
                      <th scope="col" className="number">{t('played.hours')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {spans.toReversed().map((span) => (
                      <tr key={span.from}>
                        <th scope="row">{name(span)}</th>
                        <td className="number">{n(span.games)}</td>
                        <td className="number">{n(span.wins)}</td>
                        <td className="number">{n(span.games - span.wins)}</td>
                        <td className="number">
                          <WinRate value={span.games ? (100 * span.wins) / span.games : null} games={span.games} digits={0} locale={locale} />
                        </td>
                        <td className="number">{hours(span.seconds)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <>
                <div
                  className="chart"
                  tabIndex={0}
                  role="img"
                  aria-label={t(`played.chart.${by}`, { wins: n(numbers.wins), losses: n(numbers.games - numbers.wins) })}
                  onKeyDown={move}
                >
                  <span className="gside above" aria-hidden="true">
                    {t('played.wins')}
                    <span className="mono">{n(most)}</span>
                  </span>
                  <span className="gside below" aria-hidden="true">
                    {t('played.losses')}
                    <span className="mono">{n(most)}</span>
                  </span>
                  <div className="gplot" aria-hidden="true">
                    {spans.map((span, index) => (
                      <div key={span.from} className={index === at ? 'col at' : 'col'} onPointerEnter={() => setChosen(index)}>
                        {span.wins > 0 && <i className="w" style={height(span.wins)} />}
                        {span.games > span.wins && <i className="l" style={height(span.games - span.wins)} />}
                      </div>
                    ))}
                  </div>
                  <div className="gaxis" aria-hidden="true">
                    {spans.map((span, index) => {
                      // A month is named where its first week begins.
                      const first = by === 'month' || new Date(span.from).getDate() <= 7
                      if (!first || (marked >= 0 && (index - marked) / spans.length < ROOM) || index / spans.length > 0.95) return null
                      marked = index
                      return (
                        <span key={span.from} style={{ insetInlineStart: `${(100 * index) / spans.length}%` }}>
                          {month(span.from, 'short')}
                        </span>
                      )
                    })}
                  </div>
                </div>
                <p className="line" role="status">
                  {line(spans[at]!)}
                </p>
              </>
            )}
          </div>
          <dl className="facts">
            <Fact name={t('played.games')} value={n(numbers.games)} more={t('played.record', { wins: n(numbers.wins), losses: n(numbers.games - numbers.wins) })} />
            <Fact name={t('played.winRate')} value={rate(numbers.wins, numbers.games)} />
            <Fact name={t('played.hours')} value={hours(numbers.seconds)} more={t('played.perGame', { n: n(Math.round(numbers.seconds / numbers.games / 60)) })} />
            <Fact name={t('played.perDay')} value={decimal(locale, numbers.games / numbers.days, 1)} more={t('played.onDays', count(locale, numbers.days))} />
            <Fact name={t('played.streak')} value={t('played.streak.value', { wins: n(numbers.longestWins), losses: n(numbers.longestLosses) })} />
          </dl>
        </div>
      )}
    </section>
  )
}

function Fact({ name, value, more }: { name: string; value: string; more?: string }) {
  return (
    <div>
      <dt>{name}</dt>
      <dd className="mono">{value}</dd>
      <dd>{more}</dd>
    </div>
  )
}
