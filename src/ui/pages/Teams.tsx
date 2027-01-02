import { useContext, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { DeletedEntry } from '../../core/entry'
import type { PageOfTeam } from '../../core/leaguePage'
import type { Role } from '../../core/match'
import type { ArchivedTeam, Team, TeamPlayer, TeamsPage } from '../../core/team'
import type { Account } from '../../core/types'
import { isFocusLost } from '../comparison/focus'
import { OpensTabs } from '../comparison/PlayerName'
import { Dialog } from '../Dialog'
import { gameToOpen } from '../matches/MatchList'
import { pictureAttempt } from '../PageBar'
import { PageName } from '../PageName'
import { stays } from '../stays'
import { comparedWith, profileOf, strengthsOf, type TeamProps } from '../teams'
import { draftOf, editingOf, isChanged, newDraft, useEditing, withPage, type Draft } from '../teams/draft'
import { OpenTeam } from '../teams/OpenTeam'
import { ownName } from '../teams/ownName'
import { loadedPlayers, waitOf } from '../teams/progress'
import { TeamForm } from '../teams/TeamForm'
import { TeamList } from '../teams/TeamList'
import { useAnswer } from '../useAnswer'
import { useShowing } from '../useShowing'

/** SCR-teams. spec: SCOUT-001 to SCOUT-009, SCOUT-011, SCOUT-031, SCOUT-032, SCOUT-050 */
export function Teams(props: TeamProps & { accounts: Account[] }) {
  const { status, sync, view } = props
  const asked = view.open
  const answer = useAnswer(async () => ({ asked, page: await window.api.getTeams(asked) }), [status, sync, asked])
  return answer ? <AllTeams {...props} {...answer} /> : null
}

interface AllProps extends TeamProps {
  accounts: Account[]
  /** The open team the page was asked for with. */
  asked: string | null
  page: TeamsPage
}

function AllTeams({ accounts, status, sync, locale, view, onView, onPage, asked, page }: AllProps) {
  const { t } = useTranslation()
  const openPlayer = useContext(OpensTabs)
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
  const nameOf = ({ kind, name }: Team) => (kind === 'own' ? ownName(t, name) : name)
  // spec: SCOUT-008.S1 — the team that is open, not those of the list.
  useShowing(chosen ? [chosen.id] : [])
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
  /** `changed`: what stands in the form at once, in place of the stored team. */
  const enter = (draft: Draft, changed = draft) =>
    leave(() => {
      byClick.current = true
      setEditing({ ...editingOf(draft), now: changed })
    })
  /** The page of a team that is in the app opens the form of that one. spec: IMP-001.S2 */
  async function takePage(page: PageOfTeam): Promise<string | null> {
    const found = await window.api.getTeamOfPage(page).catch(() => undefined)
    if (found === undefined) return t('teams.failed')
    const { now } = editing!
    const mine = accounts.map(({ name, tag }) => `${name}#${tag}`)
    if (found && found.id !== now.id) {
      const draft = draftOf(found)
      enter(draft, withPage(draft, page, mine))
      return null
    }
    const other = now.pages?.prime
    if (other !== undefined && page.key !== null && other !== page.key) return t('teams.page.other', { name: page.name })
    setEditing({ ...editing!, now: withPage(now, page, mine) })
    return null
  }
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
  /** The own team alone, or this one against us. spec: SCOUT-025.S4, SCOUT-012.S8 */
  function compare({ id, kind }: Team) {
    const own = kind === 'own'
    onView({ ...comparedWith(view, own ? null : id), team: own ? view.team : id })
    onPage('facts')
  }
  function remove({ id, name }: Team) {
    onView({ ...view, open: null, team: view.team === id ? null : view.team })
    say(t('teams.delete.done', { name }))
    goOn.current = () => (titleOf(id) ? null : title.current)
    quietly(window.api.removeTeam(id))
  }
  /** spec: TEAM-007.S4 */
  function showAgain({ id, name }: DeletedEntry) {
    say(t('entries.back', { name }))
    // What is being entered stays in its place.
    if (!editing) onView({ ...view, open: id, team: id })
    goOn.current = () => (editing ? title.current : titleOf(id))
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
    onView({ ...view, fixture: fixture ? { id: fixture.id, game: gameToOpen(fixture) } : null })
    onPage('matches')
  }
  /** spec: SCOUT-032.S2, SCOUT-037 */
  const opensAs = ({ id, name }: TeamPlayer) => (behind: boolean) => openPlayer(profileOf(id, name), behind)

  function enterNew() {
    // The form for a new team is open already.
    if (editing?.now.kind === 'enemy' && editing.now.id === null) document.querySelector<HTMLElement>('.teams-form input')?.focus()
    else enter(newDraft('enemy', ''))
  }
  return (
    <>
      <header ref={stays} className="bar">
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
          onBack={showAgain}
          locale={locale}
        />
        {/* The form stands in the place of the open team, so that nothing else moves while somebody types. */}
        {editing ? (
          <TeamForm
            key={editing.key}
            draft={editing.now}
            first={editing.first}
            onDraft={(now) => setEditing({ ...editing, now })}
            stored={teams.find(({ id }) => id === editing.now.id)}
            opened={byClick.current}
            onPage={takePage}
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
              opensAs={opensAs}
              onCompare={() => compare(chosen)}
              onChange={() => enter(draftOf(chosen))}
              onRenew={() => renew(chosen)}
              onAll={() => loadAll(chosen)}
              onDelete={() => remove(chosen)}
              onMatch={() => void openMatch(chosen)}
              strengths={view.strengths}
              onStrengths={(strengths) => onView({ ...view, strengths })}
              onStrengthsOf={({ id, name }, role, behind) => openPlayer(strengthsOf(id, name, role), behind)}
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
