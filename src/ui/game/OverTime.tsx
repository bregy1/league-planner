import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { hasLanes, opponentOf, type GameDetail, type GamePlayer } from '../../core/game'
import { highest, leadOver, minuteOf, MINUTE_VALUES, readings, scaleOf, SIDES_OF_LEAD, type Moment } from '../../core/minutes'
import { decidingMoments, storyOf, type Deciding } from '../../core/moments'
import { decimal, wholeNumber } from '../time'
import { Moments } from './Moments'
import { NoMinutes } from './NoMinutes'
import { Pick } from './Pick'
import type { MinutesOfGame } from './useMinutes'
import type { GameView } from './shown'

interface Props {
  game: GameDetail
  me: GamePlayer
  minutes: MinutesOfGame
  chosen: GameView
  onChoose(change: Partial<GameView>): void
  attempt: string
  locale: string
}

/** How the lead moved, minute by minute, and the moments that decided it. Make it anew for another game. spec: GAME-005, GAME-006, GAME-010 */
export function OverTime({ game, me, minutes, chosen, onChoose, attempt, locale }: Props) {
  const { t } = useTranslation()
  const heading = useRef<HTMLHeadingElement>(null)
  const { state: known, course, happened, again } = minutes
  const pressed = useRef(false)
  /** The moment that is pointed at. spec: GAME-010.S3 */
  const [marked, setMarked] = useState<number | null>(null)
  useEffect(() => {
    // The button that had the keyboard is gone.
    if (pressed.current && document.activeElement === document.body) heading.current?.focus({ preventScroll: true })
    pressed.current = false
  }, [known])
  if (known === undefined) return null
  const lanes = hasLanes(game)
  const sides = lanes ? chosen.sides : 'teams'
  const moments = course ? leadOver(game, me, course, chosen.lead, sides) : []
  // Always of the gold of both teams, whatever the graph shows. spec: GAME-010.S6
  const gold = course && lanes ? leadOver(game, me, course, 'gold', 'teams') : []
  const deciding = decidingMoments(gold)
  const state = known === 'stored' && moments.length === 0 ? 'gone' : known
  const enemy = opponentOf(game, me)
  const names = sides === 'lane' ? { mine: me.champion.name, theirs: enemy!.champion.name } : { mine: t('game.own'), theirs: t('game.enemy') }
  return (
    <section className="panel flush gd-graph" aria-label={t(`game.lead.${chosen.lead}`)}>
      <header>
        <h2 ref={heading} tabIndex={-1}>
          {t(`game.lead.${chosen.lead}`)}
        </h2>
        {state === 'stored' && (
          <div className="gd-choices">
            <Pick label={t('game.lead.value')} options={MINUTE_VALUES} now={chosen.lead} textOf={(each) => t(`game.lead.short.${each}`)} onPick={(lead) => onChoose({ lead })} />
            {lanes && <Pick label={t('game.lead.sides')} options={SIDES_OF_LEAD} now={sides} textOf={(each) => t(`game.lead.sides.${each}`)} onPick={(each) => onChoose({ sides: each })} />}
          </div>
        )}
      </header>
      {state === 'stored' ? (
        <>
          <Curve key={sides} {...{ moments, names, locale, deciding, marked }} onMark={setMarked} label={t(`game.lead.${chosen.lead}`)} />
          {gold.length > 0 && happened && (
            <Moments
              {...{ game, me, happened, again, marked, attempt, locale }}
              moments={deciding}
              // spec: GAME-011.S5
              story={storyOf(gold, deciding, game.outcome === 'finished' && game.won !== null ? game.won === me.side : null)}
              onMark={setMarked}
            />
          )}
          <Table {...{ moments, names, locale }} label={t(`game.lead.${chosen.lead}`)} />
        </>
      ) : (
        <NoMinutes
          state={state}
          again={() => {
            pressed.current = true
            again()
          }}
        />
      )}
    </section>
  )
}

interface Shown {
  moments: Moment[]
  /** Of the two sides. */
  names: { mine: string; theirs: string }
  label: string
  locale: string
}

/** The side that leads gives the colour. */
const sideOf = (lead: number) => (lead > 0 ? 'gd-us' : lead < 0 ? 'gd-them' : '')

interface CurveProps extends Shown {
  deciding: Deciding[]
  marked: number | null
  onMark(moment: number | null): void
}

/** One line around zero, and above it what it says at the minute that is pointed at. spec: GAME-005.S1, GAME-005.S3, GAME-010.S3 */
function Curve({ moments, names, label, locale, deciding, marked, onMark }: CurveProps) {
  const { t } = useTranslation()
  const [at, setAt] = useState<number | null>(null)
  const last = moments.length - 1
  const index = Math.min(at ?? last, last)
  const now = moments[index]!
  const end = moments[last]!.at || 1
  const { low, high, lines } = scaleOf(moments)
  // In percent of the graph.
  const x = ({ at }: Moment) => (100 * at) / end
  const y = (lead: number) => (100 * (high - lead)) / (high - low)
  const zero = y(0)
  const path = moments.map((moment) => `${x(moment).toFixed(2)} ${y(moment.lead).toFixed(2)}`).join(' L')
  const tops = highest(moments)
  const minutes = moments.filter((moment) => minuteOf(moment) % (minuteOf(moments[last]!) > 45 ? 10 : 5) === 0 && moment !== moments[last])
  const number = (n: number) => wholeNumber(locale, n)
  const lead = (n: number) => decimal(locale, n, 0, true)
  const when = (moment: Moment) => t('game.minutes', { n: minuteOf(moment) })

  function point({ clientX, currentTarget }: PointerEvent<HTMLElement>) {
    const { left, width } = currentTarget.getBoundingClientRect()
    const wanted = ((clientX - left) / width) * end
    setAt(moments.reduce((best, moment, i) => (Math.abs(moment.at - wanted) < Math.abs(moments[best]!.at - wanted) ? i : best), 0))
    mark(wanted)
  }
  function mark(at: number) {
    const found = deciding.findIndex((moment) => moment.start <= at && at <= moment.end)
    onMark(found === -1 ? null : found)
  }
  function leave() {
    setAt(null)
    onMark(null)
  }
  /** In the middle of the moment, on the line. */
  function middle({ start, end }: Deciding) {
    const at = (start + end) / 2
    const after = Math.max(1, moments.findIndex((moment) => moment.at >= at))
    const [a, b] = [moments[after - 1]!, moments[after]!]
    return { at, lead: a.lead + ((b.lead - a.lead) * (at - a.at)) / (b.at - a.at) }
  }
  function press(event: KeyboardEvent) {
    const to = { ArrowLeft: index - 1, ArrowDown: index - 1, ArrowRight: index + 1, ArrowUp: index + 1, PageDown: index - 5, PageUp: index + 5, Home: 0, End: last }[event.key]
    if (to === undefined) return
    event.preventDefault()
    const next = Math.max(0, Math.min(last, to))
    setAt(next)
    mark(moments[next]!.at)
  }
  /** Above or below its point, and never beyond the ends of the graph. */
  const top = (moment: Moment | null, className: string) =>
    moment && (
      <span className={`gd-top ${className}`} style={{ insetInlineStart: `${x(moment)}%`, top: `${y(moment.lead)}%` }}>
        <i />
        <b className={x(moment) < 12 ? 'gd-first' : x(moment) > 88 ? 'gd-last' : ''}>{t('game.lead.most', { lead: lead(moment.lead), minute: when(moment) })}</b>
      </span>
    )
  const part = (from: number, to: number, className: string) =>
    to > from && (
      <svg x="0" y={from} width="100" height={to - from} viewBox={`0 ${from} 100 ${to - from}`} preserveAspectRatio="none" className={className}>
        <path className="gd-area" d={`M0 ${zero} L${path} L100 ${zero} Z`} />
        <path className="gd-curve" d={`M${path}`} vectorEffect="non-scaling-stroke" />
      </svg>
    )
  return (
    <div className="gd-time">
      <p className="gd-read">
        <strong>{when(now)}</strong>
        <span className="gd-us">
          {names.mine} <b className="mono">{number(now.mine)}</b>
        </span>
        <span className="gd-them">
          {names.theirs} <b className="mono">{number(now.theirs)}</b>
        </span>
        <span className={sideOf(now.lead)}>
          {t('game.lead.now')} <b className="mono">{lead(now.lead)}</b>
        </span>
        <span className="hint">{t('game.lead.how')}</span>
      </p>
      <div className="gd-plot">
        <div className="gd-scale" aria-hidden="true">
          {lines.map((line) => (
            <span key={line} className="mono" style={{ top: `${y(line)}%` }}>
              {line === 0 ? '0' : lead(line)}
            </span>
          ))}
        </div>
        <div
          className="gd-field"
          role="slider"
          tabIndex={0}
          aria-label={t('game.lead.minute')}
          aria-valuemin={0}
          aria-valuemax={last}
          aria-valuenow={index}
          aria-valuetext={`${when(now)}: ${label} ${lead(now.lead)}`}
          onPointerMove={point}
          onPointerLeave={leave}
          onKeyDown={press}
          onBlur={leave}
        >
          {deciding.map(({ start, end: to }, i) => (
            <i key={start} className={`dm-band${marked === i ? ' dm-marked' : ''}`} style={{ insetInlineStart: `${(100 * start) / end}%`, width: `${(100 * (to - start)) / end}%` }} />
          ))}
          {lines.map((line) => (
            <i key={line} className={line === 0 ? 'gd-zero' : 'gd-grid'} style={{ top: `${y(line)}%` }} />
          ))}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {part(0, zero, 'gd-us')}
            {part(zero, 100, 'gd-them')}
          </svg>
          {top(tops.mine, 'gd-us')}
          {top(tops.theirs, 'gd-them')}
          {deciding.map((moment, i) => {
            const { at, lead } = middle(moment)
            return (
              <b key={moment.start} className={`dm-number${marked === i ? ' dm-marked' : ''}`} style={{ insetInlineStart: `${(100 * at) / end}%`, top: `${y(lead)}%` }} aria-hidden="true">
                {i + 1}
              </b>
            )
          })}
          {at !== null && (
            <i className="gd-cursor" style={{ insetInlineStart: `${x(now)}%` }}>
              <i className={sideOf(now.lead)} style={{ top: `${y(now.lead)}%` }} />
            </i>
          )}
        </div>
        <div className="gd-axis" aria-hidden="true">
          {minutes.map((moment) => (
            <span key={moment.at} style={{ insetInlineStart: `${x(moment)}%` }}>
              {minuteOf(moment)}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

/** The same in numbers. spec: GAME-005.S4 */
function Table({ moments, names, label, locale }: Shown) {
  const { t } = useTranslation()
  const shown = readings(moments)
  const row = (name: string, textOf: (moment: Moment) => string, classOf: (moment: Moment) => string = () => '') => (
    <tr>
      <th scope="row">{name}</th>
      {shown.map((moment) => (
        <td key={moment.at} className={`mono ${classOf(moment)}`}>
          {textOf(moment)}
        </td>
      ))}
    </tr>
  )
  return (
    <div className="gd-teams">
      <table className="games gd-numbers" aria-label={label}>
        <thead>
          <tr>
            <th scope="col">{t('game.lead.minute')}</th>
            {shown.map((moment, i) => (
              <th key={moment.at} scope="col">
                {i === shown.length - 1 ? t('game.lead.end', { n: minuteOf(moment) }) : minuteOf(moment)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {row(names.mine, ({ mine }) => wholeNumber(locale, mine))}
          {row(names.theirs, ({ theirs }) => wholeNumber(locale, theirs))}
          {row(t('game.lead.now'), ({ lead }) => decimal(locale, lead, 0, true), ({ lead }) => sideOf(lead))}
        </tbody>
      </table>
    </div>
  )
}
