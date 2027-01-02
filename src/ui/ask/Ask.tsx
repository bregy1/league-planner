import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { AnalysedTeam } from '../../core/analysis'
import { ASK_LIMITS, ASK_QUESTIONS, canAsk, withRoles, type Asked, type Asking, type AskPage, type AskProblem, type StoredAnalysis } from '../../core/ask'
import type { OpenWho } from '../analysis/words'
import { date, wholeNumber } from '../time'
import { useAnswer } from '../useAnswer'
import { AiSign } from './AiSign'
import { Analysis, playing } from './Analysis'
import { Failed, Writing } from './AskMyAi'
import { PromptDocument } from './PromptDocument'

interface Props {
  /** The own team and the enemy, or fewer when they are not both shown. */
  teams: AnalysedTeam[]
  /** Who takes the place of somebody in the first line-up. */
  lineup: string[]
  /** Champions whose ban the app calls worth it. Only for the page: never in the prompt. spec: ASK-004.S3 */
  appBans: ReadonlySet<number>
  onOpen: OpenWho
  onTeams(): void
  onSettings(): void
  /** Ask again when this changes. */
  changes: unknown[]
  attempt: string
  locale: string
}

/** The part "AI analysis" of SCR-facts. spec: ASK-001 to ASK-006, ASK-008 */
export function Ask({ teams, onTeams, ...props }: Props) {
  const { t } = useTranslation()
  const us = teams.findIndex(({ own }) => own)
  const them = teams.findIndex(({ own }) => !own)
  if (us < 0 || them < 0) {
    return (
      <div className="an-none ask-need">
        <p>{t('ask.needTeams')}</p>
        {teams.length < 2 && (
          <button type="button" onClick={onTeams}>
            {t('ask.toTeams')}
          </button>
        )}
      </div>
    )
  }
  const enemy = teams[them]!.id
  return <Pair key={enemy} {...props} teams={teams} enemy={enemy} />
}

type PairProps = Omit<Props, 'onTeams'> & { enemy: string }

function Pair({ teams, enemy, lineup, changes, locale, onSettings, ...props }: PairProps) {
  const { t } = useTranslation()
  const [version, setVersion] = useState(0)
  const page = useAnswer(() => window.api.getAsk(enemy, lineup), [lineup.join(), version, ...changes])
  /** Null: what the own AI does, else the newest analysis when there is one, else the prompt. */
  const [view, setView] = useState<'ask' | 'analysis' | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [deleted, setDeleted] = useState<StoredAnalysis[]>([])
  const [said, say] = useState('')
  /** What was ticked and typed here. Until then what is stored. */
  const [wished, setWished] = useState<Wished | null>(null)
  const reload = () => setVersion((now) => now + 1)
  /** The own AI was asked from here, so its analysis is announced when it opens. */
  const isAwaited = useRef(false)
  useEffect(() => {
    if (!isAwaited.current || page?.asking !== null) return
    isAwaited.current = false
    say(t('ask.said.read'))
  }, [page?.asking])
  if (!page) return null

  const shown = page.analyses.find(({ id }) => id === open) ?? page.analyses[0]
  const isAnalysis = shown !== undefined && (view === 'analysis' || (view === null && page.asking === null))

  /** The page goes back to where it began, so that the analysis opens as soon as it is there. spec: ASK-008.S3 */
  async function askOwnAi(text: string) {
    await window.api.askOwnAi(text)
    isAwaited.current = true
    say('')
    setOpen(null)
    setView(null)
    reload()
  }
  async function cancel() {
    isAwaited.current = false
    await window.api.cancelOwnAi(enemy)
    reload()
  }

  async function remove(analysis: StoredAnalysis) {
    await window.api.removeAnalysis(analysis.id)
    setDeleted((before) => [...before, analysis])
    reload()
  }
  async function restore(id: string) {
    await window.api.restoreAnalysis(id)
    setDeleted((before) => before.filter((each) => each.id !== id))
    reload()
  }

  return (
    <div className="ask">
      <p className="said" role="status">
        {said}
      </p>
      {isAnalysis ? (
        <Analysis {...props} key={shown.id} {...{ page, teams, locale }} analysis={shown} onNew={() => setView('ask')} />
      ) : (
        <Prompt
          {...{ enemy, lineup, locale, changes, onSettings }}
          wished={wished ?? page}
          games={page.games}
          model={page.model}
          asking={page.asking}
          onAsk={(text) => void askOwnAi(text)}
          onCancel={() => void cancel()}
          onWish={(next) => {
            setWished(next)
            void window.api.setAsk(next.asked, next.question)
          }}
          onBack={
            page.analyses.length > 0
              ? () => {
                  setView('analysis')
                  // The message was read.
                  if (page.asking?.kind === 'failed') void cancel()
                }
              : null
          }
          onRead={(id) => {
            setOpen(id)
            setView('analysis')
            say(t('ask.said.read'))
            reload()
          }}
        />
      )}
      <Earlier
        {...{ locale, deleted, teams }}
        analyses={page.analyses}
        shown={isAnalysis ? shown.id : null}
        onOpen={(id) => {
          setOpen(id)
          setView('analysis')
        }}
        onRemove={(analysis) => void remove(analysis)}
        onRestore={(id) => void restore(id)}
      />
    </div>
  )
}

type Wished = Pick<AskPage, 'asked' | 'question'>

interface PromptProps {
  wished: Wished
  games: AskPage['games']
  /** Of the own AI. Null: none is connected. */
  model: string | null
  asking: Asking | null
  onAsk(text: string): void
  onCancel(): void
  onSettings(): void
  onWish(next: Wished): void
  enemy: string
  lineup: string[]
  locale: string
  changes: unknown[]
  onBack: (() => void) | null
  onRead(id: string): void
}

/** Opens only by a click or by the page: the event of the element itself would take both for the player. */
function Fold({ title, open, onOpen, className = '', children }: { title: string; open: boolean; onOpen(open: boolean): void; className?: string; children: ReactNode }) {
  return (
    <details className={`${className} ask-fold`} open={open}>
      <summary
        onClick={(event) => {
          event.preventDefault()
          onOpen(!open)
        }}
      >
        {title}
      </summary>
      {children}
    </details>
  )
}

/** While somebody types, the text waits for a pause as long as this. */
const PAUSE = 250

function useSettled(value: string): string {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), PAUSE)
    return () => clearTimeout(timer)
  }, [value])
  return settled
}

/** Writing the prompt, and sending it to the own AI or pasting the answer. spec: ASK-001 to ASK-003, ASK-006, ASK-008 */
function Prompt({ wished: { asked, question }, games, model, asking, onAsk, onCancel, onSettings, onWish, enemy, lineup, locale, changes, onBack, onRead }: PromptProps) {
  const { t, i18n } = useTranslation()
  const german = i18n.language === 'de'
  const [show, setShow] = useState(false)
  const [isSentOpen, setSentOpen] = useState(false)
  /** Null: open when the own AI did not do it. */
  const [byHand, setByHand] = useState<boolean | null>(null)
  const [copied, setCopied] = useState('')
  const [pasted, setPasted] = useState('')
  const [problems, setProblems] = useState<AskProblem[] | null>(null)
  const [failed, setFailed] = useState(false)
  const isBusy = useRef(false)
  const can = canAsk({ asked, question })
  const text = useAnswer(async () => (can ? window.api.getPrompt(enemy, lineup, german) : null), [can, asked, useSettled(question), german, lineup.join(), ...changes])
  // What the own AI wrote in another form stands where a pasted answer would. spec: ASK-008.S4
  const notRead = asking?.kind === 'notRead' ? asking : null
  useEffect(() => {
    if (!notRead) return
    setPasted(notRead.text)
    setProblems(notRead.problems)
    // Asked once more, it makes room for the next one.
    return () => {
      setPasted((now) => (now === notRead.text ? '' : now))
      setProblems(null)
    }
  }, [notRead?.text])
  // What was copied is not what stands there any more.
  useEffect(() => setCopied(''), [text])

  function ownAi(shown: typeof text) {
    if (!shown) return
    setByHand(null)
    onAsk(shown)
  }
  const wish = (nextAsked: Asked, nextQuestion: string) => onWish({ asked: nextAsked, question: nextQuestion })

  async function copy() {
    try {
      if ((await window.api.copyPrompt(enemy, lineup, german)) !== null) setCopied(t('ask.copied'))
    } catch {
      setShow(true)
      setSentOpen(true)
      setCopied(t('ask.copy.failed'))
    }
  }

  async function read() {
    if (isBusy.current) return
    isBusy.current = true
    setFailed(false)
    try {
      const result = await window.api.readAnswer(enemy, lineup, pasted)
      if (result.ok) onRead(result.id)
      else setProblems(result.problems)
    } catch {
      setFailed(true)
    } finally {
      isBusy.current = false
    }
  }

  const back = onBack && (
    <p>
      <button type="button" onClick={onBack}>
        {t('ask.back')}
      </button>
    </p>
  )
  const questions = (
    <>
      <div className="ask-questions" role="group" aria-label={t('ask.questions')}>
        {ASK_QUESTIONS.map((each) => (
          <label key={each}>
            <input type="checkbox" checked={asked[each]} onChange={(event) => wish({ ...asked, [each]: event.target.checked }, question)} />
            {t(`ask.question.${each}`)}
          </label>
        ))}
      </div>
      <label className="ask-own">
        {t('ask.own')}
        <input type="text" value={question} maxLength={300} placeholder={t('ask.own.placeholder')} onChange={(event) => wish(asked, event.target.value)} />
      </label>
      <small className="hint">{t('ask.own.names')}</small>
    </>
  )
  const document = can ? text && <PromptDocument {...{ text, games, locale }} said={copied} open={show} onOpen={setShow} /> : <p className="hint">{t('ask.why')}</p>
  const inside = (
    <>
      <ul className="ask-yes">
        {(['played', 'labels', 'into', 'match'] as const).map((each) => (
          <li key={each}>{t(`ask.in.${each}`)}</li>
        ))}
      </ul>
      <h3>{t('ask.never')}</h3>
      <ul className="ask-no">
        <li>{t('ask.never.names')}</li>
        <li>{t('ask.never.public')}</li>
      </ul>
    </>
  )
  const copying = (
    <button type="button" className={model === null ? 'primary' : undefined} disabled={!can} onClick={() => void copy()}>
      {t('ask.copy')}
    </button>
  )
  const paste = (
    <>
      {(problems || failed) && (
        <div className="ask-error" role="alert">
          <b>{t('ask.notRead')}</b>
          {notRead?.text === pasted && <p>{t('ask.ai.kept')}</p>}
          <ul>
            {failed && <li>{t('ask.problem.failed')}</li>}
            {problems?.map((problem, i) => (
              <li key={i}>
                {t(problem.kind === 'entry' ? `ask.problem.entry.${problem.list}` : `ask.problem.${problem.kind}`, {
                  ...(problem.kind === 'tooLong' && { length: wholeNumber(locale, problem.length) }),
                  ...((problem.kind === 'entry' || problem.kind === 'missing') && { list: t(`ask.question.${problem.list}`) }),
                  ...(problem.kind === 'entry' && { entry: problem.entry }),
                })}
              </li>
            ))}
          </ul>
        </div>
      )}
      <textarea rows={6} value={pasted} aria-label={t('ask.paste.label')} placeholder={t('ask.paste.placeholder')} onChange={(event) => setPasted(event.target.value)} />
      <div className="ask-row">
        <button type="button" className="primary" disabled={!pasted.trim()} onClick={() => void read()}>
          {t('ask.read')}
        </button>
      </div>
    </>
  )

  // spec: ASK-008.S1 — with an own AI one button is enough, and the way by hand stands folded below it.
  if (model !== null) {
    return (
      <>
        {back}
        <section className="an-box" aria-label={t('ask.ai.title')}>
          <header>
            <h2>{t('ask.ai.title')}</h2>
            <AiSign />
            <small>{t('ask.prompt.onClick')}</small>
          </header>
          <div className="ask-in">
            {questions}
            <div className="ask-row">
              <button type="button" className="primary ask-mine" disabled={!can || !text || asking?.kind === 'writing'} onClick={() => ownAi(text)}>
                {t('ask.ai.ask')} <small>{model}</small>
              </button>
              {!can && <span className="hint">{t('ask.why')}</span>}
            </div>
            {asking?.kind === 'writing' && <Writing {...asking} onCancel={onCancel} />}
            {asking?.kind === 'failed' && <Failed {...asking} />}
            <Fold title={t('ask.ai.sent')} open={isSentOpen} onOpen={setSentOpen}>
              {document}
              {inside}
            </Fold>
          </div>
        </section>
        <Fold className="an-box" title={t('ask.hand')} open={byHand ?? (asking?.kind === 'failed' || notRead !== null)} onOpen={setByHand}>
          <div className="ask-in">
            <div className="ask-row">
              {copying}
              <span role="status">{copied}</span>
            </div>
            {paste}
          </div>
        </Fold>
      </>
    )
  }

  return (
    <>
      {back}
      <div className="ask-two">
        <section className="an-box" aria-label={t('ask.prompt')}>
          <header>
            <h2>{t('ask.prompt')}</h2>
            <small>{t('ask.prompt.nothingSent')}</small>
          </header>
          <div className="ask-in">
            {questions}
            {document}
            <div className="ask-row">
              {copying}
              <small className="hint">
                {t('ask.ai.hint')}{' '}
                <button type="button" className="name" onClick={onSettings}>
                  {t('ask.ai.settings')}
                </button>
              </small>
            </div>
          </div>
        </section>
        <section className="an-box" aria-label={t('ask.in')}>
          <header>
            <h2>{t('ask.in')}</h2>
          </header>
          <div className="ask-in">{inside}</div>
        </section>
      </div>
      <section className="an-box" aria-label={t('ask.paste')}>
        <header>
          <h2>{t('ask.paste')}</h2>
        </header>
        <div className="ask-in">{paste}</div>
      </section>
    </>
  )
}

interface EarlierProps {
  analyses: StoredAnalysis[]
  deleted: StoredAnalysis[]
  /** The one above. */
  shown: string | null
  teams: AnalysedTeam[]
  locale: string
  onOpen(id: string): void
  onRemove(analysis: StoredAnalysis): void
  onRestore(id: string): void
}

/** spec: ASK-003.S6, ASK-005.S1, ASK-006.S4 */
function Earlier({ analyses, deleted, shown, teams, locale, onOpen, onRemove, onRestore }: EarlierProps) {
  const { t } = useTranslation()
  if (analyses.length === 0 && deleted.length === 0) return null
  const rows = [...analyses.map((each) => ({ each, gone: false })), ...deleted.map((each) => ({ each, gone: true }))].sort((a, b) => b.each.createdAt - a.each.createdAt)
  return (
    <section className="an-box" aria-label={t('ask.list')}>
      <header>
        <h2>{t('ask.list')}</h2>
        {/* One more than five can be there after "Undo". spec: ASK-005.S1 */}
        <small>{t(analyses.length > ASK_LIMITS.analyses ? 'ask.list.count.over' : 'ask.list.count', { n: analyses.length })}</small>
      </header>
      <ul className="ask-list">
        {rows.map(({ each, gone }) => {
          const day = date(locale, each.createdAt)
          return gone ? (
            <li key={each.id} className="gone">
              <span>{t('ask.list.deleted', { day })}</span>
              <button type="button" onClick={() => onRestore(each.id)}>
                {t('ask.list.undo')}
              </button>
            </li>
          ) : (
            <li key={each.id}>
              <span className="mono">{day}</span>
              <AiSign />
              {/* Names as in the analysis itself, here without a way to the profile. spec: ASK-004.S4 */}
              <span className="ask-ai">
                {withRoles(each.answer.summary)
                  .map((piece) => (typeof piece === 'string' ? piece : (playing(teams, piece.side, piece.role)?.name ?? piece.text)))
                  .join('')}
              </span>
              <small>{t('ask.list.games', { us: wholeNumber(locale, each.games.us), them: wholeNumber(locale, each.games.them) })}</small>
              <span className="ask-row">
                {each.id === shown ? (
                  <small>{t('ask.list.shown')}</small>
                ) : (
                  <button type="button" aria-label={t('ask.list.open.label', { day })} onClick={() => onOpen(each.id)}>
                    {t('ask.list.open')}
                  </button>
                )}
                <button type="button" aria-label={t('ask.list.delete.label', { day })} onClick={() => onRemove(each)}>
                  {t('ask.list.delete')}
                </button>
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
