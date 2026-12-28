import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { vi } from 'vitest'
import { openStore } from '../../src/data/store'
import { createKeyStore, type Cipher } from '../../src/main/keyStore'
import { createService } from '../../src/main/service'
import { createSync } from '../../src/main/sync'
import { createDataDragon, DATA_DRAGON_URL } from '../../src/sources/dataDragon'
import { onlyKnownSources, type Fetch } from '../../src/sources/http'
import { createRiot, RIOT_ORIGINS } from '../../src/sources/riot'
import type { Filters, Grouping, OpponentKind } from '../../src/core/types'
import { createFakeRiot, type Answer } from '../fakeRiot'

export const KEY = 'RGAPI-good-1111'
export const OTHER_KEY = 'RGAPI-good-2222'
export const MINUTE = 60_000
export const HOUR = 60 * MINUTE
export const DAY = 24 * HOUR
export const ALL_GAMES: Filters = { period: 'all', queue: null, role: null }

/** The whole app core with a stand-in for Riot, and a clock on which waiting takes no time. */
export function createWorld() {
  const folder = mkdtempSync(join(tmpdir(), 'ltp-world-'))
  let time = new Date(2026, 11, 27, 18, 0).getTime()
  const riot = createFakeRiot(() => time)
  riot.keys.add(KEY).add(OTHER_KEY)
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
    time += 100
    if (world.offline) throw new TypeError('net::ERR_INTERNET_DISCONNECTED')
    const { host, pathname, search } = new URL(url)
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
      now: () => time,
      async wait(ms: number, signal?: AbortSignal) {
        signal?.throwIfAborted()
        world.waits.push({ from: time, ms })
        await world.waiting?.(ms)
        signal?.throwIfAborted()
        time += ms
      },
    }
    const guarded = onlyKnownSources(fetch, [...RIOT_ORIGINS, DATA_DRAGON_URL])
    const client = createRiot({ fetch: guarded, clock, paused: changed })
    const sync = createSync({ store, riot: client, clock, changed })
    const service = createService({
      store,
      keys: createKeyStore(world.keyFile, cipher),
      riot: client,
      sync,
      dataDragon: createDataDragon(guarded, DATA_DRAGON_URL),
      clock,
      locale: () => 'de-CH',
      changed,
    })
    return { store, sync, service }
  }

  const world = {
    riot,
    fetch,
    changed,
    keyFile: join(folder, 'riot-key.bin'),
    encryption: true,
    offline: false,
    waits: [] as { from: number; ms: number }[],
    /** Called after every answer, and before every wait. */
    answered: undefined as (() => void) | undefined,
    waiting: undefined as ((ms: number) => void | Promise<void>) | undefined,
    now: () => time,
    pass: (ms: number) => (time += ms),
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
    async statistics(grouping: Grouping = 'champion', filters: Partial<Filters> = {}, opponents: OpponentKind = 'lane', championId: number | null = null) {
      const statistics = await world.service.getStatistics({ ...ALL_GAMES, ...filters }, grouping, opponents, championId)
      if (statistics.kind !== 'numbers') throw new Error(statistics.reason)
      return statistics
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
        if (!running && !(withGold && gold)) return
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
      await world.sync.stop()
      world.store.close()
      Object.assign(world, start())
      await world.service.open()
      await world.idle(withGold)
    },
    async close() {
      await world.sync.stop()
      world.store.close()
    },
  }
  return Object.assign(world, start())
}

export type World = ReturnType<typeof createWorld>
