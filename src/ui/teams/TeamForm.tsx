import { useEffect, useId, useLayoutEffect, useRef, useState, type ClipboardEvent, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { isSource, readCopied, type PageOfTeam } from '../../core/leaguePage'
import { REGIONS, type RegionId } from '../../core/regions'
import { readRiotIds } from '../../core/riotIds'
import { limitsOf, TEAM_LIMITS, type Team } from '../../core/team'
import { HowToCopy } from '../leagues/PageField'
import { count, wholeNumber } from '../time'
import {
  inputOf,
  mePlayer,
  problemOf,
  together,
  withCaptain,
  withoutGone,
  withoutPlayer,
  withPlayer,
  withPlayers,
  withTyped,
  type Draft,
  type DraftProblem,
  type PlayerDraft,
} from './draft'
import { ownName } from './ownName'
import { PlayerTable } from './PlayerTable'

/** So many parts that are no Riot ID are named. All of them stand in the field. */
const NAMED = 3

interface Props {
  draft: Draft
  /** As it was when the form was opened. */
  first: Draft
  onDraft(draft: Draft): void
  /** The team as it is stored at the moment. Not there for a new one. */
  stored: Team | undefined
  /** Whether the form was just opened, and not only shown again with its page. */
  opened: boolean
  /** The page of a team was pasted. Resolves to what is wrong with it here. spec: IMP-001 */
  onPage(page: PageOfTeam): Promise<string | null>
  onSaved(id: string): void
  onCancel(): void
  say(text: string): void
  locale: string
}

interface Problem {
  reason: DraftProblem
  key?: number
}
const RIGHT_AWAY: DraftProblem[] = ['format', 'existed', 'accounts']
/** Nobody types so much into the field. */
const LONG = 1_000

/** For a new team and for changing one, the own team as well. spec: SCOUT-001 to SCOUT-004 */
export function TeamForm({ draft, first, onDraft, stored, opened, onPage, onSaved, onCancel, say, locale }: Props) {
  const { t } = useTranslation()
  const id = useId()
  const section = useRef<HTMLElement>(null)
  /** Gets the focus after the next change, when it is there. */
  const goTo = useRef<string | null>(null)
  const [problem, setProblem] = useState<Problem | null>(null)
  /** What the app could not read in the field for pasted Riot IDs. */
  const [unread, setUnread] = useState<string[]>([])
  const [filled, setFilled] = useState('')
  /** What is wrong with a pasted page. `how`: it is none, so the field says how to copy one. spec: IMP-007 */
  const [pageProblem, setPageProblem] = useState<{ how: true } | { how: false; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const { kind, name, region, players, typed } = draft
  const enemy = kind === 'enemy'
  const accounts = stored?.players.flatMap((player) => player.accounts) ?? []
  const isUnknown = (riotId: string) => accounts.some(({ name, tag, notFound }) => notFound && `${name}#${tag}` === riotId)

  const typedId = `${id}-typed`
  const playerId = (key: number) => `${id}-player-${key}`
  const accountId = (key: number) => `${id}-account-${key}`
  function fieldOf({ reason, key }: Problem): string {
    if (reason === 'name' || reason === 'alpine') return `${id}-${reason}`
    if (key === undefined) return typedId
    return reason === 'playerName' ? playerId(key) : accountId(key)
  }

  useEffect(() => {
    if (!opened) return
    section.current?.scrollIntoView({ block: 'start' })
    section.current?.querySelector<HTMLElement>('input, textarea')?.focus({ preventScroll: true })
  }, [])
  // Not `useEffect`: it could run after the next click, and take the wish of that click for a field that is not there yet.
  useLayoutEffect(() => {
    if (goTo.current === null) return
    document.getElementById(goTo.current)?.focus()
    goTo.current = null
  })

  /** What is wrong is said after the first try, and then until it is right. */
  function shown(): Problem | null {
    if (!problem || RIGHT_AWAY.includes(problem.reason)) return problem
    const now = problemOf(draft)
    return now?.reason === problem.reason && now.key === problem.key ? problem : null
  }
  const current = shown()
  function errorAt(field: string): string {
    const problem = current && fieldOf(current) === field ? t(`teams.problem.${current.reason}`, limitsOf(draft.kind)) : ''
    if (field !== typedId || unread.length === 0) return problem
    const named = unread.slice(0, NAMED).join(', ')
    return `${t('teams.form.unreadable', { text: unread.length > NAMED ? `${named} …` : named })} ${problem}`.trim()
  }
  const field = (at: string) => ({ id: at, 'aria-invalid': errorAt(at) !== '', 'aria-describedby': `${at}-error` })
  const error = (at: string) => (
    <p className="error" id={`${at}-error`} role="alert">
      {errorAt(at)}
    </p>
  )
  function wrong(found: Problem) {
    setProblem(found)
    goTo.current = fieldOf(found)
  }

  /** spec: SCOUT-002 */
  function fill(text: string): { draft: Draft; readable: boolean } {
    const read = withPlayers(draft, text)
    onDraft(read.draft)
    setUnread(read.unreadable)
    const news = read.added > 0 ? t('teams.form.filled', count(locale, read.added)) : read.unreadable.length > 0 ? '' : t('teams.form.filled.none')
    setFilled(news)
    say(news)
    return { draft: read.draft, readable: read.unreadable.length === 0 }
  }
  function nothingToFill() {
    setFilled(t('teams.problem.players'))
    say(t('teams.problem.players'))
    document.getElementById(typedId)?.focus()
  }
  /** spec: IMP-001, IMP-006, IMP-007 — true: it was a page, or tried to be one, and the field stays as it is. */
  function pastePage(html: string, text: string): boolean {
    const { team, match, isLeague } = readCopied(html, text)
    setPageProblem(null)
    if (team) {
      setUnread([])
      setFilled('')
      void onPage(team).then((wrong) => setPageProblem(wrong === null ? null : { how: false, text: wrong }))
      return true
    }
    // Everything else is a list of Riot IDs or a link, as long as there is one in it. A whole page of the league never is: it also
    // says who copied it. spec: IMP-006
    const isPage = match !== null || isSource(text) || (isLeague && text.length > LONG) || ((isLeague || text.length > LONG) && readRiotIds(text).riotIds.length === 0)
    if (!isPage) return false
    setPageProblem(match ? { how: false, text: t('league.isMatch') } : isLeague ? { how: false, text: t('league.nothing') } : { how: true })
    return true
  }
  function paste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const { value, selectionStart, selectionEnd } = event.currentTarget
    const pasted = event.clipboardData.getData('text')
    if (pastePage(event.clipboardData.getData('text/html'), pasted)) return event.preventDefault()
    const parts = [value.slice(0, selectionStart), pasted, value.slice(selectionEnd)]
    // Only a piece of a Riot ID is still being put together.
    if (readRiotIds(parts[1]!).riotIds.length === 0 && (parts[0] || parts[2])) return
    event.preventDefault()
    fill(parts.join('\n'))
  }

  function type(player: PlayerDraft, text: string) {
    if (problem?.key === player.key && RIGHT_AWAY.includes(problem.reason)) setProblem(null)
    onDraft(withPlayer(draft, player.key, { typed: text }))
  }
  function addTyped(player: PlayerDraft) {
    if (!player.typed.trim()) return
    const next = withTyped(draft, player)
    if (typeof next === 'string') return wrong({ reason: next, key: player.key })
    onDraft(next)
    say(t('teams.form.filled.account', { name: player.name }))
  }
  function remove(player: PlayerDraft) {
    const at = players.indexOf(player)
    const next = players[at + 1] ?? players[at - 1]
    onDraft(withoutPlayer(draft, player.key))
    goTo.current = next ? playerId(next.key) : typedId
    say(t('teams.form.removed', { name: player.name }))
  }
  function merge(from: PlayerDraft, to: PlayerDraft) {
    onDraft(together(draft, from, to))
    goTo.current = accountId(to.key)
    say(t('teams.form.same.done', { name: from.name, other: to.name }))
  }
  function addMe() {
    const me = mePlayer(t('teams.me'))
    onDraft({ ...draft, players: [me, ...players] })
    goTo.current = playerId(me.key)
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    let next = draft
    // What still stands in a field counts as well. Parts that were named as not readable are left out.
    if (typed.trim() && unread.length === 0) {
      const read = fill(typed)
      if (!read.readable) {
        // Both are said: what could not be read, and what is wrong with the rest.
        setProblem(problemOf(read.draft))
        goTo.current = typedId
        return
      }
      next = read.draft
    }
    for (const player of players) {
      if (!player.typed.trim()) continue
      const taken = withTyped(next, player)
      if (taken === 'format' || taken === 'accounts') return wrong({ reason: taken, key: player.key })
      next = taken === 'existed' ? withPlayer(next, player.key, { typed: '' }) : taken
    }
    onDraft(next)
    const found = problemOf(next)
    if (found) return wrong(found)
    setBusy(true)
    setFailed(false)
    const result = await window.api.saveTeam(inputOf(next), inputOf(first)).catch(() => null)
    setBusy(false)
    if (result?.ok) onSaved(result.id)
    else setFailed(true)
  }

  const { page } = draft
  const gone = players.filter(({ mark }) => mark === 'gone')
  const title = enemy ? (draft.id === null ? t('teams.new') : t('teams.form.change', { name })) : ownName(t, name)
  return (
    <section ref={section} className={`panel flush teams-box teams-form${enemy ? '' : ' champs'}`} aria-label={title}>
      <header>
        <h2>{title}</h2>
        <span className="hint">{t(enemy ? 'teams.form.hint' : 'teams.form.own.hint')}</span>
      </header>
      <form noValidate autoComplete="off" onSubmit={(event) => void submit(event)}>
        <div className="teams-fields">
          <div>
            <label htmlFor={`${id}-name`}>{t('teams.form.name')}</label>
            <input
              {...field(`${id}-name`)}
              className="mine"
              maxLength={TEAM_LIMITS.name}
              // Without a name it is called like this. spec: SCOUT-003.S4
              placeholder={enemy ? undefined : t('teams.own')}
              value={name}
              onChange={(event) => onDraft({ ...draft, name: event.target.value })}
            />
            {error(`${id}-name`)}
          </div>
          <div>
            <label htmlFor={`${id}-region`}>{t('teams.form.region')}</label>
            <select
              id={`${id}-region`}
              className="mine"
              value={region}
              onChange={(event) => onDraft({ ...draft, region: event.target.value as RegionId })}
            >
              {REGIONS.map((each) => (
                <option key={each.id} value={each.id}>
                  {each.name}
                </option>
              ))}
            </select>
          </div>
          {!enemy && (
            <div>
              <label htmlFor={`${id}-captain`}>{t('teams.captain')}</label>
              <select
                id={`${id}-captain`}
                className="mine"
                value={players.find(({ captain }) => captain)?.key ?? ''}
                onChange={(event) => onDraft(withCaptain(draft, event.target.value ? Number(event.target.value) : null))}
              >
                <option value="">{t('teams.captain.none')}</option>
                {players.map((player, i) => (
                  <option key={player.key} value={player.key}>
                    {player.name.trim() || t('teams.form.player', { n: i + 1 })}
                  </option>
                ))}
              </select>
            </div>
          )}
          {/* spec: IMP-008.S1, IMP-008.S4 */}
          {!enemy && (
            <div className="teams-alpine">
              <label htmlFor={`${id}-alpine`}>{t('teams.form.alpine')}</label>
              <input
                {...field(`${id}-alpine`)}
                className="mine mono"
                spellCheck={false}
                title={t('teams.form.alpine.meaning')}
                placeholder={t('teams.form.alpine.example')}
                value={draft.alpine}
                onChange={(event) => onDraft({ ...draft, alpine: event.target.value })}
              />
              {error(`${id}-alpine`)}
            </div>
          )}
        </div>
        <div>
          <label htmlFor={typedId}>{t('teams.form.paste')}</label>
          <textarea
            {...field(typedId)}
            className="mine mono"
            rows={3}
            spellCheck={false}
            placeholder={t('teams.form.paste.example')}
            value={typed}
            onPaste={paste}
            onChange={(event) => {
              setUnread([])
              setFilled('')
              setPageProblem(null)
              onDraft({ ...draft, typed: event.target.value })
            }}
          />
          {error(typedId)}
          <div className="row">
            <button type="button" onClick={() => (typed.trim() ? fill(typed) : nothingToFill())}>
              {t('teams.form.fill')}
            </button>
            {!enemy && !players.some(({ me }) => me) && (
              <button type="button" onClick={addMe}>
                {t('teams.form.addMe')}
              </button>
            )}
            <span className="dim">{filled || (!page && t(enemy ? 'teams.form.paste.hint' : 'teams.form.paste.hint.own'))}</span>
          </div>
          <div className="teams-page" role="status">
            {pageProblem && <p className="error">{pageProblem.how ? <HowToCopy page="team" /> : pageProblem.text}</p>}
            {page && (
              <>
                <p>
                  {page.added + page.known + page.over.length === 0
                    ? t('league.noPlayers', { name: page.name })
                    : draft.id === null && page.known === 0
                      ? t('teams.page.first', { name: page.name, ...count(locale, page.added) })
                      : t('teams.page.read', { name: page.name, added: wholeNumber(locale, page.added), known: wholeNumber(locale, page.known) })}
                </p>
                {page.without.length > 0 && <p>{t('teams.page.without', { names: page.without.join(', ') })}</p>}
                {page.over.length > 0 && <p>{t('teams.page.over', { names: page.over.join(', '), n: wholeNumber(locale, TEAM_LIMITS.players) })}</p>}
                {gone.length > 0 && (
                  <p>
                    {t('teams.page.gone', { names: gone.map(({ name }) => name).join(', ') })}{' '}
                    <button
                      type="button"
                      onClick={() => {
                        onDraft(withoutGone(draft))
                        goTo.current = typedId
                        say(t('teams.form.removed', { name: gone.map(({ name }) => name).join(', ') }))
                      }}
                    >
                      {t('teams.page.gone.remove')}
                    </button>
                  </p>
                )}
              </>
            )}
          </div>
        </div>
        {players.length > 0 && (
          <PlayerTable
            players={players}
            // In a new team everybody is new.
            marks={draft.id !== null}
            isUnknown={isUnknown}
            nameField={(key) => field(playerId(key))}
            accountField={(key) => field(accountId(key))}
            error={error}
            onChange={(player, change) => onDraft(withPlayer(draft, player.key, change))}
            onDrop={(player, riotId) => {
              onDraft(withPlayer(draft, player.key, { riotIds: player.riotIds.filter((each) => each !== riotId) }))
              goTo.current = accountId(player.key)
            }}
            onType={type}
            onAdd={addTyped}
            onMerge={merge}
            onRemove={remove}
          />
        )}
        <div className="row">
          <button className="primary" type="submit" aria-disabled={busy}>
            {t('teams.form.save')}
          </button>
          <button type="button" onClick={onCancel}>
            {t('account.cancel')}
          </button>
          <p className="error" role="alert">
            {failed && t('teams.form.failed')}
          </p>
        </div>
      </form>
    </section>
  )
}
