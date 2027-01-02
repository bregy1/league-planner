import type { TFunction } from 'i18next'
import type { Role } from '../../core/match'
import type { Statement, StatementAbout } from '../../core/statements'
import { isCompared, STRENGTHS, type StrengthGroup, type StrengthMeasure, type StrengthRow } from '../../core/strengths'
import { decimal } from '../time'

/** A value of a measure, or with a sign a difference in it. */
export function valueOf(t: TFunction, locale: string, measure: StrengthMeasure, value: number | null, signed = false): string {
  if (value === null) return t('source.none')
  const { digits, percent } = STRENGTHS[measure]
  const n = decimal(locale, value, digits, signed)
  return percent ? t('stat.value.winRate', { n }) : n
}

/**
 * Some measures are judged per minute and shown per game, and the objectives are judged by kind and shown together, so the two can
 * point to different sides. Then the numbers of a game do not say what the verdict says. spec: STAT-040.S3
 */
export const agrees = ({ gap, distance }: StrengthRow) => gap !== null && distance !== null && gap * distance > 0

/** In this line both numbers stand already, so they are not said again below it. */
const SAYS_BOTH: ReadonlySet<StrengthMeasure> = new Set(['laneWon', 'objectives', 'vision', 'wardsPlaced', 'controlWards', 'wardsCleared', 'killShare'])
/** Sentences that speak of the lane. */
const HAS_JUNGLE: ReadonlySet<StatementAbout> = new Set(['laneWon', 'cs10'])
/** Roles with tips of their own. The others have the one without a role. */
const TIP_FOR: Partial<Record<Role, string>> = { JUNGLE: 'jungle', BOTTOM: 'bot', UTILITY: 'support' }
/** How many minutes lie between minute 10 and minute 30. */
const UNTIL_30 = 20

/** What the page says about one role. `other`: about somebody else than the one using the app. spec: STAT-039.S4, STAT-041 */
export function wordsFor(t: TFunction, locale: string, role: Role, other: boolean) {
  const whose = other ? 'profile' : undefined
  // A jungler has no lane.
  const jungle = role === 'JUNGLE'
  const where = jungle ? 'jungle' : undefined
  const both = [where, whose].filter((each) => each !== undefined).join('_') || undefined
  const name = (measure: StrengthMeasure) => t(`strengths.${measure}`, { context: where })
  return {
    role: t(`role.${role}`),
    name,
    group: (group: StrengthGroup) => t(`strengths.group.${group}`, { context: where }),
    you: t('strengths.you', { context: whose }),
    they: t('strengths.they', { context: whose }),
    /** In the middle of a line. */
    theirs: t('strengths.theirs', { context: whose }),
    /** What the numbers are a difference to. */
    rival: t('strengths.rival', { context: both }),
    title: (key: 'against' | 'champions' | 'said', player: string) => t(`strengths.${key}`, { context: whose, name: player }),
    level: t('strengths.first.level', { context: whose }),
    average: (n: string) => t('strengths.against.average', { context: whose, n }),
    value: (measure: StrengthMeasure, value: number | null, signed = false) => valueOf(t, locale, measure, value, signed),
    saysBoth: (measure: StrengthMeasure) => SAYS_BOTH.has(measure),
    notMeasured: (measures: readonly StrengthMeasure[]) => measures.filter((measure) => !isCompared(measure, role)).map(name),
    /** What a sentence says, without its numbers. spec: STAT-046 */
    said({ about, kind, likely, measure }: Statement): string {
      // spec: STAT-046.S15
      if (kind === 'lowest') return t('strengths.said.lowest', { context: whose, name: name(measure) })
      const text = t(`strengths.said.${about}${kind === 'neutral' ? '' : `.${kind}`}`, { context: HAS_JUNGLE.has(about) ? both : whose })
      // spec: STAT-046.S13
      return likely ? t('strengths.said.probably', { text }) : text
    },
    /** For the lowest point the one that a weakness there would have. spec: STAT-046.S9 */
    tip: ({ about, kind }: Statement) => t(`strengths.tip.${about}${kind === 'neutral' ? '' : `.${kind === 'lowest' ? 'weakness' : kind}`}`, { context: TIP_FOR[role] }),
    /** The call about a weakness, in one line. spec: STAT-041 */
    call(row: StrengthRow): string {
      const { measure, mine, theirs, gap } = row
      const behind = Math.abs(gap ?? 0)
      const them = t('strengths.them', { context: whose })
      if (!agrees(row)) return t('strengths.call.rate', { context: measure === 'objectives' ? 'kind' : undefined, name: name(measure), them })
      return t(`strengths.call.${measure}`, {
        name: name(measure),
        them,
        mine: valueOf(t, locale, measure, mine),
        theirs: valueOf(t, locale, measure, theirs),
        gap: measure === 'cs10' ? decimal(locale, behind, 0) : valueOf(t, locale, measure, behind),
        by30: decimal(locale, behind * UNTIL_30, 0),
      })
    },
  }
}
export type Words = ReturnType<typeof wordsFor>

/** The colour of a verdict. It only repeats the word. */
export const toneOf = (verdict: StrengthRow['verdict']) => (verdict === 'strength' ? 'good' : verdict === 'weakness' ? 'bad' : '')
