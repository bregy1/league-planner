// The part for whoever looks after the shared database, in the box "Sharing". spec: TEAM-012
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { CODE_NAME_LENGTH, codeName, type CodePerson, type MadeCode, type OwnerPage, type OwnerResult, type Sharing } from '../core/sharing'
import { Choice } from './Choice'
import { Dialog } from './Dialog'
import { date, dateTime } from './time'

type Problem = Extract<MadeCode, { ok: false }>['reason']
/** The list is as old as the last action here, and this app has exchanged since. */
const latest = (there: number | null, here: number | null) => (there === null || here === null ? (there ?? here) : Math.max(there, here))

/** A code as it was just made. It is nowhere else. */
interface Made {
  code: string
  name: string
}

/** `sharing`: this app is connected with a code. */
export function SharingOwner({ locale, sharing }: { locale: string; sharing: Sharing | null }) {
  const { t } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)
  const [page, setPage] = useState<OwnerPage | null>(null)
  const [problem, setProblem] = useState<Problem | null>(null)
  const [working, setWorking] = useState<'page' | 'code' | null>(null)
  const [made, setMade] = useState<Made | null>(null)
  /** Counts up when the part is closed: an answer that comes afterwards is not shown, and not kept. */
  const visit = useRef(0)

  function forget() {
    visit.current++
    setWorking(null)
    setIsOpen(false)
    setPage(null)
    setMade(null)
    setProblem(null)
  }
  // spec: TEAM-012.S6 — also when the page is left, or something else is read in its place.
  useEffect(
    () => () => {
      forget()
      void window.api.closeOwner()
    },
    [],
  )

  /** Shows what came of it. */
  async function act(action: Promise<OwnerResult | MadeCode>, kind: 'page' | 'code') {
    setWorking(kind)
    setProblem(null)
    setMade(null)
    const mine = visit.current
    const result = await action.catch((): OwnerResult => ({ ok: false, reason: 'unexpected' }))
    if (mine !== visit.current) return
    setWorking(null)
    if ('page' in result && result.page) setPage(result.page)
    if ('code' in result) setMade({ code: result.code, name: result.name })
    if (!result.ok) {
      setProblem(result.reason)
      // The app core has forgotten the login as well.
      if (result.reason === 'closed') setPage(null)
    }
  }

  if (!isOpen)
    return (
      <button type="button" className="textLink" onClick={() => setIsOpen(true)}>
        {t('sharing.owner.open')}
      </button>
    )
  return (
    <div className="owner">
      <div className="row">
        <h3>{t('sharing.owner.title')}</h3>
        <button
          type="button"
          onClick={() => {
            forget()
            void window.api.closeOwner()
          }}
        >
          {t('sharing.owner.close')}
        </button>
      </div>
      {page === null && <LoginForm isBusy={working !== null} onSubmit={(login) => void act(window.api.openOwner(login), 'page')} />}
      {page !== null && page.tables !== 'ready' && (
        <div className="row">
          <p>{t(page.tables === 'none' ? 'sharing.owner.none' : 'sharing.owner.old')}</p>
          <button className="primary" type="button" disabled={working !== null} onClick={() => void act(window.api.setUpTables(), 'page')}>
            {t(working ? 'sharing.owner.working' : page.tables === 'none' ? 'sharing.owner.setUp' : 'sharing.owner.bringUp')}
          </button>
        </div>
      )}
      {page?.tables === 'ready' && (
        <>
          <NewCode key={page.people.length} players={page.players} isBusy={working !== null} onMake={(whom) => void act(window.api.makeCodeFor(whom), 'code')} />
          {sharing === null && made === null && <p className="hint">{t('sharing.owner.yours')}</p>}
        </>
      )}
      <p role="status">{working === 'code' && t('sharing.owner.trying')}</p>
      {problem && (
        <p className="error" role="alert">
          {t(`sharing.owner.problem.${problem}`)}
        </p>
      )}
      {made && <ShownOnce {...made} onDone={() => setMade(null)} />}
      {page?.tables === 'ready' && (
        <People
          people={page.people.map((person) => (person.name === sharing?.name ? { ...person, lastAt: latest(person.lastAt, sharing.lastAt) } : person))}
          locale={locale}
          isBusy={working !== null}
          onNew={(login) => void act(window.api.newCodeFor(login), 'code')}
          onBlock={(login) => void act(window.api.blockPerson(login), 'page')}
        />
      )}
    </div>
  )
}

/** spec: TEAM-012.S1 */
function LoginForm({ isBusy, onSubmit }: { isBusy: boolean; onSubmit(login: string): void }) {
  const { t } = useTranslation()
  const id = useId()
  const [input, setInput] = useState('')
  function submit(event: FormEvent) {
    event.preventDefault()
    if (!isBusy && input.trim()) onSubmit(input)
  }
  return (
    <form className="keyForm" onSubmit={submit}>
      <label htmlFor={id}>{t('sharing.owner.login')}</label>
      <div className="row">
        <input id={id} type="password" autoComplete="off" autoFocus maxLength={4_000} value={input} onChange={(event) => setInput(event.target.value)} aria-describedby={`${id}-hint`} />
        <button className="primary" type="submit" disabled={isBusy || !input.trim()}>
          {t(isBusy ? 'sharing.owner.opening' : 'sharing.owner.submit')}
        </button>
      </div>
      <p className="hint" id={`${id}-hint`}>
        {t('sharing.owner.hint')}
      </p>
    </form>
  )
}

const OTHER = ''

/** For a player of the own team or a free name. spec: TEAM-012.S3 */
function NewCode({ players, isBusy, onMake }: { players: OwnerPage['players']; isBusy: boolean; onMake(whom: { player: string } | { name: string }): void }) {
  const { t } = useTranslation()
  const id = useId()
  const [player, setPlayer] = useState(players[0]?.id ?? OTHER)
  const [name, setName] = useState('')
  const isReady = player !== OTHER || codeName(name) !== null
  function submit(event: FormEvent) {
    event.preventDefault()
    if (!isBusy && isReady) onMake(player === OTHER ? { name } : { player })
  }
  return (
    <form className="row" onSubmit={submit}>
      <label htmlFor={id}>{t('sharing.owner.for')}</label>
      <Choice id={id} label={t('sharing.owner.for')} value={player} options={[...players.map((each) => [each.id, each.name] as const), [OTHER, t('sharing.owner.other')] as const]} onChange={setPlayer} />
      {player === OTHER && <input type="text" aria-label={t('sharing.owner.name')} placeholder={t('sharing.owner.name')} maxLength={CODE_NAME_LENGTH} autoComplete="off" value={name} onChange={(event) => setName(event.target.value)} />}
      <button className="primary" type="submit" disabled={isBusy || !isReady}>
        {t('sharing.owner.make')}
      </button>
    </form>
  )
}

function ShownOnce({ code, name, onDone }: Made & { onDone(): void }) {
  const { t } = useTranslation()
  const [isCopied, setIsCopied] = useState(false)
  return (
    <div className="newCode" role="group" aria-label={t('sharing.made.title', { name })}>
      <b>{t('sharing.made.title', { name })}</b>
      <p>{t('sharing.made.once', { name })}</p>
      <code>{code}</code>
      <div className="row">
        <button className="primary" type="button" onClick={() => void window.api.copyCode(code).then(() => setIsCopied(true))}>
          {t('sharing.made.copy')}
        </button>
        <button type="button" onClick={onDone}>
          {t('sharing.made.done')}
        </button>
        <span role="status">{isCopied && t('sharing.made.copied')}</span>
      </div>
    </div>
  )
}

interface PeopleProps {
  people: CodePerson[]
  locale: string
  isBusy: boolean
  onNew(login: string): void
  onBlock(login: string): void
}

/** spec: TEAM-012.S4, TEAM-012.S5 */
function People({ people, locale, isBusy, onNew, onBlock }: PeopleProps) {
  const { t } = useTranslation()
  const [asking, setAsking] = useState<{ what: 'new' | 'block'; person: CodePerson } | null>(null)
  if (people.length === 0) return <p className="hint">{t('sharing.owner.nobody')}</p>
  return (
    <>
      <table aria-label={t('sharing.owner.people')}>
        <thead>
          <tr>
            <th scope="col">{t('sharing.owner.person')}</th>
            <th scope="col">{t('sharing.owner.last')}</th>
            <th scope="col">{t('sharing.owner.state')}</th>
            <th scope="col">{t('sharing.owner.actions')}</th>
          </tr>
        </thead>
        <tbody>
          {people.map((person) => (
            <tr key={person.login}>
              <th scope="row">{person.name}</th>
              <td className="mono">{person.lastAt === null ? t('sharing.owner.never') : dateTime(locale, person.lastAt)}</td>
              <td>{person.blockedSince === null ? t('sharing.owner.active') : t('sharing.owner.blocked', { date: date(locale, person.blockedSince) })}</td>
              <td>
                <div className="row">
                  <button type="button" disabled={isBusy} aria-label={t('sharing.owner.new.for', { name: person.name })} onClick={() => (person.blockedSince === null ? setAsking({ what: 'new', person }) : onNew(person.login))}>
                    {t('sharing.owner.new')}
                  </button>
                  {person.blockedSince === null && (
                    <button type="button" disabled={isBusy} aria-label={t('sharing.owner.block.for', { name: person.name })} onClick={() => setAsking({ what: 'block', person })}>
                      {t('sharing.owner.block')}
                    </button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {asking && (
        <Dialog title={t(`sharing.owner.${asking.what}.for`, { name: asking.person.name })} onClose={() => setAsking(null)}>
          {(close) => (
            <>
              <p>{t(`sharing.owner.${asking.what}.text`, { name: asking.person.name })}</p>
              <div className="row">
                <button
                  className="primary"
                  type="button"
                  onClick={() => {
                    ;(asking.what === 'new' ? onNew : onBlock)(asking.person.login)
                    close()
                  }}
                >
                  {t(`sharing.owner.${asking.what}`)}
                </button>
                <button type="button" onClick={close}>
                  {t('account.cancel')}
                </button>
              </div>
            </>
          )}
        </Dialog>
      )}
    </>
  )
}
