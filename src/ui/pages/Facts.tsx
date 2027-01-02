import { useContext, useEffect, useRef, useState, type ComponentProps } from 'react'
import { useTranslation } from 'react-i18next'
import type { AnalysedTeam } from '../../core/analysis'
import type { Role } from '../../core/match'
import { isWhole } from '../../core/leagueMatch'
import type { TeamMatch } from '../../core/team'
import { Ask } from '../ask/Ask'
import { AskAiButton } from '../chat/AskAiButton'
import { Loading } from '../analysis/Loading'
import { Pool } from '../analysis/Pool'
import { Questions } from '../analysis/Questions'
import { SECOND, TeamsBar } from '../analysis/TeamsBar'
import { useTeamWords, type OpenWho } from '../analysis/words'
import { isFocusLost } from '../comparison/focus'
import { rowsOf } from '../comparison/rows'
import { NoOwn } from '../comparison/Missing'
import { OpensTabs } from '../comparison/PlayerName'
import { Ten } from '../comparison/Ten'
import { Unplaced } from '../comparison/Unplaced'
import { WhoPlays } from '../comparison/WhoPlays'
import { useAnalysis, type Analysed } from '../comparison/useAnalysis'
import { inTurn } from '../matches/keeper'
import { LiveContext } from '../matches/live'
import { gameToOpen } from '../matches/MatchList'
import { matchDay } from '../matches/words'
import { PlayerResults } from '../OwnResults'
import { pictureAttempt } from '../PageBar'
import { PageName } from '../PageName'
import { preparedFor, Preparation } from '../preparation/Preparation'
import { Parts } from '../Parts'
import { stays } from '../stays'
import { ownName } from '../teams/ownName'
import { PARTS, type Marked, type Order, type Part, type Side, type TeamProps } from '../teams'
import { ago, count } from '../time'
import { Tip } from '../Tip'
import { Tournament } from '../tournament/Tournament'
import { useNow } from '../useNow'
import { useShowing } from '../useShowing'

interface FactsProps extends TeamProps {
  /** To connect an own AI. spec: ASK-008.S1 */
  onSettings(): void
}

/** SCR-facts, the overview of the team: one team, or two side by side. spec: SCOUT-012, SCOUT-025, SCOUT-029, SCOUT-030, SCOUT-033, SCOUT-034, SCOUT-054, DRAFT-008 */
export function Facts(props: FactsProps) {
  const answer = useAnalysis(props)
  return answer ? <Overview {...props} {...answer} /> : null
}

function Overview({ status, sync, locale, view, onView, onPage, onSettings, choices, page }: FactsProps & Analysed) {
  const { t, i18n } = useTranslation()
  const [said, say] = useState('')
  const attempt = pictureAttempt(status, sync)
  const words = useTeamWords(page?.teams ?? [])
  // spec: SCOUT-008.S1, A-344 — Face-off opens all players of both teams.
  useShowing(page?.teams.map(({ id }) => id) ?? [])
  const onTeams = () => onPage('teams')

  const heading = useRef<HTMLHeadingElement>(null)
  /** What has the focus. With new numbers it can move to another place, or go. spec: NFR-ACC-001.S1 */
  const held = useRef<string | null>(null)
  useEffect(() => {
    if (held.current === null || view.tab !== null || !isFocusLost()) return
    const target = document.getElementById(held.current) ?? heading.current
    target?.focus({ preventScroll: true })
  })

  // Which teams are shown is said once they are there.
  const shown = words.map(({ name }) => name)
  const before = useRef(shown.join())
  useEffect(() => {
    if (before.current === shown.join()) return
    before.current = shown.join()
    if (shown.length > 0) say(t(shown.length === 1 ? 'ana.said.alone' : 'ana.said.two', { name: shown[0], other: shown[1] }))
  }, [shown.join()])

  function choose(analysed: string[]) {
    // The button that removed the team is gone with it.
    held.current = SECOND
    onView({ ...view, analysed, hidden: null, poolOf: 0 })
  }
  const hide = (hidden: string | null) => onView({ ...view, hidden, poolOf: 0 })

  const openPlayer = useContext(OpensTabs)
  const open: OpenWho = ({ id: player, name, role }, i, champion, _, tab) => {
    const team = page!.teams[i]!
    // The details of an enemy name our answers, those of one of us how they stand against the enemy. spec: SCOUT-023.S4
    const enemy = team.own ? (page!.teams.find(({ own }) => !own)?.id ?? null) : team.id
    openPlayer({ team: enemy, player, name, role, side: team.own ? 'us' : 'them', champion }, tab)
  }

  /** Who of a team was chosen, on this page before the next match. spec: IMP-004.S1 */
  const chosenOf = ({ id, lineup }: AnalysedTeam) => (view.lineups[id]?.length ? view.lineups[id] : lineup)
  /** spec: SCOUT-020 */
  function play(role: Role, side: Side, player: { id: string; name: string }) {
    const { choice } = page!.lanes.find((lane) => lane.role === role)!
    const team = page!.teams.find((each) => each.side === side)!
    const others = chosenOf(team).filter((id) => !choice[side].some((each) => each.id === id))
    onView({ ...view, lineups: { ...view.lineups, [team.id]: [...others, player.id] } })
    say(t('comparison.said.plays', { name: player.name, role: t(`role.${role}`) }))
  }

  /** What was chosen here stays here until it is kept for the match. spec: IMP-004.S1 */
  async function keepFor(match: TeamMatch, team: string, players: string[], members: string[]) {
    const { fixtures, writtenBy } = await window.api.getFixtures()
    const fixture = fixtures.find(({ id }) => id === match.id)
    if (!fixture) return say(t('matches.problem.gone'))
    if (writtenBy[match.id]) return say(t('league.problem.written'))
    try {
      await inTurn(() => window.api.setFixtureLineup(match.id, [...fixture.lineup.filter((id) => !members.includes(id)), ...players]))
    } catch {
      return say(t('matches.problem.failed'))
    }
    const { [team]: _, ...lineups } = view.lineups
    onView({ ...view, lineups })
    say(t('five.kept'))
  }

  function mark(marked: Marked) {
    const shown = page!.lanes.flatMap(({ theirs, them, ours, us }) => [rowsOf(theirs, them, marked, view.order), rowsOf(ours, us, marked, view.order)]).flat()
    onView({ ...view, marked })
    say(marked === 'all' ? t('over.said.all') : t('over.said.marked', count(locale, shown.length)))
  }
  function sort(order: Order) {
    onView({ ...view, order })
    say(t(`only.said.${order}`))
  }

  /** The newest game is the one to go on with. */
  async function openMatch(team: string, match: TeamMatch | null) {
    const { fixtures } = match ? await window.api.getFixtures() : { fixtures: [] }
    const game = fixtures.find(({ id }) => id === match?.id)?.games.at(-1)?.number ?? 1
    onView({ ...view, team, fixture: match && { id: match.id, game } })
    onPage('matches')
  }

  // spec: MATCH-013.S1, MATCH-013.S5 — the second team: the last of the chosen ones that is not the own one.
  const live = useContext(LiveContext)
  const others = view.analysed.flatMap((id) => choices.teams.find((team) => !team.own && team.id === id) ?? [])
  const second = others.at(-1)
  const coming = second?.match && second.match.daysLeft >= 0 && second.match.id !== live.fixture?.id ? second.match : null
  const isBack = others.some(({ id }) => id === live.fixture?.team.id)
  async function setLive(id: string) {
    const next = await live.set(id)
    if (!next) return say(t('matches.problem.failed'))
    onView({ ...view, fixture: { id, game: gameToOpen(next) } })
    onPage('matches')
  }
  function backToLive() {
    onView({ ...view, fixture: { id: live.fixture!.id, game: live.game } })
    onPage('matches')
  }

  const isAlone = page?.teams.length === 1
  const lineup = page?.teams.flatMap(chosenOf) ?? []
  const us = page?.teams.find(({ own }) => own)
  const them = page?.teams.find(({ own }) => !own)
  /** As the teams are lined up here. spec: ASK-011.S5 */
  const asked: ComponentProps<typeof AskAiButton> | null =
    us && them
      ? { about: { kind: 'match', team: them.id, fixture: null, lineup }, subject: { kind: 'match', name: them.name, date: them.match?.date ?? null } }
      : isAlone
        ? { about: { kind: 'team', team: page!.teams[0]!.id, lineup }, subject: { kind: 'team', name: page!.teams[0]!.name, own: us !== undefined } }
        : null
  const nameOf = (part: Part) => t(`ana.part.${part}`)
  // Only there stand values of champions. spec: SCOUT-034.S3
  const isAsked = view.part === 'prep' && preparedFor(choices, view.analysed, view.hidden).lack === null
  const hasValues = view.part === 'pool' || isAsked
  const props = { onOpen: open, attempt, locale }
  return (
    <div className="comparison" onFocus={({ target }) => (held.current = target.id || null)} onBlur={() => (held.current = null)}>
      <header ref={stays} className="bar">
        <div className="top">
          <PageName page="facts" heading={heading} />
          <span className="hint">{t('ana.before')}</span>
          {isBack && (
            <button type="button" onClick={backToLive}>
              {t('live.back')}
            </button>
          )}
          {coming && (
            <button type="button" aria-label={t('matches.open.label', { text: t('live.set'), name: second!.name })} onClick={() => void setLive(coming.id)}>
              {t('live.set')}
            </button>
          )}
          {asked && <AskAiButton {...asked} />}
          {page && (
            <Checked
              loading={page.teams.some(({ loading }) => loading !== null)}
              // Of two teams the older one: that is what there is to renew.
              loadedAt={page.teams.reduce((old: number | null, { loadedAt }) => (old === null || loadedAt === null ? null : Math.min(old, loadedAt)), page.teams[0]!.loadedAt)}
              onRenew={() => {
                for (const { id } of page.teams) void window.api.renewTeam(id)
                say(t('comparison.said.renew', { name: shown.join(', ') }))
              }}
            />
          )}
        </div>
      </header>
      <p className="said" role="status">
        {said}
      </p>
      <TeamsBar {...{ choices, page, locale }} analysed={view.analysed} hidden={view.hidden} onChoose={choose} onHide={hide} onMatch={(team, match) => void openMatch(team, match)} />
      {!choices.teams.some(({ own }) => own) && <NoOwn onTeams={onTeams} />}
      {page && (
        <>
          <Loading teams={page.teams} locale={locale} />
          <Parts label={t('ana.parts')} parts={PARTS} part={view.part} nameOf={nameOf} onPart={(part) => onView({ ...view, part })}>
            {hasValues && <PlayerResults view={view} onView={onView} />}
          </Parts>
          <div className="squads">
            {page.teams.map((team) => {
              // Of our own team alone nobody knows which match is meant.
              const match = page.teams.find(({ own }) => !own)?.match ?? null
              return (
                <WhoPlays
                  key={team.id}
                  id={team.id}
                  name={team.own ? ownName(t, team.name) : team.name}
                  lineup={chosenOf(team)}
                  onLineup={(players) => onView({ ...view, lineups: { ...view.lineups, [team.id]: players } })}
                  changes={[page]}
                  after={(players, members) =>
                    match &&
                    match.daysLeft >= 0 &&
                    isWhole(players.length) &&
                    (view.lineups[team.id]?.length ?? 0) > 0 && (
                      <button type="button" onClick={() => void keepFor(match, team.id, players, members)}>
                        {t('five.keep', { day: matchDay(i18n.language, match.date) })}
                      </button>
                    )
                  }
                  locale={locale}
                />
              )
            })}
          </div>
          <Unplaced names={page.unplaced} teams={page.teams} />
          {view.part === 'tournament' && <Tournament {...{ page, status, sync, attempt, locale }} />}
          {view.part === 'pool' && (
            <Pool
              {...{ ...props, page }}
              team={view.poolOf}
              onTeam={(poolOf) => onView({ ...view, poolOf })}
              filter={view.poolFilter}
              onFilter={(poolFilter) => onView({ ...view, poolFilter })}
            />
          )}
          {view.part === 'facts' && <Questions {...props} {...{ page, onTeams }} />}
          {view.part === 'prep' && <Preparation {...{ choices, view, onView, status, sync, locale, attempt, onTeams }} />}
          {view.part === 'players' && <Ten {...props} page={page} lane={view.lane} onLane={(lane) => onView({ ...view, lane })} marked={view.marked} onMarked={mark} order={view.order} onOrder={sort} onPlay={play} />}
          {view.part === 'ai' && (
            <Ask
              {...props}
              {...{ onTeams, onSettings }}
              teams={page.teams}
              lineup={lineup}
              appBans={new Set(page.bans.flatMap(({ champion, verdict }) => (verdict === 'worth' ? champion.id : [])))}
              changes={[sync, status]}
            />
          )}
        </>
      )}
    </div>
  )
}

/** How old the data is. */
function Checked({ loadedAt, loading, onRenew }: { loadedAt: number | null; loading: boolean; onRenew(): void }) {
  const { t } = useTranslation()
  const now = useNow()
  return (
    <span className="end">
      <span className="hint">
        {loadedAt === null
          ? t(loading ? 'comparison.games.follow' : 'comparison.checked.never')
          : t(loading ? 'comparison.checked.more' : 'comparison.checked', { ago: ago(t, loadedAt, now) })}
      </span>
      <Tip text={t('comparison.renew.meaning')} onClick={onRenew}>
        {t('comparison.renew')}
      </Tip>
    </span>
  )
}
