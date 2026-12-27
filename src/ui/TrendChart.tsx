import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { axisFor } from '../core/axis'
import type { Measure, Trend } from '../core/types'
import { date, wholeNumber } from './time'
import { show } from './values'

const [LEFT, RIGHT, TOP, BOTTOM] = [54, 96, 14, 26]
const BOUNDS: Record<Measure, [number, number]> = {
  winRate: [0, 100],
  kda: [0, Infinity],
  cs: [0, Infinity],
  gold: [-Infinity, Infinity],
  vision: [0, Infinity],
}
const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageUp: 10, PageDown: -10, Home: -Infinity, End: Infinity }

/** spec: STAT-010 — one line, the value over all games as a dashed line, and a reading for every point. */
export function TrendChart({ trend, locale }: { trend: Trend; locale: string }) {
  const { t } = useTranslation()
  const box = useRef<HTMLDivElement>(null)
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 })
  const [read, setRead] = useState<number | null>(null)
  const { measure, points, average, games } = trend
  const enough = points.length > 0
  useLayoutEffect(() => {
    if (!box.current) return
    const observer = new ResizeObserver(([entry]) => setSize(entry!.contentRect))
    observer.observe(box.current)
    return () => observer.disconnect()
  }, [enough])
  if (!enough || average === null) {
    return <p className="note">{t('stat.trend.tooFewGames', { count: games, n: wholeNumber(locale, games) })}</p>
  }

  const last = points.length - 1
  const { low, high, ticks, digits } = axisFor([average, ...points.map(({ value }) => value)], BOUNDS[measure])
  const [right, bottom] = [width - RIGHT, height - BOTTOM]
  const x = (index: number) => LEFT + ((right - LEFT) * index) / last
  const y = (value: number) => TOP + ((bottom - TOP) * (high - value)) / (high - low)
  const text = (value: number) => show(t, locale, measure, value)
  // The two labels at the end of the line must not cover each other.
  const [nowY, averageY] = [y(points[last]!.value), y(average)]
  const apart = Math.abs(averageY - nowY) < 15 ? nowY + (averageY >= nowY ? 15 : -15) : averageY
  const dateCount = Math.min(points.length, width > 700 ? 5 : 3)
  const dates = Array.from({ length: dateCount }, (_, i) => Math.round((i * last) / (dateCount - 1)))

  // Fewer games after a change of the filters can leave the reading behind the end.
  const shown = read === null ? null : Math.min(read, last)
  const move = ({ clientX, currentTarget }: PointerEvent) => {
    const position = (clientX - currentTarget.getBoundingClientRect().left - LEFT) / (right - LEFT)
    setRead(Math.min(last, Math.max(0, Math.round(position * last))))
  }
  const step = (event: KeyboardEvent) => {
    const by = STEPS[event.key]
    if (event.key === 'Escape') setRead(null)
    if (by === undefined) return
    event.preventDefault()
    setRead(Math.min(last, Math.max(0, (shown ?? last) + by)))
  }
  const reading = points[shown ?? last]!
  return (
    <div
      ref={box}
      className="chart"
      role="slider"
      tabIndex={0}
      aria-label={t('stat.trend.along', { measure: t(`stat.${measure}`) })}
      aria-description={t('stat.trend.average', { value: text(average) })}
      aria-valuemin={1}
      aria-valuemax={points.length}
      aria-valuenow={(shown ?? last) + 1}
      aria-valuetext={t('stat.trend.point', { value: text(reading.value), date: date(locale, reading.at) })}
      onPointerMove={move}
      onPointerLeave={() => setRead(null)}
      onFocus={(event) => event.currentTarget.matches(':focus-visible') && setRead(last)}
      onBlur={() => setRead(null)}
      onKeyDown={step}
    >
      {width > 0 && (
        <svg width={width} height={height} aria-hidden="true">
          {ticks.map((tick) => (
            <g key={tick}>
              <line className="grid" x1={LEFT} x2={right} y1={y(tick)} y2={y(tick)} />
              <text x={LEFT - 8} y={y(tick) + 4} textAnchor="end">
                {show(t, locale, measure, tick, digits)}
              </text>
            </g>
          ))}
          {dates.map((index, i) => (
            <text key={index} x={x(index)} y={height - 8} textAnchor={i === 0 ? 'start' : i === dates.length - 1 ? 'end' : 'middle'}>
              {date(locale, points[index]!.at)}
            </text>
          ))}
          <line className="average" x1={LEFT} x2={right} y1={averageY} y2={averageY} />
          <polyline points={points.map(({ value }, index) => `${x(index).toFixed(1)},${y(value).toFixed(1)}`).join(' ')} />
          <circle cx={x(last)} cy={nowY} r="3.5" />
          <text className="now" x={right + 9} y={nowY + 4}>
            {t('stat.trend.now', { value: text(points[last]!.value) })}
          </text>
          <text x={right + 9} y={apart + 4}>
            {t('stat.trend.average', { value: text(average) })}
          </text>
          {shown !== null && (
            <>
              <line className="reading" x1={x(shown)} x2={x(shown)} y1={TOP} y2={bottom} />
              <circle cx={x(shown)} cy={y(reading.value)} r="4.5" />
            </>
          )}
        </svg>
      )}
      {shown !== null && (
        <p className="read" data-side={shown > last / 2 ? 'left' : 'right'} style={{ left: x(shown) }}>
          <strong className="mono">{text(reading.value)}</strong> {date(locale, reading.at)}
        </p>
      )}
    </div>
  )
}
