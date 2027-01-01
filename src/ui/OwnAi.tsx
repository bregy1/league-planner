import { useId, useState, type FormEvent } from 'react'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { ADDRESSES, checkAddress, isOpenRouter, makerOf, MAKERS, type OwnAi, type OwnAiResult } from '../core/ownAi'
import { Choice } from './Choice'
import { useAnswer } from './useAnswer'

type Refused = Extract<OwnAiResult, { ok: false }>
/** Everything else that can go wrong is said as on the part "AI analysis". */
export const OWN_TEXTS = ['address', 'notHttps', 'noKey', 'noList', 'notStored', 'timeout'] as const
const isOwn = (reason: Refused['reason']): reason is (typeof OWN_TEXTS)[number] => OWN_TEXTS.some((each) => each === reason)

/** What is said stays on the page, so it is put into words when it is shown. spec: SET-025.S2 */
type Said = ((t: TFunction) => string) | null

/** The section "Own AI" of SCR-settings. spec: ASK-007 */
export function OwnAiSettings() {
  const { t } = useTranslation()
  const [version, setVersion] = useState(0)
  const stored = useAnswer(() => window.api.getOwnAi(), [version])
  const [isReplacing, setIsReplacing] = useState(false)
  const [said, setSaid] = useState<Said>(null)
  const [problem, setProblem] = useState<Said>(null)
  const reload = () => setVersion((now) => now + 1)

  function say(text: Said, failed: Said = null) {
    setSaid(() => text)
    setProblem(() => failed)
  }

  /** Ready or removed is only said when it is true. spec: ASK-007.S3, ASK-007.S5 */
  async function change(action: Promise<boolean>, done: Said, failed: Said) {
    if (await action.catch(() => false)) say(done)
    else say(null, failed)
    reload()
  }

  return (
    <section className="panel ownAi" aria-label={t('ownAi.title')}>
      <h2 tabIndex={-1} className="toView">
        {t('ownAi.title')}
      </h2>
      <p className="hint">{t('ownAi.what')}</p>
      {stored && (
        <Connected
          ai={stored}
          isReplacing={isReplacing}
          onModel={(model) => void change(window.api.chooseModel(model), (t) => t('ownAi.ready', { model }), (t) => t('ownAi.problem.notStored'))}
          onReplace={() => {
            say(null)
            setIsReplacing(true)
          }}
          onRemove={() => {
            setIsReplacing(false)
            void change(window.api.removeOwnAi(), (t) => t('ownAi.removed'), (t) => t('ownAi.notRemoved'))
          }}
        />
      )}
      {(stored === null || isReplacing) && (
        <AiForm
          start={stored?.address ?? ADDRESSES.claude}
          onSaved={(needsModel) => {
            setIsReplacing(false)
            say((t) => t(needsModel ? 'ownAi.saved.model' : 'ownAi.saved'))
            reload()
          }}
          onCancel={isReplacing ? () => setIsReplacing(false) : null}
        />
      )}
      <p role="status">{said?.(t)}</p>
      {problem && (
        <p className="error" role="alert">
          {problem(t)}
        </p>
      )}
    </section>
  )
}

interface ConnectedProps {
  ai: OwnAi
  isReplacing: boolean
  onModel(model: string): void
  onReplace(): void
  onRemove(): void
}

/** Of the key only its end. spec: ASK-007.S3 */
function Connected({ ai: { address, keyEnd, model, models }, isReplacing, onModel, onReplace, onRemove }: ConnectedProps) {
  const { t } = useTranslation()
  return (
    <>
      <div className="row">
        <b>{t(`ownAi.maker.${makerOf(address)}`)}</b>
        <code>{address}</code>
        <span>{keyEnd === null ? t('ownAi.key.none') : t('ownAi.key.ends', { end: keyEnd })}</span>
        {!isReplacing && (
          <button type="button" onClick={onReplace}>
            {t('settings.key.replace')}
          </button>
        )}
        <button type="button" onClick={onRemove}>
          {t('ownAi.remove')}
        </button>
      </div>
      <div className="row">
        <span>{t('ownAi.model')}</span>
        {models.length === 0 ? (
          <code>{model}</code>
        ) : (
          <Choice
            label={t('ownAi.model')}
            value={model ?? ''}
            options={[...(model === null ? [['', t('ownAi.model.choose')] as const] : []), ...models.map((each) => [each, each] as const)]}
            onChange={(next) => next !== '' && onModel(next)}
            opensFirst
          />
        )}
      </div>
    </>
  )
}

interface FormProps {
  /** A new key belongs to the address of the old one, until the player says otherwise. */
  start: string
  /** `needsModel`: one of the list is still to be chosen. */
  onSaved(needsModel: boolean): void
  onCancel: (() => void) | null
}

/** spec: ASK-007.S1, ASK-007.S2, ASK-007.S4 */
function AiForm({ start, onSaved, onCancel }: FormProps) {
  const { t } = useTranslation()
  const id = useId()
  const [address, setAddress] = useState(start)
  const [key, setKey] = useState('')
  const [model, setModel] = useState('')
  const [isChecking, setIsChecking] = useState(false)
  const [refused, setRefused] = useState<Refused | null>(null)
  const checked = checkAddress(address)
  const needsKey = !(checked.ok && checked.isHere)
  /** Its list may be open to everybody, so that a wrong key would not show. */
  const isUntested = checked.ok && makerOf(checked.address) === 'other' && !isOpenRouter(checked.address)
  /** The address has no list of models: the next click stores what was typed. */
  const isTyped = refused?.reason === 'noList'
  const isReady = address.trim() !== '' && (!needsKey || key.trim() !== '') && (!isTyped || model.trim() !== '')

  function enter(next: string) {
    setAddress(next)
    setRefused(null)
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (isChecking || !isReady) return
    setIsChecking(true)
    const result = await window.api.saveOwnAi({ address, key, model: isTyped ? model : null }).catch((): OwnAiResult => ({ ok: false, reason: 'unexpected' }))
    setIsChecking(false)
    if (result.ok) onSaved(!isTyped)
    else setRefused(result)
  }

  return (
    <form className="keyForm" onSubmit={submit}>
      <div className="choice" role="group" aria-label={t('ownAi.maker')}>
        {MAKERS.map((maker) => (
          <button key={maker} type="button" aria-pressed={makerOf(address) === maker} onClick={() => enter(ADDRESSES[maker])}>
            {t(`ownAi.maker.${maker}`)}
          </button>
        ))}
      </div>
      <label htmlFor={`${id}-address`}>{t('ownAi.address')}</label>
      <input id={`${id}-address`} type="text" spellCheck={false} autoComplete="off" maxLength={500} value={address} onChange={(event) => enter(event.target.value)} />
      <label htmlFor={`${id}-key`}>{t(needsKey ? 'ownAi.key' : 'ownAi.key.optional')}</label>
      <input id={`${id}-key`} type="password" autoComplete="off" maxLength={1_000} value={key} onChange={(event) => setKey(event.target.value)} aria-describedby={refused ? `${id}-hint ${id}-error` : `${id}-hint`} />
      <p className="hint" id={`${id}-hint`}>
        {t('ownAi.key.hint')}
        {isUntested && ` ${t('ownAi.key.open')}`}
      </p>
      {isTyped && (
        <>
          <label htmlFor={`${id}-model`}>{t('ownAi.model.typed')}</label>
          <input id={`${id}-model`} type="text" spellCheck={false} autoComplete="off" maxLength={200} value={model} onChange={(event) => setModel(event.target.value)} />
        </>
      )}
      {refused && (
        <p className="error" id={`${id}-error`} role="alert">
          {isOwn(refused.reason) ? t(`ownAi.problem.${refused.reason}`) : `${t(`ai.problem.${refused.reason}`)} ${t('ownAi.nothing')}`}
          {refused.said && ` ${t('ai.said', { said: refused.said })}`}
        </p>
      )}
      <div className="row">
        <button className="primary" type="submit" disabled={isChecking || !isReady}>
          {t(isChecking ? 'setup.key.checking' : isTyped ? 'ownAi.submit.anyway' : 'setup.key.submit')}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} disabled={isChecking}>
            {t('settings.key.cancel')}
          </button>
        )}
      </div>
    </form>
  )
}
