import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AskSide } from '../../core/ask'
import { wholeNumber } from '../time'

/** So long the document says that it is new. */
const NEW = 3_000
/** Of a closed document. */
const FIRST_LINES = 7

/** True for a moment after a text took the place of another one. The first one is not new. */
function useIsNew(text: string): boolean {
  const [isNew, setIsNew] = useState(false)
  const before = useRef(text)
  useEffect(() => {
    if (before.current === text) return
    before.current = text
    setIsNew(true)
    const timer = setTimeout(() => setIsNew(false), NEW)
    return () => clearTimeout(timer)
  }, [text])
  return isNew
}

interface Props {
  text: string
  /** Stored games of the five of each team in their roles. */
  games: Record<AskSide, number>
  /** What was done with it, and what comes next. */
  said: string
  open: boolean
  onOpen(open: boolean): void
  locale: string
}

/** The prompt as a document, so that everybody sees that it is there. spec: ASK-006 */
export function PromptDocument({ text, games, said, open, onOpen, locale }: Props) {
  const { t } = useTranslation()
  const isNew = useIsNew(text)
  return (
    <div className="ask-doc" data-open={open} data-done={said !== ''}>
      <div className="ask-row">
        <svg viewBox="0 0 24 30" aria-hidden="true">
          <path d="M3 1.5h12l6 6v21H3z" />
          <path d="M15 1.5v6h6M7 13h10M7 17.5h10M7 22h6" />
        </svg>
        <div>
          <b>{t('ask.doc.ready')}</b>
          <span className="ask-new" role="status">
            {isNew && t('ask.doc.new')}
          </span>
          <small>{t('ask.doc.about', { n: wholeNumber(locale, text.length), us: wholeNumber(locale, games.us), them: wholeNumber(locale, games.them) })}</small>
        </div>
        <button type="button" className="end" aria-expanded={open} onClick={() => onOpen(!open)}>
          {t(open ? 'ask.hide' : 'ask.show')}
        </button>
      </div>
      <pre tabIndex={open ? 0 : undefined} aria-label={t('ask.text')}>
        {open ? text : text.split('\n', FIRST_LINES).join('\n')}
      </pre>
      <p className="ask-done" role="status">
        {said}
      </p>
    </div>
  )
}
