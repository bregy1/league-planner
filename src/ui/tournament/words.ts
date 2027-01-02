import type { TFunction } from 'i18next'
import type { LaneRecord, TournamentTeam } from '../../core/tournament'
import type { Look } from '../analysis/words'
import { wholeNumber } from '../time'

/** One of the teams that the page shows, with what its column is called and coloured. */
export interface Column extends TournamentTeam {
  name: string
  own: boolean
  look: Look
}

export const gamesIn = ({ ahead, even, behind }: LaneRecord) => ahead + even + behind
export const percentText = (t: TFunction, locale: string, value: number) => t('stat.value.winRate', { n: wholeNumber(locale, Math.round(value)) })
/** "Mid and Jungle" */
export const listed = (locale: string, words: string[]) => new Intl.ListFormat(locale, { type: 'conjunction' }).format(words)
