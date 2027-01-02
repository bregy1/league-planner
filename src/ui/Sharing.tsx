// The activation code: the form for it, and the box "Sharing" on SCR-settings. spec: TEAM-001, TEAM-003
import { useId, useState, type FormEvent } from 'react'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { FREE_STORAGE, NEARLY_FULL, type CodeProblem, type CodeResult, type Sharing, type SharingProgress } from '../core/sharing'
import { Dialog } from './Dialog'
import { SharingOwner } from './SharingOwner'
import { percent } from './matches/words'
import { date, dateTime, wholeNumber } from './time'

/** "Giving matches: 40 of 5,000" */
export const sharingProgress = (t: TFunction, { way, done, all }: SharingProgress, locale: string): string =>
  t(`sharing.${way}`, { n: wholeNumber(locale, done), all: wholeNumber(locale, all) })

interface FormProps {
  focus: boolean
  onSaved?(name: string): void
  onCancel?(): void
}

/** spec: TEAM-001.S1, TEAM-001.S2, TEAM-003.S6 */
export function CodeForm({ focus, onSaved, onCancel }: FormProps) {
  const { t } = useTranslation()
  const id = useId()
  const [input, setInput] = useState('')
  const [isChecking, setIsChecking] = useState(false)
  const [reason, setReason] = useState<CodeProblem>()
  /** The player of the code, while the accounts here are those of somebody else. */
  const [asked, setAsked] = useState<string | null>(null)

  async function enter(isMe = false) {
    if (isChecking || !input.trim()) return
    setIsChecking(true)
    setReason(undefined)
    const result = await window.api.enterCode(input, isMe).catch((): CodeResult => ({ ok: false, reason: 'unexpected' }))
    setIsChecking(false)
    if (result.ok) onSaved?.(result.name)
    else if (result.reason === 'notYou') setAsked(result.name)
    else setReason(result.reason)
  }

  return (
    <form
      className="keyForm"
      onSubmit={(event: FormEvent) => {
        event.preventDefault()
        void enter()
      }}
    >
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
      {asked !== null && (
        <Dialog title={t('sharing.you', { name: asked })} onClose={() => setAsked(null)}>
          {(end) => (
            <>
              <p>{t('sharing.you.text', { name: asked })}</p>
              <div className="row">
                <button type="button" onClick={end}>
                  {t('sharing.you.no')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    end()
                    void enter(true)
                  }}
                >
                  {t('sharing.you.yes')}
                </button>
              </div>
            </>
          )}
        </Dialog>
      )}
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
            {sharing.checking ? <span>{sharing.progress ? sharingProgress(t, sharing.progress, locale) : t('sharing.checking')}</span> : sharing.lastAt !== null && <span>{t('sharing.last', { at: dateTime(locale, sharing.lastAt) })}</span>}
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
          {/* spec: TEAM-009.S1 */}
          {sharing.storage !== null && (
            <p className={sharing.storage >= FREE_STORAGE * NEARLY_FULL ? 'error' : 'hint'}>
              {t('sharing.storage', { share: percent(t, locale, sharing.storage / FREE_STORAGE) })}
              {sharing.storage >= FREE_STORAGE * NEARLY_FULL && ` ${t('sharing.storage.room')}`}
            </p>
          )}
          {/* spec: TEAM-001.S8 */}
          {sharing.isBehind && !sharing.problem && <p className="error">{t('sharing.behind')}</p>}
          {/* spec: TEAM-001.S5, TEAM-001.S6, TEAM-009.S2 */}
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
      {/* The line above says it as well, once it is there. */}
      <p role="status" className={sharing && said?.text === 'sharing.connected' ? 'unseen' : undefined}>{said && !sharing?.problem && t(said.text, said.text === 'sharing.connected' ? { name: said.name } : {})}</p>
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
      <SharingOwner locale={locale} sharing={sharing} />
    </section>
  )
}
