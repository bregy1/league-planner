import { countSeasons } from '../core/seasons'
import { lpOfGames, type LpOfGame } from '../core/lp'
import { QUEUES, RANK_QUEUES, regionOfMatch, ROLES, sameRiotId, seasonAt, type Role } from '../core/match'
import type { RegionId } from '../core/regions'
import { canBeSent, cleanKey, keyEnd, parseRiotId, patchName, withState } from '../core/rules'
import {
  accountNumbers,
  afterLane,
  byLength,
  championsByAccount,
  championsPlayed,
  compareNumbers,
  countQueues,
  filterGames,
  kda,
  matchups,
  perMinute,
  rolesPlayed,
  type Game,
  type OtherGame,
} from '../core/stats'
import { matchupsOf as pairsOf } from '../core/advice'
import { blindOf, blindRates } from '../core/blind'
import { blindPicks } from '../core/blindPick'
import { createCounters, strengths, turnedRound, type Strengths } from '../core/counters'
import { USUAL, usualNumbers, type GameDetail } from '../core/game'
import type { Minutes } from '../core/minutes'
import { guideAddress } from '../core/guide'
import { againstEnemy, laneRows, type LaneCounters, type LaneSource } from '../core/laneCounters'
import { heldBack, learningPlan, poolMembers, poolNumbers, poolOffer, type PoolMember } from '../core/pool'
import { highestPast, rankHistory } from '../core/seen'
import { MOST_PLAYED } from '../core/strong'
import { dayOf } from '../core/team'
import type { GuestInfo } from '../core/guest'
import { PUBLIC_SOURCES } from '../core/types'
import type {
  Account,
  AddResult,
  AppState,
  BlindPick,
  Champion,
  ChampionPage,
  ChampionPool,
  CounterPick,
  Empty,
  EmptyReason,
  Filters,
  KeyResult,
  Mark,
  Matchup,
  OpponentKind,
  Overview,
  PageWish,
  PoolStatus,
  AddedStatus,
  Profile,
  Seasons,
  SideBySide,
  ProfileChoice,
  PublicState,
  RecentGame,
  Results,
  Scope,
} from '../core/types'
import type { AccountRow, Store } from '../data/store'
import type { StoredPlayer } from '../data/teams'
import type { DataDragon } from '../sources/dataDragon'
import { SourceError } from '../sources/http'
import type { Clock } from '../sources/limiter'
import { isLanePage } from '../sources/metabot'
import { readCourse, type Riot, type RiotAccount } from '../sources/riot'
import type { CounterLoad, Wanted, WantedPartner } from './counterLoad'
import { isFriend } from './friends'
import type { KeyStore } from './keyStore'
import { logError } from './log'
import type { LaneLoad } from './laneLoad'
import type { NormalLoad } from './normalLoad'
import type { PastLoad } from './pastLoad'
import { enemiesInOrder, isOwnShown, knownChampions, membersOfTeam, oftenPlayed, outstanding, playedMost, playerOfRole, seatedAs, withSolo, type RecordedAccount, type Member } from './roster'
import type { Sync } from './sync'
import type { TeamLoad } from './teamLoad'

const DAY = 24 * 60 * 60 * 1000
/** spec: A-27 — how long the player waits in front of a dialog. */
/** Three patches. A page that is still in use is loaded again for each of them. spec: CNTR-019.S7 */
const PAGE_COUNTS_FOR = 42 * DAY
const PATIENCE = 5_000
/** The name of the setting. */

/** The games of a page. */
interface Selection {
  kind: 'games'
  accountIds: string[]
  scope: Scope
  games: Game[]
}

/** Without a player ID it is what was typed: nobody has asked Riot yet whether there is such a player. */
export type FoundAccount = Omit<RiotAccount, 'puuid'> & { puuid: string | null }

/** Asks Riot for an account while the player is waiting. */
export function createLookUp({ store, riot, clock, shares, changed }: Pick<Parts, 'store' | 'riot' | 'clock' | 'shares' | 'changed'>) {
  return async (region: RegionId, input: string): Promise<FoundAccount | Extract<AddResult, { ok: false }>> => {
    const riotId = parseRiotId(input)
    if (!riotId) return { ok: false, reason: 'format' }
    // The others know it, or one of them looks it up. spec: TEAM-003.S3
    const unasked = { ...riotId, puuid: null }
    if (!riot.canAsk() && shares?.()) return unasked
    try {
      return await riot.findAccount(region, riotId.name, riotId.tag, { patience: PATIENCE })
    } catch (error) {
      if (!(error instanceof SourceError)) throw error
      const { problem } = error
      if (problem === 'notFound') return { ok: false, reason: 'notFound' }
      if (problem === 'limit') return { ok: false, reason: 'wait', seconds: error.waitSeconds }
      await store.recordError('riot', clock.now(), problem)
      changed()
      if (problem === 'rejected' && shares?.()) return unasked
      if (problem === 'offline' || problem === 'rejected') return { ok: false, reason: problem }
      return { ok: false, reason: 'fault' }
    }
  }
}

/** Whether a stored account is the one Riot described. Without a player ID only the name can tell. */
const isSame = (row: AccountRow, region: RegionId, found: FoundAccount) =>
  row.puuid === null || found.puuid === null
    ? row.region === region && sameRiotId(`${row.name}#${row.tag}`, `${found.name}#${found.tag}`)
    : row.puuid === found.puuid

/** The loader of the teams must not write for an account that is being deleted or put together. */
export async function whileStill<T>(teamLoad: Pick<TeamLoad, 'start' | 'stop'> | undefined, change: () => Promise<T>): Promise<T> {
  await teamLoad?.stop()
  try {
    return await change()
  } finally {
    teamLoad?.start()
  }
}

/** spec: CNTR-001.S1, CNTR-008.S2, CNTR-012 — `members`: what is to be loaded; `shown`: whose numbers are on the page. */
export async function publicStateOf(store: Store, loading: boolean, members: Loaded[], shown: Loaded[]): Promise<PublicState> {
  const loads = (await store.publicLoads()).filter(({ loadedAt }) => loadedAt !== null)
  const states = (await store.sources()).map(withState)
  const of = ({ champion, role }: Loaded) => loads.filter((load) => load.championId === champion.id && load.role === role)
  return {
    loading,
    loaded: members.filter((member) => of(member).length > 0).length,
    wanted: members.length,
    sources: PUBLIC_SOURCES.map((source) => {
      const used = shown.flatMap(of).filter((load) => load.source === source)
      const oldest = used.toSorted((a, b) => a.loadedAt! - b.loadedAt!)[0]
      const failing = states.some((state) => state.source === source && state.state === 'failing')
      return { source, patch: oldest?.patch ?? null, loadedAt: oldest?.loadedAt ?? null, failing }
    }),
  }
}

/** A champion in a role, as the public numbers are stored. */
interface Loaded {
  champion: { id: number }
  role: Role | null
}

interface Parts {
  store: Store
  keys: KeyStore
  riot: Riot
  sync: Sync
  dataDragon: DataDragon
  counterLoad: Pick<CounterLoad, 'start' | 'isRunning' | 'open' | 'isAsking' | 'want' | 'click' | 'onTheWay'>
  laneLoad: Pick<LaneLoad, 'open' | 'isAsking'>
  /** Stood still while something is written that it writes as well. A profile also asks what is still to come. */
  teamLoad?: Pick<TeamLoad, 'start' | 'stop' | 'state'>
  pastLoad: Pick<PastLoad, 'open' | 'stateOf'>
  normalLoad: Pick<NormalLoad, 'load' | 'cancel' | 'state'>
  /** What the profile of a guest says about it. Null: this is no guest. spec: LOOK-002 */
  guestInfo?(id: string): Promise<GuestInfo | null>
  clock: Clock
  /** There is an activation code, so the others can look for what this app cannot ask Riot for. spec: TEAM-003.S3 */
  shares?(): boolean
  locale(): string
  /** Something was loaded that the others may not have. spec: TEAM-011.S4 */
  loaded(): void
  /** Called when something changed that the screens show. */
  changed(): void
}

export function createService({ store, keys, riot, sync, dataDragon, counterLoad, laneLoad, teamLoad, pastLoad, normalLoad, guestInfo, clock, shares, locale, loaded, changed }: Parts) {
  const shownAccounts = async () => (await store.accounts()).filter(isOwnShown)

  /** A player of a team, or a guest, who is shown in the same way. spec: LOOK-002 */
  async function playerOf(id: string): Promise<Pick<StoredPlayer, 'name' | 'me' | 'accounts'> | undefined> {
    const player = (await store.teams.list()).flatMap(({ players }) => players).find((player) => player.id === id)
    if (player) return player
    const guest = (await store.guests.list()).find((each) => each.id === id)
    return guest && { name: guest.accounts[0]!.name, me: false, accounts: guest.accounts }
  }

  /**
   * Whose games a page shows: the own accounts as ticked in the sidebar, or those of a player of a team or a guest, ticked as
   * in their profile. spec: SCOUT-037.S1, SCOUT-037.S5, LOOK-002
   */
  async function accountsOf(of?: ProfileChoice | null): Promise<AccountRow[]> {
    if (!of) return shownAccounts()
    const player = await playerOf(of.player)
    if (!player) return []
    const accounts = player.me ? await shownAccounts() : player.accounts
    return accounts.map((account) => ({ ...account, selected: !of.off.includes(account.id) }))
  }

  const tickedOf = async (of?: ProfileChoice | null) => (await accountsOf(of)).filter((account) => account.selected)

  const lookUp = createLookUp({ store, riot, clock, shares, changed })

  /** What the games of these accounts brought, by the looks at the ranks that this PC has. spec: STAT-045 */
  async function lpOf(accountIds: string[]): Promise<Map<string, LpOfGame>> {
    const looks = await store.rankLooks(accountIds)
    const games = await store.games(accountIds)
    const found = new Map<string, LpOfGame>()
    for (const accountId of accountIds) {
      for (const queue of RANK_QUEUES) {
        const isMine = (each: { accountId: string; queue: string }) => each.accountId === accountId && each.queue === queue
        const seen = looks.filter(isMine)
        // One look alone says nothing, and most accounts have no more.
        if (seen.length < 2) continue
        const ended = games.filter(isMine).map(({ id, startedAt, seconds }) => ({ id, endedAt: startedAt + seconds * 1_000 }))
        for (const [id, lp] of lpOfGames(seen, ended)) found.set(id, lp)
      }
    }
    return found
  }

  async function minutesOf(id: string): Promise<{ riotId: string; minutes: Minutes } | null> {
    const found = await store.details.minutes(id, (error) => logError('data', error))
    if (!found || riot.canAsk()) return found
    const { minutes } = found
    if (minutes.state === 'open') return { ...found, minutes: { state: 'noKey' } }
    return minutes.state === 'stored' && minutes.happened.state === 'open' ? { ...found, minutes: { ...minutes, happened: { ...minutes.happened, state: 'noKey' } } } : found
  }
  /** One request for each match, also when its page was left and opened again meanwhile. */
  const askedMinutes = new Map<string, Promise<boolean>>()
  /** False when there was no answer. */
  async function askMinutes(riotId: string, isStored: boolean): Promise<boolean> {
    try {
      // The server stands in front of the number.
      const { matchId, ...course } = readCourse(await riot.course(regionOfMatch(riotId, 'euw1'), riotId, { priority: 'now', patience: PATIENCE }))
      if (matchId !== riotId) throw new SourceError('unexpected')
      await store.saveCourse(riotId, course, clock.now())
      await store.recordSuccess('riot', clock.now())
      loaded()
      changed()
      return true
    } catch (error) {
      if (!(error instanceof SourceError)) throw error
      const { problem } = error
      if (problem === 'limit') return false
      // What is there already is enough, so there is no second try. spec: GAME-006.S7
      if (problem === 'notFound' || (isStored && problem === 'unexpected')) {
        await store.giveUpCourse(riotId, clock.now())
        return true
      }
      if (problem === 'unexpected') await store.countCourseTry(riotId, clock.now())
      await store.recordError('riot', clock.now(), problem)
      changed()
      return false
    }
  }

  /** What a team stored under a row of its own, for the same person, now belongs to the row that stays. */
  async function merge(rows: AccountRow[], keptId: string): Promise<void> {
    for (const row of rows) if (!row.own && row.id !== keptId) await store.teams.replaceAccount(row.id, keptId, clock.now())
  }

  /** Asks for the current patch at most once a day, or when the source failed (SET-005.S5), and for the champions once per patch. */
  async function refreshPatch(): Promise<void> {
    const source = (await store.sources()).find((s) => s.source === 'dataDragon')
    let version = source?.version ?? null
    try {
      if (!version || !source?.versionAt || source.lastError || clock.now() - source.versionAt >= DAY) {
        version = await dataDragon.latestVersion()
        await store.recordSuccess('dataDragon', clock.now(), version)
        changed()
      }
      if ((await store.championVersion()) === version) return
      await store.saveChampions(version, await dataDragon.champions(version), clock.now())
      await store.recordSuccess('dataDragon', clock.now())
    } catch (error) {
      if (!(error instanceof SourceError)) throw error
      await store.recordError('dataDragon', clock.now(), error.problem)
    }
    changed()
  }

  /** spec: STAT-001, STAT-006, STAT-007 — the games of a page, or why there are none. */
  async function select(filters: Filters, of?: ProfileChoice | null): Promise<Empty | Selection> {
    const accounts = await accountsOf(of)
    const ticked = accounts.filter((account) => account.selected)
    const accountIds = ticked.map(({ id }) => id)
    const all = await store.games(accountIds)
    if (all.length === 0) return { kind: 'empty', reason: await emptyReason(accounts, ticked, Boolean(of)) }
    const games = filterGames(all, filters, clock.now(), await store.currentSeason())
    const oldest = games.at(-1)
    if (!oldest) return { kind: 'empty', reason: 'filtered' }
    return { kind: 'games', accountIds, scope: { accounts: ticked.length, games: games.length, since: oldest.startedAt }, games }
  }

  /** spec: STAT-017 */
  async function matchupsOf(games: Game[], accountIds: string[], kind: OpponentKind, championId?: number): Promise<Matchup[]> {
    return matchups(games, kind === 'lane' ? new Map() : await store.enemies(accountIds, championId), kind)
  }

  /** spec: POOL-010 — keeps what the player entered, for a champion the game has. */
  async function enter(championId: number, write: (at: number) => Promise<void>): Promise<void> {
    if (!(await store.champions()).some(({ id }) => id === championId)) throw new Error('Unknown champion')
    await write(clock.now())
    changed()
  }

  /** What the pages about counters need: the games, the pool and what the sources say about it. */
  async function counterBase(results: Results) {
    const found = await select({ period: 'all', queue: null, role: null })
    if (found.kind === 'empty') return found
    const strength = strengths(await store.championStats())
    const { average, members, held } = await membersOf(store, found.games, strength, clock.now(), results !== 'mine')
    const [values, notes, champions] = await Promise.all([
      store.publicValues(members.map(({ champion }) => champion.id)),
      store.matchupNotes(),
      store.champions(),
    ])
    const names = new Map(champions.map((champion) => [champion.id, champion]))
    const counters = createCounters({ games: found.games, average, values, strength, notes, champions: names, now: clock.now(), results, held })
    return { kind: 'pool' as const, games: found.games, members, counters, names, values, notes, strength, held }
  }

  const publicState = (members: PoolMember[], shown: PoolMember[]) => publicStateOf(store, counterLoad.isRunning(), members, shown)

  /** spec: CNTR-005.S4 — the role with the most own games. */
  const usualRole = (members: PoolMember[], games: (role: Role) => number): Role =>
    ROLES.toSorted((a, b) => games(b) - games(a) || members.filter(({ role }) => role === b).length - members.filter(({ role }) => role === a).length)[0]!

  /** spec: CNTR-016 */
  async function generalCounters(base: Exclude<Awaited<ReturnType<typeof counterBase>>, Empty>, role: Role, enemy: Champion) {
    const { names, strength, notes, held } = base
    const around = await store.valuesAround(enemy.id, role)
    const values = turnedRound(around.filter(({ opponentId }) => opponentId === enemy.id), around.filter(({ championId }) => championId === enemy.id))
    // spec: CNTR-016.S3 — also a champion that is played more in another role.
    const played = new Map<number, number>()
    for (const { champion, role: own } of base.games) if (own === role) played.set(champion.id, (played.get(champion.id) ?? 0) + 1)
    const state = await publicStateOf(store, counterLoad.isAsking(enemy.id, role), [], [{ champion: enemy, role }])
    const everybody = createCounters({ games: [], average: 50, values, strength, notes, champions: names, now: clock.now(), results: 'all', held })
    // spec: CNTR-016.S5 — without an answer about the enemy there is no list.
    const answered = state.sources.some(({ loadedAt }) => loadedAt !== null)
    return { rows: answered ? everybody.everybody(played, role, enemy) : [], public: state }
  }

  /** `asked`: by the player, not by itself. */
  async function update(asked = false): Promise<void> {
    sync.start(undefined, { asked })
    await refreshPatch()
    if (!(await sync.state()).running) counterLoad.start()
  }

  return {
    /** For the pages about the same games that have a service of their own. */
    select,

    /** spec: SET-029.S2 */
    isFriend: async (friends?: string[]) => isFriend(await shownAccounts(), friends),

    async getState(): Promise<Omit<Extract<AppState, { kind: 'ready' }>, 'storage' | 'crashed' | 'update' | 'aiWriting' | 'backup' | 'alwaysAskKey' | 'fetching' | 'sharing'>> {
      const key = keys.load()
      const sources = (await store.sources()).map(withState)
      const version = sources.find((s) => s.source === 'dataDragon')?.version
      return {
        kind: 'ready',
        keyEnd: key === null ? null : keyEnd(key),
        keyRejected: riot.isRejected(),
        locale: locale(),
        status: { patch: version ? patchName(version) : null, storedMatches: await store.countMatches(), sources },
        accounts: (await withSolo(store, await shownAccounts())).map(toAccount),
        sync: await sync.state(),
      }
    },

    /** spec: STAT-001, STAT-002, STAT-005 to STAT-008, STAT-011, STAT-035, STAT-036 */
    async getOverview(filters: Filters, recentGames: number, of?: ProfileChoice | null, withNormals = false): Promise<Overview> {
      const accounts = await tickedOf(of)
      const ticked = accounts.map(({ id }) => id)
      const season = await store.currentSeason()
      // spec: STAT-007.S5
      const chosen = { ...filters, role: null }
      const byQueue = countQueues(filterGames(await store.games(ticked), { ...chosen, queue: null }, clock.now(), season))
      /** Also without a game, as in the first days of a season. spec: STAT-037.S1 — several accounts have no peak together. */
      const one = accounts.length === 1 ? accounts[0]! : null
      const seen = await store.seenRanks()
      const current = season ?? seasonAt(clock.now())
      const known = new Map(await Promise.all(ticked.map(async (id) => [id, await store.pastRanks(id)] as const)))
      const history = one && rankHistory(seen, one.id, filters.queue, current, known.get(one.id))
      const asked = await Promise.all(accounts.filter(({ notFound }) => !notFound).map(async (account) => [account.id, await pastLoad.stateOf(account)] as const))
      const past = { ...highestPast(seen, ticked, filters.queue, current, known), asked: Object.fromEntries(asked) }
      const found = await select(chosen, of)
      // spec: STAT-034.S2, STAT-034.S4, STAT-034.S6 — next to the games that count, and in no number.
      const normals = withNormals && filters.queue === null
      const counted = found.kind === 'empty' ? [] : found.games
      const aside = normals ? filterGames(await store.otherGames(ticked), chosen, clock.now(), season) : []
      const listed = aside.length > 0 ? [...counted, ...aside].sort((a, b) => b.startedAt - a.startedAt) : counted
      const lp = await lpOf(ticked)
      const always = {
        byQueue,
        ...(history && { history }),
        past,
        recent: listed.slice(0, recentGames).map((game) => toRecentGame(game, lp.get(game.id))),
        listed: listed.length,
        ...(normals && { normals: await normalLoad.state(accounts) }),
      }
      if (found.kind === 'empty') return { ...found, ...always }
      const { scope, games, accountIds } = found
      const mostPlayed = championsPlayed(games)
      const mastery = await store.mastery(accountIds)
      const played = new Set(mostPlayed.map(({ champion }) => champion!.id))
      const wins = games.filter(({ win }) => win).length
      return {
        kind: 'numbers',
        ...scope,
        ...always,
        wins,
        losses: games.length - wins,
        mostPlayed,
        mastery: Object.fromEntries(mastery),
        unplayed: filters.queue ? [] : (await store.champions()).filter(({ id }) => mastery.get(id) && !played.has(id)),
        roles: rolesPlayed(games),
      }
    },

    /** spec: STAT-038 */
    async getSideBySide(filters: Filters, of?: ProfileChoice | null): Promise<SideBySide> {
      const accounts = await accountsOf(of)
      const season = await store.currentSeason()
      const games = filterGames(await store.games(accounts.map(({ id }) => id)), { ...filters, role: null }, clock.now(), season)
      const ticked = new Set(accounts.filter(({ selected }) => selected).map(({ id }) => id))
      const counted = games.filter(({ accountId }) => ticked.has(accountId))
      const seen = await store.seenRanks()
      const rows = accounts.map(async ({ id }) => {
        const history = rankHistory(seen, id, 'solo', season ?? seasonAt(clock.now()), await store.pastRanks(id))
        return { id, peak: history?.peak ?? null, since: history?.since ?? null, numbers: accountNumbers(games.filter(({ accountId }) => accountId === id)) }
      })
      return { rows: await Promise.all(rows), combined: accountNumbers(counted), champions: championsByAccount(counted) }
    },

    /** spec: ACC-017 */
    loadNormals: async (of?: ProfileChoice | null, all = false) => normalLoad.load(await tickedOf(of), all),
    stopNormals: async (of?: ProfileChoice | null) => normalLoad.cancel(await tickedOf(of)),

    /** spec: STAT-030.S2, STAT-030.S3 */
    loadPastRanks: (accountId: string, again: boolean) => pastLoad.open(accountId, again),

    /** spec: STAT-032.S1, STAT-032.S7 — whatever is filtered at the moment. */
    async getSeasons(of?: ProfileChoice | null): Promise<Seasons> {
      const ids = (await tickedOf(of)).map(({ id }) => id)
      return { current: await store.currentSeason(), seasons: countSeasons(await store.games(ids)) }
    },

    /** spec: SCOUT-037 */
    async getProfile(playerId: string): Promise<Profile | null> {
      const player = await playerOf(playerId)
      if (!player) return null
      const accounts = await withSolo(store, await accountsOf({ player: playerId, off: [] }))
      const looked = accounts.flatMap(({ notFound, checkedAt }) => (notFound ? [] : [checkedAt]))
      const lookedAt = looked.length > 0 && looked.every((at) => at !== null) ? Math.min(...looked) : null
      const ours = (await store.teams.list()).some(({ kind, players }) => kind === 'own' && players.some(({ id }) => id === playerId))
      return { name: player.name, me: player.me, ours, guest: (await guestInfo?.(playerId)) ?? null, accounts: accounts.map(toAccount), lookedAt }
    },

    /** spec: STAT-016 to STAT-019, STAT-022 */
    async getChampion(filters: Filters, championId: number, opponents: OpponentKind, recentGames: number, of?: ProfileChoice | null): Promise<ChampionPage> {
      const found = await select(filters, of)
      if (found.kind === 'empty') return found.reason === 'filtered' ? { ...found, reason: 'champion' } : found
      const games = found.games.filter(({ champion }) => champion.id === championId)
      const oldest = games.at(-1)
      if (!oldest) return { kind: 'empty', reason: 'champion' }
      return {
        kind: 'numbers',
        accounts: found.scope.accounts,
        games: games.length,
        since: oldest.startedAt,
        ...compareNumbers(games, found.games),
        matchups: await matchupsOf(games, found.accountIds, opponents, championId),
        lane: afterLane(games),
        length: byLength(games),
        recent: games.slice(0, recentGames).map((game) => toRecentGame(game)),
      }
    },

    /** `id`: of a game in a list of games. Null when it cannot be read. spec: GAME-001, GAME-002, GAME-004 */
    async getGame(id: string, of?: ProfileChoice | null): Promise<GameDetail | null> {
      const failed = (error: unknown) => logError('data', error)
      const game = await store.details.one(id, failed)
      if (!game) return null
      const { number, accountId, players, ...rest } = game
      // Without a role there are no games like it.
      const hasRole = Boolean(players.find((player) => player.number === number)?.role)
      const counts = hasRole && game.outcome === 'finished' && (QUEUES as readonly string[]).includes(game.queue)
      // spec: GAME-004.S5
      const accountIds = [...new Set([...(accountId ? [accountId] : []), ...(await tickedOf(of)).map((account) => account.id)])]
      const names = new Map((await store.champions()).map((champion) => [champion.id, champion.name]))
      return {
        ...rest,
        me: number,
        won: players.find(({ win }) => win)?.side ?? null,
        players: players.map(({ championId, championName, win: _win, ...player }) => ({ ...player, champion: { id: championId, name: names.get(championId) ?? championName } })),
        usual: counts ? usualNumbers(await store.details.others(id, accountIds, USUAL.games, failed)) : null,
      }
    },

    /** Never asks Riot. Null when the game is not there any more. spec: GAME-005, GAME-006.S1 */
    getMinutes: async (id: string): Promise<Minutes | null> => (await minutesOf(id))?.minutes ?? null,

    /** With one request, when they are not stored, or not with all that happened in them. spec: GAME-006 */
    async loadMinutes(id: string): Promise<Minutes | null> {
      const found = await minutesOf(id)
      if (!found) return null
      const { riotId, minutes } = found
      const isStored = minutes.state === 'stored'
      if (minutes.state !== 'open' && !(isStored && minutes.happened.state === 'open')) return minutes
      const running = askedMinutes.get(riotId)
      const asking = running ?? askMinutes(riotId, isStored).finally(() => askedMinutes.delete(riotId))
      askedMinutes.set(riotId, asking)
      if (await asking) return (await minutesOf(id))?.minutes ?? null
      const why = riot.canAsk() ? 'failed' : 'noKey'
      // What was there before stays.
      return isStored ? { ...minutes, happened: { ...minutes.happened, state: why } } : { state: why }
    },

    /** spec: POOL-001 to POOL-009 */
    async getPool(): Promise<ChampionPool> {
      const entries = await store.poolEntries()
      const found = await select({ period: 'all', queue: null, role: null })
      // spec: POOL-001.S7
      if (found.kind === 'empty') return { plan: learningPlan([], entries), numbers: found }
      const { scope, games, accountIds } = found
      const mastery = await store.mastery(accountIds)
      const strength = strengths(await store.championStats())
      const input = { games, entries, mastery, now: clock.now(), strength: generalStrength(strength) }
      const numbers = poolNumbers(input)
      const offer = poolOffer(input, numbers, await store.champions(), strength.usualRole)
      return { plan: learningPlan(games, entries), numbers: { kind: 'numbers', ...scope, ...numbers, offer } }
    },

    getChampions: (): Promise<Champion[]> => store.champions(),

    /** spec: POOL-011.S10 */
    async getPlayedIn(): Promise<Partial<Record<Role, number[]>>> {
      const { common } = strengths(await store.championStats())
      return Object.fromEntries(ROLES.map((role) => [role, common(role)] as const).filter(([, champions]) => champions.length > 0))
    },

    /** spec: CNTR-005, CNTR-006 */
    async getCounterPick(wantedRole: Role | null, enemyId: number | null, results: Results): Promise<Empty | CounterPick> {
      const base = await counterBase(results)
      if (base.kind === 'empty') return base
      const { members, counters, names, values, strength, held } = base
      const role = wantedRole ?? usualRole(members, (each) => counters.metIn(each))
      const often = counters.met(role).slice(0, 9).map(({ champion }) => champion)
      const enemy = (enemyId === null ? often[0] : names.get(enemyId)) ?? null
      const own = members.filter((member) => member.role === role)
      const blind = blindOf(values)
      return {
        kind: 'counter',
        blind: own.map(({ champion }) => {
          const found = blind(champion.id, role)
          return { champion, role, player: null, games: found.games, chance: found.general, rates: blindRates(strength.of(champion.id, role), found, []), held: held.get(champion.id) }
        }),
        results,
        role,
        enemy,
        often,
        rows: enemy ? counters.into(own, enemy) : [],
        hasPool: own.length > 0,
        public: await publicState(members, own),
        general: enemy && (await generalCounters(base, role, enemy)),
      }
    },

    /** spec: CNTR-017 */
    async getBlindPick(wantedRole: Role | null, wanted: { role: Role; champion: number }[]): Promise<Empty | BlindPick> {
      const found = await select({ period: 'all', queue: null, role: null })
      if (found.kind === 'empty') return found
      const { games } = found
      const strength = strengths(await store.championStats())
      const { average, members, held } = await membersOf(store, games, strength, clock.now())
      const names = new Map((await store.champions()).map((champion) => [champion.id, champion]))
      // A champion of the stored games may be missing in the list of the current patch.
      for (const { champion } of [...members, ...games]) if (!names.has(champion.id)) names.set(champion.id, champion)
      const mainRole = usualRole(members, (each) => games.filter(({ opponent, role }) => opponent && role === each).length)
      const role = wantedRole ?? mainRole
      const pool = members.filter((member) => member.role === role)
      const picks = wanted.flatMap((pick) => {
        const champion = names.get(pick.champion)
        return champion && pick.role !== role ? [{ role: pick.role, champion }] : []
      })
      const played = games.filter((game) => game.role === role).map(({ champion }) => champion.id)
      const ids = new Set([...strength.common(role), ...pool.map(({ champion }) => champion.id), ...played])
      const champions = [...ids].flatMap((id) => names.get(id) ?? [])
      const values = await store.matchupValues([...new Set([...champions, ...picks.map(({ champion }) => champion)].map(({ id }) => id))])
      const loads = (await store.publicLoads()).filter((load) => load.loadedAt !== null && load.role === role)
      const loaded = new Set(loads.map(({ championId }) => championId))
      const rows = blindPicks({ role, picks, champions, pool, average, games, strength, blind: blindOf(values), matchup: pairsOf(values), loaded, held })
      const shown = champions.map((champion) => ({ champion, role }))
      const most = strength.common(role).filter((id) => names.has(id)).slice(0, MOST_PLAYED)
      return {
        kind: 'blind',
        role,
        mainRole,
        picks,
        hasPool: pool.length > 0,
        ...rows,
        average,
        ask: pool.find(({ champion }) => !loaded.has(champion.id))?.champion.id ?? null,
        most: { loaded: most.filter((id) => loaded.has(id)).length, wanted: most.length },
        asked: counterLoad.onTheWay(role),
        public: await publicStateOf(store, counterLoad.isRunning(), members, shown),
      }
    },

    /** spec: CNTR-001.S6 */
    loadEnemy: async (championId: number, role: Role): Promise<void> => counterLoad.open({ championId, role }),

    /** spec: CNTR-018, SYN-012.S6 */
    wantOnPage: async (wish: PageWish | null): Promise<void> => counterLoad.want(wish),
    loadChampion: async (championId: number): Promise<void> => counterLoad.click(championId),

    /** spec: CNTR-019.S4 */
    loadLane: async (championId: number, role: Role): Promise<void> => laneLoad.open({ championId, role }),

    /** spec: CNTR-019 */
    async getLane(enemyId: number, role: Role): Promise<Empty | LaneCounters> {
      const base = await counterBase('with')
      if (base.kind === 'empty') return base
      const { names, strength, held } = base
      const met = base.games.filter((game) => game.role === role && game.opponent?.id === enemyId)
      const [courses, pairs, loads, sources] = await Promise.all([
        store.laneLeads.ownLeads(met.map(({ id }) => id), enemyId),
        store.laneLeads.pairsWith(enemyId, role),
        store.laneLeads.loads(),
        store.sources(),
      ])
      const outdated = outdatedPages(loads, clock.now())
      const { everybody, pages } = againstEnemy(pairs, enemyId, outdated)
      const own = met.map(({ id, champion, gold }) => ({ championId: champion.id, gold, cs: courses.get(id)?.cs ?? null, xp: courses.get(id)?.xp ?? null }))
      const pool = new Set(base.members.filter((member) => member.role === role).map(({ champion }) => champion.id))
      const common = strength.common(role)
      // Without the list of who is played in the role, everybody with a number.
      const ids = new Set([...(common.length > 0 ? common : everybody.keys()), ...pool, ...own.map(({ championId }) => championId)])
      const rows = laneRows({ champions: [...ids].flatMap((id) => names.get(id) ?? []), pool, held, enemyId, answered: pages.has(enemyId), everybody, own })
      const pageOf = (id: number): LaneSource[] => {
        const load = loads.find(({ championId }) => championId === id)
        const champion = names.get(id)
        return champion && load?.loadedAt != null && load.patch !== null && load.elo !== null ? [{ champion, patch: load.patch, elo: load.elo, loadedAt: load.loadedAt }] : []
      }
      const asked = loads.find(({ championId }) => championId === enemyId)
      const isOther = asked !== undefined && asked.loadedAt !== null && asked.role !== role
      return {
        kind: 'lane',
        rows,
        state: pages.has(enemyId) ? 'ready' : laneLoad.isAsking(enemyId) ? 'loading' : asked?.missing ? 'missing' : isOther ? 'otherLane' : 'failed',
        lane: isOther ? asked.role : null,
        failing: sources.some((source) => source.source === 'metabot' && withState(source).state === 'failing'),
        pages: [enemyId, ...rows.map(({ champion }) => champion.id)].filter((id) => pages.has(id)).flatMap(pageOf),
      }
    },

    /** The page about a champion, for the browser. spec: CNTR-019.S6 */
    async lanePageOf(championId: number): Promise<string> {
      const page = (await store.laneLeads.loads()).find((load) => load.championId === championId)?.page
      // The data file may come from somewhere else, so not every address in it is opened.
      if (!page || !isLanePage(page)) throw new Error('Unknown page')
      return page
    },

    /** The address of the guide for a champion. spec: CNTR-014 */
    async guideOf(championId: number, role: Role): Promise<string> {
      // One that Data Dragon does not list yet has the name from the matches, which is the same word.
      const key = (await store.champion(championId))?.key ?? (await store.champions()).find(({ id }) => id === championId)?.name
      if (key === undefined) throw new Error('Unknown champion')
      return guideAddress(key, role)
    },

    /** spec: CNTR-009 */
    setMark: (championId: number, opponentId: number, mark: Mark | null) =>
      enter(championId, (at) => store.setMark(championId, opponentId, mark, at)),

    /** spec: CNTR-010 */
    saveMatchupNote: (championId: number, opponentId: number, note: string) =>
      enter(championId, (at) => store.setMatchupNote(championId, opponentId, note, at)),

    /** spec: POOL-005 */
    rateChampion: (championId: number, rating: number | null) =>
      enter(championId, (at) => store.setRating(championId, rating, at)),

    /** spec: POOL-004 */
    setPoolStatus: (championId: number, status: PoolStatus | null) =>
      enter(championId, (at) => store.setPoolStatus(championId, status, at)).then(counterLoad.start),

    /** spec: POOL-011 */
    addToPool: (championId: number, status: AddedStatus, role: Role) =>
      enter(championId, (at) => store.addToPool(championId, status, role, at)).then(counterLoad.start),

    /** spec: POOL-007 */
    savePlan: (championId: number, goal: number, note: string) =>
      enter(championId, (at) => store.savePlan(championId, goal, note, at)).then(counterLoad.start),

    /** spec: SET-002, SET-003, SET-004 */
    async submitKey(input: string): Promise<KeyResult> {
      const key = cleanKey(input)
      if (!canBeSent(key)) return { ok: false, reason: 'rejected' }
      try {
        await riot.checkKey(key)
      } catch (error) {
        if (!(error instanceof SourceError)) throw error
        // A rejected key is a proper answer, so Riot does not count as failing (A-23).
        if (error.problem === 'rejected') return { ok: false, reason: 'rejected' }
        await store.recordError('riot', clock.now(), error.problem)
        changed()
        return { ok: false, reason: 'notChecked' }
      }
      await store.recordSuccess('riot', clock.now())
      // spec: SCOUT-006 — it asks with the old key and writes player IDs.
      await teamLoad?.stop()
      if (key !== keys.load()) {
        // First, because an account without a player ID is simply looked up again, whichever key is stored.
        await sync.stop()
        await store.forgetPlayerIds(clock.now())
        if (!keys.save(key)) {
          sync.start()
          teamLoad?.start()
          changed()
          return { ok: false, reason: 'notStored' }
        }
      }
      riot.setKey(key)
      sync.start()
      teamLoad?.start()
      changed()
      return { ok: true }
    },

    /** spec: ACC-001, ACC-002.S3 */
    async addAccount(input: string, region: RegionId): Promise<AddResult> {
      const found = await lookUp(region, input)
      if ('ok' in found) return found
      return whileStill(teamLoad, async (): Promise<AddResult> => {
        const now = clock.now()
        // spec: SCOUT-010.S3 — the account may be known already because a team needs it. An own row comes first.
        const rows = (await store.allAccounts()).filter((row) => isSame(row, region, found))
        const same = rows.find((row) => row.own && row.removedAt === null) ?? rows[0]
        if (same) await merge(rows, same.id)
        if (same?.own && same.removedAt === null) return { ok: true, id: same.id, existed: true }
        const id = same?.id ?? (await store.addAccount({ ...found, region }, now))
        /** Nothing is known that Riot did not say. */
        const checked = found.puuid === null ? { name: found.name, tag: found.tag } : { ...found, nameCheckedAt: now }
        if (same) {
          // Another region means other matches and another rank.
          const moved = same.region === region ? {} : { region }
          // A team may have loaded only its newest matches, so all of them are listed again (ACC-009).
          const back = { own: true, notFound: false, removedAt: null, selected: true, checkedAt: null, sideListedAt: null }
          await store.changeAccount(id, { ...checked, ...moved, ...back }, now)
          if (same.region !== region) {
            await store.saveRanks(id, {}, now)
            await store.forgetPlayer(id, now)
          }
          await store.moveAccount(id, (await shownAccounts()).length - 1, now)
        }
        sync.start(id)
        changed()
        return { ok: true, id, existed: false }
      })
    },

    /**
     * The accounts of the player an activation code was made for become own accounts. Riot is not asked for them here,
     * because such an app may have no key. spec: TEAM-003.S1, TEAM-003.S2
     */
    async adoptAccounts(wanted: { region: RegionId; name: string; tag: string }[]): Promise<void> {
      await whileStill(teamLoad, async () => {
        for (const { region, name, tag } of wanted) {
          const now = clock.now()
          const rows = (await store.allAccounts()).filter((row) => row.region === region && sameRiotId(`${row.name}#${row.tag}`, `${name}#${tag}`))
          if (rows.some(isOwnShown)) continue
          const same = rows.find(({ own }) => own) ?? rows[0]
          if (!same) await store.addAccount({ name, tag, region, puuid: null }, now)
          else {
            await merge(rows, same.id)
            // A team may have loaded only its newest matches, so all of them are listed again (ACC-009).
            await store.changeAccount(same.id, { own: true, notFound: false, removedAt: null, selected: true, checkedAt: null, sideListedAt: null }, now)
            await store.moveAccount(same.id, (await shownAccounts()).length - 1, now)
          }
        }
      })
      sync.start()
      changed()
    },

    /** spec: SET-004.S2 */
    async reconnectAccount(id: string, input: string): Promise<AddResult> {
      const accounts = await store.accounts()
      const account = accounts.find((row) => row.id === id && row.removedAt === null)
      if (!account) throw new Error('Unknown account')
      const found = await lookUp(account.region, input)
      if ('ok' in found) return found
      if (accounts.some((row) => row.id !== id && row.removedAt === null && isSame(row, account.region, found))) {
        return { ok: false, reason: 'existed' }
      }
      return whileStill(teamLoad, async (): Promise<AddResult> => {
        await store.changeAccount(id, { ...found, nameCheckedAt: found.puuid === null ? null : clock.now(), notFound: false }, clock.now())
        // It may be another player now.
        await store.forgetPlayer(id, clock.now())
        // Without Riot nobody has said that the account there is called so now. spec: TEAM-004.S6
        if (found.puuid === null) await store.exchange.unlink(id)
        await merge((await store.allAccounts()).filter((row) => isSame(row, account.region, found)), id)
        await store.fillLevels(clock.now())
        sync.start(id)
        changed()
        return { ok: true, id, existed: false }
      })
    },

    /** spec: ACC-002 */
    async removeAccount(id: string): Promise<void> {
      if (!(await store.accounts()).some((row) => row.id === id)) throw new Error('Unknown account')
      await store.changeAccount(id, { removedAt: clock.now() }, clock.now())
      sync.lookAgain()
      changed()
      counterLoad.start()
    },

    /** spec: ACC-003 */
    async moveAccount(id: string, position: number): Promise<void> {
      await store.moveAccount(id, position, clock.now())
      changed()
    },

    /** spec: ACC-004 to ACC-006 */
    async selectAccounts(ids: string[]): Promise<void> {
      await store.selectAccounts(ids, clock.now())
      changed()
      counterLoad.start()
    },

    /** spec: ACC-016 — of any stored account, also one of a team. */
    async linkAccount(id: string): Promise<AccountRow> {
      const account = (await store.allAccounts()).find((row) => row.id === id)
      if (!account) throw new Error('Unknown account')
      return account
    },

    /** spec: ACC-008 */
    update: () => update(true),

    /** Called once when the app starts. */
    async open(): Promise<void> {
      riot.setKey(keys.load())
      // An ended key is known again at once, and not only when something is due. spec: SET-030.S4
      const wasRejected = (await store.sources()).some(({ source, lastError }) => source === 'riot' && lastError === 'rejected')
      await update(wasRejected)
    },
  }

  /** spec: STAT-006, SCOUT-037.S7 — for a profile only whether games are still to come: by the own update or by that of the teams. */
  async function emptyReason(accounts: AccountRow[], ticked: AccountRow[], ofProfile: boolean): Promise<EmptyReason> {
    if (accounts.length === 0) return 'noAccount'
    if (ticked.length === 0) return 'noneTicked'
    if (ofProfile) {
      const loads = (await teamLoad?.state())?.accounts ?? new Map()
      return (await outstanding(store, { accounts: await withSolo(store, ticked), reachBack: new Set() }, loads)).left ? 'loading' : 'noGames'
    }
    const { open, unavailable } = await store.progress(ticked.map(({ id }) => id))
    const unchecked = ticked.some((account) => account.checkedAt === null)
    if (open + unavailable === 0 && !unchecked) return 'noGames'
    if ((await sync.state()).running) return 'loading'
    return !riot.canAsk() && shares?.() ? 'waits' : 'notLoaded'
  }
}

/** Unknown counts as 0 (POOL-002.S6). */
export const generalStrength = (strength: Strengths) => (championId: number, role: Role | null) => strength.of(championId, role) ?? 0

/** With `general`, how strong a champion is for everybody counts in its estimate (POOL-002). `held`: what the player is bad at (POOL-012). */
export async function membersOf(store: Store, games: Game[], strength: Strengths, now: number, general = true) {
  const entries = await store.poolEntries()
  const input = { games, entries, mastery: new Map(), now, strength: general ? generalStrength(strength) : undefined }
  const numbers = poolNumbers(input)
  return { average: numbers.average, members: poolMembers(input, numbers, strength.usualRole), held: heldBack(entries, ['bad']) }
}

/** The champions whose page about lanes is too old to count. */
export const outdatedPages = (loads: { championId: number; loadedAt: number | null }[], now: number): ReadonlySet<number> =>
  new Set(loads.filter(({ loadedAt }) => loadedAt !== null && now - loadedAt > PAGE_COUNTS_FOR).map(({ championId }) => championId))

/** All counted games of the ticked accounts, for what is loaded. */
export async function tickedGames(store: Store): Promise<Game[]> {
  const ticked = (await store.accounts()).filter(({ removedAt, selected }) => removedAt === null && selected)
  return store.games(ticked.map(({ id }) => id))
}

/**
 * spec: CNTR-001, A-77 — the pool of the ticked accounts, each champion in its main role, and then what the own team
 * plays often. Champions of an enemy are never asked for.
 */
export async function wantedCounters(store: Store, strength: Strengths, now: number): Promise<Wanted[]> {
  const games = await tickedGames(store)
  const pool = games.length === 0 ? [] : (await membersOf(store, games, strength, now)).members
  const wanted: Wanted[] = pool.map(({ champion, role }) => ({ championId: champion.id, role }))

  const team = (await store.teams.list()).find(({ kind }) => kind === 'own')
  if (team) wanted.push(...(await membersOfTeam(store, team)).flatMap(oftenPlayed))
  return [...new Map(wanted.map((each) => [`${each.championId} ${each.role}`, each])).values()]
}

/** spec: ADR-0011 — the pool of the ticked accounts alone. */
export async function wantedLanes(store: Store, now: number): Promise<Wanted[]> {
  const games = await tickedGames(store)
  if (games.length === 0) return []
  const { members } = await membersOf(store, games, strengths(await store.championStats()), now)
  return members.map(({ champion, role }) => ({ championId: champion.id, role }))
}

/**
 * The bounds of the pair questions, four for each champion: at most (15 + 5 × 8) × 4 = 220 a patch for a team of
 * five, fewer where a champion is in both lists. spec: SYN-003.S1
 */
const PARTNERS_OF_PLAYER = 8
const PARTNERS_OF_POOL = 15

/**
 * spec: SYN-003.S1, ADR-0003, A-272 — whose partners are loaded: the most played known champions of each player of
 * the own team and the most played of the pool of the ticked accounts, those with the most games first. Never a
 * champion that nobody of us plays.
 */
export async function wantedPartners(store: Store, strength: Strengths, now: number, members?: Member[] | null): Promise<WantedPartner[]> {
  const games = await tickedGames(store)
  const pool = games.length === 0 ? [] : (await membersOf(store, games, strength, now)).members
  const most = <T extends { games: number }>(list: T[], count: number) => list.toSorted((a, b) => b.games - a.games).slice(0, count)
  const found = most(
    pool.flatMap(({ champion, role, games }) => (role === null ? [] : [{ championId: champion.id, role, games }])),
    PARTNERS_OF_POOL,
  )

  // Whoever has the team already hands it over: it is read from all stored games.
  const team = members === undefined ? (await store.teams.list()).find(({ kind }) => kind === 'own') : undefined
  for (const member of members ?? (team ? await membersOfTeam(store, team) : [])) {
    found.push(...most(knownChampions(member, await store.mastery(member.accounts.map(({ id }) => id))), PARTNERS_OF_PLAYER))
  }
  const once = new Map<string, { championId: number; role: Role }>()
  for (const { championId, role } of found.sort((a, b) => b.games - a.games)) {
    const key = `${championId} ${role}`
    if (!once.has(key)) once.set(key, { championId, role })
  }
  return [...once.values()]
}

/** spec: SYN-014 */
const DAYS_AHEAD = 14
const MAIN_CHAMPIONS = 3

/**
 * The most played champions of the enemy teams a match lies ahead against, the next match first, by role as they will
 * play: the substitutes that were chosen for the match included. spec: SYN-014, ADR-0003
 */
export async function enemyPartners(store: Store, now: number): Promise<WantedPartner[]> {
  const enemies = enemiesInOrder(await store.teams.list(), dayOf(now)).filter(({ match }) => match !== null && match.daysLeft >= 0 && match.daysLeft <= DAYS_AHEAD)
  const lineups = new Map(enemies.length === 0 ? [] : (await store.fixtures.list()).map(({ id, lineup }) => [id, lineup]))
  const found: WantedPartner[] = []
  for (const enemy of enemies) {
    const chosen = new Set(lineups.get(enemy.match!.id))
    const members = seatedAs(await membersOfTeam(store, enemy), chosen)
    for (const role of ROLES) {
      const member = playerOfRole(members, role, chosen)
      if (member) found.push(...playedMost(member).slice(0, MAIN_CHAMPIONS).map(({ championId }) => ({ championId, role })))
    }
  }
  return found
}

/** Whose pairs are loaded: ours first, then those of the next enemies. */
export async function allPartners(store: Store, strength: Strengths, now: number): Promise<WantedPartner[]> {
  const found = [...(await wantedPartners(store, strength, now)), ...(await enemyPartners(store, now))]
  return [...new Map(found.map((each) => [`${each.championId} ${each.role}`, each])).values()]
}

function toAccount({ id, name, tag, region, selected, notFound, ranks, level, icon, solo, queues }: RecordedAccount): Account {
  return { id, name, tag, region, selected, notFound, rank: ranks.solo ?? null, ranks, level, icon, solo, queues }
}

function toRecentGame({ seconds, patch: _patch, cs, vision, ...row }: Game | OtherGame, lp: LpOfGame | null = null): RecentGame {
  const arena = row.queue === 'arena'
  return {
    ...row,
    kda: kda(row.kills, row.deaths, row.assists),
    lp,
    place: 'place' in row ? row.place : null,
    // spec: STAT-034.S3 — Arena has no lanes and no minions, and only Summoner's Rift has wards.
    ...(arena && { role: null, opponent: null }),
    cs: arena ? null : perMinute(cs, seconds),
    vision: arena || row.queue === 'aram' ? null : perMinute(vision, seconds),
  }
}

export type Service = ReturnType<typeof createService>
