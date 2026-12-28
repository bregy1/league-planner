import { useEffect, useId, useRef, useState, type ClipboardEvent, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { REGIONS, type RegionId } from '../../core/regions'
import { readRiotIds } from '../../core/riotIds'
import { addDays, dayOf, LEAGUES, LISTED_DAYS, TEAM_LIMITS, type League, type Team } from '../../core/team'
import { count } from '../time'
import {
  inputOf,
  mePlayer,
  problemOf,
  together,
  withoutPlayer,
  withPlayer,
  withPlayers,
  withTyped,
  type Draft,
  type DraftProblem,
  type PlayerDraft,
} from './draft'
import { PlayerTable } from './PlayerTable'

/** So many parts that are no Riot ID are named. All of them stand in the field. */
const NAMED = 3

interface Props {
  draft: Draft
  onDraft(draft: Draft): void
  /** The team as it is stored at the moment. Not there for a new one. */
  stored: Team | undefined
  /** Whether the form was just opened, and not only shown again with its page. */
  opened: boolean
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

/** For a new team and for changing one, the own team as well. spec: SCOUT-001 to SCOUT-004 */
export function TeamForm({ draft, onDraft, stored, opened, onSaved, onCancel, say, locale }: Props) {
  const { t } = useTranslation()
  const id = useId()
  const section = useRef<HTMLElement>(null)
  /** Gets the focus after the next change, when it is there. */
  const goTo = useRef<string | null>(null)
  const [problem, setProblem] = useState<Problem | null>(null)
  /** What the app could not read in the field for pasted Riot IDs. */
  const [unread, setUnread] = useState<string[]>([])
  const [filled, setFilled] = useState('')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const { kind, name, league, matchDay, region, players, typed } = draft
  const enemy = kind === 'enemy'
  const today = dayOf(Date.now())
  // One of the archive keeps its match day, however far back it lies. spec: SCOUT-004.S4
  const storedDay = stored?.matchDay ?? null
  const accounts = stored?.players.flatMap((player) => player.accounts) ?? []
  const isUnknown = (riotId: string) => accounts.some(({ name, tag, notFound }) => notFound && `${name}#${tag}` === riotId)

  const typedId = `${id}-typed`
  const playerId = (key: number) => `${id}-player-${key}`
  const accountId = (key: number) => `${id}-account-${key}`
  function fieldOf({ reason, key }: Problem): string {
    if (reason === 'name' || reason === 'league') return `${id}-${reason}`
    if (reason === 'matchDay' || reason === 'past') return `${id}-matchDay`
    if (key === undefined) return typedId
    return reason === 'playerName' ? playerId(key) : accountId(key)
  }

  useEffect(() => {
    if (!opened) return
    section.current?.scrollIntoView({ block: 'start' })
    section.current?.querySelector<HTMLElement>('input, textarea')?.focus({ preventScroll: true })
  }, [])
  useEffect(() => {
    if (goTo.current === null) return
    document.getElementById(goTo.current)?.focus()
    goTo.current = null
  })

  /** What is wrong is said after the first try, and then until it is right. */
  function shown(): Problem | null {
    if (!problem || RIGHT_AWAY.includes(problem.reason)) return problem
    const now = problemOf(draft, today, storedDay)
    return now?.reason === problem.reason && now.key === problem.key ? problem : null
  }
  const current = shown()
  function errorAt(field: string): string {
    const problem = current && fieldOf(current) === field ? t(`teams.problem.${current.reason}`, { ...TEAM_LIMITS, days: LISTED_DAYS }) : ''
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
  function paste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const { value, selectionStart, selectionEnd } = event.currentTarget
    const parts = [value.slice(0, selectionStart), event.clipboardData.getData('text'), value.slice(selectionEnd)]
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
        setProblem(problemOf(read.draft, today, storedDay))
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
    const found = problemOf(next, today, storedDay)
    if (found) return wrong(found)
    setBusy(true)
    setFailed(false)
    const result = await window.api.saveTeam(inputOf(next)).catch(() => null)
    setBusy(false)
    if (result?.ok) onSaved(result.id)
    else setFailed(true)
  }

  const title = enemy ? (draft.id === null ? t('teams.new') : t('teams.form.change', { name })) : t('teams.own')
  return (
    <section ref={section} className={`panel flush teams-box teams-form${enemy ? '' : ' champs'}`} aria-label={title}>
      <header>
        <h2>{title}</h2>
        <span className="hint">{t(enemy ? 'teams.form.hint' : 'teams.form.own.hint')}</span>
      </header>
      <form noValidate autoComplete="off" onSubmit={(event) => void submit(event)}>
        <div className="teams-fields">
          {enemy && (
            <>
              <div>
                <label htmlFor={`${id}-name`}>{t('teams.form.name')}</label>
                <input
                  {...field(`${id}-name`)}
                  className="mine"
                  maxLength={TEAM_LIMITS.name}
                  value={name}
                  onChange={(event) => onDraft({ ...draft, name: event.target.value })}
                />
                {error(`${id}-name`)}
              </div>
              <div>
                <label htmlFor={`${id}-league`}>{t('teams.league')}</label>
                <select
                  {...field(`${id}-league`)}
                  className="mine"
                  value={league ?? ''}
                  onChange={(event) => onDraft({ ...draft, league: event.target.value as League })}
                >
                  {LEAGUES.map((each) => (
                    <option key={each} value={each}>
                      {t(`teams.league.${each}`)}
                    </option>
                  ))}
                </select>
                {error(`${id}-league`)}
              </div>
              <div>
                <label htmlFor={`${id}-matchDay`}>{t('teams.matchDay')}</label>
                <input
                  {...field(`${id}-matchDay`)}
                  className="mine"
                  type="date"
                  min={stored?.archived ? undefined : addDays(today, -LISTED_DAYS)}
                  value={matchDay ?? ''}
                  onChange={(event) => onDraft({ ...draft, matchDay: event.target.value || null })}
                />
                {error(`${id}-matchDay`)}
              </div>
            </>
          )}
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
            <span className="dim">{filled || (enemy && t('teams.form.paste.hint'))}</span>
          </div>
        </div>
        {players.length > 0 && (
          <PlayerTable
            players={players}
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
