// Finds the running game of an own account, and asks for what is worth knowing about its ten players. All of it stays in memory.
// spec: LIVE-001 to LIVE-009
import { createCounters, strengths, turnedRound } from '../core/counters'
import { againstEnemy, laneRows } from '../core/laneCounters'
import { guessLanes, laneCall, laneMates, liveLabels, liveQueue, loadOrder, middleRank, rankedQueue, shownStanding, type LaneGuess, type LiveEnemy, type LiveGame, type LiveGamePage, type LiveNumbers, type LivePlayer, type LiveSite, type LiveWhom, type Plays } from '../core/live'
import { linkOf, multiSearch } from '../core/links'
import { ROLES, sameRiotId, type Role } from '../core/match'
import { estimateOf } from '../core/pool'
import type { RegionId } from '../core/regions'
import type { Game } from '../core/stats'
import type { Champion } from '../core/types'
import type { AccountRow, Store } from '../data/store'
import { SourceError } from '../sources/http'
import type { Clock } from '../sources/limiter'
import type { Riot, RunningGame, RunningPlayer } from '../sources/riot'
import type { CounterLoad } from './counterLoad'
import type { LaneLoad } from './laneLoad'
import { logError, logStep } from './log'
import { isOwnShown } from './roster'
import { membersOf, outdatedPages, tickedGames } from './service'

const SECOND = 1_000
const MINUTE = 60 * SECOND
/** spec: LIVE-001.S2 */
const EVERY = 30 * SECOND
const AT_MOST = 10 * MINUTE
/** spec: LIVE-001.S4 */
const WHILE_IT_RUNS = 2 * MINUTE
/** What Riot did not answer is asked for again so soon, and so often. spec: LIVE-002.S6 */
const AGAIN = 10 * SECOND
const RETRIES = 3
/** How often it looks whether something is due. */
const CHECK = 500
/** Summoner's Rift, and its modes with five lanes. */
const RIFT = 11
const WITH_LANES = ['CLASSIC', 'SWIFTPLAY']

interface Parts {
  store: Store
  riot: Riot
  counterLoad: Pick<CounterLoad, 'open' | 'isAsking'>
  laneLoad: Pick<LaneLoad, 'open' | 'isAsking'>
  clock: Clock
  changed(): void
}

interface Seen extends RunningPlayer {
  number: number
  lane: LaneGuess | null
  /** Each part is undefined as long as Riot has not answered. */
  numbers: { standings?: LiveNumbers['standings']; level?: number; mastery?: LiveNumbers['mastery'] }
  state: LivePlayer['state']
  /** With what it is being asked for at the moment. */
  asking: AbortSignal | null
}
interface Found {
  game: RunningGame
  kind: LiveGame['kind']
  account: AccountRow
  /** The ID of this account when the game was found. With another key Riot gives everybody another one. */
  puuid: string
  players: Seen[]
  me: Seen | null
  isOver: boolean
  /** How often what was missing was asked for again soon, and when that is due. spec: LIVE-002.S6 */
  retries: number
  refillAt: number | null
}
type Search = { problem: LiveGamePage['problem']; looks: number; nextAt: number | null; until: number; states: Map<string, LiveGamePage['accounts'][number]['state']>; accounts: string }

const PARTS = ['standings', 'level', 'mastery'] as const

export function createLiveGame({ store, riot, counterLoad, laneLoad, clock, changed }: Parts) {
  let timer: NodeJS.Timeout | undefined
  /** The page is in front. spec: LIVE-001.S3 */
  let isOpen = false
  let search: Search | null = null
  let found: Found | null = null
  /** The lanes the player has set, by side and champion. They stay for this game, also when it is read anew. spec: LIVE-003.S3 */
  let byHand = { game: '', lanes: new Map<string, LaneGuess>() }
  /** What is being asked at the moment. */
  let round: Promise<void> | undefined
  let filling: Promise<void> = Promise.resolve()
  let stop = new AbortController()

  const ticked = async () => (await store.accounts()).filter((account) => isOwnShown(account) && account.selected)
  const keyOf = (accounts: AccountRow[]) => accounts.map(({ id }) => id).sort().join(' ')

  /** The one that played last first. spec: LIVE-001.S1 */
  async function inOrder(accounts: AccountRow[]): Promise<{ account: AccountRow; lastGameAt: number | null }[]> {
    const last = new Map<string, number>()
    for (const { accountId, startedAt } of await store.games(accounts.map(({ id }) => id))) last.set(accountId, Math.max(last.get(accountId) ?? 0, startedAt))
    return accounts
      .map((account) => ({ account, lastGameAt: last.get(account.id) ?? null }))
      .sort((a, b) => (b.lastGameAt ?? 0) - (a.lastGameAt ?? 0))
  }

  /** After a change of the key the ID of the account is not known yet. */
  const idOf = async ({ region, name, tag, puuid }: AccountRow, signal: AbortSignal) => puuid ?? (await riot.findAccount(region, name, tag, { signal })).puuid

  /** A refusal of the live service alone says nothing about the key, so something else is asked as well. */
  async function problemOf(error: unknown, { region }: AccountRow, puuid: string | null, signal: AbortSignal): Promise<Exclude<Search['problem'], null>> {
    if (!(error instanceof SourceError)) throw error
    if (error.problem === 'offline' || error.problem === 'timeout') return 'offline'
    if (error.problem !== 'unexpected') return 'server'
    try {
      if (puuid) await riot.standings(region, puuid, { signal })
    } catch (again) {
      if (!(again instanceof SourceError)) throw again
    }
    return 'refused'
  }

  async function ask(account: AccountRow, signal: AbortSignal): Promise<{ game: RunningGame | null; puuid: string } | { problem: Exclude<Search['problem'], null> }> {
    let puuid = account.puuid
    try {
      puuid = await idOf(account, signal)
      const game = await riot.runningGame(account.region, puuid, { once: true, signal })
      signal.throwIfAborted()
      return { puuid, game }
    } catch (error) {
      signal.throwIfAborted()
      return { problem: await problemOf(error, account, puuid, signal) }
    }
  }

  /** One look at every ticked account, until a game is found. */
  async function look(signal: AbortSignal): Promise<void> {
    const accounts = await ticked()
    signal.throwIfAborted()
    const key = keyOf(accounts)
    if (search?.accounts !== key) search = { problem: null, looks: 0, nextAt: null, until: clock.now() + AT_MOST, states: new Map(), accounts: key }
    const now = search
    now.nextAt = null
    if (accounts.length === 0) {
      now.nextAt = clock.now() + EVERY
      return
    }
    now.problem = null
    now.states = new Map(accounts.map(({ id }) => [id, 'open']))
    for (const { account } of await inOrder(accounts)) {
      // The key is no longer valid. With a new one the search begins anew.
      if (!riot.canAsk()) return void (search = null)
      now.states.set(account.id, 'asking')
      changed()
      const answer = await ask(account, signal)
      if ('problem' in answer) {
        now.states.set(account.id, 'failed')
        now.problem = answer.problem
        // The next one would only wait for the same answer.
        if (answer.problem === 'offline') break
        continue
      }
      now.states.set(account.id, 'none')
      if (!answer.game) continue
      const plays = await playsOf()
      signal.throwIfAborted()
      begin(answer.game, account, answer.puuid, plays)
      return
    }
    if (!riot.canAsk()) return void (search = null)
    now.looks++
    const next = clock.now() + EVERY
    now.nextAt = next > now.until ? null : next
  }

  async function playsOf(): Promise<Plays> {
    const plays = new Map<number, Partial<Record<Role, number>>>()
    for (const { championId, role, games } of await store.championStats()) plays.set(championId, { ...plays.get(championId), [role]: (plays.get(championId)?.[role] ?? 0) + games })
    return plays
  }

  function begin(game: RunningGame, account: AccountRow, puuid: string, plays: Plays): void {
    const sides = [...new Set(game.players.map(({ side }) => side))]
    const isRift = game.map === RIFT && WITH_LANES.includes(game.mode) && sides.length === 2 && sides.every((side) => game.players.filter((player) => player.side === side).length === ROLES.length)
    const kind = game.mode === 'CHERRY' ? 'arena' : isRift ? 'rift' : 'lists'
    const players = game.players.map((player, number): Seen => ({ ...player, number, lane: null, numbers: {}, state: 'waiting', asking: null }))
    if (kind === 'rift') {
      for (const side of sides) {
        const team = players.filter((player) => player.side === side)
        guessLanes(team, plays)!.forEach((lane, i) => (team[i]!.lane = lane))
      }
      if (byHand.game === game.id) for (const player of players) player.lane = byHand.lanes.get(placeOf(player)) ?? player.lane
    }
    const unknown = players.filter((player) => player.puuid === null && !player.isBot)
    // spec: LIVE-007.S3 — the app asked for this very account, so the only one without an identity is the player.
    const me = players.find((player) => player.puuid === puuid) ?? (unknown.length === 1 ? unknown[0]! : null)
    if (me) me.puuid = puuid
    for (const player of players) if (!isAskable(player)) player.state = 'there'
    found = { game, kind, account, puuid, players, me, isOver: false, retries: 0, refillAt: null }
    search = null
    logStep('liveGame', 'opened', { players: players.length })
    openLane()
    fill()
  }

  const placeOf = ({ side, championId }: Seen) => `${side} ${championId}`
  const isAskable = ({ puuid, isBot }: Seen) => puuid !== null && !isBot

  /** The numbers of the enemies of my lane, before all others. */
  function openLane(): void {
    for (const { championId, lane } of enemiesOfLane()) {
      if (lane!.role !== found?.me?.lane?.role) continue
      counterLoad.open({ championId, role: lane!.role })
      laneLoad.open({ championId, role: lane!.role })
    }
  }

  function enemiesOfLane(): Seen[] {
    const me = found?.me
    if (!found || !me?.lane) return []
    return laneMates[me.lane.role].flatMap((role) => found!.players.find((player) => player.side !== me.side && player.lane?.role === role) ?? [])
  }

  /** Asks for everything that is still missing, all at once: the limits of Riot put it in order. spec: LIVE-002.S1, LIVE-002.S2 */
  function fill(): void {
    const now = found
    if (!now || now.kind === 'arena') return
    now.refillAt = null
    const { signal } = stop
    const { region } = now.account
    const withRole = now.players.map((player) => ({ player, side: player.side, role: player.lane?.role ?? null }))
    const open = loadOrder(withRole, withRole.find(({ player }) => player === now.me) ?? null).flatMap(({ player }) => (isAskable(player) && player.state !== 'there' && player.asking !== signal ? [player] : []))
    if (open.length === 0) return
    for (const player of open) Object.assign(player, { state: 'waiting', asking: signal })
    const one = async (player: Seen) => {
      const puuid = player.puuid!
      const { numbers } = player
      const asks = {
        standings: async () => void (numbers.standings = await riot.standings(region, puuid, { signal })),
        mastery: async () => {
          const points = await riot.mastery(region, puuid, { signal, once: true })
          numbers.mastery = { champion: points.find(({ championId }) => championId === player.championId)?.points ?? 0, all: points.reduce((sum, each) => sum + each.points, 0) }
        },
        level: async () => void (numbers.level = await riot.level(region, puuid, { signal, once: true })),
      }
      const wanted = PARTS.filter((part) => numbers[part] === undefined).map((part) => asks[part]())
      if (player.name === null && player !== now.me) wanted.push(riot.accountOf(region, puuid, { signal, once: true }).then(({ name, tag }) => void Object.assign(player, { name, tag })))
      const results = await Promise.allSettled(wanted)
      // The page was left. Coming back asks for the rest.
      if (signal.aborted) return
      for (const result of results) if (result.status === 'rejected' && !(result.reason instanceof SourceError)) logError('liveGame', result.reason)
      player.state = results.every(({ status }) => status === 'fulfilled') ? 'there' : 'failed'
      player.asking = null
      changed()
    }
    const all = Promise.all(open.map(one)).then(() => {
      if (signal.aborted || now.players.every(({ state }) => state === 'there') || now.retries >= RETRIES) return
      now.retries++
      now.refillAt = clock.now() + AGAIN
    })
    filling = Promise.all([filling, all]).then(() => {})
  }

  /** Whether the game still runs. spec: LIVE-001.S4, LIVE-001.S5 */
  async function check(now: Found, signal: AbortSignal): Promise<void> {
    // As it is now: after a change of the key its ID is another one.
    const account = (await ticked()).find(({ id }) => id === now.account.id)
    signal.throwIfAborted()
    if (!account) return anew()
    const answer = await ask(account, signal)
    nextCheck = clock.now() + WHILE_IT_RUNS
    // Without an answer the game stays as it is.
    if ('problem' in answer) return fill()
    // With other IDs nobody in the game can be asked about any more, so it is read anew.
    if (answer.game?.id === now.game.id && answer.puuid === now.puuid) {
      now.game.startedAt ??= answer.game.startedAt
      return fill()
    }
    if (!answer.game) {
      now.isOver = true
      logStep('liveGame', 'closed')
      return
    }
    const plays = await playsOf()
    signal.throwIfAborted()
    begin(answer.game, account, answer.puuid, plays)
  }
  let nextCheck = 0

  const isDue = () => {
    if (!isOpen || round || !riot.canAsk()) return false
    if (found) return !found.isOver && clock.now() >= nextCheck
    return search === null || (search.nextAt !== null && clock.now() >= search.nextAt)
  }

  async function tick(): Promise<void> {
    if (isOpen && found && found.refillAt !== null && clock.now() >= found.refillAt && riot.canAsk()) fill()
    if (!isDue()) return round
    const { signal } = stop
    const now = found
    nextCheck = clock.now() + WHILE_IT_RUNS
    const mine: Promise<void> = (now ? check(now, signal) : look(signal))
      .catch((error: unknown) => {
        if (signal.aborted) return
        logError('liveGame', error)
        if (search) search.nextAt = clock.now() + EVERY
      })
      .finally(() => {
        // Another one may have begun after this one was ended.
        if (round === mine) round = undefined
        if (!signal.aborted) changed()
      })
    round = mine
    return mine
  }

  function halt(): void {
    clearInterval(timer)
    timer = undefined
    stop.abort()
    stop = new AbortController()
    round = undefined
  }

  function listen(): void {
    timer = setInterval(() => void tick(), CHECK)
    timer.unref()
    void tick()
  }

  /** Leaves the game that was shown, and looks for one from the start. */
  function anew(): void {
    halt()
    found = null
    search = null
    nextCheck = 0
    if (isOpen) listen()
  }

  /** spec: LIVE-004 */
  async function laneOf(names: ReadonlyMap<number, Champion>): Promise<LiveEnemy[]> {
    const me = found?.me
    const enemies = enemiesOfLane()
    if (!me?.lane || enemies.length === 0) return []
    const { role } = me.lane
    const games = await tickedGames(store)
    const strength = strengths(await store.championStats())
    const { average, members, held } = await membersOf(store, games, strength, clock.now())
    const champion = names.get(me.championId)!
    const usual = Number.isFinite(average) && games.length > 0 ? average : 50
    const played = games.filter((game) => game.champion.id === champion.id && game.role === role)
    const estimate = members.find((member) => member.champion.id === champion.id && member.role === role)?.estimate ?? estimateOf(0, 0, usual, 0, strength.of(champion.id, role) ?? 0).estimate
    const notes = await store.matchupNotes()
    const outdated = outdatedPages(await store.laneLeads.loads(), clock.now())
    return Promise.all(
      enemies.map(async (enemy): Promise<LiveEnemy> => {
        const its = names.get(enemy.championId)!
        const isMine = enemy.lane!.role === role
        const around = isMine ? await store.valuesAround(its.id, role) : []
        const values = turnedRound(around.filter(({ championId, opponentId }) => championId === champion.id && opponentId === its.id), around.filter(({ championId, opponentId }) => championId === its.id && opponentId === champion.id))
        const member = { champion, role, games: played.length, estimate }
        // Across the two roles of the bot lane nobody has numbers, so only the record counts there. spec: LIVE-004.S5
        const met = isMine ? games : await acrossLane(played, enemy.lane!.role, champion, its)
        const row = createCounters({ games: met, average: usual, values, strength, notes, champions: names, now: clock.now(), results: isMine ? 'with' : 'mine', held }).into([member], its)[0]
        const gold = isMine ? await leadOf(played, champion, its, role, outdated) : null
        return {
          ...{ champion: its, role: enemy.lane!.role, isMine, gold },
          row: row ?? { ...mirror(champion, its, usual), note: notes.find((each) => each.championId === champion.id && each.opponentId === its.id)?.note ?? '' },
          // spec: CNTR-004.S3 — how strong the enemy is in general says nothing about this pair.
          call: laneCall(row && row.parts.matchup !== null ? row.lane : null, gold),
          isLoading: isMine && (counterLoad.isAsking(its.id, role) || laneLoad.isAsking(its.id)),
        }
      }),
    )
  }

  /** My games in my role against a team that had this champion in the other role of the lane, as if it had been the opponent. */
  async function acrossLane(played: Game[], other: Role, champion: Champion, enemy: Champion): Promise<Game[]> {
    const enemies = await store.enemies((await ticked()).map(({ id }) => id), champion.id)
    return played
      .filter((game) => enemies.get(game.id)?.some((each) => each.champion.id === enemy.id && each.role === other))
      .map((game) => ({ ...game, opponent: enemy, gold: null }))
  }

  /** The same champion on both sides is even by itself. */
  const mirror = (champion: Champion, opponent: Champion, average: number): LiveEnemy['row'] => ({
    ...{ champion, opponent, total: average, lane: null, sources: [], wins: 0, losses: 0, share: 0, gold: null, mark: null, note: '' },
    parts: { average, champion: null, opponent: null, matchup: null, own: null },
  })

  /** As on the counter pick, mixed with my own games. spec: CNTR-019.S2 */
  async function leadOf(played: Game[], champion: Champion, enemy: Champion, role: Role, outdated: ReadonlySet<number>): Promise<number | null> {
    const { everybody, pages } = againstEnemy(await store.laneLeads.pairsWith(enemy.id, role), enemy.id, outdated)
    const own = played.filter(({ opponent }) => opponent?.id === enemy.id).map(({ gold }) => ({ championId: champion.id, gold, cs: null, xp: null }))
    return laneRows({ champions: [champion], pool: new Set([champion.id]), enemyId: enemy.id, answered: pages.has(enemy.id), everybody, own })[0]?.gold ?? null
  }

  async function gameOf(now: Found, names: ReadonlyMap<number, Champion>): Promise<LiveGame> {
    const { game, kind, account, players, me, isOver } = now
    const queue = liveQueue(game.queueId, game.mode)
    const ranked = rankedQueue(queue)
    const middle = ranked ? middleRank(players.flatMap(({ numbers }) => numbers.standings?.[ranked] ?? [])) : null
    const teams = await store.teams.list()
    const knownAs = ({ puuid, name, tag }: Seen): LivePlayer['known'] => {
      if (!puuid) return null
      const isIt = (each: AccountRow) => each.puuid === puuid || (name !== null && each.region === account.region && sameRiotId(`${each.name}#${each.tag}`, `${name}#${tag}`))
      for (const team of teams) for (const player of team.players) if (!player.me && player.accounts.some(isIt)) return { playerId: player.id, name: player.name }
      return null
    }
    const sides = [...new Set(players.map(({ side }) => side))].sort((a, b) => a - b)
    const shown = players.map((player): LivePlayer => {
      const numbers: LiveNumbers = { standings: player.numbers.standings ?? null, level: player.numbers.level ?? null, mastery: player.numbers.mastery ?? null }
      const isHidden = player.puuid === null
      return {
        ...{ number: player.number, side: player.side, champion: names.get(player.championId)!, lane: player.lane, isMe: player === me, isBot: player.isBot, state: player.state, numbers },
        // spec: LIVE-007 — the name of my own account is known, whatever Riot says.
        ...(player === me ? { name: account.name, tag: account.tag } : { name: player.name, tag: player.tag }),
        isHidden: isHidden && !player.isBot,
        shown: numbers.standings && shownStanding(numbers.standings, queue),
        labels: isHidden || player === me ? [] : liveLabels(numbers, queue, middle),
        known: player === me ? null : knownAs(player),
      }
    })
    const askable = players.filter(isAskable)
    return {
      ...{ id: game.id, kind, queue, startedAt: game.startedAt, isOver, isMine: me !== null, askable: askable.length },
      account: { id: account.id, name: account.name, tag: account.tag, region: account.region },
      sides: me ? sides.toSorted((a, b) => Number(b === me.side) - Number(a === me.side)) : sides,
      players: kind === 'rift' ? shown.toSorted((a, b) => ROLES.indexOf(a.lane!.role) - ROLES.indexOf(b.lane!.role)) : shown,
      done: askable.filter(({ state }) => state === 'there').length,
    }
  }

  async function championNames(): Promise<Map<number, Champion>> {
    const names = new Map((await store.champions()).map((champion) => [champion.id, champion]))
    // One that the list does not have yet.
    for (const { championId: id } of found?.players ?? []) if (!names.has(id)) names.set(id, (await store.champion(id)) ?? { id, name: `#${id}` })
    return names
  }

  return {
    /** The page is in front, or not any more. spec: LIVE-001.S1, LIVE-001.S3, LIVE-001.S6 */
    async watchLive(open: boolean): Promise<void> {
      if (open === isOpen) return
      isOpen = open
      halt()
      search = null
      nextCheck = 0
      if (found?.isOver) found = null
      // What was under way when the page was left is asked for again after the first look at the game.
      if (found) found.refillAt = null
      if (open) listen()
    },

    /** spec: LIVE-001.S2, LIVE-001.S5 */
    async lookForGame(): Promise<void> {
      anew()
      changed()
    },

    async getLiveGame(): Promise<LiveGamePage> {
      const all = (await store.accounts()).filter(isOwnShown)
      const mine = all.filter(({ selected }) => selected)
      // Another choice of accounts is another search.
      if (search && !round && search.accounts !== keyOf(mine)) {
        search = null
        void tick()
      }
      // spec: LIVE-001 — only the ticked ones.
      if (found && !found.isOver && !mine.some(({ id }) => id === found!.account.id)) anew()
      const names = await championNames()
      const now = search
      const state = found ? 'found' : all.length === 0 ? 'noAccount' : mine.length === 0 ? 'noneTicked' : riot.isRejected() ? 'rejected' : !riot.canAsk() ? 'noKey' : !now || round ? 'looking' : now.nextAt !== null ? 'pausing' : 'stopped'
      return {
        ...{ state, problem: now?.problem ?? null, looks: now?.looks ?? 0, nextAt: now?.nextAt ?? null, until: now?.until ?? null },
        accounts: (await inOrder(mine)).map(({ account: { id, name, tag, region }, lastGameAt }) => ({ id, name, tag, region, lastGameAt, state: now?.states.get(id) ?? 'open' })),
        game: found && (await gameOf(found, names)),
        lane: found?.kind === 'rift' ? await laneOf(names) : [],
      }
    },

    /** Two players of a team change their lanes. spec: LIVE-003.S3 */
    async swapLanes(gameId: string, first: number, second: number): Promise<void> {
      const [a, b] = [first, second].map((number) => found?.players.find((player) => player.number === number))
      if (found?.game.id !== gameId || !a?.lane || !b?.lane || a.side !== b.side) return
      const [laneOfA, laneOfB] = [a.lane.role, b.lane.role]
      const byHandIn = (role: Role): LaneGuess => ({ role, sure: true, chance: 1, other: null })
      a.lane = byHandIn(laneOfB)
      b.lane = byHandIn(laneOfA)
      if (byHand.game !== gameId) byHand = { game: gameId, lanes: new Map() }
      for (const player of [a, b]) byHand.lanes.set(placeOf(player), player.lane!)
      openLane()
      changed()
    },

    /** The address of one player at a site, or of all of them. The page never names an address. spec: LIVE-006 */
    async livePageOf(site: LiveSite, whom: LiveWhom): Promise<string> {
      if (whom && 'account' in whom) {
        const account = (await store.accounts()).find(({ id }) => id === whom.account)
        if (!account) throw new Error('Unknown account')
        return linkOf(site, account)
      }
      if (!found) throw new Error('No game')
      const { region } = found.account
      const idOfPlayer = (player: Seen): { region: RegionId; name: string; tag: string }[] =>
        player === found!.me ? [found!.account] : player.puuid && player.name ? [{ region, name: player.name, tag: player.tag }] : []
      if (whom) {
        const player = found.players.find(({ number }) => number === whom.player)
        const [id] = player ? idOfPlayer(player) : []
        if (!id) throw new Error('Unknown player')
        return linkOf(site, id)
      }
      const everybody = found.players.flatMap(idOfPlayer)
      return site === 'opgg' ? multiSearch(everybody.length > 0 ? everybody : [found.account])! : linkOf('porofessor', found.account)
    },

    /** For the tests: looks whether something is due, and waits for what runs. */
    tickLive: tick,
    async idleLive(): Promise<void> {
      await round
      await filling
    },
    async stopLive(): Promise<void> {
      isOpen = false
      const running = [round, filling]
      halt()
      await Promise.allSettled(running)
    },
  }
}

export type LiveGameService = ReturnType<typeof createLiveGame>
