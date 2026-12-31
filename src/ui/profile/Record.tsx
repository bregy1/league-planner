import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { FEW } from '../../core/stats'
import { count, wholeNumber } from '../time'
import { WinRate } from '../WinRate'

interface Props {
  wins: number
  losses: number
  locale: string
}

/** Won and lost games, the largest number of the page. spec: STAT-035.S1 */
export function Record({ wins, losses, locale }: Props) {
  const { t } = useTranslation()
  const games = wins + losses
  const [won, lost] = [wholeNumber(locale, wins), wholeNumber(locale, losses)]
  return (
    // The more digits, the smaller they are, so that both numbers stay on one line.
    <div className="record" style={{ '--signs': won.length + lost.length + 1 } as CSSProperties}>
      <span className="wins">
        {won} <small>{t('profile.wins', { count: wins })}</small>
      </span>
      <span className="dash" aria-hidden="true">
        –
      </span>
      <span className="losses">
        {lost} <small>{t('profile.losses', { count: losses })}</small>
      </span>
      <span className="share" title={t('stat.record.meaning')}>
        <WinRate value={(100 * wins) / games} games={games} locale={locale} />
        {/* spec: STAT-014 — few games are called few. */}
        <small>{games < FEW ? t('profile.few', count(locale, games)) : t('profile.winRate')}</small>
      </span>
    </div>
  )
}
