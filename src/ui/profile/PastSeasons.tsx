import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { rankValue } from '../../core/rank'
import { rankShort } from '../../core/rules'
import type { PastState, RankHistory } from '../../core/seen'
import { rankName } from '../comparison/chosen'
import { Crest } from '../Crest'
import { date, wholeNumber } from '../time'

interface Props {
  accountId: string
  history: RankHistory | undefined
  /** Left out for an account that Riot does not know any more: then nobody is asked. */
  past: PastState | undefined
  locale: string
}

/** The seasons before of one account. OP.GG is asked for them when this opens. spec: STAT-030, STAT-033.S4, STAT-033.S6 */
export function PastSeasons({ accountId, history, past, locale }: Props) {
  const { t } = useTranslation()
  const heading = useRef<HTMLHeadingElement>(null)
  /** The player asked again, and the button is gone when the answer is there. */
  const [again, setAgain] = useState(false)
  useEffect(() => {
    setAgain(false)
    void window.api.loadPastRanks(accountId, false)
  }, [accountId])
  const { state = 'known', loadedAt = null } = past ?? {}
  useEffect(() => {
    if (!again || state === 'asking') return
    setAgain(false)
    if (state === 'known' && document.activeElement === document.body) heading.current?.focus({ preventScroll: true })
  }, [state])
  // It says that it asks, so it does: also when OP.GG can be asked again while this is open.
  useEffect(() => {
    if (state === 'asking') void window.api.loadPastRanks(accountId, false)
  }, [accountId, state])
  const { queue, years } = history?.past ?? { queue: 'solo', years: [] }
  if (!past && years.length === 0) return null
  const failed = state === 'failed' || state === 'resting' || state === 'unreadable'
  return (
    <section className="panel flush" aria-label={t('profile.past')}>
      <header>
        <h2 ref={heading} tabIndex={-1}>
          {t('profile.past')}
        </h2>
        {years.length > 0 && (
          <span className="hint" title={loadedAt === null ? undefined : t('profile.past.source', { date: date(locale, loadedAt) })}>
            {t('profile.past.what', { queue: t(`queue.${queue}`) })}
          </span>
        )}
      </header>
      {years.length > 0 && (
        <ul className="pastSeasons">
          {years.map(({ year, peak, end }) => (
            <li key={year}>
              <Crest tier={end.tier} />
              <span className="mono">{year}</span>
              <b>{rankName(t, end)}</b>
              {peak && rankValue(peak) > rankValue(end) && (
                <span className="dim" title={peakTitle(peak)}>
                  {t('profile.past.peak', { rank: rankShort(peak).text })}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="pastState" role="status">
        {state === 'asking' && (years.length === 0 || again) && <span>{t('profile.past.asking')}</span>}
        {state === 'known' && years.length === 0 && <span>{t('profile.past.none')}</span>}
        {failed && (
          <span>
            {t(`profile.past.${state}`)}
            {loadedAt !== null && `, ${t('profile.past.age', { date: date(locale, loadedAt) })}`}
          </span>
        )}
        {state === 'failed' && (
          <button
            className="secondary"
            onClick={() => {
              setAgain(true)
              void window.api.loadPastRanks(accountId, true)
            }}
          >
            {t('data.tryAgain')}
          </button>
        )}
      </div>
    </section>
  )

  function peakTitle(peak: NonNullable<RankHistory['peak']>) {
    const values = { rank: rankName(t, peak), n: wholeNumber(locale, peak.points) }
    return peak.at === null ? t('profile.past.peak.meaning', values) : t('profile.past.peak.day', { ...values, date: date(locale, peak.at) })
  }
}
