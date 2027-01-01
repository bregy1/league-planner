import { useId, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { QUESTIONS, type Question } from '../../core/draft'
import { ANSWER_LENGTH, type PreparationNotes, type PreparationPage } from '../../core/preparation'
import type { TeamProps } from '../teams'
import { wholeNumber } from '../time'
import { Answer } from './Answers'
import { foesOf, foeToCounter } from './asked'
import { shortAnswer, titleOf, type Subject } from './short'

interface Props extends Pick<TeamProps, 'view' | 'onView'> {
  page: PreparationPage
  /** What the team wrote, by question. */
  answers: PreparationNotes['answers']
  onAnswer(ask: Question, answer: string): void
  /** The field of an answer is left. */
  onLeave(): void
  attempt: string
  locale: string
}

/** The questions of a draft in order, each with its short answer. spec: DRAFT-001, DRAFT-017 */
export function Questions({ page: { advice, comparison }, answers, view, onView, onAnswer, onLeave, attempt, locale }: Props) {
  const { t } = useTranslation()
  const id = useId()
  const [chosen, setChosen] = useState<string | null>(null)
  const [foes, setFoes] = useState<Subject['foes']>({})
  const choice = useMemo(() => foesOf(advice), [advice])
  const foe = foeToCounter(choice, chosen)
  const { pair } = view
  const subject = useMemo((): Subject => ({ page: comparison, advice, pair, foes, foe }), [comparison, advice, pair, foes, foe])
  return (
    <section className="questions" aria-labelledby={id}>
      <h2 id={id}>{t('draft.questions')}</h2>
      <ol>
        {QUESTIONS.map((ask, i) => {
          const { title, about } = titleOf(t, ask, pair, foe)
          const note = answers[ask]?.trim() ?? ''
          const open = view.ask === ask
          return (
            <li key={ask}>
              <button type="button" className="question" data-ask={ask} aria-expanded={open} aria-controls={open ? `${id}-${ask}` : undefined} onClick={() => onView({ ...view, ask: open ? null : ask })}>
                <span className="mark" data-done={note ? '' : undefined}>
                  <span aria-hidden="true">{note ? '✓' : '?'}</span>
                  <span className="said">{t(note ? 'draft.answered' : 'draft.open')}</span>
                </span>
                <span className="asked">
                  <b>
                    {wholeNumber(locale, i + 1)}. {title}
                  </b>
                  <small>{note ? <span className="mine">{note}</span> : about}</small>
                </span>
                <span className="shortly">{shortAnswer(t, locale, ask, subject)}</span>
                <span className="turn" aria-hidden="true">
                  {open ? '▾' : '▸'}
                </span>
              </button>
              {open && (
                <div id={`${id}-${ask}`} className="body" role="group" aria-label={t('draft.answer', { question: title })}>
                  <Answer
                    {...{ ask, subject, choice, attempt, locale }}
                    onPair={(pair) => onView({ ...view, pair })}
                    onFoes={(role, champion) => setFoes({ ...foes, [role]: champion })}
                    onFoe={setChosen}
                  />
                  <Decided text={answers[ask] ?? ''} onType={(answer) => onAnswer(ask, answer)} onLeave={onLeave} locale={locale} />
                </div>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}

/** What the team decided. It is stored as the notes are. spec: DRAFT-017 */
function Decided({ text, onType, onLeave, locale }: { text: string; onType(answer: string): void; onLeave(): void; locale: string }) {
  const { t } = useTranslation()
  const id = useId()
  return (
    <div className="decided">
      <label htmlFor={id}>{t('draft.note')}</label>
      <input
        id={id}
        value={text}
        maxLength={ANSWER_LENGTH}
        autoComplete="off"
        placeholder={t('draft.note.example')}
        aria-describedby={`${id}-length`}
        onChange={({ target }) => onType(target.value)}
        onBlur={onLeave}
      />
      <small id={`${id}-length`}>{text.length >= 0.9 * ANSWER_LENGTH && t('draft.note.length', { n: wholeNumber(locale, text.length), most: wholeNumber(locale, ANSWER_LENGTH) })}</small>
    </div>
  )
}
