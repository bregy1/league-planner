import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { CHAT_LIMITS, type ChatAbout, type ChatMessage, type ChatPage } from '../../core/chat'
import { AiSign } from '../ask/AiSign'
import { Writing } from '../ask/AskMyAi'
import { Rate } from '../ask/Rate'
import { sinceWhen, wholeNumber } from '../time'
import { useAnswer } from '../useAnswer'
import { useNow } from '../useNow'
import { Document } from './Document'
import { ideasOf, subjectName } from './subject'
import { NEW, withDraft, type ChatView } from './view'
import { Words } from './Words'

interface Props {
  view: ChatView
  onView(view: ChatView): void
  /** Null: no own AI. */
  model: string | null
  /** To choose what a new chat is about. Without it that is fixed. */
  picker?: ReactNode
  /** In a tab the first question stands there already, and the text is open. spec: ASK-011 */
  isPrepared?: boolean
  onSettings(): void
  /** Ask again when this changes. */
  changes: unknown[]
  /** The text of a new chat depends on these alone. */
  numbers: unknown[]
  locale: string
}

/** So near to its end, in pixels, somebody has read to the end. */
const AT_END = 60

/** One chat, or a new one. spec: ASK-009, ASK-010, ASK-013 */
export function Talk({ view, onView, model, picker, isPrepared = false, onSettings, changes, numbers, locale }: Props) {
  const { t, i18n } = useTranslation()
  const { chat, about, drafts } = view
  const german = i18n.language === 'de'
  const [version, setVersion] = useState(0)
  const answer = useAnswer(async () => ({ chat, page: chat === null ? null : await window.api.getChat(chat) }), [chat, version, ...changes])
  const key = JSON.stringify(about)
  const given = useAnswer(async () => ({ key, text: chat === null ? await window.api.getChatText(about, german) : null }), [chat === null, key, german, version, ...numbers])
  /** What was done, for the eyes and for a screen reader. */
  const [said, say] = useState('')
  const [isSending, setSending] = useState(false)
  /** The text of a new chat is unfolded. It stays so when something else is chosen. */
  const [isReading, setReading] = useState(isPrepared)
  const field = useRef<HTMLTextAreaElement>(null)
  const words = useRef<HTMLDivElement>(null)
  const isAtEnd = useRef(true)

  // While another chat is read, the old one does not stand there as if it was this one.
  const page = answer?.chat === chat ? answer.page : undefined
  const text = chat === null && given?.key === key ? given.text : null
  const shown = text?.kind === 'text' ? text : null
  const ideas = shown ? ideasOf(t, shown.subject) : []
  const draft = drafts[chat ?? NEW] ?? (isPrepared && about.kind !== 'nothing' ? (ideas[0] ?? '') : '')
  const write = (next: string) => onView(withDraft(view, chat, next))

  // It was deleted elsewhere.
  const isGone = chat !== null && page === null
  useEffect(() => {
    if (isGone) onView({ ...view, chat: null })
  }, [isGone])

  const messages = page?.messages ?? []
  const last = messages.at(-1)
  // The last question goes to the top, so that its answer can be read from there on.
  useLayoutEffect(() => {
    const frame = words.current
    if (!frame) return
    const question = [...frame.querySelectorAll<HTMLElement>('.chat-mine')].at(-1)
    if (question && (last?.whose === 'player' || isAtEnd.current)) frame.scrollTop = question.offsetTop - 12
    isAtEnd.current = true
  }, [chat, messages.length])
  const before = useRef<ChatMessage>(undefined)
  useEffect(() => {
    // Only what came while this chat was open is news.
    const old = before.current
    if (last?.whose === 'ai' && old && old.whose !== 'ai' && messages.some(({ id }) => id === old.id)) say(t('chat.said.answered'))
    before.current = last
  }, [last?.id])
  useEffect(() => say(''), [chat])

  const isOpen = page?.now != null
  const canSend = model !== null && !isSending && !isOpen && draft.trim() !== '' && (chat === null ? shown !== null : page != null)

  /** What was written, or a question that the AI offered to go on with. spec: ASK-009.S1, ASK-009.S8 */
  async function send(offered?: string) {
    if (offered === undefined ? !canSend : model === null || isSending || isOpen) return
    const question = offered ?? draft
    setSending(true)
    say('')
    const id = chat === null ? await window.api.startChat(shown!.text, question) : (await window.api.askInChat(chat, question)) ? chat : null
    setSending(false)
    setVersion((now) => now + 1)
    // The numbers have changed a moment ago: what is sent is only what could be read.
    if (id === null) return say(t('chat.notSent'))
    if (offered !== undefined) return field.current?.focus({ preventScroll: true })
    onView({ ...withDraft(view, chat, undefined), chat: id })
  }
  function onKey(event: KeyboardEvent) {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
    event.preventDefault()
    void send()
  }
  /** Out of the chat and into the field. spec: ASK-009.S1, ASK-009.S4 */
  async function takeBack({ id, about: same }: ChatPage) {
    const back = await window.api.takeBack(id)
    if (!back) return
    const next = withDraft(view, back.isGone ? null : id, [back.question, drafts[id]].filter(Boolean).join('\n'))
    onView(back.isGone ? { ...next, chat: null, about: same } : next)
    setVersion((now) => now + 1)
    field.current?.focus()
  }
  async function copy() {
    const length = await window.api.copyChatText(shown!.text, draft)
    say(length === null ? t('chat.notSent') : t('chat.copied', { n: wholeNumber(locale, length) }))
  }

  return (
    <section className="chat-talk" aria-label={page ? page.title : t('chat.new')}>
      <div ref={words} className="chat-words" onScroll={({ currentTarget: { scrollHeight, scrollTop, clientHeight } }) => (isAtEnd.current = scrollHeight - scrollTop - clientHeight < AT_END)}>
        {model === null && <NoAi onSettings={onSettings} />}
        {page ? (
          <>
            <Messages page={page} locale={locale} />
            {!isOpen && model !== null && last && last.next.length > 0 && (
              <div className="chat-ideas chat-next" role="group" aria-label={t('chat.goOn')}>
                <span>{t('chat.goOn')}</span>
                {last.next.map((question) => (
                  <button key={question} type="button" aria-disabled={isSending} onClick={() => void send(question)}>
                    {question}
                  </button>
                ))}
              </div>
            )}
          </>
        ) : (
          chat === null && (
            <div className="chat-start">
              {picker && (
                <>
                  <h2>{t('chat.about')}</h2>
                  <p className="hint">{t('chat.about.meaning')}</p>
                  {picker}
                </>
              )}
              {text?.kind === 'missing' && <Missing reason={text.reason} onNothing={() => onView({ ...view, about: { kind: 'nothing' } satisfies ChatAbout })} />}
              {shown && (
                <>
                  <Document name={shown.subject.kind === 'nothing' ? t('chat.doc.rules') : subjectName(t, i18n.language, shown.subject)} text={shown.text} open={isReading} onOpen={setReading} locale={locale} />
                  <h2>{t('chat.ideas')}</h2>
                  <div className="chat-ideas">
                    {ideas.map((idea) => (
                      <button
                        key={idea}
                        type="button"
                        onClick={() => {
                          write(idea)
                          field.current?.focus()
                        }}
                      >
                        {idea}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )
        )}
        {page?.now && <Unanswered page={page} canTry={model !== null} onBack={() => void takeBack(page)} onTry={() => void window.api.tryChatAgain(page.id).then(() => setVersion((now) => now + 1))} />}
      </div>
      <form
        className="chat-ask"
        onSubmit={(event) => {
          event.preventDefault()
          void send()
        }}
      >
        <textarea ref={field} rows={3} maxLength={CHAT_LIMITS.question} aria-label={t('chat.question')} placeholder={t(chat === null ? 'chat.question.first' : 'chat.question.next')} value={draft} onChange={({ target }) => write(target.value)} onKeyDown={onKey} />
        <div className="chat-foot">
          <small>
            {page?.tokens ? t('chat.tokens', { sent: wholeNumber(locale, page.tokens.sent), received: wholeNumber(locale, page.tokens.received) }) : chat === null && t('chat.nothingSent')}
          </small>
          <span className="chat-said" role="status">
            {said}
          </span>
          {chat === null && (
            <button type="button" disabled={!shown || draft.trim() === ''} onClick={() => void copy()}>
              {t('chat.copy')}
            </button>
          )}
          {/* It keeps the keyboard, also while nothing can be sent. */}
          <button type="submit" className="primary" aria-disabled={!canSend}>
            {t('chat.send')}
          </button>
        </div>
      </form>
    </section>
  )
}

/** spec: ASK-013.S1 */
function NoAi({ onSettings }: { onSettings(): void }) {
  const { t } = useTranslation()
  return (
    <div className="chat-none">
      <b>{t('chat.noAi')}</b>
      <p>{t('chat.noAi.meaning')}</p>
      <button type="button" className="primary" onClick={onSettings}>
        {t('chat.noAi.settings')}
      </button>
    </div>
  )
}

/** spec: ASK-010.S8 */
function Missing({ reason, onNothing }: { reason: 'gone' | 'noGames' | 'noTeam'; onNothing(): void }) {
  const { t } = useTranslation()
  return (
    <div className="chat-none">
      <p>{t(`chat.missing.${reason}`)}</p>
      <button type="button" onClick={onNothing}>
        {t('chat.missing.nothing')}
      </button>
    </div>
  )
}

function Messages({ page: { messages, subject, text }, locale }: { page: ChatPage; locale: string }) {
  const { t, i18n } = useTranslation()
  const now = useNow()
  return messages.map(({ id, whose, text: words, model, at, isCut, lookUps, feedback }, i) =>
    whose === 'app' ? (
      <LookedUp key={id} {...{ text: words, lookUps, locale }} />
    ) : whose === 'ai' && words === '' && messages[i + 1]?.whose === 'app' ? null : whose === 'player' ? (
      <div key={id} className="chat-mine">
        <p>{words}</p>
        {/* spec: ASK-010.S6 */}
        {i === 0 && <Document name={subject.kind === 'nothing' ? t('chat.doc.rules') : subjectName(t, i18n.language, subject)} text={text} locale={locale} />}
      </div>
    ) : (
      <div key={id} className="chat-theirs">
        <div className="chat-by">
          <AiSign />
          <span className="mono">{model}</span>
          <span>{sinceWhen(locale, at, now)}</span>
        </div>
        {words === '' ? <p>{t('chat.empty')}</p> : <Words text={words} />}
        {isCut && <p className="hint">{t('chat.cut')}</p>}
        {/* One before a look-up is not the answer yet. */}
        {messages[i + 1]?.whose !== 'app' && <Rate id={id} feedback={feedback} />}
      </div>
    ),
  )
}

/** What the AI asked the app for. Unfolded it is exactly what was sent. spec: ASK-014.S2 */
function LookedUp({ text, lookUps, locale }: Pick<ChatMessage, 'text' | 'lookUps'> & { locale: string }) {
  const { t } = useTranslation()
  const names = lookUps.map((each) => {
    if (!each) return t('chat.look.other')
    const role = 'role' in each ? t(`role.${each.role}`) : ''
    if (each.what === 'pool') return t(`chat.look.pool.${each.team}`, { role })
    if (each.what === 'games') return t('chat.look.games', { which: [each.champion, each.enemy && t('chat.look.into', { enemy: each.enemy })].filter(Boolean).join(' ') }).trim()
    return t(`chat.look.${each.what}`, { ...each, role })
  })
  return (
    <details className="chat-doc chat-looked">
      <summary>
        <span>{t('chat.looked')}</span>
        <small>{names.join(' · ')}</small>
        <span className="mono">{t('chat.doc.length', { n: wholeNumber(locale, text.length) })}</span>
      </summary>
      <pre tabIndex={0} aria-label={t('chat.looked.text')}>
        {text}
      </pre>
    </details>
  )
}

/** How it stands with the last question. spec: ASK-009.S1, ASK-009.S4 */
function Unanswered({ page: { now }, canTry, onBack, onTry }: { page: ChatPage; canTry: boolean; onBack(): void; onTry(): void }) {
  const { t } = useTranslation()
  if (!now) return null
  if (now.kind === 'writing') return <Writing {...now} onCancel={onBack} />
  return (
    <div className="chat-failed" role="alert">
      <b>{now.kind === 'open' ? t('chat.open') : t('chat.failed', { model: now.model })}</b>
      {now.kind === 'failed' && (
        <p>
          {t(`ai.problem.${now.problem}`)} {now.said && t('ai.said', { said: now.said })}
        </p>
      )}
      <div className="row">
        <button type="button" className="primary" disabled={!canTry} onClick={onTry}>
          {t('chat.again')}
        </button>
        <button type="button" onClick={onBack}>
          {t('chat.change')}
        </button>
      </div>
    </div>
  )
}
