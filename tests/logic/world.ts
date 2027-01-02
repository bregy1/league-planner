import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { vi } from 'vitest'
import type { DatedKit } from '../../src/core/kits'
import type { Connect } from '../../src/data/shared/sql'
import { openStore } from '../../src/data/store'
import { createCounterLoad, PAUSE } from '../../src/main/counterLoad'
import { createCodeStore } from '../../src/main/codeStore'
import { createExchange } from '../../src/main/exchange'
import { createFeedback, type RatedAnswer } from '../../src/main/feedback'
import { createFixtures } from '../../src/main/fixtures'
import { createGaps, wantedGaps } from '../../src/main/gaps'
import { createKeyStore, type Cipher } from '../../src/main/keyStore'
import { createLeagueLook } from '../../src/main/leagueLook'
import { createLeagues } from '../../src/main/leagues'
import { createKillLoad } from '../../src/main/killLoad'
import { createMinuteLoad } from '../../src/main/minuteLoad'
import { createTournament } from '../../src/main/tournament'
import { createKitLoad } from '../../src/main/kitLoad'
import { createLaneLoad } from '../../src/main/laneLoad'
import { AWAY, createShortLook } from '../../src/main/shortLook'
import { createNormalLoad } from '../../src/main/normalLoad'
import { createPastLoad } from '../../src/main/pastLoad'
import { createRankLook } from '../../src/main/rankLook'
import { createRefresh } from '../../src/main/refresh'
import { allPartners, createService, wantedCounters, wantedLanes } from '../../src/main/service'
import { createShareAi } from '../../src/main/shareAi'
import { createShareEntries } from '../../src/main/shareEntries'
import { createShareMatches } from '../../src/main/shareMatches'
import { createShareRequests } from '../../src/main/shareRequests'
import { createSharing } from '../../src/main/sharing'
import { createStrengths } from '../../src/main/strengths'
import { createSynergies, keepPairs } from '../../src/main/synergies'
import { createSync } from '../../src/main/sync'
import { createTeamLoad } from '../../src/main/teamLoad'
import { createGuests } from '../../src/main/guests'
import { createLiveGame } from '../../src/main/liveGame'
import { createWriters } from '../../src/main/writers'
import { ALPINE_PAUSE, ALPINE_URL, createAlpineLeague } from '../../src/sources/alpineLeague'
import { COMMUNITY_DRAGON_URL, createCommunityDragon } from '../../src/sources/communityDragon'
import { createDataDragon, DATA_DRAGON_URL } from '../../src/sources/dataDragon'
import { onlyKnownSources, type Fetch } from '../../src/sources/http'
import { createTurn } from '../../src/sources/limiter'
import { createLolalytics, LOLALYTICS_URL } from '../../src/sources/lolalytics'
import { createMetabot, METABOT_URL } from '../../src/sources/metabot'
import { createOpgg, OPGG_URL } from '../../src/sources/opgg'
import { createRiot, RIOT_ORIGINS } from '../../src/sources/riot'
import type { Filters, OpponentKind } from '../../src/core/types'
import { createFakeRiot, type Answer, type FakeRiot } from '../fakeRiot'
import { createFakeSources } from '../fakeSources'

export const KEY = 'RGAPI-good-1111'
export const OTHER_KEY = 'RGAPI-good-2222'
export const MINUTE = 60_000
export const HOUR = 60 * MINUTE
export const DAY = 24 * HOUR
/** The team of those who were not in the shared own team. */
export const LEFTOVER = 'Former own team'
export const ALL_GAMES: Filters = { period: 'all', queue: null, role: null }

/**
 * The whole app core with a stand-in for Riot, and a clock on which waiting takes no time.
 * Only `withSources` also asks the stand-ins for OP.GG and Lolalytics. Only `withTeams` starts the loader of the teams
 * by itself, like the app does after an own update and after a restart. Only `withKits` asks what the champions can do,
 * and only `withLanes` asks metabot.gg.
 * `shipped`: the list of it that comes with the app. `sameAs`: another app at the same time, which asks the same Riot.
 */
export function createWorld({ withSources = false, withTeams = false, withKits = false, withLanes = false, shipped = [] as DatedKit[], sameAs = undefined as { riot: FakeRiot; time: { now: number } } | undefined } = {}) {
  const folder = mkdtempSync(join(tmpdir(), 'ltp-world-'))
  const time = sameAs?.time ?? { now: new Date(2026, 11, 27, 18, 0).getTime() }
  const riot = sameAs?.riot ?? createFakeRiot(() => time.now)
  riot.keys.add(KEY).add(OTHER_KEY)
  const sources = createFakeSources(() => time.now)
  let open = 0
  const changed = vi.fn()

  // Stand-in for the Windows encryption: unreadable, but reversible.
  const swap = (data: Uint8Array) => Buffer.from(data.map((byte) => byte ^ 0x5a))
  const cipher: Cipher = {
    isAvailable: () => world.encryption,
    encrypt: (text) => swap(Buffer.from(text)),
    decrypt: (data) => swap(data).toString(),
  }

  const fetch = vi.fn<Fetch>(async (url, init) => {
    await null
    time.now += 100
    if (world.offline) throw new TypeError('net::ERR_INTERNET_DISCONNECTED')
    const { host, pathname, search } = new URL(url)
    if (`https://${host}` === COMMUNITY_DRAGON_URL) {
      const { status, body, headers } = sources.kit(pathname, init?.headers as Record<string, string>)
      if (status === 0) throw new TypeError('net::ERR_CONNECTION_RESET')
      world.answered?.()
      init?.signal?.throwIfAborted()
      return new Response(new Uint8Array(Buffer.from(body)), { status, headers })
    }
    if ([METABOT_URL, ALPINE_URL].includes(`https://${host}`)) {
      const ask = `https://${host}` === METABOT_URL ? sources.lanePage : sources.alpinePage
      const { status, body, headers } = ask(pathname + search, init?.headers as Record<string, string>)
      await new Promise((done) => setTimeout(done))
      if (status === 0) throw new TypeError('net::ERR_CONNECTION_RESET')
      world.answered?.()
      init?.signal?.throwIfAborted()
      return new Response(new Uint8Array(Buffer.from(body)), { status, headers })
    }
    if ([OPGG_URL, LOLALYTICS_URL].includes(`https://${host}`)) {
      world.together = Math.max(world.together, ++open)
      const { status, body, headers } = sources.handle(pathname + search, init?.method ?? 'GET', init?.headers as Record<string, string>, init?.body as string)
      await new Promise((done) => setTimeout(done))
      open--
      // Like the real one, which is told not to follow.
      if (status === 0) throw new TypeError('net::ERR_CONNECTION_RESET')
      if (status === 302) throw new TypeError('fetch failed', { cause: new Error('unexpected redirect') })
      world.answered?.()
      init?.signal?.throwIfAborted()
      return new Response(new Uint8Array(Buffer.from(body)), { status, headers })
    }
    const key = (init?.headers as Record<string, string>)['X-Riot-Token']
    const answer: Answer =
      `https://${host}` === DATA_DRAGON_URL ? riot.dragon(pathname) : riot.handle(host.split('.')[0]!, pathname + search, key)
    world.answered?.()
    init?.signal?.throwIfAborted()
    return new Response(new Uint8Array(Buffer.from(answer.body)), { status: answer.status, headers: answer.headers })
  })

  function start() {
    const opened = openStore(join(folder, 'planner.sqlite'), 'drizzle')
    if (!opened.ok) throw new Error(opened.problem)
    const { store } = opened
    const clock = {
      now: () => time.now,
      async wait(ms: number, signal?: AbortSignal) {
        signal?.throwIfAborted()
        world.waits.push({ from: time.now, ms })
        await world.waiting?.(ms)
        signal?.throwIfAborted()
        time.now += ms
      },
    }
    const guarded = onlyKnownSources(fetch, [...RIOT_ORIGINS, DATA_DRAGON_URL, OPGG_URL, LOLALYTICS_URL, COMMUNITY_DRAGON_URL, METABOT_URL, ALPINE_URL])
    const client = createRiot({ fetch: guarded, clock, paused: changed })
    const opgg = createOpgg(guarded, 'Planner/1.0', OPGG_URL, createTurn(clock, PAUSE))
    const pastLoad = createPastLoad({ store, opgg, clock, changed })
    const counterLoad = createCounterLoad({
      ...{ store, clock, changed, opgg },
      lolalytics: createLolalytics(guarded, 'Planner/1.0'),
      wanted: (strength) => wantedCounters(store, strength, clock.now()),
      gaps: (role, strength) => wantedGaps(store, shipped, role, strength, clock.now()),
      partners: (strength) => allPartners(store, strength, clock.now()),
      patchOver: (patch) => keepPairs(store, shipped, patch, clock.now()),
    })
    const synergies = createSynergies({ store, counterLoad, teamLoad: { state: () => world.teamLoad.state() }, clock, shipped })
    const startLoad = () => {
      if (withSources) counterLoad.start()
    }
    const ready = (onlyNew?: boolean) => world.exchange.ready(onlyNew)
    const loaded = () => world.exchange.hasNews()
    const readyForTeams = (onlyNew?: boolean) => world.exchange.ready(onlyNew, true)
    const shares = () => world.sharing.isOn()
    const sync = createSync({ store, riot: client, clock, changed, finished: () => finished(), ready, loaded })
    const teamLoad = createTeamLoad({ store, riot: client, sync, clock, changed, ready: readyForTeams, loaded, hasOthers: () => sharing.works(), forOthers: () => requests })
    const normalLoad = createNormalLoad({ store, riot: client, sync, teamLoad, clock, changed })
    const courseParts = { store, riot: client, sync, teamLoad, normalLoad, clock, changed, loaded }
    const killLoad = createKillLoad(courseParts)
    const minuteLoad = createMinuteLoad(courseParts)
    const communityDragon = createCommunityDragon(guarded, 'Planner/1.0')
    const kitLoad = createKitLoad({ store, communityDragon, sync, counterLoad, clock, shipped, changed })
    const laneLoad = createLaneLoad({ store, metabot: createMetabot(guarded, 'Planner/1.0'), sync, counterLoad, clock, wanted: () => wantedLanes(store, clock.now()), changed })
    const finished = () => {
      startLoad()
      if (withKits) kitLoad.start()
      if (withLanes) laneLoad.start()
      if (withTeams) teamLoad.start()
      normalLoad.start()
      killLoad.start()
    }
    const guests = createGuests({ store, riot: client, teamLoad: withTeams ? teamLoad : { start: () => {}, goOn: () => {}, stop: async () => {}, state: teamLoad.state, isRunning: () => false }, clock, changed })
    const service = createService({
      store,
      keys: createKeyStore(world.keyFile, cipher),
      riot: client,
      sync,
      dataDragon: createDataDragon(guarded, DATA_DRAGON_URL),
      counterLoad: {
        start: startLoad,
        isRunning: counterLoad.isRunning,
        open: (enemy) => {
          if (withSources) counterLoad.open(enemy)
        },
        ...{ isAsking: counterLoad.isAsking, onTheWay: counterLoad.onTheWay },
        want: (wish) => {
          if (withSources) counterLoad.want(wish)
        },
        click: (championId) => {
          if (withSources) counterLoad.click(championId)
        },
      },
      laneLoad: {
        open: (enemy) => {
          if (withLanes) laneLoad.open(enemy)
        },
        isAsking: laneLoad.isAsking,
      },
      // Without the teams only asked what is still to come, as on a profile.
      teamLoad: withTeams ? teamLoad : { start: () => {}, stop: async () => {}, state: teamLoad.state },
      pastLoad,
      normalLoad,
      guestInfo: guests.infoOf,
      clock,
      shares,
      locale: () => 'de-CH',
      ...{ loaded, changed },
    })
    const publicLoads = {
      open: (enemy: Parameters<typeof counterLoad.open>[0]) => withSources && counterLoad.open(enemy),
      isAsking: counterLoad.isAsking,
    }
    const laneLoads = { open: (enemy: Parameters<typeof laneLoad.open>[0]) => withLanes && laneLoad.open(enemy), isAsking: laneLoad.isAsking }
    const liveGame = createLiveGame({ store, riot: client, counterLoad: publicLoads, laneLoad: laneLoads, clock, changed })
    const strengths = createStrengths({ store, riot: client, killLoad, select: service.select, clock })
    const tournament = createTournament({ store, riot: client, minuteLoad, clock, shipped })
    const gaps = createGaps({ store, counterLoad, select: service.select, clock, shipped })
    const rankLook = createRankLook({ store, riot: client, sync, clock, changed })
    const refresh = createRefresh({ store, sync, teamLoad, guests, exchange: { tick: () => world.exchange.tick() }, rankLook, clock })
    const codes = createCodeStore(join(folder, 'activation.bin'), cipher)
    const sharing = createSharing({ store, codes, connect: (access) => world.connect(access), clock, version: '1.2.3', adopt: service.adoptAccounts, changed })
    const writers = createWriters({ clock, isOn: sharing.isOn })
    const entries = createShareEntries({ store, clock, adopt: service.adoptAccounts, leftover: () => LEFTOVER, arrived: () => world.arrived(), isOn: () => sharing.sharing() !== null, writers, cutOffAt: () => shortLook.cutOffAt(), changed })
    const idle = () => (world.used ? world.idleFor : null)
    const beside = () => (world.used ? null : world.besideFor)
    // Its clock is the one of the test, so each test says itself when it looks.
    const shortLook = createShortLook({ sharing, part: entries, writers, clock, idle, beside, isLive: async (match) => (await store.fixtures.live()) === match, isBack: () => exchange.isBack(), changed })
    const fixtures = createFixtures({ store, teamLoad: { start: () => {} }, writers, clock, changed })
    const { take, sideOf, ...leagues } = createLeagues({ store, teamLoad, writers, clock, arrived: changed, changed })
    const alpine = createAlpineLeague(guarded, 'Planner/1.0', createTurn(clock, ALPINE_PAUSE))
    const leagueLook = createLeagueLook({ store, alpine, leagues: { take, sideOf }, ready: readyForTeams, loaded, clock, changed })
    const requests = createShareRequests({ store, riot: client, sync, teamLoad, clock, isOn: sharing.isOn, changed, hasNews: loaded })
    const shareMatches = createShareMatches({ store, clock, requests, changed })
    const exchange = createExchange({ sharing, parts: [shareMatches.names, entries, shareMatches, createShareAi({ store, clock })], clock, isUsed: () => (idle() ?? Infinity) < AWAY, isAnybodyNew: shareMatches.isAnybodyNew, agreed: requests, shortLook, changed })
    const feedback = createFeedback({ store, clock, version: '1.2.3', sharing, answers: [async (id) => world.answers.get(id) ?? null], hasNews: () => {}, changed })
    return { store, guests, sharing, feedback, requests, entries, writers, shortLook, fixtures, leagues, leagueLook, startLoad, shareMatches, exchange, refresh, rankLook, sync, service, strengths, gaps, synergies, counterLoad, teamLoad, kitLoad, laneLoad, pastLoad, normalLoad, killLoad, minuteLoad, tournament, liveGame, riotClient: client }
  }

  const world = {
    riot,
    sources,
    /** The most requests to OP.GG and Lolalytics that were open at once. */
    together: 0,
    fetch,
    changed,
    keyFile: join(folder, 'riot-key.bin'),
    encryption: true,
    /** To the shared database. Only asked with a code. */
    connect: ((): never => {
      throw new Error('There is no shared database in this test')
    }) as Connect,
    offline: false,
    /** Answers of an AI that can be rated, by their IDs. */
    answers: new Map<string, RatedAnswer>(),
    /** The app is in front. */
    used: true,
    /** So long ago somebody used mouse or keyboard, in milliseconds. */
    idleFor: 0,
    /** Another program has been in front for so long, and the window stands beside it. Null: it is minimised. */
    besideFor: null as number | null,
    /** Other people or other days came from the others. */
    arrived: (): void => world.startLoad(),
    waits: [] as { from: number; ms: number }[],
    /** Called after every answer, and before every wait. */
    answered: undefined as (() => void) | undefined,
    waiting: undefined as ((ms: number) => void | Promise<void>) | undefined,
    time,
    now: () => time.now,
    pass: (ms: number) => (time.now += ms),
    ...({} as ReturnType<typeof start>),

    async state() {
      const state = await world.service.getState()
      if (state.kind !== 'ready') throw new Error(state.kind)
      return state
    },
    async overview(recent = 20, filters: Partial<Filters> = {}) {
      const overview = await world.service.getOverview({ ...ALL_GAMES, ...filters }, recent)
      if (overview.kind !== 'numbers') throw new Error(overview.reason)
      return overview
    },
    async champion(id: number, filters: Partial<Filters> = {}, opponents: OpponentKind = 'lane', recent = 20) {
      const page = await world.service.getChampion({ ...ALL_GAMES, ...filters }, id, opponents, recent)
      if (page.kind !== 'numbers') throw new Error(page.reason)
      return page
    },
    /** Resolves when there is nothing left to load, or already when only the gold at 15 minutes is left. */
    async idle(withGold = true) {
      for (;;) {
        const { running, gold } = await world.sync.state()
        if (!running && !(withGold && gold) && !world.counterLoad.isRunning() && !world.counterLoad.isLoadingPairs() && !world.teamLoad.isRunning() && !world.normalLoad.isRunning() && !(withGold && world.killLoad.isRunning()) && !world.minuteLoad.isRunning() && !world.kitLoad.isRunning() && !world.laneLoad.isRunning() && !world.exchange.isRunning() && !world.shortLook.isLooking() && !world.rankLook.isRunning() && !world.leagueLook.isRunning()) return
        await new Promise((done) => setTimeout(done, 1))
      }
    },
    async add(...riotIds: string[]) {
      const ids: string[] = []
      for (const riotId of riotIds) {
        const result = await world.service.addAccount(riotId, 'euw1')
        if (!result.ok) throw new Error(result.reason)
        ids.push(result.id)
      }
      await world.idle()
      return ids
    },
    async update() {
      await world.service.update()
      await world.idle()
    },
    /** Like closing the app and opening it again. */
    async restart(withGold = true) {
      await Promise.all([world.liveGame.stopLive(), world.leagueLook.stop(), world.rankLook.stop(), world.sync.stop(), world.counterLoad.stop(), world.teamLoad.stop(), world.normalLoad.stop(), world.killLoad.stop(), world.minuteLoad.stop(), world.kitLoad.stop(), world.laneLoad.stop(), world.sharing.stop()])
      world.store.close()
      Object.assign(world, start())
      await world.service.open()
      if (withTeams) world.teamLoad.start()
      await world.idle(withGold)
    },
    async close() {
      await world.liveGame.stopLive()
      await Promise.all([world.leagueLook.stop(), world.rankLook.stop(), world.sync.stop(), world.counterLoad.stop(), world.teamLoad.stop(), world.normalLoad.stop(), world.killLoad.stop(), world.minuteLoad.stop(), world.kitLoad.stop(), world.laneLoad.stop(), world.sharing.stop()])
      world.store.close()
    },
  }
  return Object.assign(world, start())
}

export type World = ReturnType<typeof createWorld>
