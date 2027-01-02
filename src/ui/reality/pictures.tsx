// The large picture of each chapter. spec: REAL-006, REAL-007
import type { CSSProperties, ReactNode } from 'react'
import { KEYS, type PlayMode, type RealityMoment } from '../../core/reality'
import { figureOf, questionMark, shares, SQUARES_HIGH, type Box, type Landmark } from '../../core/realityPictures'
import type { Champion } from '../../core/types'
import { Artwork } from '../Champion'

/** A number of CSS that React does not know. */
const own = (values: Record<`--${string}`, string | number>) => values as CSSProperties
export const colourOf = (mode: PlayMode) => `var(--rc-${mode})`

const STEP = 12
interface SquaresProps {
  label: string
  /** One after the other, column by column. */
  parts: { key: string; fill: string; squares: number }[]
  /** More rows make a wide picture of many squares. */
  rows?: number
  /** How much larger it is at first, so that only these are to be seen. spec: REAL-011.S4 */
  zoom?: number
}
/** Equal squares of time. */
export function Squares({ label, parts, rows = SQUARES_HIGH, zoom }: SquaresProps) {
  let at = 0
  const paths = parts.map(({ key, fill, squares }) => {
    let d = ''
    for (const end = at + squares; at < end; at++) d += `M${Math.floor(at / rows) * STEP} ${(at % rows) * STEP}h10v10h-10z`
    return <path key={key} d={d} fill={fill} />
  })
  return (
    <div className="rc-canvas">
      <svg
        className={zoom ? 'rc-zoom' : 'rc-reveal'}
        style={zoom ? own({ '--zoom': zoom }) : undefined}
        viewBox={`0 0 ${Math.max(1, Math.ceil(at / rows)) * STEP - 2} ${rows * STEP - 2}`}
        preserveAspectRatio="xMinYMid"
        role="img"
        aria-label={label}
      >
        {paths}
      </svg>
    </div>
  )
}

/** How many figures are not too many to draw, and not too small to see. */
const PEOPLE = 1_500
const MARKS = 480
export const peopleEach = (count: number) => figureOf(count, PEOPLE)
export const marksEach = (count: number) => figureOf(count, MARKS)

/** The first ones are marked. */
export function People({ label, figures, marked }: { label: string; figures: number; marked: number }) {
  const columns = Math.max(1, Math.ceil(Math.sqrt(figures * 2.3)))
  const path = (from: number, to: number) => {
    let d = ''
    for (let i = from; i < to; i++) {
      const [x, y] = [(i % columns) * 12 + 6, Math.floor(i / columns) * 14 + 4]
      d += `M${x - 2.7} ${y}a2.7 2.7 0 1 1 5.4 0a2.7 2.7 0 1 1 -5.4 0zM${x - 4} ${y + 8.6}a4 4.8 0 0 1 8 0z`
    }
    return d
  }
  return (
    <div className="rc-canvas">
      <svg className="rc-reveal" viewBox={`0 0 ${columns * 12} ${Math.ceil(figures / columns) * 14}`} preserveAspectRatio="xMinYMid" role="img" aria-label={label}>
        <path d={path(0, marked)} fill="var(--page)" />
        <path d={path(marked, figures)} fill="#5a6b85" />
      </svg>
    </div>
  )
}

/** One large "?" of small ones. Without any there is a single faint one. */
export function QuestionMark({ label, marks }: { label: string; marks: number }) {
  const { places, high } = questionMark(Math.max(1, marks))
  return (
    <div className="rc-canvas">
      <svg className="rc-reveal" viewBox="0 0 100 150" role="img" aria-label={label}>
        {marks === 0 ? (
          <text x={50} y={118} fontSize={130} className="rc-faint">
            ?
          </text>
        ) : (
          // Mixed, so that it looks alive.
          places.map(([x, y], i) => (
            <text key={i} x={x} y={y + high * 0.36} fontSize={high * 0.98} opacity={0.5 + ((i * 7) % 11) / 22}>
              ?
            </text>
          ))
        )}
      </svg>
    </div>
  )
}

/** Without a stored one the ground stays plain, with the same text on it. spec: NFR-OFFL-001 */
export function Art({ champion, attempt, children }: { champion: Champion; attempt: string; children: ReactNode }) {
  return (
    <>
      <span className="rc-art" aria-hidden="true">
        <Artwork champion={champion} attempt={attempt} />
      </span>
      <span className="rc-on">{children}</span>
    </>
  )
}

const placed = ({ x, y, w, h }: Box): CSSProperties => ({ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` })
/** The picture is about so much wider than high. */
const ASPECT = 2.4
/** The larger, the more hours. */
export function ChampionMap({ champions, attempt }: { champions: { champion: Champion; seconds: number; text: string }[]; attempt: string }) {
  const boxes = shares(champions.map(({ seconds }) => seconds), ASPECT)
  return (
    <div className="rc-canvas">
      <ul className="rc-map">
        {champions.map(({ champion, text }, i) => (
          <li key={champion.id} style={{ ...placed(boxes[i]!), ...own({ '--n': i }) }} title={`${champion.name}, ${text}`}>
            <Art champion={champion} attempt={attempt}>
              <b>{champion.name}</b>
              <span className="mono">{text}</span>
            </Art>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** The highest first, from the smallest step to the widest. */
export function Pyramid({ steps, top }: { steps: { name: string; count: string }[]; top: ReactNode }) {
  return (
    <div className="rc-pyramid">
      {top}
      <ol>
        {steps.map(({ name, count }, i) => (
          <li key={name} style={own({ '--n': steps.length - i, '--w': `${100 - (steps.length - 1 - i) * 21}%` })} data-step={steps.length - i}>
            <b>{count}</b> {name}
          </li>
        ))}
      </ol>
    </div>
  )
}

export function Pentas({ pentas, attempt, dayOf, empty }: { pentas: RealityMoment[]; attempt: string; dayOf(at: number): string; empty: string }) {
  if (pentas.length === 0) return <p className="rc-empty">{empty}</p>
  return (
    <ul className="rc-pentas">
      {pentas.map(({ match, champion, startedAt }, i) => (
        <li key={`${match} ${i}`}>
          <Art champion={champion} attempt={attempt}>
            <b>{champion.name}</b>
            <span className="mono">{dayOf(startedAt)}</span>
          </Art>
        </li>
      ))}
    </ul>
  )
}

export type KeyCounts = Partial<Record<(typeof KEYS)[number], { value: number; text: string }>>
/** Filled as far as its share of the one pressed most. spec: REAL-007.S3 */
export function Keyboard({ keys }: { keys: KeyCounts }) {
  const most = Math.max(1, ...Object.values(keys).map(({ value }) => value))
  return (
    <ul className="rc-keys">
      {KEYS.map((key) => {
        const pressed = keys[key]
        return (
          pressed && (
            <li key={key} data-key={key} style={own({ '--h': `${(100 * pressed.value) / most}%` })}>
              <b>{key.toUpperCase()}</b>
              <span className="mono">{pressed.text}</span>
            </li>
          )
        )
      })}
    </ul>
  )
}

const MOUNTAINS: readonly Landmark[] = ['matterhorn', 'everest']
/** The ground is the lower edge, and the tower leaves some air above it. */
const TALL = 88
/** To scale, and it climbs past the others. spec: REAL-007.S4 */
export function Tower({ label, marks, text, small }: { label: string; marks: { name: Landmark; share: number; text: string }[]; text: string; small: string }) {
  const mountain = marks.find(({ name }) => MOUNTAINS.includes(name))
  return (
    <div className="rc-canvas rc-tower" role="img" aria-label={label}>
      {mountain && (
        <svg className="rc-mountain" style={{ height: `${mountain.share * TALL}%` }} viewBox="0 0 100 100" preserveAspectRatio="none">
          <path d="M0 100L22 38L31 50L46 0L60 42L69 31L100 100Z" />
          <path d="M37.8 27L46 0L54.3 25L50 20L46 28L42 21Z" className="rc-snow" />
        </svg>
      )}
      {marks.map(({ name, share, text: what }) => (
        <span key={name} className="rc-mark" style={{ bottom: `${share * TALL}%`, ...own({ '--at': share }) }}>
          {what}
        </span>
      ))}
      <span className="rc-blade">
        <i style={{ height: `${TALL}%` }} />
      </span>
      <span className="rc-height" style={{ bottom: `${TALL}%` }}>
        <b>{text}</b>
        {small}
      </span>
    </div>
  )
}

/** The brighter, the more hours. spec: REAL-008 */
export function Week({ label, days, names, parts }: { label: string; days: number[][]; names: string[]; parts: (string | null)[] }) {
  const most = Math.max(1, ...days.flat())
  return (
    <div className="rc-canvas rc-week" role="img" aria-label={label} style={own({ '--parts': parts.length })}>
      {days.map((row, day) => (
        <div key={day}>
          <span>{names[day]}</span>
          {row.map((seconds, part) => (
            <i key={part} data-most={seconds === most || undefined} style={own({ '--k': `${seconds === 0 ? 0 : 12 + (88 * seconds) / most}%`, '--n': day + part })} />
          ))}
        </div>
      ))}
      <div>
        <span />
        {parts.map((name, i) => (
          <small key={i}>{name}</small>
        ))}
      </div>
    </div>
  )
}
