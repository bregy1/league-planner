import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Role } from '../../core/match'
import type { FactsPage, TeamMatch } from '../../core/team'
import { Bar } from '../comparison/Bar'
import { isFocusLost } from '../comparison/focus'
import { NoOwn, NoTeam } from '../comparison/Missing'
import { isMarked } from '../comparison/marks'
import { Notes } from '../comparison/Notes'
import { inTab, opened, withTab } from '../comparison/openPlayers'
import { idOfTarget, Ten, type Target } from '../comparison/Ten'
import { Unplaced } from '../comparison/Unplaced'
import { useFacts } from '../comparison/useFacts'
import { pictureAttempt } from '../PageBar'
import type { Marked, OpenPlayer, Side, TeamProps } from '../teams'
import { count } from '../time'
import { Player } from './Player'

/** What was clicked, and how far the page was scrolled. */
interface Left {
  id: string
  top: number
}
const frame = () => document.querySelector('.page')

/** SCR-facts, the overview of the team. A player takes its place until "Back". spec: SCOUT-012, SCOUT-020, SCOUT-023, DRAFT-008 */
export function Facts(props: TeamProps) {
  const { view, onView, onPage } = props
  const page = useFacts(props)
  const [all, setAll] = useState(false)
  const left = useRef<Left | null>(null)
  const { player } = view
  const away = player !== null || view.tab !== null
  /** spec: SCOUT-023.S2 */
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
        open={player}
        onOpen={(next) => onView({ ...view, player: next })}
        onBack={() => {
          // The page was left before it was shown again, so nothing is remembered.
          left.current ??= { id: idOfTarget({ player: { id: player.player }, champion: null }), top: 0 }
          onView({ ...view, player: null })
        }}
        onKeep={() => onView(inTab(view, player))}
      />
    )
  }
  if (!page) return null
  if (page.kind === 'noTeam') return <NoTeam page="facts" own={page.own} onTeams={() => onPage('teams')} />
  return <Overview {...props} {...{ page, all }} onAll={setAll} onLeave={(id) => (left.current = { id, top: frame()?.scrollTop ?? 0 })} />
}

interface OverviewProps extends TeamProps {
  page: FactsPage
  all: boolean
  onAll(all: boolean): void
  /** A player is about to take the place of this page. `id`: of what was clicked. */
  onLeave(id: string): void
}

function Overview({ status, sync, locale, view, onView, onPage, page, all, onAll, onLeave }: OverviewProps) {
  const { t } = useTranslation()
  const [said, say] = useState('')
  const attempt = pictureAttempt(status, sync)
  const { team, lanes, own } = page
  const onTeams = () => onPage('teams')

  const heading = useRef<HTMLHeadingElement>(null)
  /** What has the focus. With new numbers it can move to another place, or go. spec: NFR-ACC-001.S1 */
  const held = useRef<string | null>(null)
  useEffect(() => {
    if (held.current === null || view.tab !== null || !isFocusLost()) return
    const target = document.getElementById(held.current) ?? heading.current
    target?.focus({ preventScroll: true })
  })

  /** spec: SCOUT-023.S1, SCOUT-023.S3 */
  function open(player: OpenPlayer, id: string, tab: boolean) {
    if (tab) {
      say(t('tabs.said', { name: player.name }))
      return onView(withTab(view, player))
    }
    onLeave(id)
    onView(opened({ ...view, team: team.id }, player))
  }
  const openTarget = ({ side, role, player: { id, name }, champion }: Target, tab: boolean) =>
    open({ team: team.id, player: id, name, role, side, champion }, idOfTarget({ player: { id }, champion }), tab)

  /** spec: SCOUT-020 */
  function play(role: Role, side: Side, player: { id: string; name: string }) {
    const { choice } = lanes.find((lane) => lane.role === role)!
    const others = (view.lineups[team.id] ?? []).filter((id) => !choice[side].some((each) => each.id === id))
    // From here on this team stays, also when another one gets an earlier match.
    onView({ ...view, team: team.id, lineups: { ...view.lineups, [team.id]: [...others, player.id] } })
    say(t('comparison.said.plays', { name: player.name, role: t(`role.${role}`) }))
  }

  function mark(marked: Marked) {
    const stand = lanes.flatMap(({ theirs, ours }) => [...theirs, ...ours]).filter((use) => isMarked(use, marked)).length
    onView({ ...view, marked })
    say(marked === 'all' ? t('over.said.all') : t('over.said.marked', count(locale, stand)))
  }

  /** The newest game is the one to go on with. */
  async function openMatch(match: TeamMatch | null) {
    const { fixtures } = match ? await window.api.getFixtures() : { fixtures: [] }
    const game = fixtures.find(({ id }) => id === match?.id)?.games.at(-1)?.number ?? 1
    onView({ ...view, fixture: match && { id: match.id, game } })
    onPage('matches')
  }

  return (
    <div
      className="comparison"
      onFocus={({ target }) => (held.current = target.id || null)}
      onBlur={() => (held.current = null)}
    >
      <Bar
        {...{ heading, locale }}
        match={page}
        onTeam={(id) => onView({ ...view, team: id })}
        onRenew={() => {
          void window.api.renewTeam(team.id)
          say(t('comparison.said.renew', { name: team.name }))
        }}
        onMatch={(match) => void openMatch(match)}
      />
      <p className="said" role="status">
        {said}
      </p>
      {!own && <NoOwn onTeams={onTeams} />}
      <Unplaced names={page.unplaced} />
      <div className="ov-work">
        <Ten {...{ page, all, onAll, attempt, locale }} marked={view.marked} onMarked={mark} onOpen={openTarget} onPlay={play} />
        <Notes
          {...{ page, onTeams, attempt, locale }}
          onOpen={({ who }, id, tab) => {
            const { name } = lanes.find(({ role }) => role === who!.role)!.choice[who!.side].find((each) => each.id === who!.player)!
            open({ team: team.id, name, ...who! }, id, tab)
          }}
        />
      </div>
    </div>
  )
}
