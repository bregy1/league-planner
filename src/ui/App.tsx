import { Activity, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Role } from '../core/match'
import { FIRST_FILTERS, type AppState, type Champion, type Filters, type OpponentKind, type Screen } from '../core/types'
import { AddAccount } from './AddAccount'
import { restoredNote } from './Backup'
import { FIRST_BLIND_VIEW } from './blind'
import { PageTabs, TeamTabs } from './comparison/Tabs'
import { FIRST_COUNTER_VIEW } from './counters'
import { CrashNotice } from './CrashNotice'
import type { Place } from './docs/Tutorial'
import { FIRST_POOL_VIEW } from './MyChampions'
import type { OpensChampions } from './PageBar'
import { BlindPick } from './pages/BlindPick'
import { ChampionPage } from './pages/ChampionPage'
import { CounterPick } from './pages/CounterPick'
import { DataProblem } from './pages/DataProblem'
import { Facts } from './pages/Facts'
import { Labels } from './pages/Labels'
import { About } from './pages/About'
import { AskAi } from './pages/AskAi'
import type { Topic as MathsTopic } from '../core/maths'
import { OpensMaths } from './maths/opens'
import { chooseTopic, Docs } from './pages/Docs'
import { Matches } from './pages/Matches'
import { LiveGame } from './pages/LiveGame'
import { Guests } from './pages/Guests'
import { Overview } from './pages/Overview'
import { Profile } from './pages/Profile'
import { Pool } from './pages/Pool'
import { Modes } from './pages/Modes'
import { Reality } from './pages/Reality'
import { LiveContext, LiveEntry, useLiveMatch } from './matches/live'
import { SharesRatings } from './ask/Rate'
import { WindowsLocale } from './Smurf'
import { Settings, type SettingsPlace } from './pages/Settings'
import { Setup } from './pages/Setup'
import { Synergies } from './pages/Synergies'
import { Teams } from './pages/Teams'
import { Strengths } from './pages/Strengths'
import { areaOf, Shell, TEAM_PAGES, type Area, type Page, type SoloPage } from './Shell'
import { Unsaved } from './Unsaved'
import { keyOf, opened as withOpened, withoutTab } from './comparison/openPlayers'
import { FIRST_TEAM_VIEW, isChat, isGame, isProfile, profileOf, type OpenPage, type TabView } from './teams'
import { useEntries } from './useEntries'
import { useWayBack } from './useWayBack'

const HIGHLIGHT_TIME = 8_000
/** What a tab shows, for the log. */
const screenOf = (open: OpenPage): Screen => (isGame(open) ? 'game' : isChat(open) ? 'ai' : isProfile(open) ? 'profile' : 'player')
/** The page of a champion takes the place of the page it was opened from. Its filters are its own, so that the other page stays as it was left. spec: STAT-015.S3 */
interface Opened {
  champion: Champion
  from: SoloPage
  filters: Filters
}

export function App() {
  const [state, setState] = useState<AppState>()
  const [page, openPage] = useState<Page>(restoredNote?.from ?? 'overview')
  /** The page that says that a saved file is back, until another one is opened. spec: SET-027.S3 */
  const [restored, setRestored] = useState(restoredNote)
  const [area, setArea] = useState<Area>('solo')
  /** spec: SCOUT-021.S1 — the page shown last in each area. */
  const [last, setLast] = useState<Record<Area, Page>>({ solo: 'overview', team: 'teams' })
  const [filters, setFilters] = useState(FIRST_FILTERS)
  /** Of its own, because that page always shows one role, and the others show all of them. spec: STAT-039.S1, STAT-007.S5 */
  const [strengthsRole, setStrengthsRole] = useState<Role | null>(null)
  const strengthsFilters = useMemo(() => ({ ...filters, role: strengthsRole }), [filters, strengthsRole])
  /** On every page of a champion. spec: STAT-017.S8 */
  const [opponents, setOpponents] = useState<OpponentKind>('lane')
  const [poolView, setPoolView] = useState(FIRST_POOL_VIEW)
  const [counterView, setCounterView] = useState(FIRST_COUNTER_VIEW)
  const [blindView, setBlindView] = useState(FIRST_BLIND_VIEW)
  const [teamView, setTeamView] = useState(FIRST_TEAM_VIEW)
  const live = useLiveMatch(teamView)
  const entries = useEntries()
  const [opened, setOpened] = useState<Opened | null>(null)
  const wayBack = useWayBack(opened !== null)
  /** The page with the button that opened the counter pick. It stays behind it. spec: SET-034.S3 */
  const [counterFrom, setCounterFrom] = useState<Page | null>(null)
  const counterBack = useWayBack(counterFrom !== null)
  /** The guest whose strengths led to the counter pick, by their tab. */
  const counterTab = useRef<string | null>(null)
  /** The games and guests that are open in the area Solo. spec: GAME-001, LOOK-001.S1 */
  const [soloView, setSoloView] = useState<TabView>({ tabs: [], tab: null })
  const [adding, setAdding] = useState(false)
  /** What the settings are to show when an entry of the status bar opened them. spec: SET-003.S2, SET-005.S5 */
  const [settingsAt, setSettingsAt] = useState<SettingsPlace | null>(null)
  const onArrived = useCallback(() => setSettingsAt(null), [])
  /** How often a button led to a topic of the docs. The page is made anew for it. spec: GAME-013.S3 */
  const [docsOpened, setDocsOpened] = useState(0)
  /** The tutorial about the key is in the place of the settings. spec: SET-032.S6 */
  const [whyKey, setWhyKey] = useState(false)
  /** The place in the sidebar for the accounts of an open profile (SCOUT-037.S1). */
  const [profileAccounts, setProfileAccounts] = useState<HTMLDivElement | null>(null)
  const [highlighted, setHighlighted] = useState<string | null>(null)

  const latest = useRef(0)
  const refresh = useCallback(async () => {
    const request = ++latest.current
    const answer = await window.api.getState()
    if (request === latest.current) setState(answer)
  }, [])
  useEffect(() => {
    void refresh()
    return window.api.onChange(() => void refresh())
  }, [refresh])
  useEffect(() => {
    if (highlighted === null) return
    const timer = setTimeout(() => setHighlighted(null), HIGHLIGHT_TIME)
    return () => clearTimeout(timer)
  }, [highlighted])

  /** Opens a page as it was left there: by a button inside another page, or by the switch of the areas. */
  function go(next: Page, of = areaOf(next, area)) {
    openPage(next)
    setCounterFrom(null)
    if (next !== page) setRestored(null)
    // The settings belong to both areas.
    if (next === 'settings') return
    setArea(of)
    setLast((before) => ({ ...before, [of]: next }))
  }
  /** A page that was chosen in the sidebar shows itself, and nothing that was opened inside it. spec: STAT-015.S3 */
  function choose(next: Page) {
    if (next !== opened?.from) wayBack.forget()
    counterBack.forget()
    setOpened(null)
    setWhyKey(false)
    if (next !== 'settings') {
      if (areaOf(next, area) === 'team') setTeamView((now) => ({ ...now, tab: null, fixture: null }))
      else setSoloView((now) => ({ ...now, tab: null }))
    }
    go(next)
  }

  // spec: SET-015 — what is in front of the player.
  const teamPage = area === 'team' ? TEAM_PAGES.find((each) => each === page) : undefined
  const isSolo = !teamPage && page !== 'settings'
  let screen: Screen | undefined
  if (state?.kind === 'dataProblem') screen = 'dataProblem'
  else if (state?.keyEnd === null && !state.sharing) screen = 'setup'
  else if (state && teamPage) {
    const inFront = teamView.tab === null ? undefined : teamView.tabs[teamView.tab]
    screen = inFront ? screenOf(inFront) : teamPage === 'matches' && teamView.fixture ? 'match' : teamPage
  } else if (state) screen = isSolo && soloView.tab !== null ? screenOf(soloView.tabs[soloView.tab]!) : opened && page === opened.from ? 'champion' : page
  useEffect(() => {
    if (screen) void window.api.openedScreen(screen)
  }, [screen])

  if (!state) return null
  if (state.kind === 'dataProblem') return <DataProblem {...state} />
  const ready = state
  const { keyEnd, keyRejected, alwaysAskKey, sharing, locale, status, fetching, accounts, sync, storage, update, aiWriting } = ready
  // spec: TEAM-001.S7 — with a code no key is needed.
  if (keyEnd === null && !sharing) return <Setup folder={storage.folder} onSaved={() => setAdding(accounts.length === 0)} />

  function select(ids: string[]) {
    void window.api.selectAccounts(ids)
    // The tick follows the click at once; the numbers follow as soon as the choice is stored.
    latest.current++
    setState({ ...ready, accounts: accounts.map((account) => ({ ...account, selected: ids.includes(account.id) })) })
  }
  const add = () => setAdding(true)
  const forPage = {
    ...{ accounts, sync, status, locale, filters },
    onFilters: setFilters,
    onAdd: add,
    onSelectAll: () => select(accounts.map(({ id }) => id)),
    onSelectOnly: (id: string) => select([id]),
  }
  const inFront = isSolo && soloView.tab !== null ? soloView.tabs[soloView.tab] : undefined
  const ofGuest = inFront !== undefined && (isProfile(inFront) || (isGame(inFront) && inFront.of !== null))
  /** To where a counter pick was opened, also into the tab of a guest. spec: SET-034.S3 */
  function fromCounter() {
    go(counterFrom!)
    setSoloView((now) => {
      const tab = now.tabs.findIndex((each) => keyOf(each) === counterTab.current)
      return tab === -1 ? now : { ...now, tab }
    })
  }
  const closeGuest = (id: string) =>
    setSoloView((now) => {
      const tab = now.tabs.findIndex((each) => isProfile(each) && each.player === id)
      return tab === -1 ? now : withoutTab(now, tab)
    })
  const forTeams = {
    ...{ status, sync, locale },
    view: teamView,
    onView: setTeamView,
    // Else an open player would cover the page.
    onPage: (next: Page) => {
      setTeamView((now) => ({ ...now, tab: null }))
      go(next)
    },
  }
  /** spec: SET-032.S2 — from a tutorial to what it is about. */
  function openPlace(place: Place | 'matches') {
    if (place === 'matches') return choose('matches')
    choose('settings')
    setSettingsAt(place)
  }
  /** spec: ASK-013.S1 */
  const toOwnAi = () => openPlace('ai')
  const askAi = <AskAi {...{ accounts, status, locale }} onSettings={toOwnAi} />
  const openMaths = (topic: MathsTopic) => {
    chooseTopic(topic)
    setDocsOpened((n) => n + 1)
    choose('docs')
  }
  const docs = <Docs key={docsOpened} status={status} sync={sync} locale={locale} folder={storage.folder} onOpen={openPlace} onPage={choose} />
  /** A page that opens champions. It stays behind the open one. */
  const withChampions = (own: SoloPage, content: (onChampion: OpensChampions['onChampion']) => ReactNode) =>
    (page === own || opened?.from === own || counterFrom === own) && (
      <Activity mode={page === own && !opened ? 'visible' : 'hidden'}>
        {content((champion, first = filters) => {
          wayBack.leave()
          setOpened({ champion, from: own, filters: first })
        })}
      </Activity>
    )
  /** The queue filter of the page that is shown, and none on a page without that filter. spec: ACC-007 */
  const queue = opened?.from === page ? opened.filters.queue : page === 'overview' || page === 'strengths' ? filters.queue : null
  /** spec: STAT-042.S3, SYN-012.S5 — `tab`: with the own champions, or with what the public numbers say. */
  function openCounter(tab: 'mine' | 'general', role: Role, enemy: number) {
    setCounterView({ ...FIRST_COUNTER_VIEW, tab, role, enemy })
    toCounter()
  }
  function toCounter() {
    counterBack.main.current = wayBack.main.current
    counterBack.leave()
    counterTab.current = inFront ? keyOf(inFront) : null
    setSoloView((now) => ({ ...now, tab: null }))
    go('counter')
    setCounterFrom(page)
  }
  /** In the area of the teams, where the profiles of their players are. spec: LIVE-008.S1 */
  function openPlayer(id: string, name: string) {
    setTeamView((now) => withOpened(now, profileOf(id, name)))
    go('teams')
  }
  function toKey() {
    choose('settings')
    setSettingsAt('key')
  }
  const liveOpen = page === 'matches' && teamView.tab === null && live.fixture !== null && teamView.fixture?.id === live.fixture.id
  /** spec: MATCH-013.S3 */
  function openLive() {
    wayBack.forget()
    setOpened(null)
    setTeamView((now) => ({ ...now, tab: null, fixture: { id: live.fixture!.id, game: live.game } }))
    go('matches')
  }
  /** Of the area Team, or behind the counter pick that was opened there. */
  const shownTeam = teamPage ?? TEAM_PAGES.find((each) => each === counterFrom)
  return (
    <LiveContext value={live}>
    <WindowsLocale value={locale}>
    <SharesRatings value={sharing !== null}>
    <OpensMaths value={openMaths}>
    <Shell
      page={page}
      inTab={liveOpen || (teamPage !== undefined && teamView.tab !== null) || (isSolo && soloView.tab !== null)}
      ofGuest={ofGuest}
      live={<LiveEntry live={live} current={liveOpen} onOpen={openLive} locale={locale} />}
      onPage={choose}
      area={area}
      onArea={(next) => go(last[next], next)}
      status={status}
      fetching={fetching}
      onSources={() => {
        choose('settings')
        setSettingsAt('sources')
      }}
      sync={sync}
      update={update}
      aiWriting={aiWriting}
      locale={locale}
      accounts={accounts}
      queue={queue}
      highlighted={highlighted}
      keyRejected={keyRejected}
      sharing={sharing}
      alwaysAskKey={alwaysAskKey}
      onKey={toKey}
      onSelect={select}
      onAdd={add}
      notice={<Unsaved entries={entries} />}
      main={wayBack.main}
      profileAccounts={setProfileAccounts}
    >
      {ready.crashed && <CrashNotice />}
      <PageTabs
        {...{ accounts, status, sync, locale }}
        page={isSolo ? page : last.solo}
        view={soloView}
        onView={setSoloView}
        shown={isSolo}
        onOwnAi={toOwnAi}
        // spec: LOOK-002
        render={(open, does) =>
          isProfile(open) && (
            <Profile key={keyOf(open)} {...{ status, sync, locale, open }} {...does} page="guests" sidebar={profileAccounts} onCounter={(role, enemy) => openCounter('general', role, enemy)} />
          )
        }
      >
        {opened && page === opened.from && (
          <ChampionPage
            key={opened.champion.id}
            {...forPage}
            champion={opened.champion}
            from={opened.from}
            onBack={() => setOpened(null)}
            filters={opened.filters}
            onFilters={(next) => setOpened({ ...opened, filters: next })}
            opponents={opponents}
            onOpponents={setOpponents}
          />
        )}
        {withChampions('overview', (onChampion) => (
          <Overview {...forPage} folder={storage.folder} restored={restored?.from === 'overview' ? restored.kept : undefined} onChampion={onChampion} />
        ))}
        {withChampions('strengths', (onChampion) => (
          <Strengths
            {...forPage}
            filters={strengthsFilters}
            onFilters={({ role, ...next }) => {
              setStrengthsRole(role)
              setFilters({ ...next, role: filters.role })
            }}
            onChampion={onChampion}
            onCounter={(role, enemy) => openCounter('mine', role, enemy)}
          />
        ))}
        {withChampions('pool', (onChampion) => (
          <Pool {...forPage} onChampion={onChampion} view={poolView} onView={setPoolView} />
        ))}
        {/* spec: CNTR-006.S5 — with an enemy it stays behind the other pages. Without one it begins anew, with the keyboard in the search. */}
        {(page === 'counter' || counterView.enemy !== null) && (
          <Activity mode={page === 'counter' ? 'visible' : 'hidden'}>
            <CounterPick {...forPage} view={counterView} onView={setCounterView} onBack={counterFrom ? fromCounter : undefined} entries={entries} onPool={() => go('pool')} />
          </Activity>
        )}
        {(page === 'blind' || counterFrom === 'blind') && (
          <Activity mode={page === 'blind' ? 'visible' : 'hidden'}>
            <BlindPick
              {...forPage}
              view={blindView}
              onView={setBlindView}
              // spec: CNTR-017.S2 — a known lane opponent is a counter pick.
              onCounter={(role) => {
                setCounterView({ ...FIRST_COUNTER_VIEW, role })
                toCounter()
              }}
            />
          </Activity>
        )}
        {/* spec: LIVE-004.S4 — behind the counter pick it is not in front, so nothing is asked. */}
        {(page === 'live' || counterFrom === 'live') && (
          <Activity mode={page === 'live' ? 'visible' : 'hidden'}>
            <LiveGame {...forPage} entries={entries} onCounter={(role, enemy) => openCounter('mine', role, enemy)} onPlayer={openPlayer} onKey={toKey} />
          </Activity>
        )}
        {/* A game opened from it is in a tab, and the page is as it was when that closes. */}
        {page === 'guests' && <Guests {...{ accounts, sync, status, locale }} onOwn={() => choose('overview')} onDeleted={closeGuest} />}
        {page === 'modes' && <Modes {...forPage} />}
        {page === 'reality' && <Reality accounts={accounts} sync={sync} status={status} locale={locale} onAdd={add} />}
        {isSolo && page === 'ai' && askAi}
        {isSolo && page === 'docs' && docs}
        {isSolo && page === 'about' && <About onOpen={choose} />}
      </PageTabs>
      {shownTeam && (
        <Activity mode={teamPage ? 'visible' : 'hidden'}>
          <TeamTabs {...forTeams} page={shownTeam} accounts={accounts} sidebar={profileAccounts} onCounter={(role, enemy) => openCounter('general', role, enemy)} onOwnAi={toOwnAi}>
            {shownTeam === 'teams' && <Teams {...forTeams} accounts={accounts} />}
            {shownTeam === 'facts' && <Facts {...forTeams} onSettings={() => go('settings')} />}
            {shownTeam === 'matches' && <Matches {...forTeams} />}
            {shownTeam === 'labels' && <Labels {...forTeams} />}
            {shownTeam === 'ai' && askAi}
            {shownTeam === 'docs' && docs}
            {shownTeam === 'about' && <About onOpen={choose} />}
            {shownTeam === 'synergies' && (
              <Synergies
                {...forTeams}
                onCounter={(role, enemy) => openCounter('general', role, enemy)}
              />
            )}
          </TeamTabs>
        </Activity>
      )}
      {page === 'settings' && (
        <Settings
          {...{ keyEnd, keyRejected, alwaysAskKey, sharing, storage, update, aiWriting, locale, onArrived }}
          at={settingsAt}
          why={whyKey}
          onWhy={setWhyKey}
          sources={status.sources}
          restored={restored?.from === 'settings' ? restored.kept : null}
          backup={ready.backup}
        />
      )}
      {adding && (
        <AddAccount
          onAdded={(id, existed) => setHighlighted(existed ? id : null)}
          onClose={() => setAdding(false)}
        />
      )}
    </Shell>
    </OpensMaths>
    </SharesRatings>
    </WindowsLocale>
    </LiveContext>
  )
}
