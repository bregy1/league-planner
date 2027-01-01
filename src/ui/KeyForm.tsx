import { useId, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { KeyResult } from '../core/types'

type Reason = Extract<KeyResult, { ok: false }>['reason']

interface Props {
  /** Whether the field takes the focus as soon as it appears. */
  focus?: boolean
  onSaved?(): void
  onCancel?(): void
  /** "Why a key?", which leads to the tutorial and back. spec: SET-032.S6 */
  onWhy?(): void
}

/** spec: SET-002 */
export function KeyForm({ focus = true, onSaved, onCancel, onWhy }: Props) {
  const { t } = useTranslation()
  const id = useId()
  const [input, setInput] = useState('')
  const [checking, setChecking] = useState(false)
  const [reason, setReason] = useState<Reason>()

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (checking || !input.trim()) return
    setChecking(true)
    setReason(undefined)
    const result = await window.api.submitKey(input).catch((): KeyResult => ({ ok: false, reason: 'notStored' }))
    setChecking(false)
    if (result.ok) onSaved?.()
    else setReason(result.reason)
  }

  return (
    <form className="keyForm" onSubmit={submit}>
      <label htmlFor={id}>{t('setup.key.label')}</label>
      <div className="row">
        <input
          id={id}
          type="password"
          autoComplete="off"
          autoFocus={focus}
          value={input}
          onChange={(event) => setInput(event.target.value)}
          aria-invalid={reason === 'rejected'}
          aria-describedby={`${id}-hint ${id}-error`}
        />
        <button className="primary" type="submit" disabled={checking || !input.trim()}>
          {t(checking ? 'setup.key.checking' : 'setup.key.submit')}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} disabled={checking}>
            {t('settings.key.cancel')}
          </button>
        )}
      </div>
      <p className="hint" id={`${id}-hint`}>
        {t('setup.key.privacy')}
      </p>
      {onWhy && (
        <button type="button" className="textLink" onClick={onWhy}>
          {t('docs.why')}
        </button>
      )}
      <p className="error" id={`${id}-error`} role="alert">
        {reason && t(`setup.key.${reason}`)}
      </p>
    </form>
  )
}
