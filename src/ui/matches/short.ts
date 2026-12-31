import type { TFunction } from 'i18next'
import { WORTH_A_BAN, type DraftAdvice } from '../../core/advice'
import { round } from '../../core/compare'
import { CLEAR_LANE, fewestLeft, firstPicks, leftOf, pairsOf, thinOf, type PairId, type Question } from '../../core/draft'
import { goneBefore, type Fixture } from '../../core/fixture'
import type { Role } from '../../core/match'
import type { ComparisonPage } from '../../core/team'
import type { Held } from '../../core/types'
import { count, wholeNumber } from '../time'
import { countersOf, forNextGame, hasFive, missingIn, missingPair, openLanes, placeOf, withPicks, type Counter, type Foe, type Missing } from './asked'
import { who } from './words'

/** What the questions are asked about. */
export interface Subject {
  /** Both teams without everything that is gone. */
  page: ComparisonPage
  advice: DraftAdvice
  /** The same teams for a pair, for the roles they have open, and for the next game. */
  picked: ComparisonPage
  open: ComparisonPage
  next: ComparisonPage
  /** The champions that are gone in the next game. */
  gone: number[]
  pair: PairId
  /** The champions a pair stands against, by role. */
  foes: Partial<Record<Role, number>>
  /** The champion to counter. Null when nothing is known about them. */
  foe: Foe | null
}

export function subjectOf(page: ComparisonPage, advice: DraftAdvice, fixture: Fixture, number: number, chosen: Pick<Subject, 'pair' | 'foes' | 'foe'>): Subject {
  return {
    ...{ page, advice, ...chosen },
    ...{ picked: withPicks(page, advice), open: openLanes(page, advice), next: forNextGame(page, fixture, number), gone: goneBefore(fixture, number + 1) },
  }
}

export const isHard = (counters: Counter[]) => counters.length > 0 && counters.every(({ matchup }) => matchup !== null && matchup <= -CLEAR_LANE)

export interface Short {
  title: string
  /** What it is about, in small. */
  about: string
  answer: string
}

/** The question in words. spec: DRAFT-001 */
export function titleOf(t: TFunction, ask: Question, pair: PairId, foe: Foe | null): Pick<Short, 'title' | 'about'> {
  if (ask === 'pair') return { title: t(`draft.ask.pair.${pair}`), about: t(`draft.about.pair.${pair}`) }
  if (ask !== 'counter') return { title: t(`draft.ask.${ask}`), about: t(`draft.about.${ask}`) }
  if (!foe) return { title: t('draft.ask.counter.none'), about: '' }
  return { title: t('draft.ask.counter', { name: foe.champion.name }), about: t(foe.chance === null ? 'draft.about.counter.picked' : 'draft.about.counter') }
}

/** The answer in a few words. It is never more certain than the advice above it. spec: DRAFT-001.S3, DRAFT-001.S4, DRAFT-001.S6 */
export function shortAnswer(t: TFunction, locale: string, ask: Question, subject: Subject): string {
  const { page, advice, picked, open, next, pair, foes, foe } = subject
  const why = (reason: Missing) => t(`draft.missing.${reason}`)
  /** Only what the player of the app does not want is left: it stands in the list, and is no answer. spec: DRAFT-022.S1 */
  const wanted = <Row extends { held?: Held }>(rows: Row[]) => ({ free: rows.filter(({ held }) => !held), onlyHeld: rows.length > 0 && rows.every(({ held }) => held) })
  const of = (champion: string, player: string, role: Role) => t('draft.short.of', { champion, name: who(t, { player, role }) })
  switch (ask) {
    case 'ban': {
      if (hasFive(advice, 'them')) return t('draft.short.allPicked')
      const clear = advice.ban.filter(({ value }) => round(value) >= WORTH_A_BAN).slice(0, 3)
      if (clear.length > 0) return clear.map(({ champion }) => champion.name).join(', ')
      return page.lanes.some(({ them }) => them?.stage === 'games') ? t('advice.ban.none') : why(missingIn(page, ['them']))
    }
    case 'pair': {
      const { free, onlyHeld } = wanted(pairsOf(picked, pair, foes).rows)
      const [best, second] = free
      if (!best) return onlyHeld ? t('advice.missing.held') : why(missingPair(picked, pair))
      if (!best.known) return t('draft.short.noNumbers')
      if (second && round(second.total) === round(best.total)) return t('draft.short.equal')
      return t('draft.short.pair', { first: best.champions[0].name, second: best.champions[1].name })
    }
    case 'counter': {
      if (!foe) return why(missingIn(page, ['them']))
      const ours = placeOf(advice, 'us', foe.role)
      if (ours.champion) return t('draft.short.picked', { champion: ours.champion.name })
      const { free: counters, onlyHeld } = wanted(countersOf(page, advice, foe))
      const [best, second] = counters
      if (!best) return onlyHeld ? t('advice.missing.held') : why(missingIn(page, ['us'], [foe.role]))
      if (best.matchup === null) return t('draft.short.noNumbers')
      const isEqual = second !== undefined && round(second.total) === round(best.total)
      const isClose = second !== undefined && advice.picks.some(({ role, best }) => role === foe.role && !best)
      if (isHard(counters)) return isEqual || isClose ? t('draft.short.hard.several') : t('draft.short.hard', { champion: best.champion.name })
      if (isClose) return t('draft.short.close')
      return isEqual ? t('draft.short.equal') : of(best.champion.name, ours.player?.name ?? '', foe.role)
    }
    case 'first': {
      if (hasFive(advice, 'us')) return t('draft.short.wePicked')
      const { free: rows, onlyHeld } = wanted(firstPicks(advice, page))
      const best = rows.find(({ role, champion }) => advice.picks.some((row) => row.role === role && row.best?.champion.id === champion.id))
      if (best) return of(best.champion.name, best.player, best.role)
      if (onlyHeld) return t('advice.missing.held')
      return rows.length > 0 ? t('draft.short.close') : why(missingIn(open, ['us', 'them']))
    }
    case 'thin': {
      if (hasFive(advice, 'them')) return t('draft.short.allPicked')
      const rows = thinOf(open)
      const [most] = rows
      if (!most || rows.every(({ gamesInRole }) => gamesInRole === 0)) return why(missingIn(open, ['them']))
      return most.few ? t('draft.short.few') : t('draft.short.thin', { name: who(t, most), ...count(locale, most.known) })
    }
    case 'lose': {
      if (hasFive(advice, 'us')) return t('draft.short.wePicked')
      const [most] = advice.risk
      if (most) return t(most.planB ? 'draft.short.lose' : 'draft.short.lose.none', { champion: most.champion.name, planB: most.planB?.name })
      return page.lanes.some(({ us }) => us?.stage === 'games') ? t('advice.risk.none') : why(missingIn(page, ['us']))
    }
    case 'left': {
      const few = fewestLeft(leftOf(next))
      return few ? t('draft.short.left', { name: few.player, n: wholeNumber(locale, few.champions.length) }) : why(missingIn(next, ['us']))
    }
  }
}
