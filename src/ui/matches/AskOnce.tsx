import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

interface Props {
  /** On the button, and again on the one that does it. */
  text: string
  /** The same for screen readers, with what it is about. */
  label: string
  question: string
  disabled?: boolean
  onYes(): void
}

/** Asks once in the same place, and does it with the second click. spec: MATCH-005.S2, MATCH-002.S2 */
export function AskOnce({ text, label, question, disabled, onYes }: Props) {
  const { t } = useTranslation()
  const [asks, setAsks] = useState(false)
  const first = useRef<HTMLButtonElement>(null)
  const keep = useRef<HTMLButtonElement>(null)
  const byClick = useRef(false)
  useEffect(() => {
    if (byClick.current) (asks ? keep : first).current?.focus({ preventScroll: true })
  }, [asks])
  function turn(on: boolean) {
    byClick.current = true
    setAsks(on)
  }
  if (!asks) {
    return (
      <button ref={first} type="button" className="quiet" aria-label={label} disabled={disabled} onClick={() => turn(true)}>
        {text}
      </button>
    )
  }
  return (
    <span className="sure" role="group" aria-label={question} onKeyDown={({ key }) => key === 'Escape' && turn(false)}>
      <span>{question}</span>
      <button type="button" className="danger" onClick={onYes}>
        {text}
      </button>
      <button ref={keep} type="button" onClick={() => turn(false)}>
        {t('match.keep')}
      </button>
    </span>
  )
}
