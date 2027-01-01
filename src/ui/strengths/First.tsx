import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Role } from '../../core/match'
import { LATELY, STRENGTH_RULE, STRENGTHS, type StrengthMeasure, type StrengthRow, type StrengthsPage } from '../../core/strengths'
import { count, decimal, wholeNumber } from '../time'
import { agrees, type Words } from './words'

interface Props {
  page: Extract<StrengthsPage, { kind: 'numbers' }>
  words: Words
  mark: ReactNode
  locale: string
  /** Shows a measure in the table below. */
  onMeasure(measure: StrengthMeasure): void
  /** All stored games in this role. */
  onAll(): void
  onRole(role: Role): void
}

/** The answer to "what should I improve", in one look. spec: STAT-041 */
export function First({ page, words, mark, locale, onMeasure, onAll, onRole }: Props) {
  const { t } = useTranslation()
  const { work, measures, games, waiting } = page
  const rowOf = (measure: StrengthMeasure) => measures.find((row) => row.measure === measure)!
  const box = (title: string, body: ReactNode, next: ReactNode = null) => (
    <section className="workFirst" aria-label={title}>
      <header>
        <h2>{title}</h2>
        {mark}
      </header>
      <div className="firstRow">
        {body}
        {next}
      </div>
    </section>
  )

  if (work.kind === 'few') {
    // spec: STAT-040.S10 — too few only for now.
    const title = waiting > 0 ? t('strengths.first.waiting') : t('strengths.first.few')
    return box(
      title,
      <div className="largest calm">
        <p className="bigNumber">
          {wholeNumber(locale, work.missing)}
          <small>{t('strengths.missing', { count: work.missing })}</small>
        </p>
        <div>
          <p className="call">{t('strengths.few.call', { n: wholeNumber(locale, games), all: STRENGTH_RULE.games, role: words.role })}</p>
          <progress max={STRENGTH_RULE.games} value={games} aria-label={title} />
          {/* Only of games that were gone through it is known how many count. */}
          {waiting === 0 && (work.all !== null || work.role) && (
            <p className="ways">
              {work.all !== null && (
                <button type="button" onClick={onAll}>
                  {t('strengths.few.all', { n: wholeNumber(locale, work.all) })}
                </button>
              )}
              {work.role && (
                <button type="button" onClick={() => onRole(work.role!.role)}>
                  {t('strengths.few.role', { role: t(`role.${work.role.role}`), ...count(locale, work.role.games) })}
                </button>
              )}
            </p>
          )}
        </div>
      </div>,
    )
  }

  const numbers = ({ measure, mine, theirs, against }: StrengthRow) => (
    <span>
      {words.you} <b>{words.value(measure, mine)}</b>, {against === 'usual' ? t('strengths.usual') : words.theirs} <b>{words.value(measure, theirs)}</b>
    </span>
  )
  if (work.kind === 'none') {
    const lowest = work.lowest && rowOf(work.lowest)
    const level = measures.every(({ verdict }) => verdict === 'even')
    return box(
      t('strengths.first.none'),
      <div className="largest calm">
        <div>
          <p className="call">
            {t('strengths.first.holds', { n: wholeNumber(locale, games) })} {level && words.level}
          </p>
          {lowest && (
            <p className="facts">
              <span>
                {t('strengths.first.lowest', { name: words.name(lowest.measure) })} {agrees(lowest) && <b>{words.value(lowest.measure, natural(lowest), true)}</b>}
              </span>
              {numbers(lowest)}
              <span>{t('strengths.first.luck')}</span>
            </p>
          )}
        </div>
      </div>,
    )
  }

  const facts = (row: StrengthRow, large: boolean) => (
    <p className="facts">
      {!words.saysBoth(row.measure) && numbers(row)}
      <span>
        {t('strengths.worth')} <b className="bad">{decimal(locale, row.worth!, 1, true)}</b> {t('strengths.points')}
      </span>
      {large && <span>{t('stat.games', count(locale, row.games))}</span>}
      {row.change && (
        <span>
          {t('strengths.last', { n: LATELY.games })} <b>{words.value(row.measure, turned(row, row.change.last), true)}</b>, {t('strengths.before')}{' '}
          <b>{words.value(row.measure, turned(row, row.change.before), true)}</b>: <em className={{ better: 'good', worse: 'bad', none: '' }[row.change.word]}>{t(`strengths.change.${row.change.word}`)}</em>
        </span>
      )}
    </p>
  )
  const call = (row: StrengthRow) => (
    <p className="call">
      <button type="button" onClick={() => onMeasure(row.measure)}>
        {words.call(row)}
      </button>
    </p>
  )
  const [first, ...rest] = work.measures.map(rowOf)
  return box(
    t('strengths.first'),
    <div className="largest">
      <p className="bigNumber bad">
        {agrees(first!) ? words.value(first!.measure, natural(first!), true) : decimal(locale, first!.worth!, 1, true)}
        <small>{agrees(first!) ? words.name(first!.measure) : t('strengths.points')}</small>
      </p>
      <div>
        {call(first!)}
        {facts(first!, true)}
      </div>
    </div>,
    rest.length > 0 && (
      <ul className="next">
        {rest.map((row) => (
          <li key={row.measure}>
            {call(row)}
            {facts(row, false)}
          </li>
        ))}
      </ul>
    ),
  )
}

/** As the player counts it: one death too many is +1 here, while in the table ahead is always plus. */
const turned = ({ measure }: StrengthRow, gap: number) => (STRENGTHS[measure].lower ? 0 - gap : gap)
const natural = (row: StrengthRow) => turned(row, row.gap ?? 0)
