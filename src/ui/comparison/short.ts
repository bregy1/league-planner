import type { TFunction } from 'i18next'
import { bestAnswer, fewestLeft, firstPicks, isHopeless, knownOurs, leftOf, leftOfThem, lossesOf, PAIRS, pairsOf, thinOf, type PairId, type Question } from '../../core/draft'
import { ROLES, type Role } from '../../core/match'
import type { ComparisonPage } from '../../core/team'
import type { Champion } from '../../core/types'
import { count, wholeNumber } from '../time'
import { laneOf, type Chosen, type Side } from './chosen'

/** What the questions are asked about. */
export interface Subject {
  page: ComparisonPage
  pair: PairId
  /** The champions a pair stands against, by role. */
  foes: Partial<Record<Role, number>>
  /** The enemy champion to counter. */
  foe: Chosen | null
}

/** Why there is no answer about these roles, which needs the champions of these sides. spec: DRAFT-001.S4 */
export function missing({ own, lanes }: ComparisonPage, sides: Side[], roles: readonly Role[] = ROLES): 'noOwn' | 'wait' | 'them' | 'few' {
  if (sides.includes('us') && !own) return 'noOwn'
  const among = lanes.filter(({ role }) => roles.includes(role))
  if (among.some((lane) => sides.some((side) => lane[side]?.stage === 'mastery'))) return 'wait'
  const able = sides.includes('us') ? among.filter((lane) => knownOurs(lane).length > 0) : among
  // Ours are known, but not the champions they would stand against.
  return sides.includes('them') && able.length > 0 && able.every((lane) => leftOfThem(lane).length === 0) ? 'them' : 'few'
}
/** A pair can also be missing because the only champions are the same, or theirs. spec: DRAFT-002.S5 */
export function missingPair(page: ComparisonPage, pair: PairId) {
  const reason = missing(page, ['us'], PAIRS[pair])
  return reason === 'few' ? 'pair' : reason
}

export interface Short {
  title: string
  answer: string
  faces: Champion[]
}

/** The question in words, and its answer in a few. spec: DRAFT-001 */
export function shortAnswer(t: TFunction, locale: string, ask: Question, { page, pair, foes, foe }: Subject): Short {
  const why = (reason: ReturnType<typeof missing> | 'pair') => ({ answer: t(`draft.missing.${reason}`), faces: [] })
  const nothing = (...sides: Side[]) => why(missing(page, sides))
  const of = (champion: Champion, name: string) => ({ answer: t('draft.short.of', { champion: champion.name, name }), faces: [champion] })
  switch (ask) {
    case 'ban': {
      const [first, second] = page.bans.map(({ champion }) => champion)
      const judged = page.lanes.some(({ them }) => them?.stage === 'games')
      const names = first && second ? t('draft.short.then', { first: first.name, second: second.name }) : first?.name
      return { title: t('draft.ask.ban'), ...(judged ? { answer: names ?? t('comparison.bans.none'), faces: [first, second].filter((each) => each !== undefined) } : nothing('them')) }
    }
    case 'pair': {
      const best = pairsOf(page, pair, foes).rows[0]
      const [first, second] = best?.champions ?? []
      return { title: t(`draft.ask.pair.${pair}`), ...(best ? { answer: t('draft.short.pair', { first: first!.name, second: second!.name }), faces: best.champions } : why(missingPair(page, pair))) }
    }
    case 'counter': {
      const lane = foe && laneOf(page, foe.role)
      const use = lane?.theirs.find(({ champion }) => champion.id === foe!.champion)
      if (!use) return { title: t('draft.ask.counter.none'), ...nothing('them') }
      const title = t('draft.ask.counter', { name: use.champion.name })
      const best = bestAnswer(use)
      if (use.gone) return { title, answer: t('comparison.mark.gone'), faces: [use.champion] }
      if (!best) return { title, ...why(missing(page, ['them', 'us'], [foe!.role])), faces: [use.champion] }
      return { title, ...of(best.champion, lane!.us!.name), ...(isHopeless(use) && { answer: t('draft.short.hard', { champion: best.champion.name }) }) }
    }
    case 'first': {
      const [best] = firstPicks(page)
      return { title: t('draft.ask.first'), ...(best ? of(best.champion, best.player) : nothing('us', 'them')) }
    }
    case 'thin': {
      const rows = thinOf(page)
      const [most] = rows
      if (!most || rows.every(({ gamesInRole }) => gamesInRole === 0)) return { title: t('draft.ask.thin'), ...nothing('them') }
      const answer = most.few ? t('draft.short.few') : t('draft.short.thin', { role: t(`role.${most.role}`), ...count(locale, most.known) })
      return { title: t('draft.ask.thin'), answer, faces: most.top ? [most.top.champion] : [] }
    }
    case 'lose': {
      const [most] = lossesOf(page)
      return { title: t('draft.ask.lose'), ...(most ? of(most.champion, most.player) : nothing('us')) }
    }
    case 'left': {
      const few = fewestLeft(leftOf(page))
      const answer = few && t('draft.short.left', { name: few.player, n: wholeNumber(locale, few.champions.length) })
      return { title: t('draft.ask.left'), ...(answer ? { answer, faces: few.champions.slice(0, 2) } : nothing('us')) }
    }
  }
}
