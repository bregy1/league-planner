import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import type { Role } from '../../core/match'
import type { ArchivedTeam, Team, TeamPlayer, TeamsPage } from '../../core/team'
import { isFocusLost } from '../comparison/focus'
import { inTab, opened, withTab } from '../comparison/openPlayers'
import { Dialog } from '../Dialog'
import { gameToOpen } from '../matches/MatchList'
import { pictureAttempt } from '../PageBar'
import { PageName } from '../PageName'
import type { TeamProps } from '../teams'
import { draftOf, editingOf, isChanged, newDraft, useEditing, type Draft } from '../teams/draft'
import { OpenTeam } from '../teams/OpenTeam'
import { idOfCard } from '../teams/PlayerCard'
import { loadedPlayers, waitOf } from '../teams/progress'
import { TeamForm } from '../teams/TeamForm'
import { TeamList } from '../teams/TeamList'
import { useAnswer } from '../useAnswer'
import { Player } from './Player'

/** What was clicked, and how far the page was scrolled. */
interface Left {
  id: string
  top: number
}
const frame = () => document.querySelector('.page')

/** SCR-teams. A player takes its place until "Back". spec: SCOUT-001 to SCOUT-009, SCOUT-011, SCOUT-031, SCOUT-032 */
export function Teams(props: TeamProps) {
  const { status, sync, view, onView, onPage } = props
  const asked = view.open
  const answer = useAnswer(async () => ({ asked, page: await window.api.getTeams(asked) }), [status, sync, asked])
  const left = useRef<Left | null>(null)
  const player = view.player?.from === 'teams' ? view.player : null
  const away = player !== null || view.tab !== null
  /** spec: SCOUT-032.S2 */
  useLayoutEffect(() => {
    if (away || !left.current) return
    const { id, top } = left.current
    left.current = null
    frame()?.scrollTo({ top })
    // Whoever chose something in the sidebar stays there.
    if (isFocusLost()) (document.getElementById(id) ?? document.querySelector<HTMLElement>('.page h1'))?.focus({ preventScroll: true })
  }, [away])

  if (player) {
    return (
      <Player
        key={`${player.team} ${player.player}`}
        {...props}
        page="teams"
        open={player}
        // Else it would take the place of the page that is opened from here.
        onPage={(next) => {
          onView({ ...view, player: null })
          onPage(next)
        }}
        onOpen={(next) => onView({ ...view, player: next })}
        onBack={() => {
          // The page was left before it was shown again, so nothing is remembered.
          left.current ??= { id: idOfCard(player.player), top: 0 }
          onView({ ...view, player: null })
        }}
        onKeep={() => onView(inTab(view, player))}
      />
    )
  }
  return answer ? <AllTeams {...props} {...answer} left={left} /> : null
}

interface AllProps extends TeamProps {
  /** The open team the page was asked for with. */
  asked: string | null
  page: TeamsPage
  left: RefObject<Left | null>
}

function AllTeams({ status, sync, locale, view, onView, onPage, asked, page, left }: AllProps) {
  const { t } = useTranslation()
  const [editing, setEditing] = useEditing()
  /** The form was opened by a click on this page. When only the page is opened again, the focus stays where it is. */
  const byClick = useRef(false)
  /** What happens after the question whether the input is to be discarded. */
  const [leaving, setLeaving] = useState<{ then(): void } | null>(null)
  const [failed, setFailed] = useState(false)
  const [said, say] = useState('')
  const title = useRef<HTMLHeadingElement>(null)
  /** Where the keyboard goes on when what had the focus is gone. Asked until it is on the page. */
  const goOn = useRef<(() => HTMLElement | null) | null>(null)
  useEffect(() => {
    const target = goOn.current?.()
    if (!target) return
    goOn.current = null
    // Somebody who went on already is left alone.
    if (isFocusLost()) target.focus()
  })

  const { own, enemies } = page
  const teams = [own, ...enemies, page.opened].filter((team) => team !== null)
  // A new one, or one of the archive, comes with the next answer. Until then no other team stands in its place. spec: SCOUT-031.S1
  const chosen = teams.find(({ id }) => id === view.open) ?? (view.open === asked ? (own ?? enemies[0]) : null) ?? null
  const nameOf = ({ kind, name }: Team) => (kind === 'own' ? t('teams.own') : name)
  // Only what a listener wants to know: not every game, but every player, and why nothing happens.
  const wait = chosen && waitOf(chosen, page)
  const state = chosen && [chosen.renewing && t('teams.box.newGames'), wait && t(`teams.wait.${wait}`)].filter(Boolean)
  const news = chosen && [`${nameOf(chosen)}: ${loadedPlayers(t, locale, chosen)}`, ...state!].join(', ')
  const before = useRef<{ id?: string; news: string | null }>(undefined)
  useEffect(() => {
    if (news !== null && before.current?.id === chosen?.id && news !== before.current?.news) say(news)
    before.current = { id: chosen?.id, news }
  }, [chosen?.id, news])

  /** Asks first when the open form holds something that is not stored. */
  function leave(then: () => void) {
    if (editing && isChanged(editing)) setLeaving({ then })
    else then()
  }
  const enter = (draft: Draft) =>
    leave(() => {
      byClick.current = true
      setEditing(editingOf(draft))
    })
  function close(focus: () => HTMLElement | null) {
    goOn.current = focus
    setEditing(null)
  }
  const titleOf = (id: string) => document.querySelector<HTMLElement>(`[data-team="${id}"] h2`)
  const cancel = () => leave(() => close(() => (chosen ? titleOf(chosen.id) : title.current)))
  function saved(id: string) {
    say(t('teams.form.saved'))
    onView({ ...view, open: id, team: editing!.now.kind === 'enemy' ? id : view.team })
    close(() => titleOf(id))
  }

  /** What the app stores by itself after a click. */
  async function store(action: Promise<void>) {
    setFailed(false)
    try {
      await action
    } catch (error) {
      setFailed(true)
      throw error
    }
  }
  const quietly = (action: Promise<void>) => void store(action).catch(() => {})
  /** An enemy is also the one the overview compares us with. spec: SCOUT-031.S3, SCOUT-012.S8 */
  function show(team: Team | ArchivedTeam) {
    leave(() => {
      setEditing(null)
      const isOwn = 'kind' in team && team.kind === 'own'
      say('kind' in team ? `${nameOf(team)}: ${loadedPlayers(t, locale, team)}` : team.name)
      onView({ ...view, open: team.id, team: isOwn ? view.team : team.id })
    })
  }
  /** spec: SCOUT-009.S6 — a team that is not in sight any more is not the open one either. */
  function showArchive(archive: boolean) {
    const kept = (id: string | null) => (!archive && page.archive.some((team) => team.id === id) ? null : id)
    onView({ ...view, archive, open: kept(view.open), team: kept(view.team) })
  }
  /** spec: SCOUT-012.S8 */
  function compare({ id, kind }: Team) {
    onView({ ...view, team: kind === 'own' ? view.team : id, player: null })
    onPage('facts')
  }
  function remove({ id, name }: Team) {
    onView({ ...view, open: null, team: view.team === id ? null : view.team })
    say(t('teams.delete.done', { name }))
    goOn.current = () => (titleOf(id) ? null : title.current)
    quietly(window.api.removeTeam(id))
  }
  function renew({ id, kind, name }: Team) {
    say(kind === 'own' ? t('teams.own.renewing') : t('teams.box.renewing', { name }))
    quietly(window.api.renewTeam(id))
  }
  function loadAll({ id, kind, name }: Team) {
    say(kind === 'own' ? t('teams.own.loadingAll') : t('teams.loadingAll', { name }))
    quietly(window.api.loadSeason(id))
  }
  function setRole({ id, name }: TeamPlayer, role: Role | null) {
    say(t('teams.role.set', { name, role: t(role ? `role.${role}` : 'teams.role.fromGames') }))
    return store(window.api.setPlayerRole(id, role))
  }
  /** spec: SCOUT-031.S5 */
  async function openMatch({ match }: Team) {
    const { fixtures } = await window.api.getFixtures()
    const fixture = fixtures.find(({ id }) => id === match?.id)
    onView({ ...view, player: null, fixture: fixture ? { id: fixture.id, game: gameToOpen(fixture) } : null })
    onPage('matches')
  }
  /** A page of a player always has both teams on it: one of us stands against the next enemy. spec: SCOUT-032.S2 */
  function opensAs(team: Team, { id, name, role }: TeamPlayer) {
    const side = team.kind === 'own' ? 'us' : 'them'
    const enemy = side === 'us' ? enemies[0] : team
    if (!enemy || !role) return null
    return (tab: boolean) => {
      const player = { team: enemy.id, player: id, name, role, side, champion: null, from: 'teams' } as const
      if (tab) {
        say(t('tabs.said', { name }))
        return onView(withTab(view, player))
      }
      left.current = { id: idOfCard(id), top: frame()?.scrollTop ?? 0 }
      onView(opened(view, player))
    }
  }

  function enterNew() {
    // The form for a new team is open already.
    if (editing?.now.kind === 'enemy' && editing.now.id === null) document.querySelector<HTMLElement>('.teams-form input')?.focus()
    else enter(newDraft('enemy', ''))
  }
  return (
    <>
      <header className="bar">
        <div className="top">
          <PageName page="teams" heading={title} />
          <p className="hint">{t('teams.about')}</p>
        </div>
      </header>
      <p className="teams-said" role="status">
        {said}
      </p>
      {failed && (
        <p className="error" role="alert">
          {t('teams.failed')}
        </p>
      )}
      <div className="teams">
        <TeamList
          page={page}
          open={editing ? editing.now.id : (chosen?.id ?? view.open)}
          onOpen={show}
          onOwn={() => enter(newDraft('own', t('teams.me')))}
          onNew={enterNew}
          archiveOpen={view.archive}
          onArchive={showArchive}
          locale={locale}
        />
        {/* The form stands in the place of the open team, so that nothing else moves while somebody types. */}
        {editing ? (
          <TeamForm
            key={editing.key}
            draft={editing.now}
            onDraft={(now) => setEditing({ ...editing, now })}
            stored={teams.find(({ id }) => id === editing.now.id)}
            opened={byClick.current}
            onSaved={saved}
            onCancel={cancel}
            {...{ say, locale }}
          />
        ) : (
          chosen && (
            <OpenTeam
              key={chosen.id}
              team={chosen}
              page={page}
              opensAs={(player) => opensAs(chosen, player)}
              onCompare={() => compare(chosen)}
              onChange={() => enter(draftOf(chosen))}
              onRenew={() => renew(chosen)}
              onAll={() => loadAll(chosen)}
              onDelete={() => remove(chosen)}
              onMatch={() => void openMatch(chosen)}
              onRole={setRole}
              onCorrected={(riotId) => say(t('teams.notFound.corrected', { riotId }))}
              attempt={pictureAttempt(status, sync)}
              locale={locale}
            />
          )
        )}
      </div>
      {leaving && (
        <Dialog title={t('teams.leave.title')} onClose={() => setLeaving(null)}>
          {(end) => (
            <>
              <p>{t('teams.leave.text')}</p>
              <div className="row">
                <button
                  className="primary"
                  type="button"
                  onClick={() => {
                    end()
                    leaving.then()
                  }}
                >
                  {t('teams.leave.yes')}
                </button>
                <button type="button" onClick={end}>
                  {t('teams.leave.no')}
                </button>
              </div>
            </>
          )}
        </Dialog>
      )}
    </>
  )
}
