// The part "Developer" of SCR-settings: what was said about the AI, and how it is told to answer. spec: SET-035
import { useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { recordsOf, type DeveloperPage, type PromptState, type PublishProblem } from '../core/feedback'
import { PROMPT_LENGTH, type PromptKind, type PromptVersion } from '../core/prompts'
import { Choice } from './Choice'
import { Dialog } from './Dialog'
import { Scroll } from './Scroll'
import { count, date, wholeNumber } from './time'
import { useAnswer } from './useAnswer'

/** So many ratings in words before "Show all". */
const FIRST = 8

export function Developer({ changes, locale }: { changes: unknown[]; locale: string }) {
  const { t } = useTranslation()
  const [isOpen, setOpen] = useState(false)
  return (
    <details className="panel dev" onToggle={({ currentTarget }) => setOpen(currentTarget.open)}>
      <summary>
        <h2>{t('dev.title')}</h2>
        <small>{t('dev.what')}</small>
      </summary>
      {isOpen && <Parts changes={changes} locale={locale} />}
    </details>
  )
}

function Parts({ changes, locale }: { changes: unknown[]; locale: string }) {
  const { t } = useTranslation()
  const [version, setVersion] = useState(0)
  const page = useAnswer(() => window.api.getDeveloper(), [version, ...changes])
  if (!page) return null
  return (
    <>
      {/* spec: SET-035.S6, SET-035.S7 */}
      {page.sharing === 'behind' && (
        <p className="error" role="note">
          {t('dev.behind')}
        </p>
      )}
      {page.sharing === 'off' && <p className="hint">{t('dev.alone')}</p>}
      {page.sharing === 'on' && page.waiting > 0 && <p className="hint">{t('dev.waiting', count(locale, page.waiting))}</p>}
      <Ratings page={page} locale={locale} />
      <Prompts prompts={page.prompts} locale={locale} onChanged={() => setVersion((now) => now + 1)} />
    </>
  )
}

/** spec: SET-035.S2, SET-035.S3 */
function Ratings({ page: { entries }, locale }: { page: DeveloperPage; locale: string }) {
  const { t } = useTranslation()
  const [isAll, setAll] = useState(false)
  const [said, say] = useState<'dev.saved' | 'dev.notSaved' | 'dev.copied' | null>(null)
  const records = recordsOf(entries)
  const bad = entries.filter(({ rating }) => rating === 'bad')
  const named = (version: PromptVersion) => (version === 'draft' || version === 'old' ? t(`dev.version.${version}`) : t('dev.version', { n: version }))

  async function save() {
    say(null)
    const result = await window.api.saveFeedback().catch(() => 'failed' as const)
    say(result && (result === 'saved' ? 'dev.saved' : 'dev.notSaved'))
  }
  return (
    <section aria-label={t('dev.ratings')}>
      <h3>{t('dev.ratings')}</h3>
      {entries.length === 0 ? (
        <p>{t('dev.none')}</p>
      ) : (
        <Scroll rows={records.length} label={t('dev.ratings')}>
          <table>
            <thead>
              <tr>
                <th>{t('dev.about')}</th>
                <th>{t('dev.prompt')}</th>
                <th className="number">{t('rate.good')}</th>
                <th className="number">{t('rate.bad')}</th>
              </tr>
            </thead>
            <tbody>
              {records.map(({ kind, version, good, bad: notGood }) => (
                <tr key={`${kind} ${version}`}>
                  <th scope="row">{t(`dev.kind.${kind}`)}</th>
                  <td>{named(version)}</td>
                  <td className="number">{wholeNumber(locale, good)}</td>
                  <td className="number">{wholeNumber(locale, notGood)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Scroll>
      )}
      <div className="row">
        <button type="button" onClick={() => void save()}>
          {t('dev.save')}
        </button>
        <button type="button" onClick={() => void window.api.copyFeedback().then(() => say('dev.copied'))}>
          {t('dev.copy')}
        </button>
        <span role="status">{said && t(said)}</span>
      </div>
      {bad.length > 0 && (
        <>
          <h3>{t('dev.bad', { n: wholeNumber(locale, bad.length) })}</h3>
          <ul>
            {(isAll ? bad : bad.slice(0, FIRST)).map(({ id, kind, version, at, by, model, missing, wanted, lookUps }) => (
              <li key={id}>
                <div>
                  <b>{t(`dev.kind.${kind}`)}</b>
                  <span>{named(version)}</span>
                  <span>{date(locale, at)}</span>
                  <span>{by ?? t('dev.mine')}</span>
                  {model && <code>{model}</code>}
                </div>
                {missing && (
                  <p>
                    <span>{t('rate.missing')}</span> {missing}
                  </p>
                )}
                {wanted && (
                  <p>
                    <span>{t('rate.wanted')}</span> {wanted}
                  </p>
                )}
                {!missing && !wanted && <p>{t('dev.noWords')}</p>}
                {lookUps.length > 0 && (
                  <p>
                    <span>{t('dev.lookUps')}</span> <code>{lookUps.join(', ')}</code>
                  </p>
                )}
              </li>
            ))}
          </ul>
          {!isAll && bad.length > FIRST && (
            <button type="button" onClick={() => setAll(true)}>
              {t('dev.all', { n: wholeNumber(locale, bad.length) })}
            </button>
          )}
        </>
      )}
    </section>
  )
}

/** spec: SET-035.S4, SET-035.S5 */
function Prompts({ prompts, locale, onChanged }: { prompts: PromptState[]; locale: string; onChanged(): void }) {
  const { t } = useTranslation()
  const id = useId()
  const [kind, setKind] = useState<PromptKind>('game')
  /** What was typed and not used yet, for each prompt. */
  const [typed, setTyped] = useState<Partial<Record<PromptKind, string>>>({})
  const [isPublishing, setPublishing] = useState(false)
  const [said, say] = useState<{ text: 'dev.used' | 'dev.dropped' | 'dev.published'; n?: number } | null>(null)
  const prompt = prompts.find((each) => each.kind === kind)!
  const inUse = prompt.draft ?? prompt.text
  const text = typed[kind] ?? inUse
  const isEmpty = text.trim() === ''

  const write = (next: string | undefined) => {
    say(null)
    setTyped((before) => ({ ...before, [kind]: next }))
  }
  async function keep(draft: string | null) {
    await window.api.savePromptDraft(kind, draft)
    write(undefined)
    say({ text: draft === null ? 'dev.dropped' : 'dev.used' })
    onChanged()
  }
  const state = prompt.from === 'app' ? t('dev.from.app', { n: prompt.version }) : t('dev.from.shared', { n: prompt.version, date: date(locale, prompt.at ?? 0) })
  return (
    <section aria-label={t('dev.prompts')}>
      <h3>{t('dev.prompts')}</h3>
      <p className="hint">{t('dev.prompts.what')}</p>
      <div className="row">
        <Choice
          label={t('dev.choose')}
          value={kind}
          options={prompts.map((each) => [each.kind, t(`dev.kind.${each.kind}`)] as const)}
          onChange={(next) => {
            say(null)
            setKind(next)
          }}
        />
        <span>{state}</span>
        {prompt.draft !== null && <b className="dev-draft">{t('dev.draft')}</b>}
      </div>
      <textarea id={id} rows={11} spellCheck={false} maxLength={PROMPT_LENGTH} aria-label={t('dev.text', { kind: t(`dev.kind.${kind}`) })} value={text} onChange={({ target }) => write(target.value)} />
      <div className="row">
        <button type="button" disabled={isEmpty || text === inUse} onClick={() => void keep(text === prompt.text ? null : text)}>
          {t('dev.use')}
        </button>
        {prompt.draft !== null && (
          <button type="button" onClick={() => void keep(null)}>
            {t('dev.drop')}
          </button>
        )}
        {text !== prompt.own && (
          <button type="button" onClick={() => write(prompt.own)}>
            {t('dev.own')}
          </button>
        )}
        <button type="button" disabled={isEmpty || text.trim() === prompt.text.trim()} onClick={() => setPublishing(true)}>
          {t('dev.publish')}
        </button>
        <small>{t('dev.length', { n: wholeNumber(locale, text.length), most: wholeNumber(locale, PROMPT_LENGTH) })}</small>
      </div>
      <p role="status">{said && t(said.text, { n: said.n })}</p>
      {isPublishing && (
        <Publish
          kind={kind}
          text={text}
          onClose={() => setPublishing(false)}
          onDone={(n) => {
            write(undefined)
            say({ text: 'dev.published', n })
            onChanged()
          }}
        />
      )}
    </section>
  )
}

/** The login goes with this one step, and is not kept. */
function Publish({ kind, text, onClose, onDone }: { kind: PromptKind; text: string; onClose(): void; onDone(version: number): void }) {
  const { t } = useTranslation()
  const id = useId()
  const [login, setLogin] = useState('')
  const [isBusy, setBusy] = useState(false)
  const [problem, setProblem] = useState<PublishProblem | null>(null)
  const isOver = useRef(false)

  async function publish(close: () => void) {
    setBusy(true)
    setProblem(null)
    const result = await window.api.publishPrompt(kind, text, login).catch(() => ({ ok: false, reason: 'unexpected' }) as const)
    setBusy(false)
    if (!result.ok) return setProblem(result.reason)
    if (!isOver.current) close()
    onDone(result.version)
  }
  return (
    <Dialog
      title={t('dev.publish')}
      busy={isBusy}
      onClose={() => {
        isOver.current = true
        onClose()
      }}
    >
      {(close) => (
        <form
          className="keyForm"
          onSubmit={(event) => {
            event.preventDefault()
            if (!isBusy && login.trim()) void publish(close)
          }}
        >
          <p>{t('dev.publish.what', { kind: t(`dev.kind.${kind}`) })}</p>
          <label htmlFor={id}>{t('sharing.owner.login')}</label>
          <input id={id} type="password" autoComplete="off" autoFocus maxLength={4_000} value={login} onChange={({ target }) => setLogin(target.value)} aria-describedby={`${id}-hint ${id}-error`} />
          <p className="hint" id={`${id}-hint`}>
            {t('dev.publish.login')}
          </p>
          <p className="error" id={`${id}-error`} role="alert">
            {problem && t(problem === 'behind' || problem === 'noPrompt' ? `dev.publish.${problem}` : `sharing.owner.problem.${problem}`)}
          </p>
          <div className="row">
            <button type="submit" className="primary" disabled={isBusy || login.trim() === ''}>
              {t(isBusy ? 'sharing.owner.working' : 'dev.publish.now')}
            </button>
            <button type="button" disabled={isBusy} onClick={close}>
              {t('settings.key.cancel')}
            </button>
          </div>
        </form>
      )}
    </Dialog>
  )
}
