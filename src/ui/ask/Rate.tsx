import { createContext, useContext, useEffect, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FEEDBACK_LIMITS, type Feedback, type Rated, type Rating } from '../../core/feedback'

/** There is an activation code, so the ratings go to the others as well. */
export const SharesRatings = createContext(false)

const THUMB = 'M6.2 9.2 9.6 2.4c1.5 0 2.3 1 2 2.4L11 7.6h4.6c1.2 0 1.9 1 1.6 2.1l-1.4 5.2c-.3 1-1 1.6-2 1.6H6.2zM2.2 9.2h2.4v7.3H2.2z'

/** Whether an answer of an AI was good, and what was missing when it was not. spec: ASK-016 */
export function Rate({ id, feedback }: { id: string; feedback: Feedback | null }) {
  const { t, i18n } = useTranslation()
  const isShared = useContext(SharesRatings)
  const [now, setNow] = useState(feedback)
  const [isWriting, setWriting] = useState(false)
  const [isGone, setGone] = useState(false)
  useEffect(() => setNow(feedback), [feedback?.rating, feedback?.missing, feedback?.wanted])

  async function rate(next: Rated) {
    const before = now
    setNow(next.rating && { ...next, rating: next.rating })
    const isKept = await window.api.rateAnswer(id, next, i18n.language === 'de').catch(() => false)
    setGone(!isKept)
    if (!isKept) setNow(before)
  }
  function choose(rating: Rating) {
    const isBack = now?.rating === rating
    setWriting(rating === 'bad' && !isBack)
    void rate({ rating: isBack ? null : rating, missing: '', wanted: '' })
  }

  const isBad = now?.rating === 'bad'
  const hasWords = isBad && (now.missing !== '' || now.wanted !== '')
  return (
    <div className="ask-rate">
      <div className="ask-row" role="group" aria-label={t('rate.title')}>
        {(['good', 'bad'] as const).map((rating) => (
          <button key={rating} type="button" data-rating={rating} aria-pressed={now?.rating === rating} onClick={() => choose(rating)}>
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d={THUMB} />
            </svg>
            {t(`rate.${rating}`)}
          </button>
        ))}
        {isBad && !isWriting && (
          <button type="button" className="textLink" onClick={() => setWriting(true)}>
            {t(hasWords ? 'rate.change' : 'rate.say')}
          </button>
        )}
        {isGone && <span role="alert">{t('rate.gone')}</span>}
      </div>
      {isBad && isWriting && (
        <Lacks
          {...now}
          isShared={isShared}
          onClose={() => setWriting(false)}
          onSave={(words) => {
            setWriting(false)
            void rate({ rating: 'bad', ...words })
          }}
        />
      )}
      {hasWords && !isWriting && (
        <dl>
          {(['missing', 'wanted'] as const).map(
            (key) =>
              now[key] && (
                <div key={key}>
                  <dt>{t(`rate.${key}`)}</dt>
                  <dd>{now[key]}</dd>
                </div>
              ),
          )}
        </dl>
      )}
    </div>
  )
}

/** spec: ASK-016.S2, ASK-016.S6 */
function Lacks({ missing, wanted, isShared, onSave, onClose }: Pick<Feedback, 'missing' | 'wanted'> & { isShared: boolean; onSave(words: Pick<Feedback, 'missing' | 'wanted'>): void; onClose(): void }) {
  const { t } = useTranslation()
  const id = useId()
  const [words, setWords] = useState({ missing, wanted })
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        onSave(words)
      }}
    >
      {(['missing', 'wanted'] as const).map((key, i) => (
        <div key={key}>
          <label htmlFor={id + key}>{t(`rate.${key}`)}</label>
          <textarea id={id + key} rows={2} autoFocus={i === 0} maxLength={FEEDBACK_LIMITS.text} placeholder={t(`rate.${key}.such`)} value={words[key]} onChange={({ target }) => setWords({ ...words, [key]: target.value })} />
        </div>
      ))}
      <div className="ask-row">
        <button type="submit" className="primary">
          {t('rate.save')}
        </button>
        <button type="button" onClick={onClose}>
          {t('rate.later')}
        </button>
        <small>{t(isShared ? 'rate.shared' : 'rate.here')}</small>
      </div>
    </form>
  )
}
