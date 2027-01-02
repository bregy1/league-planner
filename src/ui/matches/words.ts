import type { TFunction } from 'i18next'
import { LIKELY, type Damage, type Place } from '../../core/advice'
import type { Fixture } from '../../core/fixture'
import { clockOf } from '../../core/leagueMatch'
import type { Role } from '../../core/match'
import type { Champion } from '../../core/types'
import { count, decimal } from '../time'
import { show } from '../values'
import { addUp } from './entry'

/** "Granitkopf (Top)", and only the role when nobody is known. */
export function who(t: TFunction, { player, role }: { player: { name: string } | string | null; role: Role }): string {
  const name = typeof player === 'string' ? player : player?.name
  return name ? t('match.who', { name, role: t(`role.${role}`) }) : t(`role.${role}`)
}

/** `share`: from 0 to 1. */
export const percent = (t: TFunction, locale: string, share: number) => show(t, locale, 'winRate', 100 * share, 0)
/** How likely a champion is countered. Near the ends nobody can know it exactly. spec: SCOUT-029.S3 */
export const counteredShare = (t: TFunction, locale: string, chance: number) =>
  chance < CERTAIN
    ? t('can.under', { share: percent(t, locale, CERTAIN) })
    : chance > 1 - CERTAIN
      ? t('can.over', { share: percent(t, locale, 1 - CERTAIN) })
      : percent(t, locale, chance)
const CERTAIN = 0.05
/** Whole percents that add up to 100, however they are rounded. */
export const percents = (t: TFunction, locale: string, shares: number[]) =>
  addUp(shares.map((share) => 10 * share), 10).map((tenth) => percent(t, locale, tenth! / 10))

/** "23 games, 57% won" */
export const record = (t: TFunction, locale: string, { games, wins }: { games: number; wins: number }) =>
  t('advice.record', { ...count(locale, games), share: percent(t, locale, games > 0 ? wins / games : 0) })
export const points = (locale: string, value: number) => decimal(locale, value, 1, true)

/** What a player probably takes, and "something else", together 100%. spec: DRAFT-015.S1, DRAFT-015.S3 */
export function chances(t: TFunction, locale: string, likely: Place['likely'], most: number) {
  // Each one rounded by itself, so that the same chance reads the same everywhere on the page.
  const named = likely
    .map(({ champion, chance }) => ({ champion, share: Math.round(100 * chance) }))
    .filter(({ share }) => share >= 100 * LIKELY)
    .slice(0, most)
  const rest = 100 - named.reduce((sum, { share }) => sum + share, 0)
  return { named: named.map(({ champion, share }): { champion: Champion; share: string } => ({ champion, share: percent(t, locale, share / 100) })), rest: percent(t, locale, Math.max(0, rest) / 100) }
}

export const damageShares = (t: TFunction, locale: string, { physical, magic, real }: Damage) => percents(t, locale, [physical, magic, real])

/** While a year is typed, a date field has years such as 0002. spec: MATCH-008 */
export const isWholeDate = (date: string) => /^[2-9]\d{3}-/.test(date)

/** "Alpenfalken on Sat 16 Jan", because two matches against the same team look alike. spec: MATCH-005.S2 */
export const matchName = (t: TFunction, language: string, { team, date }: Pick<Fixture, 'team' | 'date'>) =>
  t('match.named', { name: team.name, date: matchDay(language, date) })

/**
 * "Sat 16 Jan". In the language of the page, because it has words in it; the order is the one of Europe.
 * The year is named only when the day is more than half a year away, else it is clear.
 */
export function matchDay(language: string, date: string, now = Date.now()): string {
  const at = new Date(`${date}T12:00:00`)
  const year = Math.abs(at.getTime() - now) < 183 * 24 * 3_600_000 ? undefined : 'numeric'
  return new Intl.DateTimeFormat(language === 'en' ? 'en-GB' : language, { weekday: 'short', day: 'numeric', month: 'short', year }).format(at).replaceAll(',', '')
}

/** "Sat 16 Jan, 20:00", and only the day as long as the time is not known. spec: IMP-003 */
export const matchTime = (language: string, date: string, startsAt: number | null | undefined) =>
  startsAt == null ? matchDay(language, date) : `${matchDay(language, date)}, ${clockOf(startsAt)}`
