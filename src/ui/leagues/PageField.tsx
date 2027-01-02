import { useTranslation } from 'react-i18next'
import { readCopied, type ReadPages } from '../../core/leaguePage'

interface Props {
  id?: string
  label: string
  placeholder: string
  disabled?: boolean
  describedBy?: string
  /** What was found. The rest of the page is forgotten here. Null: something was typed. */
  onRead(pages: ReadPages | null): void
}

/** Takes the copied page of a league, and is empty again at once. Only what was read from it leaves this field. spec: IMP-006 */
export function PageField({ id, label, placeholder, disabled, describedBy, onRead }: Props) {
  return (
    <input
      id={id}
      className="mine pageField"
      aria-label={label}
      aria-describedby={describedBy}
      autoComplete="off"
      spellCheck={false}
      placeholder={placeholder}
      disabled={disabled}
      value=""
      onChange={() => onRead(null)}
      onPaste={(event) => {
        event.preventDefault()
        onRead(readCopied(event.clipboardData.getData('text/html'), event.clipboardData.getData('text')))
      }}
    />
  )
}

/** How to copy a page, in two steps. spec: IMP-007.S1 */
export function HowToCopy({ page }: { page: 'match' | 'team' }) {
  const { t } = useTranslation()
  return (
    <>
      {t(`league.wrong.${page}`)}
      <br />
      {t(`league.how.${page}`)}
      <br />
      {t('league.how.paste')}
    </>
  )
}
