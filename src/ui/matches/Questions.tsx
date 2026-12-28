import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { DraftAdvice } from '../../core/advice'
import { QUESTIONS, type Question } from '../../core/draft'
import { NOTE_LENGTH, type DraftPage, type Fixture } from '../../core/fixture'
import type { TeamProps } from '../teams'
import { wholeNumber } from '../time'
import { Answer } from './Answers'
import { foesOf, foeToCounter, pickedBy, type ChosenFoe } from './asked'
import { shortAnswer, subjectOf, titleOf, type Subject } from './short'

interface Props extends Pick<TeamProps, 'view' | 'onView'> {
  advice: DraftAdvice
  page: DraftPage
  fixture: Fixture
  number: number
  onNote(ask: Question, note: string): void
  attempt: string
  locale: string
}

/** The questions of a draft in order, each with its short answer. spec: DRAFT-001, DRAFT-017 */
export function Questions({ advice, page: { comparison, own }, fixture, number, view, onView, onNote, attempt, locale }: Props) {
  const { t } = useTranslation()
  const id = useId()
  const [chosen, setChosen] = useState<ChosenFoe | null>(null)
  const [foes, setFoes] = useState<Subject['foes']>({})
  const choice = useMemo(() => foesOf(advice), [advice])
  const foe = foeToCounter(choice, chosen)
  const { pair } = view
  const subject = useMemo(() => comparison && subjectOf(comparison, advice, fixture, number, { pair, foes, foe }), [comparison, advice, fixture, number, pair, foes, foe])
  const { notes } = fixture.games.find((game) => game.number === number)!
  const missing = own ? 'noTeam' : 'noOwn'
  return (
    <section className="questions" aria-labelledby={id}>
      <h2 id={id}>{t('draft.questions')}</h2>
      <ol>
        {QUESTIONS.map((ask, i) => {
          const { title, about } = titleOf(t, ask, pair, subject && foe)
          const note = notes[ask]?.trim() ?? ''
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
                <span className="shortly">{subject ? shortAnswer(t, locale, ask, subject) : t(`draft.missing.${missing}`)}</span>
                <span className="turn" aria-hidden="true">
                  {open ? '▾' : '▸'}
                </span>
              </button>
              {open && (
                <div id={`${id}-${ask}`} className="body" role="group" aria-label={t('draft.answer', { question: title })}>
                  {subject ? (
                    <Answer
                      {...{ ask, subject, choice, attempt, locale }}
                      fearless={fixture.fearless}
                      onPair={(pair) => onView({ ...view, pair })}
                      onFoes={(role, champion) => setFoes({ ...foes, [role]: champion })}
                      onFoe={(key) => setChosen({ key, picked: pickedBy(choice) })}
                    />
                  ) : (
                    <p>{t(`draft.missing.${missing}.text`)}</p>
                  )}
                  <Note stored={notes[ask] ?? ''} onStore={(note) => onNote(ask, note)} locale={locale} />
                </div>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}

/** Stores by itself, this long after the last letter. */
const PAUSE = 600

/** Stored when typing pauses, and when the field or the app is left in any way. spec: DRAFT-017 */
function Note({ stored, onStore, locale }: { stored: string; onStore(note: string): void; locale: string }) {
  const { t } = useTranslation()
  const id = useId()
  // From here on only typing changes the text, never an answer of the app.
  const [text, setText] = useState(stored)
  /** What is typed and not yet handed over. */
  const open = useRef<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  function store() {
    clearTimeout(timer.current)
    if (open.current === null) return
    const note = open.current.trim()
    open.current = null
    onStore(note)
  }
  useEffect(() => {
    const hidden = () => document.hidden && store()
    addEventListener('pagehide', store)
    document.addEventListener('visibilitychange', hidden)
    return () => {
      removeEventListener('pagehide', store)
      document.removeEventListener('visibilitychange', hidden)
      store()
    }
  }, [])
  return (
    <div className="decided">
      <label htmlFor={id}>{t('draft.note')}</label>
      <input
        id={id}
        value={text}
        maxLength={NOTE_LENGTH}
        autoComplete="off"
        placeholder={t('draft.note.example')}
        aria-describedby={`${id}-length`}
        onChange={({ target }) => {
          setText(target.value)
          open.current = target.value
          clearTimeout(timer.current)
          timer.current = setTimeout(store, PAUSE)
        }}
        onBlur={store}
      />
      <small id={`${id}-length`}>{text.length >= 0.9 * NOTE_LENGTH && t('draft.note.length', { n: wholeNumber(locale, text.length), most: wholeNumber(locale, NOTE_LENGTH) })}</small>
    </div>
  )
}
