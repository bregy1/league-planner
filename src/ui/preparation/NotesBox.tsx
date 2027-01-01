import { useId, useLayoutEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { movedTo, NOTES_LENGTH } from '../../core/preparation'
import { wholeNumber } from '../time'
import type { Notes } from './useNotes'

/** The free text about one enemy, and whether it is stored. spec: DRAFT-024 */
export function NotesBox({ name, team: { notes, status, type, store }, locale }: { name: string; team: Notes; locale: string }) {
  const { t } = useTranslation()
  const id = useId()
  const text = notes?.text ?? ''
  const isLong = text.length > 0.9 * NOTES_LENGTH
  const box = useRef<HTMLTextAreaElement>(null)
  /** Where the caret stood, and in which text. */
  const caret = useRef({ text, from: 0, to: 0 })
  const remember = () => {
    if (box.current) caret.current = { text: box.current.value, from: box.current.selectionStart, to: box.current.selectionEnd }
  }
  // Words of somebody else came in: whoever types goes on where they are. spec: TEAM-007.S10
  useLayoutEffect(() => {
    const { text: before, from, to } = caret.current
    if (!box.current || before === text || document.activeElement !== box.current) return
    box.current.setSelectionRange(movedTo(before, text, from), movedTo(before, text, to))
    caret.current = { text, from: box.current.selectionStart, to: box.current.selectionEnd }
  }, [text])
  return (
    <section className="notes" aria-labelledby={id}>
      <header>
        <h2 id={id}>{t('prep.notes', { name })}</h2>
        {/* spec: DRAFT-024.S2 */}
        <span role="status">{status === 'saving' ? t('prep.saving') : status === 'saved' && text !== '' ? t('prep.saved') : ''}</span>
      </header>
      <p id={`${id}-about`}>{t('prep.notes.about')}</p>
      <textarea
        ref={box}
        onSelect={remember}
        aria-labelledby={id}
        aria-describedby={`${id}-about ${id}-length`}
        value={text}
        rows={14}
        maxLength={NOTES_LENGTH}
        // Nothing can be typed before it is known what stands there.
        disabled={!notes}
        onChange={({ target }) => {
          remember()
          type({ text: target.value })
        }}
        onBlur={store}
      />
      {/* spec: DRAFT-024.S4 */}
      <small id={`${id}-length`}>{isLong && t('draft.note.length', { n: wholeNumber(locale, text.length), most: wholeNumber(locale, NOTES_LENGTH) })}</small>
      {/* spec: DRAFT-024.S3 */}
      {status === 'failed' && (
        <p className="error" role="alert">
          {t('prep.notSaved')}{' '}
          <button type="button" onClick={store}>
            {t('match.unsaved.again')}
          </button>
        </p>
      )}
    </section>
  )
}
