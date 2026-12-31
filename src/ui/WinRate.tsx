import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { colourStrength } from '../core/stats'
import { show } from './values'

interface Props {
  /** In percent. Null without a game. */
  value: number | null
  /** How many games are behind it. */
  games: number
  digits?: number
  locale: string
}

/** A win rate from played games, as it stands in a table. Its colour only repeats the number. spec: STAT-026 */
export function WinRate({ value, games, digits, locale }: Props) {
  const { t } = useTranslation()
  const text = show(t, locale, 'winRate', value, digits)
  if (value === null) return text
  return (
    <span className={`rate ${value >= 50 ? 'high' : 'low'}`} style={{ '--strength': `${100 * colourStrength(value, games)}%` } as CSSProperties}>
      {text}
    </span>
  )
}
