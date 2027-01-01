// The activation code: the form for it, and the box "Sharing" on SCR-settings. spec: TEAM-001, TEAM-003
import { useId, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { CodeProblem, CodeResult, Sharing } from '../core/sharing'
import { SharingOwner } from './SharingOwner'
import { date, dateTime } from './time'

interface FormProps {
  focus: boolean
  onSaved?(name: string): void
  onCancel?(): void
}

/** spec: TEAM-001.S1, TEAM-001.S2 */
export function CodeForm({ focus, onSaved, onCancel }: FormProps) {
  const { t } = useTranslation()
  const id = useId()
  const [input, setInput] = useState('')
  const [isChecking, setIsChecking] = useState(false)
  const [reason, setReason] = useState<CodeProblem>()

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (isChecking || !input.trim()) return
    setIsChecking(true)
    setReason(undefined)
    const result = await window.api.enterCode(input).catch((): CodeResult => ({ ok: false, reason: 'unexpected' }))
    setIsChecking(false)
    if (result.ok) onSaved?.(result.name)
    else setReason(result.reason)
  }

  return (
    <form className="keyForm" onSubmit={submit}>
      <label htmlFor={id}>{t('sharing.code')}</label>
      <div className="row">
        <input
          id={id}
          type="password"
          autoComplete="off"
          autoFocus={focus}
          maxLength={4_000}
          value={input}
          onChange={(event) => setInput(event.target.value)}
          aria-invalid={reason === 'notACode' || reason === 'incomplete' || reason === 'refused'}
          aria-describedby={`${id}-hint ${id}-error`}
        />
        <button className="primary" type="submit" disabled={isChecking || !input.trim()}>
          {t(isChecking ? 'setup.key.checking' : 'setup.key.submit')}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} disabled={isChecking}>
            {t('settings.key.cancel')}
          </button>
        )}
      </div>
      <p className="hint" id={`${id}-hint`}>
        {t('sharing.code.hint')}
      </p>
      <p className="error" id={`${id}-error`} role="alert">
        {reason && `${t(`sharing.refused.${reason}`)} ${t('sharing.nothing')}`}
      </p>
    </form>
  )
}

/** What is said stays on the page, so only its key is kept. spec: SET-025.S2 */
type Said = { text: 'sharing.connected'; name: string } | { text: 'sharing.removed' } | null

/** The box "Sharing". */
export function SharingSettings({ sharing, locale }: { sharing: Sharing | null; locale: string }) {
  const { t } = useTranslation()
  const [isReplacing, setIsReplacing] = useState(false)
  const [said, setSaid] = useState<Said>(null)
  const [isStuck, setIsStuck] = useState(false)

  async function remove() {
    setIsReplacing(false)
    const removed = await window.api.removeCode().catch(() => false)
    setIsStuck(!removed)
    setSaid(removed ? { text: 'sharing.removed' } : null)
  }
  function saved(name: string) {
    setIsReplacing(false)
    setIsStuck(false)
    setSaid({ text: 'sharing.connected', name })
  }

  return (
    <section className="panel sharing" aria-label={t('sharing.title')}>
      <h2 tabIndex={-1} className="toView">
        {t('sharing.title')}
      </h2>
      <p className="hint">{t('sharing.what')}</p>
      {sharing && (
        <>
          <div className="row">
            <span>{t('sharing.as')}</span>
            <b>{sharing.name}</b>
            <code>{t('settings.key.ends', { end: sharing.end })}</code>
            <span>{t('sharing.since', { date: date(locale, sharing.since) })}</span>
            {sharing.checking ? <span>{t('sharing.checking')}</span> : sharing.lastAt !== null && <span>{t('sharing.last', { at: dateTime(locale, sharing.lastAt) })}</span>}
            {!isReplacing && (
              <button
                type="button"
                onClick={() => {
                  setSaid(null)
                  setIsReplacing(true)
                }}
              >
                {t('settings.key.replace')}
              </button>
            )}
            <button type="button" onClick={() => void remove()}>
              {t('ownAi.remove')}
            </button>
          </div>
          {/* spec: TEAM-001.S5, TEAM-001.S6 */}
          {sharing.problem && (
            <div className="row" role="alert">
              <p className="error">{t(`sharing.problem.${sharing.problem}`)}</p>
              <button type="button" disabled={sharing.checking} onClick={() => void window.api.checkCode()}>
                {t('sharing.again')}
              </button>
            </div>
          )}
        </>
      )}
      {(sharing === null || isReplacing) && <CodeForm focus={isReplacing} onSaved={saved} onCancel={isReplacing ? () => setIsReplacing(false) : undefined} />}
      <p role="status">{said && !sharing?.problem && t(said.text, said.text === 'sharing.connected' ? { name: said.name } : {})}</p>
      {isStuck && (
        <p className="error" role="alert">
          {t('sharing.notRemoved')}
        </p>
      )}
      {/* spec: TEAM-003.S5 */}
      <ul className="hint">
        <li>{t('sharing.all')}</li>
        <li>{t('sharing.never')}</li>
      </ul>
      <SharingOwner locale={locale} hasCode={sharing !== null} />
    </section>
  )
}
