import Database from 'better-sqlite3'
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, expect, it, vi } from 'vitest'
import { openStore } from '../../src/data/store'
import { poolInputs } from '../../src/main/inputs'
import { changeFolder, createLocation } from '../../src/main/storage'
import type { FakePlayer } from '../fakeRiot'
import { createWorld, HOUR, KEY, MINUTE, OTHER_KEY, type World } from './world'

const AHRI = 103
const ZED = 238
const MASTERY = '/champion-mastery/'

let world: World
beforeEach(async () => {
  world = createWorld()
  await world.service.submitKey(KEY)
  world.riot.requests.length = 0
  return () => world.close()
})

/** Games with Ahri, one every minute, the newest one `ago` before now. */
function play(player: FakePlayer, count: number, { win = true, ago = HOUR } = {}) {
  for (let i = 0; i < count; i++) {
    world.riot.play([player], { startedAt: world.now() - ago - i * MINUTE, minutes: 14, championId: AHRI, win })
  }
}

const masteryRequests = () => world.riot.requests.filter(({ path }) => path.includes(MASTERY))

async function numbers() {
  const { numbers } = await world.service.getPool()
  if (numbers.kind !== 'numbers') throw new Error(numbers.reason)
  return numbers
}
const row = async (championId: number) => (await numbers()).rows.find(({ champion }) => champion.id === championId)
const planned = async (championId: number) => (await world.service.getPool()).plan.find(({ champion }) => champion.id === championId)

/** An account with games, a status, a rating and a champion in the plan. */
async function entered() {
  // Loads the list of champions.
  await world.service.update()
  const player = world.riot.player('Rowan')
  play(player, 6)
  const [id] = await world.add('Rowan#EUW')
  await world.service.setPoolStatus(AHRI, 'parked')
  await world.service.rateChampion(AHRI, 4)
  await world.service.rateChampion(ZED, 2)
  await world.service.savePlan(ZED, 30, 'Practise the combo')
  return { player, id: id!, entries: await world.store.poolEntries() }
}

it('@spec POOL-004.S2 a chosen status stays after a restart and further games', async () => {
  const player = world.riot.player('Rowan')
  play(player, 2)
  await world.add('Rowan#EUW')
  expect(await row(AHRI)).toMatchObject({ status: 'parked', chosen: false })
  await world.service.setPoolStatus(AHRI, 'main')
  play(player, 1, { ago: MINUTE })
  await world.restart()
  await world.update()
  expect(await row(AHRI)).toMatchObject({ games: 3, status: 'main', chosen: true })
})

it('@spec POOL-004.S3 "Automatic" lets the app sort again, and a status takes a champion out of the plan', async () => {
  play(world.riot.player('Rowan'), 2)
  await world.add('Rowan#EUW')
  await world.service.savePlan(AHRI, 20, '')
  expect(await row(AHRI)).toBeUndefined()
  await world.service.setPoolStatus(AHRI, 'main')
  expect(await planned(AHRI)).toBeUndefined()
  expect(await row(AHRI)).toMatchObject({ status: 'main', chosen: true })
  await world.service.setPoolStatus(AHRI, null)
  expect(await row(AHRI)).toMatchObject({ status: 'parked', chosen: false })
})

it('@spec POOL-012.S1 POOL-012.S5 "Bad at it" stays after a restart until it is taken back', async () => {
  play(world.riot.player('Rowan'), 6)
  await world.add('Rowan#EUW')
  const before = await numbers()
  expect(before.rows[0]).toMatchObject({ status: 'main', chosen: false })
  expect(poolInputs.setPoolStatus.safeParse([AHRI, 'bad']).success).toBe(true)
  await world.service.setPoolStatus(AHRI, 'bad')
  expect(await row(AHRI)).toMatchObject({ status: 'bad', chosen: true, games: 6 })
  await world.service.setPoolStatus(AHRI, null)
  expect(await numbers()).toEqual(before)
  await world.service.setPoolStatus(AHRI, 'bad')
  await world.restart()
  expect(await row(AHRI)).toMatchObject({ status: 'bad', chosen: true, games: 6 })
})

it('@spec POOL-005.S1 POOL-005.S2 a rating is kept after a restart and can be taken away', async () => {
  play(world.riot.player('Rowan'), 2)
  await world.add('Rowan#EUW')
  expect(await row(AHRI)).toMatchObject({ rating: null })
  world.changed.mockClear()
  await world.service.rateChampion(AHRI, 4)
  expect(world.changed).toHaveBeenCalled()
  await world.restart()
  expect(await row(AHRI)).toMatchObject({ rating: 4 })
  await world.service.rateChampion(AHRI, null)
  await world.restart()
  expect(await row(AHRI)).toMatchObject({ rating: null })
})

it('@spec POOL-007.S2 counts the games since a champion was added, also after its goal was changed', async () => {
  const player = world.riot.player('Rowan')
  play(player, 3)
  await world.add('Rowan#EUW')
  await world.service.rateChampion(AHRI, 3)
  await world.service.savePlan(AHRI, 20, '')
  world.pass(10 * HOUR)
  play(player, 4, { ago: HOUR })
  play(player, 5, { win: false, ago: 2 * HOUR })
  await world.update()
  await world.service.savePlan(AHRI, 25, 'longer')
  expect(await planned(AHRI)).toMatchObject({ goal: 25, note: 'longer', games: 9, wins: 4, losses: 5 })
  // The rating is kept while the champion is in the plan.
  expect((await world.store.poolEntries())[0]).toMatchObject({ rating: 3 })
})

it('@spec POOL-007.S4 goal and note can be changed and the champion removed; its games stay', async () => {
  play(world.riot.player('Rowan'), 4)
  await world.add('Rowan#EUW')
  await world.service.savePlan(AHRI, 20, 'first')
  const since = (await world.store.poolEntries())[0]!.plan!.since
  world.pass(HOUR)
  await world.service.savePlan(AHRI, 50, 'second')
  expect((await world.store.poolEntries())[0]!.plan).toEqual({ goal: 50, note: 'second', since })
  await world.service.setPoolStatus(AHRI, null)
  expect((await world.service.getPool()).plan).toEqual([])
  expect(await row(AHRI)).toMatchObject({ games: 4 })
  // Added again, it starts anew.
  world.pass(HOUR)
  await world.service.savePlan(AHRI, 20, '')
  expect((await world.store.poolEntries())[0]!.plan!.since).toBe(world.now())
})

it('@spec POOL-007.S5 refuses a goal, a note, a rating or a status outside what is allowed', () => {
  const { savePlan, rateChampion, setPoolStatus } = poolInputs
  for (const goal of [0, 201, 1.5]) expect(savePlan.safeParse([AHRI, goal, '']).success, `${goal}`).toBe(false)
  for (const goal of [1, 200]) expect(savePlan.safeParse([AHRI, goal, 'x'.repeat(200)]).success, `${goal}`).toBe(true)
  expect(savePlan.safeParse([AHRI, 20, 'x'.repeat(201)]).success).toBe(false)
  for (const rating of [0, 6, 2.5]) expect(rateChampion.safeParse([AHRI, rating]).success, `${rating}`).toBe(false)
  expect(rateChampion.safeParse([AHRI, null]).success).toBe(true)
  expect(setPoolStatus.safeParse([AHRI, 'learning']).success).toBe(false)
  expect(setPoolStatus.safeParse([AHRI, null]).success).toBe(true)
})

it('@spec POOL-007.S1 offers every champion by name and refuses unknown ones', async () => {
  await world.service.update()
  const all = await world.service.getChampions()
  expect(all.map(({ name }) => name)).toEqual(all.map(({ name }) => name).sort((a, b) => a.localeCompare(b)))
  expect(all).toContainEqual({ id: ZED, name: 'Zed' })
  await expect(world.service.savePlan(9_999, 20, '')).rejects.toThrow()
  await expect(world.service.rateChampion(9_999, 3)).rejects.toThrow()
  await expect(world.service.setPoolStatus(9_999, 'main')).rejects.toThrow()
  expect(await world.store.poolEntries()).toEqual([])
})

it('@spec POOL-007 knows the champions of stored matches without the list from Data Dragon', async () => {
  world.riot.fault = (host) => (host === 'dragon' ? { status: 503 } : undefined)
  await world.restart()
  expect(await world.service.getChampions()).toEqual([])
  play(world.riot.player('Rowan'), 1)
  await world.add('Rowan#EUW')
  const all = await world.service.getChampions()
  expect(all).toContainEqual({ id: AHRI, name: 'Ahri' })
  await world.service.rateChampion(AHRI, 5)
  expect((await world.store.poolEntries())[0]).toMatchObject({ champion: { id: AHRI, name: 'Ahri' }, rating: 5 })
})

it('@spec POOL-001.S7 says why there are no numbers, and keeps the learning plan', async () => {
  await world.service.update()
  await world.service.savePlan(ZED, 20, 'note')
  const zed = { champion: { id: ZED, name: 'Zed' }, goal: 20, games: 0 }
  expect(await world.service.getPool()).toMatchObject({ plan: [zed], numbers: { kind: 'empty', reason: 'noAccount' } })
  world.riot.player('Rowan')
  await world.add('Rowan#EUW')
  expect(await world.service.getPool()).toMatchObject({ plan: [zed], numbers: { reason: 'noGames' } })
  await world.service.selectAccounts([])
  expect(await world.service.getPool()).toMatchObject({ plan: [zed], numbers: { reason: 'noneTicked' } })
})

it('@spec POOL-009.S1 POOL-009.S4 adds up the points of the ticked accounts', async () => {
  const [a, b] = [world.riot.player('A'), world.riot.player('B')]
  a.mastery = { [AHRI]: 300_000 }
  b.mastery = { [AHRI]: 12_400, [ZED]: 5 }
  play(a, 2)
  const [idA] = await world.add('A#EUW', 'B#EUW')
  expect(masteryRequests().map(({ host }) => host)).toEqual(['euw1', 'euw1'])
  expect((await row(AHRI))!.mastery).toBe(312_400)
  await world.service.selectAccounts([idA!])
  expect((await row(AHRI))!.mastery).toBe(300_000)
  a.mastery = {}
  world.pass(HOUR)
  await world.update()
  expect((await row(AHRI))!.mastery).toBeNull()
})

it('@spec POOL-009.S2 asks at most once an hour', async () => {
  const player = world.riot.player('Rowan')
  await world.add('Rowan#EUW')
  expect(masteryRequests()).toHaveLength(1)
  world.pass(10 * MINUTE)
  await world.update()
  await world.restart()
  expect(masteryRequests()).toHaveLength(1)
  player.mastery = { [AHRI]: 7 }
  world.pass(HOUR)
  await world.update()
  expect(masteryRequests()).toHaveLength(2)
})

it('@spec POOL-009 is fetched before the matches of a long first load', async () => {
  play(world.riot.player('Rowan'), 30)
  await world.add('Rowan#EUW')
  const paths = world.riot.requests.map(({ path }) => path)
  expect(paths.findIndex((path) => path.includes(MASTERY))).toBeLessThan(paths.findIndex((path) => /EUW1_/.test(path)))
})

it('@spec POOL-009.S3 keeps the stored points and goes on when Riot does not answer', async () => {
  const players = ['A', 'B', 'C', 'D', 'E'].map((name) => world.riot.player(name))
  for (const player of players) player.mastery = { [AHRI]: 100 }
  const ids = await world.add(...players.map(({ name }) => `${name}#EUW`))
  world.pass(HOUR)
  // More failures in a row than the update takes before it gives up.
  for (const player of players) play(player, 2, { ago: MINUTE + players.indexOf(player) * 5 * MINUTE })
  world.riot.fault = (_host, path) => (path.includes(MASTERY) ? { status: 503 } : undefined)
  const { lastAt } = (await world.state()).sync
  await world.update()
  const { sync, status } = await world.state()
  expect(sync).toMatchObject({ stored: 10, open: 0, failed: false })
  expect(sync.lastAt!).toBeGreaterThan(lastAt!)
  // The matches came afterwards, so Riot works. spec: SET-005.S4
  expect(status.sources[0]).toMatchObject({ state: 'working', lastErrorAt: null, lastError: null })
  expect(await world.store.mastery(ids)).toEqual(new Map([[AHRI, 500]]))
})

it.each([
  ['is cut off', 'offline'],
  ['is refused', 403],
  ['meets a limit again and again', 429],
] as const)('@spec POOL-009.S3 SET-003 the matches are loaded when only the request for mastery %s', async (_, failure) => {
  const player = world.riot.player('Rowan')
  play(player, 12)
  const answer = world.fetch.getMockImplementation()!
  world.fetch.mockImplementation(async (url, init) => {
    if (failure === 'offline' && url.includes(MASTERY)) throw new TypeError('net::ERR_CONNECTION_RESET')
    return answer(url, init)
  })
  let asked = 0
  // It ends at some time, so that a fault here cannot keep the test running for ever.
  world.riot.fault = (_host, path) => (failure !== 'offline' && path.includes(MASTERY) && ++asked < 20 ? { status: failure } : undefined)
  await world.add('Rowan#EUW')
  const { sync, keyRejected } = await world.state()
  expect(sync).toMatchObject({ stored: 12, open: 0, failed: false })
  expect(keyRejected).toBe(false)
  expect(asked).toBe(failure === 'offline' ? 0 : 1)
})

it('@spec POOL-009.S2 a request that failed counts as well', async () => {
  world.riot.player('Rowan')
  let asked = 0
  world.riot.fault = (_host, path) => (path.includes(MASTERY) ? (asked++, { status: 503 }) : undefined)
  await world.add('Rowan#EUW')
  world.pass(10 * MINUTE)
  await world.update()
  expect(asked).toBe(1)
  world.pass(HOUR)
  await world.update()
  expect(asked).toBe(2)
})

it('@spec POOL-009.S3 an answer that makes no sense changes nothing', async () => {
  const player = world.riot.player('Rowan')
  player.mastery = { [AHRI]: 100 }
  const ids = await world.add('Rowan#EUW')
  world.pass(HOUR)
  world.riot.fault = (_host, path) => (path.includes(MASTERY) ? { status: 200, body: '{}' } : undefined)
  await world.update()
  expect((await world.state()).status.sources[0]).toMatchObject({ lastError: 'unexpected' })
  expect(await world.store.mastery(ids)).toEqual(new Map([[AHRI, 100]]))
})

it('@spec POOL-009 the points of another player do not stay', async () => {
  const player = world.riot.player('Rowan')
  player.mastery = { [AHRI]: 100 }
  const [id] = await world.add('Rowan#EUW')
  await world.service.removeAccount(id!)
  // The account has moved to another region.
  player.server = 'na1'
  world.riot.fault = (_host, path) => (path.includes(MASTERY) ? { status: 503 } : undefined)
  await world.service.addAccount('Rowan#EUW', 'na1')
  await world.idle()
  expect(await world.store.mastery([id!])).toEqual(new Map())

  world.riot.fault = undefined
  world.pass(HOUR)
  player.mastery = { [ZED]: 7 }
  await world.update()
  expect(await world.store.mastery([id!])).toEqual(new Map([[ZED, 7]]))
  const other = world.riot.player('Other', 'EUW', 'na1')
  other.mastery = { [AHRI]: 9 }
  await world.service.reconnectAccount(id!, 'Other#EUW')
  await world.idle()
  expect(await world.store.mastery([id!])).toEqual(new Map([[AHRI, 9]]))
})

it('@spec POOL-010.S1 removing an account or replacing the key leaves the entries', async () => {
  const { id, entries } = await entered()
  expect(entries).toHaveLength(2)
  await world.service.submitKey(OTHER_KEY)
  await world.idle()
  expect(await world.store.poolEntries()).toEqual(entries)
  await world.service.removeAccount(id)
  expect(await world.store.poolEntries()).toEqual(entries)
})

it('@spec POOL-010.S2 the entries move with the data to another folder', async () => {
  const { entries } = await entered()
  const home = join(world.keyFile, '..')
  const to = mkdtempSync(join(tmpdir(), 'ltp-moved-'))
  await world.sync.stop()
  let moved = entries.slice(0, 0)
  const open = vi.fn((folder: string) => {
    const opened = openStore(join(folder, 'planner.sqlite'), 'drizzle', false)
    if (!opened.ok) return opened.problem
    void opened.store.poolEntries().then((found) => (moved = found))
    opened.store.close()
    return null
  })
  const result = await changeFolder({
    location: createLocation(home),
    ...{ from: home, to, action: 'move' as const, open, reopen: () => {} },
    close: async () => world.store.close(),
  })
  expect(result).toMatchObject({ ok: true })
  expect(moved).toEqual(entries)
  // For the clean-up after the test.
  await world.restart()
})

it('@spec POOL-010.S3 a data file of the version before keeps every match and has no entries', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'ltp-before-'))
  const file = join(folder, 'planner.sqlite')
  const migrations = join(folder, 'drizzle')
  cpSync('drizzle', migrations, { recursive: true })
  const journalFile = join(migrations, 'meta/_journal.json')
  const journal = JSON.parse(readFileSync(journalFile, 'utf8')) as { entries: unknown[] }
  writeFileSync(journalFile, JSON.stringify({ ...journal, entries: journal.entries.slice(0, 3) }))
  const before = openStore(file, migrations)
  if (!before.ok) throw new Error(before.problem)
  before.store.close()

  // Filled by hand, because the app of today cannot write into yesterday's tables.
  const db = new Database(file)
  db.exec(`insert into account (id, updated_at, name, tag, region, position, selected, not_found) values ('acc', 1, 'Rowan', 'EUW', 'euw1', 0, 1, 0);
    insert into match (id, updated_at, riot_id, queue_id, started_at, seconds, patch, outcome) values ('m', 1, 'EUW1_1', 420, 1, 1800, '16.24', 'finished');
    insert into match_player (id, updated_at, match_id, account_id, number, side, role, champion_id, champion_name, win, kills, deaths, assists, cs, vision)
      values ('p', 1, 'm', 'acc', 1, 100, 'TOP', 103, 'Ahri', 1, 1, 2, 3, 200, 20)`)
  db.close()

  const opened = openStore(file, 'drizzle')
  if (!opened.ok) throw new Error(opened.problem)
  const { store } = opened
  expect(await store.countMatches()).toBe(1)
  expect(await store.games(['acc'])).toHaveLength(1)
  expect(await store.poolEntries()).toEqual([])
  expect(await store.mastery(['acc'])).toEqual(new Map())
  expect((await store.accounts())[0]).toMatchObject({ name: 'Rowan', masteryAt: null })
  store.close()
})
