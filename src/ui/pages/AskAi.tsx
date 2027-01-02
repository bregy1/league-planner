import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ChatAbout, ChatRow, ChatSubject } from '../../core/chat'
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

/** All chats about one game, at the place of the newest. */
interface OfGame {
  game: string
  rows: ChatRow[]
}

/** By day, the newest first. spec: ASK-012 */
function Chats({ chats, open, onOpen, locale }: { chats: ChatRow[]; open: string | null; onOpen(id: string): void; locale: string }) {
  const { t, i18n } = useTranslation()
  const now = useNow()
  const time = new Intl.DateTimeFormat(locale, { timeStyle: 'short' })
  const days: { name: string; items: (ChatRow | OfGame)[] }[] = []
  const games = new Map<string, OfGame>()
  for (const row of chats) {
    const known = row.game === null ? undefined : games.get(row.game)
    if (known) {
      known.rows.push(row)
      continue
    }
    const item = row.game === null ? row : { game: row.game, rows: [row] }
    if ('rows' in item) games.set(item.game, item)
    const isNear = new Date(row.at).toDateString() === new Date(now).toDateString() || day(t, locale, row.at, now) === t('day.yesterday')
    const name = isNear ? day(t, locale, row.at, now) : date(locale, row.at)
    if (days.at(-1)?.name === name) days.at(-1)!.items.push(item)
    else days.push({ name, items: [item] })
  }
  if (chats.length === 0) return <p className="hint">{t('chat.list.empty')}</p>
  /** `on`: the day above it. Below the head of a game an older chat says its own. */
  const row = ({ id, title, subject, game, at, isWriting }: ChatRow, on: number) => (
    <button key={id} type="button" className="chat-row" aria-current={id === open ? 'true' : undefined} title={title} onClick={() => onOpen(id)}>
      <span>{title}</span>
      <small>
        {isWriting && <AiSign />}
        <span>{game === null && subjectName(t, i18n.language, subject)}</span>
        <span>{new Date(at).toDateString() === new Date(on).toDateString() ? time.format(at) : date(locale, at)}</span>
      </small>
    </button>
  )
  return days.map(({ name, items }) => (
    <section key={name} aria-label={name}>
      <h2>{name}</h2>
      {items.map((item) =>
        'rows' in item ? (
          <div key={item.game} className="chat-game" role="group" aria-label={subjectName(t, i18n.language, item.rows[0]!.subject)}>
            <GameHead subject={item.rows[0]!.subject} locale={locale} />
            {item.rows.map((each) => row(each, item.rows[0]!.at))}
          </div>
        ) : (
          row(item, item.at)
        ),
      )}
    </section>
  ))
}

/** Which game it was, and how it ended. spec: ASK-012.S1 */
function GameHead({ subject, locale }: { subject: ChatSubject; locale: string }) {
  const { t, i18n } = useTranslation()
  if (subject.kind !== 'game') return null
  const { win, startedAt } = subject
  return (
    <p>
      <b>{subjectName(t, i18n.language, subject)}</b>
      <small>
        {typeof win === 'boolean' && <strong className={win ? 'chat-won' : 'chat-lost'}>{t(win ? 'stat.win' : 'stat.loss')}</strong>}
        {startedAt !== undefined && <span>{t('chat.played', { date: date(locale, startedAt) })}</span>}
      </small>
    </p>
  )
}

/** A chat about one thing, in a tab. It stands in the list of SCR-ai as well. spec: ASK-011 */
export function ChatTab({ open, ...props }: Props & { open: OpenChat }) {
  const { accounts, onSettings, locale } = props
  const { t, i18n } = useTranslation()
  const [view, setView] = useState<ChatView>({ chat: open.chat ?? null, about: open.about, drafts: {} })
  // spec: ASK-011.S3 — "Ask AI" was pressed again, with other filters.
  const about = JSON.stringify(open.about)
  const before = useRef(about)
  useEffect(() => {
    if (before.current === about) return
    before.current = about
    setView((now) => ({ ...now, about: open.about }))
  }, [about])
  // spec: ASK-012.S6 — another chat of the same game was clicked.
  const clicked = useRef(open)
  useEffect(() => {
    if (clicked.current === open) return
    clicked.current = open
    if (open.chat) setView((now) => ({ ...now, chat: open.chat! }))
  }, [open])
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
