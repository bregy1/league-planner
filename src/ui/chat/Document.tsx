import { useTranslation } from 'react-i18next'
import { wholeNumber } from '../time'

interface Props {
  name: string
  text: string
  /** Without these it begins closed and keeps it for itself. */
  open?: boolean
  onOpen?(open: boolean): void
  locale: string
}

/** What stands before the first question, in full. spec: ASK-010.S6 */
export function Document({ name, text, open, onOpen, locale }: Props) {
  const { t } = useTranslation()
  return (
    <details className="chat-doc" open={open} onToggle={({ currentTarget }) => onOpen?.(currentTarget.open)}>
      <summary>
        <span>{name}</span>
        <small>{t('chat.doc.never')}</small>
        <span className="mono">{t('chat.doc.length', { n: wholeNumber(locale, text.length) })}</span>
      </summary>
      <pre tabIndex={0} aria-label={t('chat.doc.text')}>
        {text}
      </pre>
    </details>
  )
}
