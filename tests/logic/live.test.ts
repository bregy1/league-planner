// The one live match: kept in the data file, and how far its draft is. spec: MATCH-013
import Database from 'better-sqlite3'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { draftProgress, type Entry, type FixtureGame } from '../../src/core/fixture'
import { openStore, type Store } from '../../src/data/store'
import { createFixtures } from '../../src/main/fixtures'
import { fixtureInputs } from '../../src/main/inputs'
import { closeLog, openLog } from '../../src/main/log'

const NOW = new Date(2026, 11, 31, 18, 0).getTime()

let folder: string
let store: Store
const changed = vi.fn()
function open(): Store {
  const opened = openStore(join(folder, 'planner.sqlite'), 'drizzle')
  if (!opened.ok) throw new Error(opened.problem)
  return opened.store
}
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'ltp-live-'))
  store = open()
})
afterEach(() => {
  closeLog()
  store.close()
})

const matches = () => createFixtures({ store, teamLoad: { start() {} }, clock: { now: () => NOW, wait: async () => {} }, changed })
async function match(name: string, date = '2027-01-09'): Promise<string> {
  const teamId = await store.teams.save({ id: null, kind: 'enemy', name, region: 'euw1', players: [] }, NOW)
  return store.fixtures.add({ teamId, date, league: 'alpine', withDraft: true, fearless: true }, 'us', NOW)
}
const liveName = async () => (await matches().getLive())?.team.name

it('@spec MATCH-013.S1 MATCH-013.S2 MATCH-013.S4 keeps one match live, in the place of the one before, until it is closed', async () => {
  const [owls, foxes] = [await match('Owls'), await match('Foxes')]
  expect(await matches().getLive()).toBeNull()
  changed.mockClear()
  await matches().setLive(owls)
  expect(await liveName()).toBe('Owls')
  expect(changed).toHaveBeenCalledOnce()
  await matches().setLive(foxes)
  expect(await liveName()).toBe('Foxes')
  await matches().setLive('gone')
  expect(await liveName()).toBe('Foxes')
  await matches().setLive(null)
  expect(await matches().getLive()).toBeNull()
  // Closing deletes nothing.
  expect((await store.fixtures.list()).map(({ id }) => id).toSorted()).toEqual([owls, foxes].toSorted())
})

it('@spec MATCH-013.S2 the data file cannot hold two', async () => {
  const [owls, foxes] = [await match('Owls'), await match('Foxes')]
  await matches().setLive(owls)
  const file = new Database(join(folder, 'planner.sqlite'))
  const second = file.prepare('insert into live_match (id, updated_at, fixture_id) values (?, ?, ?)')
  expect(() => second.run('other', NOW, foxes)).toThrow(/CHECK/)
  expect(() => second.run('live', NOW, foxes)).toThrow(/UNIQUE/)
  file.close()
})

it('@spec MATCH-013.S6 is still live after the data file was closed and opened again', async () => {
  await matches().setLive(await match('Owls'))
  store.close()
  store = open()
  expect(await liveName()).toBe('Owls')
})

it('@spec MATCH-013.S7 is gone when the live match is deleted, and stays when another one is', async () => {
  const [owls, foxes] = [await match('Owls'), await match('Foxes')]
  await matches().setLive(owls)
  await matches().removeFixture(foxes)
  expect(await liveName()).toBe('Owls')
  await matches().removeFixture(owls)
  expect(await matches().getLive()).toBeNull()
  expect(await store.fixtures.list()).toEqual([])
})

it('@spec MATCH-013.S1 MATCH-013.S4 writes to the log that one was set and closed, without a name', async () => {
  const path = join(folder, 'planner.log')
  openLog(path)
  const owls = await match('Owls')
  await matches().setLive(owls)
  await matches().setLive(null)
  await matches().setLive(owls)
  await matches().removeFixture(owls)
  const lines = readFileSync(path, 'utf8')
  expect(lines.match(/live {2}\w+/g)).toEqual(['live  set', 'live  closed', 'live  set', 'live  closed'])
  expect(lines).not.toMatch(/Owls/)
})

it('@spec MATCH-013.S1 takes only an ID or nothing from the screens', () => {
  expect(fixtureInputs.setLive.safeParse([null]).success).toBe(true)
  expect(fixtureInputs.setLive.safeParse(['a']).success).toBe(true)
  for (const input of [[], [1], [undefined], ['x'.repeat(101)], ['a', 'b']]) expect(fixtureInputs.setLive.safeParse(input).success).toBe(false)
})

it('@spec MATCH-013.S1 says how far the draft is', () => {
  const entries = (kind: Entry['kind'], side: Entry['side'], ...champions: number[]): Entry[] => champions.map((champion) => ({ kind, side, champion }))
  const game = (log: Entry[], change: Partial<FixtureGame> = {}): FixtureGame => ({ number: 1, first: 'us', result: null, log, roles: {}, notes: {}, ...change })
  const firstBans = [...entries('ban', 'us', 1, 2, 3), ...entries('ban', 'them', 4, 5, 6)]
  const sixPicks = [...entries('pick', 'us', 11, 12, 13), ...entries('pick', 'them', 14, 15, 16)]
  const lastBans = [...entries('ban', 'us', 7, 8), ...entries('ban', 'them', 9, 10)]
  const fourPicks = [...entries('pick', 'us', 17, 18), ...entries('pick', 'them', 19, 20)]
  expect(draftProgress(game([]))).toEqual({ kind: 'ban', entered: 0 })
  expect(draftProgress(game(entries('ban', 'us', 1, 2, 3)))).toEqual({ kind: 'ban', entered: 3 })
  expect(draftProgress(game(firstBans))).toEqual({ kind: 'pick', entered: 0 })
  expect(draftProgress(game([...firstBans, ...sixPicks]))).toEqual({ kind: 'ban', entered: 6 })
  expect(draftProgress(game([...firstBans, ...sixPicks, ...lastBans]))).toEqual({ kind: 'pick', entered: 6 })
  expect(draftProgress(game([...firstBans, ...sixPicks, ...lastBans, ...fourPicks]))).toBeNull()
  // Ten picks are the end, also when a ban was left out, and also in a game that Riot filled.
  expect(draftProgress(game([...sixPicks, ...fourPicks]))).toBeNull()
  expect(draftProgress(game([...sixPicks, ...fourPicks], { riotGame: 'a' }))).toBeNull()
})
