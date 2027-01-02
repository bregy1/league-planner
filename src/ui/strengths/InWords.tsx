import { useId, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { STATEMENT_RULE, type Statement } from '../../core/statements'
import { busiest, LATELY, type StrengthMeasure, type StrengthsPage } from '../../core/strengths'
import { listed } from '../comparison/chosen'
import { decimal, wholeNumber } from '../time'
import { valueOf, type Words } from './words'

interface Props {
  page: Extract<StrengthsPage, { kind: 'numbers' }>
  title: string
  words: Words
  mark: ReactNode
  locale: string
  /** Not for an enemy. spec: STAT-046.S11 */
  hasTips: boolean
  /** Shows a measure in the table below. */
  onMeasure(measure: StrengthMeasure): void
}

/** What the games clearly say, in sentences with a tip. spec: STAT-046 */
export function InWords({ page: { statements, games, kills }, title, words, mark, locale, hasTips, onMeasure }: Props) {
  const { t, i18n } = useTranslation()
  const heading = useId()
  const n = (value: number) => wholeNumber(locale, value)
  const names = (champions: { name: string }[]) => listed(i18n.language, champions.map(({ name }) => name))

  /** The numbers of a sentence, and what else the games say about it. */
  function facts({ about, measure, mine, theirs, alike, champions, lately }: Statement): string[] {
    const value = (number: number) => valueOf(t, locale, measure, number)
    const both = { you: words.you, they: words.theirs, mine: value(mine), theirs: value(theirs) }
    const solo = about === 'soloBalance' && kills.games >= STATEMENT_RULE.games ? kills.kinds.find(({ kind }) => kind === 'solo') : undefined
    const when = solo && busiest(solo.minutes)
    return [
      t(`strengths.said.${about}.numbers`, { ...both, per10: decimal(locale, Math.abs(mine - theirs) * 10, 0) }),
      when && t('strengths.said.killed', { ...both, mine: decimal(locale, solo.mine, 1), theirs: decimal(locale, solo.theirs, 1), from: when[0], to: when[1] }),
      champions && t('strengths.said.champions', { on: names(champions.on), not: names(champions.notOn) }),
      alike && t('strengths.said.alike'),
      lately && t('strengths.said.lately', { n: LATELY.games, last: value(lately.last), before: value(lately.before) }),
    ].filter((each): each is string => typeof each === 'string')
  }
  const few = games < STATEMENT_RULE.games
  return (
    <section className="panel flush inWords" aria-labelledby={heading}>
      <header>
        <h2 id={heading}>{title}</h2>
        {mark}
      </header>
      {statements.length === 0 ? (
        <p className="note">{few ? t('strengths.said.few', { n: n(games), all: STATEMENT_RULE.games, role: words.role }) : t('strengths.said.none', { n: n(games) })}</p>
      ) : (
        <ul>
          {statements.map((each) => (
            <li key={each.about} className={each.kind}>
              <div>
                <p className="call">
                  <button type="button" onClick={() => onMeasure(each.measure)}>
                    {words.said(each)}
                  </button>
                  <span className="hint">{each.kind === 'neutral' ? t('strengths.said.neutral') : t(`strengths.verdict.${each.kind}`)}</span>
                </p>
                <p className="facts">{facts(each).join(' ')}</p>
              </div>
              {hasTips && (
                <p className="iw-tip">
                  <strong>{t('strengths.tip')}</strong> {words.tip(each)}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="foot">{t(hasTips && statements.length > 0 ? 'strengths.said.how' : 'strengths.said.how_noTips', { n: STATEMENT_RULE.games })}</p>
    </section>
  )
}
