import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Role } from '../../core/match'
import type { ArchivedTeam, Team, TeamPlayer } from '../../core/team'
import { Dialog } from '../Dialog'
import { PageName } from '../PageName'
import { comparedWith, type TeamProps } from '../teams'
import { draftOf, editingOf, isChanged, newDraft, useEditing, type Draft } from '../teams/draft'
import { EnemyTeams } from '../teams/EnemyTeams'
import { OwnTeam } from '../teams/OwnTeam'
import { loadedPlayers, waitOf } from '../teams/progress'
import { TeamForm } from '../teams/TeamForm'
import { TeamPlayers } from '../teams/TeamPlayers'
import { useAnswer } from '../useAnswer'

/** SCR-teams. spec: SCOUT-001 to SCOUT-009, SCOUT-011 */
export function Teams({ status, sync, locale, view, onView, onPage }: TeamProps) {
  const { t } = useTranslation()
  const page = useAnswer(() => window.api.getTeams(view.team), [status, sync, view.team])
  const [editing, setEditing] = useEditing()
  /** The form was opened by a click on this page. When only the page is opened again, the focus stays where it is. */
  const byClick = useRef(false)
  /** What happens after the question whether the input is to be discarded. */
  const [leaving, setLeaving] = useState<{ then(): void } | null>(null)
  const [failed, setFailed] = useState(false)
  const [said, say] = useState('')
  const title = useRef<HTMLHeadingElement>(null)
  /** Where the keyboard goes on when the form with the focus is gone. Asked until it is on the page. */
  const goOn = useRef<(() => HTMLElement | null) | null>(null)
  useEffect(() => {
    const target = goOn.current?.()
    // Somebody who went on already is left alone.
    if (goOn.current && document.activeElement !== document.body) goOn.current = null
    else if (target) {
      target.focus()
      goOn.current = null
    }
  })

  const enemies = page?.enemies ?? []
  const isChosen = ({ id }: { id: string }) => id === view.team
  const opened = page?.opened && isChosen(page.opened) ? page.opened : null
  // One of the archive comes with the next answer. Until then no other team stands in its place.
  const chosen = enemies.find(isChosen) ?? opened ?? (page?.archive.some(isChosen) ? null : enemies[0]) ?? null
  // Only what a listener wants to know: not every game, but every player, and why nothing happens.
  const wait = chosen && page && waitOf(chosen, page)
  const state = chosen && [chosen.renewing && t('teams.box.newGames'), wait && t(`teams.wait.${wait}`)].filter(Boolean)
  const news = chosen && [`${chosen.name}: ${loadedPlayers(t, locale, chosen)}`, ...state!].join(', ')
  const before = useRef<{ id?: string; news: string | null }>(undefined)
  useEffect(() => {
    if (news !== null && before.current?.id === chosen?.id && news !== before.current?.news) say(news)
    before.current = { id: chosen?.id, news }
  }, [chosen?.id, news])

  if (!page) return null

  /** Asks first when the open form holds something that is not stored. */
  function leave(then: () => void) {
    if (editing && isChanged(editing)) setLeaving({ then })
    else then()
  }
  function enter(draft: Draft) {
    byClick.current = true
    setEditing(editingOf(draft))
  }
  const open = (draft: Draft) => leave(() => enter(draft))
  function close(focus: () => HTMLElement | null) {
    goOn.current = focus
    setEditing(null)
  }
  /** The title of the box with the team that was in the form. The box of a new one comes with the next answer of the app. */
  const titleOf = (id: string) => document.querySelector<HTMLElement>(`[data-team="${id}"] h2`)
  const cancel = () => leave(() => close(() => (editing?.now.kind === 'own' ? titleOf('own') : chosen ? titleOf(chosen.id) : title.current)))
  function saved(id: string) {
    const { kind } = editing!.now
    say(t('teams.form.saved'))
    if (kind === 'enemy') onView({ ...view, team: id })
    close(() => titleOf(kind === 'own' ? kind : id))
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
  function choose(team: Team | ArchivedTeam) {
    say('archived' in team ? `${team.name}: ${loadedPlayers(t, locale, team)}` : team.name)
    onView({ ...view, team: team.id })
  }
  /** spec: SCOUT-009.S7 */
  function change(team: Team | ArchivedTeam) {
    if ('archived' in team) return open(draftOf(team))
    leave(() => {
      setEditing(null)
      choose(team)
      void window.api.getTeams(team.id).then(({ opened }) => opened && enter(draftOf(opened)))
    })
  }
  /** spec: SCOUT-009.S6 — a team that is not in sight any more is not the chosen one either. */
  function showArchive(archive: boolean) {
    onView({ ...view, archive, team: !archive && page!.archive.some(isChosen) ? null : view.team })
  }
  /** spec: SCOUT-012.S8 */
  function compare({ id }: { id: string }) {
    onView({ ...comparedWith(view, id), team: id, player: null })
    onPage('facts')
  }
  function remove({ id, name }: { id: string; name: string }) {
    if (editing?.now.id === id) setEditing(null)
    if (view.team === id) onView({ ...view, team: null })
    say(t('teams.delete.done', { name }))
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
  const corrected = (riotId: string) => say(t('teams.notFound.corrected', { riotId }))

  const enemyForm = editing?.now.kind === 'enemy'
  const form = editing && (
    <TeamForm
      key={editing.key}
      draft={editing.now}
      onDraft={(now) => setEditing({ ...editing, now })}
      stored={[page.own, ...enemies, opened].find((team) => team?.id === editing.now.id) ?? undefined}
      opened={byClick.current}
      onSaved={saved}
      onCancel={cancel}
      {...{ say, locale }}
    />
  )
  function showPlayers(team: Team | ArchivedTeam) {
    if (!enemyForm) return choose(team)
    leave(() => {
      setEditing(null)
      choose(team)
    })
  }
  function enterNew() {
    // The form for a new team is open already.
    if (enemyForm && editing.now.id === null) document.querySelector<HTMLElement>('.teams-form input')?.focus()
    else open(newDraft('enemy', ''))
  }
  return (
    <>
      <header className="bar">
        <div className="top">
          <PageName page="teams" heading={title} />
          <p className="hint">{t('teams.about')}</p>
          {enemies.length > 0 && (
            <button className="teams-new" type="button" onClick={enterNew}>
              {t('teams.new')}
            </button>
          )}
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
      {editing && !enemyForm ? (
        form
      ) : (
        <OwnTeam
          page={page}
          onChange={() => open(page.own ? draftOf(page.own) : newDraft('own', t('teams.me')))}
          onRenew={renew}
          onAll={loadAll}
          onCorrected={corrected}
          locale={locale}
        />
      )}
      <EnemyTeams
        teams={enemies}
        archive={page.archive}
        archiveOpen={view.archive}
        onArchive={showArchive}
        chosen={chosen?.id ?? view.team}
        onNew={enterNew}
        onChoose={showPlayers}
        onCompare={compare}
        onChange={change}
        onDelete={remove}
        locale={locale}
      />
      {/* The form stands in the place of the players, so that nothing above it changes its height while somebody types. */}
      {enemyForm
        ? form
        : chosen && (
            <TeamPlayers
              key={chosen.id}
              team={chosen}
              page={page}
              onRenew={() => renew(chosen)}
              onAll={() => loadAll(chosen)}
              onCompare={() => compare(chosen)}
              onRole={setRole}
              onCorrected={corrected}
              locale={locale}
            />
          )}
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
