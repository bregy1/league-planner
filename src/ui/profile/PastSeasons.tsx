import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { rankValue } from '../../core/rank'
import { rankShort, shownName } from '../../core/rules'
import type { PastPeak, PastState } from '../../core/seen'
import type { Account, Overview } from '../../core/types'
import { rankName } from '../comparison/chosen'
import { Crest } from '../Crest'
import { date, wholeNumber } from '../time'
import { CombinedMark, OnlyAccount } from './Combined'

interface Props {
  ticked: Account[]
  past: Overview['past']
  locale: string
  onOnly(id: string): void
}

const FAILURES = ['failed', 'resting', 'unreadable'] as const

/** The seasons before, of several accounts the highest. OP.GG is asked for them when this opens. spec: STAT-030, STAT-033.S4, STAT-033.S6 */
export function PastSeasons({ ticked, past: { queue, years, asked }, locale, onOnly }: Props) {
  const { t } = useTranslation()
  const heading = useRef<HTMLHeadingElement>(null)
  /** The player asked again, and the button is gone when the answer is there. */
  const [again, setAgain] = useState(false)
  const ids = ticked.map(({ id }) => id)
  const load = (wanted: string[], isAgain: boolean) => wanted.forEach((id) => void window.api.loadPastRanks(id, isAgain))
  const inState = (state: PastState['state']) => ids.filter((id) => asked[id]?.state === state)
  const asking = inState('asking')
  const failed = inState('failed')
  useEffect(() => {
    setAgain(false)
    load(ids, false)
  }, [ids.join()])
  useEffect(() => {
    if (!again || asking.length > 0) return
    setAgain(false)
    if (failed.length === 0 && document.activeElement === document.body) heading.current?.focus({ preventScroll: true })
  }, [ids.map((id) => asked[id]?.state).join()])
  // It says that it asks, so it does: also when OP.GG can be asked again while this is open.
  useEffect(() => load(asking, false), [asking.join()])
  const answers = Object.values(asked)
  // Riot does not know any of them any more, so nobody is asked.
  if (answers.length === 0 && years.length === 0) return null
  const together = ticked.length > 1
  /** The age of what is there: that of the oldest answer. Null while one is missing. */
  const ageOf = (some: PastState[]) => {
    const times = some.map(({ loadedAt }) => loadedAt)
    return times.length === 0 || times.includes(null) ? null : Math.min(...(times as number[]))
  }
  const loadedAt = ageOf(answers)
  const source = loadedAt === null ? undefined : t('profile.past.source', { date: date(locale, loadedAt) })
  const what = t('profile.past.what', { queue: t(`queue.${queue}`) })
  return (
    <section className="panel flush" aria-label={t('profile.past')}>
      <header>
        <h2 ref={heading} tabIndex={-1}>
          {t('profile.past')}
        </h2>
        {together ? (
          <CombinedMark {...{ ticked, locale }} ranks />
        ) : (
          years.length > 0 && (
            <span className="hint" title={source}>
              {what}
            </span>
          )
        )}
      </header>
      {years.length > 0 && (
        <>
          {together && (
            <p className="pastWhat" title={source}>
              {what}
            </p>
          )}
          <ul className="pastSeasons">
            {years.map(({ year, end, of, peak, peakOf }) => (
              <li key={year}>
                <Crest tier={end.tier} />
                <span className="mono">{year}</span>
                <b>{rankName(t, end)}</b>
                {peak && rankValue(peak) > rankValue(end) && (
                  <span className="dim" title={peakTitle(peak)}>
                    {t('profile.past.peak', { rank: rankShort(peak).text })}
                  </span>
                )}
                {/* spec: STAT-030.S11 */}
                {together && (
                  <span className="whose">
                    <OnlyAccount id={of} accounts={ticked} onOnly={onOnly} />
                    {peak && peakOf && peakOf !== of && rankValue(peak) > rankValue(end) && (
                      <span>{t('profile.past.peak.of', { name: shownName(peakOf, ticked) })}</span>
                    )}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="pastState" role="status">
        {asking.length > 0 && (years.length === 0 || again || (together && asking.some((id) => asked[id]!.loadedAt === null))) && (
          <span>{t('profile.past.asking')}</span>
        )}
        {years.length === 0 && answers.every(({ state }) => state === 'known') && <span>{t('profile.past.none')}</span>}
        {FAILURES.map((state) => {
          const which = inState(state)
          if (which.length === 0) return null
          const age = ageOf(which.map((id) => asked[id]!))
          return (
            <span key={state}>
              {/* spec: STAT-030.S12. When OP.GG refuses, it does so for everybody. */}
              {together && state !== 'resting' && `${which.map((id) => shownName(id, ticked)).join(', ')}: `}
              {t(`profile.past.${state}`)}
              {age !== null && `, ${t('profile.past.age', { date: date(locale, age) })}`}
            </span>
          )
        })}
        {failed.length > 0 && (
          <button
            className="secondary"
            onClick={() => {
              setAgain(true)
              load(failed, true)
            }}
          >
            {t('data.tryAgain')}
          </button>
        )}
      </div>
    </section>
  )

  function peakTitle(peak: PastPeak) {
    const values = { rank: rankName(t, peak), n: wholeNumber(locale, peak.points) }
    return peak.at === null ? t('profile.past.peak.meaning', values) : t('profile.past.peak.day', { ...values, date: date(locale, peak.at) })
  }
}
