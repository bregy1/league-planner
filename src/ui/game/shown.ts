import type { TFunction } from 'i18next'
import { GAME_VALUES, type GameForm, type GameValue } from '../../core/game'
import type { MinuteValue, SidesOfLead } from '../../core/minutes'
import { createKept } from '../kept'
import { percent } from '../matches/words'
import { decimal } from '../time'

export const GAME_VIEWS = ['teams', 'bars', 'time'] as const
export const GAME_ORDERS = ['size', 'lane'] as const

/** The choices on SCR-game. They stay for the next game. spec: GAME-003.S5 */
export interface GameView {
  view: (typeof GAME_VIEWS)[number]
  value: GameValue
  form: GameForm
  order: (typeof GAME_ORDERS)[number]
  /** Of the lead over the minutes. spec: GAME-005.S5 */
  lead: MinuteValue
  sides: SidesOfLead
}
export const gameView = createKept<GameView>({ view: 'teams', value: 'gold', form: 'total', order: 'size', lead: 'gold', sides: 'teams' })

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds) % 60).padStart(2, '0')}`

/** A value as the player reads it. `signed`: as a difference. */
export function showValue(t: TFunction, locale: string, value: GameValue, form: GameForm, n: number | null, signed = false): string {
  if (n === null) return t('source.none')
  const { as } = GAME_VALUES[value]
  const share = form === 'share' || as === 'percent'
  // Rounded before the sign is looked at, so that there is no "+0".
  if (signed && share) return t('game.points', { n: decimal(locale, n, 0, true) })
  if (share) return percent(t, locale, n / 100)
  if (as === 'time') {
    const seconds = Math.round(Math.abs(n))
    return `${!signed || seconds === 0 ? '' : n > 0 ? '+' : '-'}${clock(seconds)}`
  }
  // Small numbers per minute would all be 0 or 1.
  const digits = as === 'decimal' ? 2 : form === 'minute' ? (Math.abs(n) < 10 ? 2 : Math.abs(n) < 100 ? 1 : 0) : 0
  return decimal(locale, n, digits, signed)
}

/** An average says more with one digit where the numbers are small, such as kills. */
export function showUsual(t: TFunction, locale: string, value: GameValue, form: GameForm, n: number): string {
  const whole = form === 'total' && GAME_VALUES[value].as === undefined
  return whole && n < 100 ? decimal(locale, n, 1) : showValue(t, locale, value, form, n)
}
export function showFromUsual(t: TFunction, locale: string, value: GameValue, form: GameForm, n: number): string {
  const whole = form === 'total' && GAME_VALUES[value].as === undefined
  return whole && Math.abs(n) < 100 ? decimal(locale, n, 1, true) : showValue(t, locale, value, form, n, true)
}

/** Blue or red, where more of it is better or worse. The front line says what somebody had to do, and not how well. */
export function colourOf(value: GameValue, difference: number | null): string {
  if (!difference || GAME_VALUES[value].group === 'front') return ''
  const isLower = value === 'deaths' || value === 'dead'
  return difference > 0 === isLower ? 'bad' : 'good'
}
