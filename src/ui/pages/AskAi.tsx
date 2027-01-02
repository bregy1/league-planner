import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ChatAbout, ChatRow } from '../../core/chat'
import type { Account, Status } from '../../core/types'
import { AiSign } from '../ask/AiSign'
import { Picker } from '../chat/Picker'
import { ideasOf, subjectName } from '../chat/subject'
import { Talk } from '../chat/Talk'
import { chatView, NEW, withDraft, type ChatView } from '../chat/view'
import { PageName } from '../PageName'
import { stays } from '../stays'
import type { OpenChat } from '../teams'
import { date, day } from '../time'
import { useAnswer } from '../useAnswer'
import { useNow } from '../useNow'

interface Props {
  accounts: Account[]
  status: Status
  /** To connect an own AI. spec: ASK-013.S1 */
  onSettings(): void
  locale: string
}

/** What the texts of new chats are made of. */
const numbersOf = ({ accounts, status }: Props) => [status.storedMatches, accounts.flatMap(({ id, selected }) => (selected ? [id] : [])).join()]

/** SCR-ai: all chats, and the open one beside them. spec: ASK-009 to ASK-013 */
export function AskAi(props: Props) {
  const { accounts, onSettings, locale } = props
  const { t } = useTranslation()
  const view = chatView.use()
  const [version, setVersion] = useState(0)
  const list = useAnswer(() => window.api.getChats(), [view.chat, version, accounts])
  const [deleted, setDeleted] = useState<ChatRow[]>([])
  const undo = useRef<HTMLButtonElement>(null)
  const count = deleted.length
  useEffect(() => undo.current?.focus({ preventScroll: true }), [count])
  if (!list) return null
  const { model, chats } = list
  const open = chats.find(({ id }) => id === view.chat)
  const reload = () => setVersion((now) => now + 1)
  /** spec: ASK-012.S3 */
  async function remove(row: ChatRow) {
    await window.api.removeChat(row.id)
    setDeleted((rows) => [row, ...rows])
    chatView.choose({ ...withDraft(view, row.id, undefined), chat: null })
    reload()
  }
  async function bringBack(row: ChatRow) {
    await window.api.restoreChat(row.id)
    setDeleted((rows) => rows.filter(({ id }) => id !== row.id))
    chatView.choose({ ...view, chat: row.id })
    reload()
  }
  /** A question that fits only what it was about before does not stay. */
  function choose(about: ChatAbout) {
    const offered = ideasOfAll(t)
    chatView.choose({ ...(offered.includes(view.drafts[NEW] ?? '') ? withDraft(view, null, undefined) : view), about })
  }
  return (
    <>
      <header ref={stays} className="bar">
        <div className="top">
          <PageName page="ai" />
          {model !== null && <span className="hint">{t('chat.model', { model })}</span>}
          {open && (
            <div className="filters">
              <button type="button" onClick={() => void remove(open)}>
                {t('chat.delete')}
              </button>
            </div>
          )}
        </div>
      </header>
      <div className="chat">
        <nav className="chat-list" aria-label={t('chat.list')}>
          <button type="button" className="primary" aria-current={view.chat === null ? 'true' : undefined} onClick={() => chatView.choose({ ...view, chat: null })}>
            {t('chat.new')}
          </button>
          {deleted.map((row, i) => (
            <p key={row.id} className="chat-deleted">
              <span>{t('chat.deleted', { title: row.title })}</span>
              <button ref={i === 0 ? undo : undefined} type="button" className="small" onClick={() => void bringBack(row)}>
                {t('chat.undo')}
              </button>
            </p>
          ))}
          <Chats chats={chats} open={view.chat} onOpen={(chat) => chatView.choose({ ...view, chat })} locale={locale} />
        </nav>
        <Talk
          view={view}
          onView={chatView.choose}
          picker={<Picker about={view.about} onAbout={choose} changes={numbersOf(props)} locale={locale} />}
          changes={[accounts]}
          numbers={numbersOf(props)}
          {...{ model, onSettings, locale }}
        />
      </div>
    </>
  )
}

const ideasOfAll = (t: Parameters<typeof ideasOf>[0]) =>
  [
    { kind: 'nothing' as const },
    { kind: 'profile' as const, name: null },
    { kind: 'game' as const, name: null, champion: '', enemy: null, score: '' },
    { kind: 'team' as const, name: '', own: true },
    { kind: 'team' as const, name: '', own: false },
    { kind: 'match' as const, name: '', date: null },
  ].flatMap((subject) => ideasOf(t, subject))

/** By day, the newest first. spec: ASK-012 */
function Chats({ chats, open, onOpen, locale }: { chats: ChatRow[]; open: string | null; onOpen(id: string): void; locale: string }) {
  const { t, i18n } = useTranslation()
  const now = useNow()
  const time = new Intl.DateTimeFormat(locale, { timeStyle: 'short' })
  const days: { name: string; rows: ChatRow[] }[] = []
  for (const row of chats) {
    const isNear = new Date(row.at).toDateString() === new Date(now).toDateString() || day(t, locale, row.at, now) === t('day.yesterday')
    const name = isNear ? day(t, locale, row.at, now) : date(locale, row.at)
    if (days.at(-1)?.name === name) days.at(-1)!.rows.push(row)
    else days.push({ name, rows: [row] })
  }
  if (chats.length === 0) return <p className="hint">{t('chat.list.empty')}</p>
  return days.map(({ name, rows }) => (
    <section key={name} aria-label={name}>
      <h2>{name}</h2>
      {rows.map(({ id, title, subject, at, isWriting }) => (
        <button key={id} type="button" className="chat-row" aria-current={id === open ? 'true' : undefined} title={title} onClick={() => onOpen(id)}>
          <span>{title}</span>
          <small>
            {isWriting && <AiSign />}
            <span>{subjectName(t, i18n.language, subject)}</span>
            <span>{time.format(at)}</span>
          </small>
        </button>
      ))}
    </section>
  ))
}

/** A chat about one thing, in a tab. It stands in the list of SCR-ai as well. spec: ASK-011 */
export function ChatTab({ open, ...props }: Props & { open: OpenChat }) {
  const { accounts, onSettings, locale } = props
  const { t, i18n } = useTranslation()
  const [view, setView] = useState<ChatView>({ chat: null, about: open.about, drafts: {} })
  // spec: ASK-011.S3 — "Ask AI" was pressed again, with other filters.
  const about = JSON.stringify(open.about)
  const before = useRef(about)
  useEffect(() => {
    if (before.current === about) return
    before.current = about
    setView((now) => ({ ...now, about: open.about }))
  }, [about])
  const list = useAnswer(() => window.api.getChats(), [view.chat, accounts])
  const name = subjectName(t, i18n.language, open.subject)
  if (!list) return null
  return (
    <>
      <header ref={stays} className="bar">
        <div className="top">
          <PageName page="ai" name={t('chat.tab', { name })} />
          {list.model !== null && <span className="hint">{t('chat.model', { model: list.model })}</span>}
          {view.chat !== null && (
            <div className="filters">
              <button type="button" onClick={() => setView({ ...view, chat: null, about: open.about })}>
                {t('chat.new')}
              </button>
            </div>
          )}
        </div>
      </header>
      <div className="chat" data-alone>
        <Talk view={view} onView={setView} isPrepared changes={[accounts]} numbers={numbersOf(props)} model={list.model} {...{ onSettings, locale }} />
      </div>
    </>
  )
}
