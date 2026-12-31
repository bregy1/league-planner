// The period of a page: a number of days, the season, everything, or seasons ticked by hand. spec: STAT-007, STAT-032
import { useId, useSyncExternalStore, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { yearOf } from '../core/match'
import { isTicked, offeredSeason, seasonsToTick, toggleSeason, yearsOf } from '../core/seasons'
import { PERIODS, type Period, type Seasons } from '../core/types'
import { count } from './time'

/** The arrows go from one choice to the next without taking it; the space bar takes it. */
function move(event: KeyboardEvent<HTMLDivElement>) {
  const step = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[event.key]
  if (!step) return
  event.preventDefault()
  const choices = [...event.currentTarget.querySelectorAll('input')]
  choices[(choices.indexOf(event.target as HTMLInputElement) + step + choices.length) % choices.length]!.focus()
}

interface Props {
  period: Period
  /** Null until the seasons are known. */
  seasons: Seasons | null
  locale: string
  onChange(period: Period): void
}

/** One control in the bar that opens a small panel. */
export function PeriodChoice({ period, seasons, locale, onChange }: Props) {
  const { t } = useTranslation()
  const id = useId()
  const choice = Array.isArray(period) ? yearsOf(period) : t(`filter.period.${period}`)
  const offered = seasons ? seasonsToTick(period, seasons.seasons) : []
  return (
    <>
      <button className="periodButton" type="button" popoverTarget={id} aria-label={t('filter.period.button', { choice })} title={t('filter.period')}>
        {choice}
      </button>
      <div
        id={id}
        popover="auto"
        className="menu period"
        role="group"
        aria-label={t('filter.period')}
        onKeyDown={move}
        onToggle={(event) => {
          if (event.newState !== 'open') return
          const panel = event.currentTarget
          ;(panel.querySelector<HTMLElement>('input:checked') ?? panel.querySelector('input'))?.focus()
        }}
      >
        {PERIODS.map((each) => (
          <label key={each}>
            <input
              type="radio"
              name={id}
              checked={period === each}
              onChange={() => {
                // A single choice is all there is to do here.
                document.getElementById(id)?.hidePopover()
                onChange(each)
              }}
            />
            {t(`filter.period.${each}`)}
          </label>
        ))}
        {offered.length > 0 && <p>{t('filter.period.seasons')}</p>}
        {offered.map(({ season, games }) => (
          <label key={season}>
            <input
              type="checkbox"
              checked={isTicked(period, season, seasons!.current)}
              onChange={() => onChange(toggleSeason(period, season, seasons!))}
            />
            {yearOf(season)}
            <small>{t('stat.games', count(locale, games))}</small>
          </label>
        ))}
      </div>
    </>
  )
}

/** The offers that were closed, until the app is closed. */
const closed = new Set<string>()
const listeners = new Set<() => void>()
function listen(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
function close(offer: string) {
  closed.add(offer)
  for (const listener of listeners) listener()
}

/** "Season 2027: 8 games. Take 2026 as well?" spec: STAT-032.S6 */
export function SeasonOffer({ player, period, seasons, locale, onChange }: Props & { player: string }) {
  const { t } = useTranslation()
  const offer = seasons && offeredSeason(period, seasons)
  const key = `${player}:${offer?.current}`
  const gone = useSyncExternalStore(listen, () => closed.has(key))
  if (!offer || gone) return null
  const before = yearOf(offer.before)
  return (
    <p className="seasonOffer">
      {t('filter.period.offer', { year: yearOf(offer.current), games: t('stat.games', count(locale, offer.games)), before })}
      <button type="button" onClick={() => onChange([offer.current, offer.before])}>
        {t('filter.period.offer.take')}
      </button>
      <button className="quiet" type="button" aria-label={t('filter.period.offer.close')} title={t('filter.period.offer.close')} onClick={() => close(key)}>
        <span aria-hidden="true">×</span>
      </button>
    </p>
  )
}
