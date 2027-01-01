import { beforeEach, expect, it } from 'vitest'
import { strengths } from '../../src/core/counters'
import type { Results } from '../../src/core/types'
import { counterInputs } from '../../src/main/inputs'
import { wantedCounters } from '../../src/main/service'
import type { FakePlayer } from '../fakeRiot'
import { ALL_CHAMPIONS } from '../fakeRiot'
import { createWorld, DAY, HOUR, KEY, MINUTE, type World } from './world'

const [AHRI, ZED, LUX, YASUO, WUKONG, NUNU] = [103, 238, 99, 157, 62, 20]
const MID = 'MIDDLE'

let world: World
let player: FakePlayer
beforeEach(async () => {
  world = createWorld({ withSources: true })
  await world.service.submitKey(KEY)
  // Loads the list of champions.
  await world.update()
  player = world.riot.player('Rowan')
  return () => world.close()
})

function play(championId: number, count: number, change: { win?: boolean; role?: string; against?: number } = {}) {
  const { win = true, role = MID, against = ZED } = change
  for (let i = 0; i < count; i++) {
    world.riot.play([player], { startedAt: world.now() - HOUR - i * MINUTE, minutes: 14, championId, win, role, against: { [role]: against } })
  }
}
const join = () => world.add('Rowan#EUW')
async function pick(role: 'MIDDLE' | 'JUNGLE' | null = null, enemy: number | null = null, results: Results = 'with') {
  const page = await world.service.getCounterPick(role, enemy, results)
  if (page.kind === 'empty') throw new Error(page.reason)
  return page
}
/** The counter pick against one opponent, with the row of one own champion. */
async function against(opponent = ZED, champion = AHRI, results: Results = 'with') {
  const page = await pick(MID, opponent, results)
  return { ...page, row: page.rows.find((row) => row.champion.id === champion)! }
}
const status = async (source: string) => (await world.state()).status.sources.find((each) => each.source === source)!
const lane = async (opponent: number) => (await against(opponent)).row.lane

it('@spec CNTR-001 without a champion in the pool nothing is asked', async () => {
  expect(world.sources.requests).toEqual([])
})

it('@spec CNTR-001.S1 asks for the pool only, one after the other with a pause, and says how far it is', async () => {
  const pool = ALL_CHAMPIONS.slice(0, 12).map(({ key }) => Number(key))
  for (const id of pool) play(id, 5)
  play(ZED, 1)
  const progress = new Set<string>()
  const watching: Promise<void>[] = []
  world.changed.mockImplementation(() => {
    if (world.sources.requests.length === 0 || !world.counterLoad.isRunning()) return
    watching.push(world.service.getCounterPick(null, null, 'with').then((page) => void (page.kind === 'counter' && progress.add(`${page.public.loaded} of ${page.public.wanted}`))))
  })
  await join()
  await Promise.all(watching)
  expect(world.sources.requests.filter(({ champion }) => champion === 0)).toHaveLength(1)
  for (const site of ['opgg', 'lolalytics'] as const) expect(world.sources.asked(site).toSorted()).toEqual(pool.toSorted())
  expect(world.together).toBe(1)
  const gaps = world.sources.requests.slice(1).map(({ at }, i) => at - world.sources.requests[i]!.at)
  expect(Math.min(...gaps)).toBeGreaterThanOrEqual(1_500)
  expect([...progress]).toContain('4 of 12')
  expect((await pick()).public).toMatchObject({ loading: false, loaded: 12, wanted: 12 })
})

it('@spec CNTR-001.S2 a parked champion that is played again is loaded at once', async () => {
  play(AHRI, 6)
  play(LUX, 1)
  await join()
  expect(world.sources.asked()).toEqual([AHRI, AHRI])
  await world.service.setPoolStatus(LUX, 'playing')
  await world.idle()
  expect(world.sources.asked()).toEqual([AHRI, AHRI, LUX, LUX])
})

it('@spec CNTR-001.S3 a champion to learn is asked for in the role others play it in', async () => {
  world.sources.strength(NUNU, 'JUNGLE', 50, 90_000)
  play(AHRI, 6)
  await join()
  await world.service.savePlan(NUNU, 20, '')
  await world.idle()
  expect(world.sources.requests.filter(({ champion }) => champion === NUNU).map(({ site, role }) => [site, role])).toEqual([
    ['opgg', 'JUNGLE'],
    ['lolalytics', 'JUNGLE'],
  ])
  expect((await pick('JUNGLE', ZED)).rows.map(({ champion }) => champion.id)).toEqual([NUNU])
})

it('@spec CNTR-001.S4 NFR-PRIV-001 a request says nothing about the player', async () => {
  play(WUKONG, 6)
  await join()
  const [list, opgg, lolalytics] = world.sources.requests
  expect(JSON.parse(opgg!.text.slice('/mcp '.length)).params.arguments).toEqual({ position: 'mid', my_champion: 'WUKONG', opponent_champion: 'AATROX' })
  expect(lolalytics!.text.trim()).toBe('/lol/wukong/build/?lane=middle')
  for (const { text, headers } of [list!, opgg!, lolalytics!]) {
    expect(headers['user-agent']).toBe('Planner/1.0')
    expect(Object.keys(headers).filter((name) => !['user-agent', 'accept', 'content-type'].includes(name))).toEqual([])
    expect(JSON.stringify([text, headers])).not.toMatch(/rowan|euw|RGAPI|puuid|for-1111/i)
  }
  for (const [url, init] of world.fetch.mock.calls) if (/op\.gg|lolalytics/.test(String(url))) expect(init).toMatchObject({ credentials: 'omit', redirect: 'error' })
})

it('@spec CNTR-002.S1 asks again after three days, not before', async () => {
  play(AHRI, 6)
  await join()
  const asked = world.sources.requests.length
  world.pass(DAY)
  await world.restart()
  expect(world.sources.requests).toHaveLength(asked)
  world.pass(2 * DAY)
  await world.restart()
  expect(world.sources.requests).toHaveLength(2 * asked)
})

it('@spec CNTR-002 a page that was read for the lane only is asked for again after a day (A-107)', async () => {
  world.sources.laneOnly = true
  play(AHRI, 6)
  await join()
  world.sources.laneOnly = false
  world.pass(HOUR)
  await world.restart()
  expect(world.sources.asked('lolalytics')).toEqual([AHRI])
  world.pass(DAY)
  await world.restart()
  expect(world.sources.asked('lolalytics')).toEqual([AHRI, AHRI])
  expect(world.sources.asked('opgg')).toEqual([AHRI])
  world.pass(DAY)
  await world.restart()
  expect(world.sources.asked('lolalytics')).toEqual([AHRI, AHRI])
})

it('@spec CNTR-002.S2 a new patch counts once it has half as many games, or after 14 days', async () => {
  world.sources.pair('lolalytics', AHRI, MID, ZED, 4, 1_000)
  world.sources.pair('opgg', AHRI, MID, ZED, 50, 0)
  play(AHRI, 6)
  await join()
  expect(await lane(ZED)).toBe(2)

  world.riot.patch = '16.25.1'
  world.sources.patch = { opgg: '16.25', lolalytics: '16.25' }
  world.sources.games = 10
  world.sources.pair('lolalytics', AHRI, MID, ZED, -4, 1_000)
  const nextDay = async () => {
    world.pass(DAY + MINUTE)
    await world.restart()
  }
  await nextDay()
  expect(await lane(ZED)).toBe(2)
  const source = async () => (await against()).public.sources.find((each) => each.source === 'lolalytics')!
  expect((await source()).patch).toBe('16.24')
  // The row says which patch its own numbers are from.
  expect((await against()).row.sources).toMatchObject([{ patch: '16.24' }])

  world.sources.games = 300
  await nextDay()
  expect(await lane(ZED)).toBe(-2)
  expect((await source()).patch).toBe('16.25')
})

it('@spec CNTR-002.S2 after 14 days the new patch counts in any case', async () => {
  world.sources.pair('lolalytics', AHRI, MID, ZED, 4, 1_000)
  play(AHRI, 6)
  await join()
  world.riot.patch = '16.25.1'
  world.sources.patch = { opgg: '16.25', lolalytics: '16.25' }
  world.sources.games = 10
  world.sources.pair('lolalytics', AHRI, MID, ZED, -4, 1_000)
  const patches: (string | null)[] = []
  for (let day = 0; day < 16; day++) {
    world.pass(DAY + MINUTE)
    await world.restart()
    patches.push((await against()).public.sources.find(({ source }) => source === 'lolalytics')!.patch)
  }
  expect(patches.indexOf('16.25')).toBe(14)
})

it.each([403, 429])('@spec CNTR-002.S3 a source that answers %i is left alone for a day', async (refusal) => {
  world.sources.fault = ({ site }) => (site === 'lolalytics' ? { status: refusal, body: '' } : undefined)
  play(AHRI, 6)
  play(LUX, 6)
  await join()
  expect(world.sources.asked('lolalytics')).toHaveLength(1)
  expect(world.sources.asked('opgg')).toHaveLength(2)
  world.pass(23 * HOUR)
  await world.restart()
  expect(world.sources.asked('lolalytics')).toHaveLength(1)
  world.sources.fault = undefined
  world.pass(2 * HOUR)
  await world.restart()
  expect(world.sources.asked('lolalytics')).toHaveLength(3)
  expect(await status('lolalytics')).toMatchObject({ state: 'working' })
})

it('@spec CNTR-003.S4 an opponent that OP.GG does not know in general counts by Lolalytics only', async () => {
  world.sources.strength(ZED, MID, 50, 0)
  world.sources.pair('opgg', AHRI, MID, ZED, 60, 1_000)
  world.sources.pair('lolalytics', AHRI, MID, ZED, 2, 1_000)
  play(AHRI, 6)
  await join()
  const { row } = await against()
  expect(row.parts).toMatchObject({ opponent: null, matchup: 1 })
  expect(row.sources).toEqual([{ source: 'lolalytics', games: 1_000, edge: 2, patch: '16.24' }])
})

it('@spec CNTR-003 OP.GG counts against what both champions are worth in general', async () => {
  world.sources.strength(AHRI, MID, 52)
  world.sources.strength(ZED, MID, 51)
  world.sources.pair('opgg', AHRI, MID, ZED, 54, 2_000)
  world.sources.pair('lolalytics', AHRI, MID, ZED, 0, 0)
  play(AHRI, 6)
  await join()
  expect((await against()).row.parts).toMatchObject({ opponent: -1, matchup: 2 })
})

it('@spec CNTR-005.S1 CNTR-005.S4 CNTR-006 opens with the usual role and the opponent met most', async () => {
  play(AHRI, 6, { against: ZED })
  play(LUX, 7, { against: YASUO })
  play(WUKONG, 8, { role: 'JUNGLE' })
  await join()
  world.sources.requests.length = 0
  const page = await pick()
  expect([page.role, page.enemy?.id, page.often.map(({ id }) => id)]).toEqual([MID, YASUO, [YASUO, ZED]])
  expect(page.rows.map(({ champion }) => champion.id).toSorted()).toEqual([LUX, AHRI].toSorted())
  expect((await pick('JUNGLE', AHRI)).rows.map(({ champion }) => champion.id)).toEqual([WUKONG])
  expect(world.sources.requests).toEqual([])
})

it('@spec CNTR-005.S3 says when nobody of the pool plays the role', async () => {
  play(AHRI, 6)
  await join()
  expect(await pick('JUNGLE', ZED)).toMatchObject({ hasPool: false, rows: [], enemy: { id: ZED } })
})

it('@spec CNTR-013.S1 CNTR-013.S3 CNTR-013.S5 the numbers of everybody alone, the own ones alone, or both', async () => {
  world.sources.pair('opgg', AHRI, MID, ZED, 60, 1_000)
  play(AHRI, 6)
  await join()
  await world.service.setMark(AHRI, ZED, 'hard')
  const [both, everybody, mine] = [await against(ZED), await against(ZED, AHRI, 'all'), await against(ZED, AHRI, 'mine')]
  expect([both.results, everybody.results, mine.results]).toEqual(['with', 'all', 'mine'])
  const strength = strengths(await world.store.championStats()).of(AHRI, MID)!
  expect(everybody.row.parts.champion).toBeCloseTo(strength, 1)
  expect(everybody.row).toMatchObject({ wins: 6, losses: 0, mark: 'hard', parts: { average: 50, own: null } })
  expect(both.row.total).toBeGreaterThan(everybody.row.total!)
  // How strong Ahri is for everybody is not in the estimate either: six wins in six games are both the average and hers.
  const { average, champion, opponent, matchup, own } = mine.row.parts
  expect([average, opponent, matchup]).toEqual([100, null, null])
  // spec: POOL-002 — a champion with six games is expected 5 · 0.5^(6/5) below the average, and that counts for 200 games.
  const weighted = 6 * 0.5 ** (HOUR / (90 * 24 * HOUR))
  expect(champion).toBeCloseTo((-5 * 0.5 ** 1.2 * 200) / (weighted + 200), 1)
  expect(own).toBeGreaterThanOrEqual(0)
  // They are still there to be seen.
  expect(mine.row.mark).toBe('hard')
  expect(mine.row.sources.map(({ source, games }) => [source, games])).toEqual([['opgg', 1_000], ['lolalytics', 500]])
})

it('@spec POOL-011.S10 POOL-011.S11 the champions of each role are known as soon as the public list is loaded', async () => {
  expect(await world.service.getPlayedIn()).toEqual({})
  play(AHRI, 6)
  await join()
  const played = await world.service.getPlayedIn()
  expect(played.MIDDLE).toEqual(strengths(await world.store.championStats()).common(MID))
  expect(played.MIDDLE!.length).toBeGreaterThan(0)
})

it('@spec CNTR-009.S1 CNTR-009.S2 CNTR-010.S1 marks and notes stay, on every page and after a restart', async () => {
  play(AHRI, 6)
  await join()
  await world.service.saveMatchupNote(AHRI, ZED, 'Barrier. Dodge the shuriken.')
  await world.service.setMark(AHRI, ZED, 'hard')
  await world.restart()
  const entered = { mark: 'hard', note: 'Barrier. Dodge the shuriken.' }
  expect((await pick(MID, ZED)).rows[0]).toMatchObject(entered)
  await world.service.setMark(AHRI, ZED, null)
  expect((await pick(MID, ZED)).rows[0]).toMatchObject({ ...entered, mark: null })
})

it('@spec CNTR-010 what the screens send is checked', () => {
  const { saveMatchupNote, setMark, getCounterPick } = counterInputs
  expect(saveMatchupNote.safeParse([AHRI, ZED, 'x'.repeat(500)]).success).toBe(true)
  expect(saveMatchupNote.safeParse([AHRI, ZED, 'x'.repeat(501)]).success).toBe(false)
  expect(setMark.safeParse([AHRI, ZED, 'awful']).success).toBe(false)
  expect(getCounterPick.safeParse(['MID', null, 'with']).success).toBe(false)
  expect(getCounterPick.safeParse(['MIDDLE', null, 'with']).success).toBe(true)
  expect(getCounterPick.safeParse(['MIDDLE', null, true]).success).toBe(false)
  expect(counterInputs.openSource.safeParse(['https://example.org']).success).toBe(false)
  expect(counterInputs.guide.safeParse([AHRI, 'MIDDLE']).success).toBe(true)
  for (const input of ['https://example.org', ['https://example.org', 'MIDDLE'], ['Ahri', 'MIDDLE'], [AHRI, '../..']]) {
    expect(counterInputs.guide.safeParse(input).success).toBe(false)
  }
})

it('@spec CNTR-012.S1 one source is enough', async () => {
  world.sources.fault = ({ site }) => (site === 'lolalytics' ? { status: 200, body: '<html>Something new</html>' } : undefined)
  world.sources.pair('opgg', AHRI, MID, ZED, 56, 1_000)
  play(AHRI, 6)
  await join()
  const page = await against()
  expect(page.row).toMatchObject({ parts: { matchup: 3 }, sources: [{ source: 'opgg' }] })
  expect(page.public.sources).toMatchObject([
    { source: 'opgg', patch: '16.24', failing: false },
    { source: 'lolalytics', loadedAt: null, failing: true },
  ])
  expect([await status('opgg'), await status('lolalytics')]).toMatchObject([{ state: 'working' }, { state: 'failing', lastError: 'unexpected' }])
})

/** Everything that starts the loading, one after the other. */
async function triggers() {
  await world.update()
  await world.service.setPoolStatus(YASUO, 'parked')
  await world.idle()
  const { accounts } = await world.state()
  await world.service.selectAccounts(accounts.map(({ id }) => id))
  await world.idle()
  await world.restart()
}
/** How often each thing was asked for at each source. */
const times = () => {
  const counts = new Map<string, number>()
  for (const { site, champion } of world.sources.requests) counts.set(`${site} ${champion}`, (counts.get(`${site} ${champion}`) ?? 0) + 1)
  return Object.fromEntries(counts)
}

it.each([500, 302, 200, 404, 0])('@spec CNTR-002 CNTR-012 one bad page (%i) stops no other one, and is not asked for again the same day', async (answer) => {
  for (const id of [AHRI, LUX, WUKONG]) play(id, 6)
  world.sources.fault = ({ site, champion }) => (site === 'lolalytics' && champion === AHRI ? { status: answer, body: '' } : undefined)
  await join()
  const once = Object.fromEntries(['opgg 0', ...[AHRI, LUX, WUKONG].flatMap((id) => [`opgg ${id}`, `lolalytics ${id}`])].map((what) => [what, 1]))
  expect(times()).toEqual(once)
  await triggers()
  expect(times()).toEqual(once)
  // On the next day only what is missing. A champion the source does not know waits for three days.
  world.pass(DAY)
  await world.restart()
  expect(times()).toEqual([500, 200, 0].includes(answer) ? { ...once, [`lolalytics ${AHRI}`]: 2 } : once)
})

it('@spec CNTR-002 CNTR-012 a page that hangs up is asked for once a day, also when it is the only one that is due', async () => {
  for (const id of [AHRI, LUX]) play(id, 6)
  world.sources.fault = ({ site, champion }) => (site === 'lolalytics' && champion === AHRI ? { status: 0 } : undefined)
  await join()
  // The numbers of the others are still fresh, so on these days nothing else is asked before it.
  for (const day of [2, 3]) {
    world.pass(DAY)
    await triggers()
    expect(times()[`lolalytics ${AHRI}`]).toBe(day)
  }
})

const stateOf = async (source: string) => (await world.state()).status.sources.find((each) => each.source === source)!.state

it.each([404, 302])('@spec CNTR-012 OP.GG no longer at its address (%i) is said, and asked again on the next day', async (status) => {
  play(AHRI, 6)
  world.sources.fault = ({ site }) => (site === 'opgg' ? { status, body: '' } : undefined)
  await join()
  expect(await stateOf('opgg')).toBe('failing')
  world.sources.fault = undefined
  world.pass(DAY)
  await world.restart()
  expect(times()).toEqual({ 'opgg 0': 2, [`opgg ${AHRI}`]: 1, [`lolalytics ${AHRI}`]: 1 })
  expect(await stateOf('opgg')).toBe('working')
})

it('@spec CNTR-012 a page that is gone is a fault if there were numbers from it before', async () => {
  play(AHRI, 6)
  await join()
  world.sources.fault = ({ site }) => (site === 'lolalytics' ? { status: 302, body: '' } : undefined)
  world.pass(4 * DAY)
  await world.restart()
  expect(await stateOf('lolalytics')).toBe('failing')
  expect((await against()).public.sources).toMatchObject([{ source: 'opgg', failing: false }, { source: 'lolalytics', failing: true, patch: '16.24' }])
  // Not taken for a champion that nobody knows, which would wait for three days.
  world.sources.fault = undefined
  world.pass(DAY)
  await world.restart()
  expect(await stateOf('lolalytics')).toBe('working')
})

it.each([[[AHRI], 'working', 4], [[AHRI, LUX, WUKONG, YASUO], 'failing', 3]])('@spec CNTR-012 one unknown champion is no fault, three in a row are (%j: %s)', async (gone, state, asked) => {
  for (const id of [AHRI, LUX, WUKONG, YASUO]) play(id, 6)
  world.sources.fault = ({ site, champion }) => (site === 'lolalytics' && gone.includes(champion) ? { status: 404, body: '' } : undefined)
  await join()
  expect(await stateOf('lolalytics')).toBe(state)
  expect(world.sources.asked('lolalytics')).toHaveLength(asked)
})

it('@spec CNTR-002 a question counts, even if the app is closed before the answer', async () => {
  play(AHRI, 6)
  world.answered = () => void (world.sources.requests.length === 1 && world.counterLoad.stop())
  await join()
  world.answered = undefined
  expect(times()).toEqual({ 'opgg 0': 1 })
  await triggers()
  expect(times()).toEqual({ 'opgg 0': 1, [`lolalytics ${AHRI}`]: 1 })
  world.pass(DAY)
  await world.restart()
  expect(times()).toEqual({ 'opgg 0': 2, [`opgg ${AHRI}`]: 1, [`lolalytics ${AHRI}`]: 1 })
})

it('@spec CNTR-012 without a connection nothing counts as asked', async () => {
  play(AHRI, 6)
  await join()
  world.pass(4 * DAY)
  world.offline = true
  await world.restart()
  world.offline = false
  world.sources.requests.length = 0
  await world.restart()
  expect(times()).toEqual({ 'opgg 0': 1, [`opgg ${AHRI}`]: 1, [`lolalytics ${AHRI}`]: 1 })
})

it('@spec CNTR-012 a general list that cannot be read is asked for again on the next day', async () => {
  world.sources.fault = ({ champion }) => (champion === 0 ? { body: '{}' } : undefined)
  play(AHRI, 6)
  await join()
  expect(world.sources.asked()).toEqual([AHRI])
  world.sources.fault = undefined
  world.pass(DAY)
  await world.restart()
  expect(times()).toEqual({ 'opgg 0': 2, [`opgg ${AHRI}`]: 1, [`lolalytics ${AHRI}`]: 1 })
})

it('@spec CNTR-001 A-61 asks for the ticked accounts only, each champion in one role', async () => {
  const other = world.riot.player('Smurf')
  play(AHRI, 6)
  for (let i = 0; i < 7; i++) world.riot.play([other], { startedAt: world.now() - 2 * HOUR - i * MINUTE, minutes: 14, championId: AHRI, role: 'TOP' })
  const [rowan, smurf] = await world.add('Rowan#EUW', 'Smurf#EUW')
  const wanted = async (...ids: string[]) => {
    await world.service.selectAccounts(ids)
    return wantedCounters(world.store, strengths([]), world.now())
  }
  expect(await wanted(rowan!)).toEqual([{ championId: AHRI, role: MID }])
  expect(await wanted(smurf!)).toEqual([{ championId: AHRI, role: 'TOP' }])
  expect(await wanted(rowan!, smurf!)).toEqual([{ championId: AHRI, role: 'TOP' }])
})

it('@spec CNTR-012 a page that changed for every champion is not asked again and again', async () => {
  world.sources.fault = ({ site }) => (site === 'lolalytics' ? { status: 200, body: '' } : undefined)
  for (const { key } of ALL_CHAMPIONS.slice(0, 8)) play(Number(key), 5)
  await join()
  expect(world.sources.asked('lolalytics')).toHaveLength(3)
  expect(world.sources.asked('opgg')).toHaveLength(8)
})

it('@spec CNTR-012.S2 without a connection the stored numbers stay, with the time they were loaded', async () => {
  world.sources.pair('lolalytics', AHRI, MID, ZED, 4, 1_000)
  play(AHRI, 6)
  await join()
  const before = await against()
  world.offline = true
  world.pass(4 * DAY)
  await world.restart()
  const after = await against()
  expect(after.row.parts.matchup).toBe(before.row.parts.matchup)
  expect(after.public.sources.map(({ loadedAt }) => loadedAt)).toEqual(before.public.sources.map(({ loadedAt }) => loadedAt))
  expect(after.public.sources.every(({ failing }) => failing)).toBe(true)
  // Nothing was asked, so the next start does.
  world.offline = false
  await world.restart()
  expect((await against()).public.sources.every(({ failing }) => !failing)).toBe(true)
})

it('@spec CNTR-012.S3 the pages work without any public number', async () => {
  world.sources.fault = () => ({ status: 403 })
  play(AHRI, 6)
  await join()
  const page = await pick()
  expect(page.enemy?.id).toBe(ZED)
  expect(page.rows[0]).toMatchObject({ lane: null, wins: 6, losses: 0 })
})

it('@spec CNTR-012.S4 impossible values are left out', async () => {
  world.sources.fault = ({ site, champion }) => {
    if (site !== 'opgg' || champion === 0) return undefined
    const counters = [
      { champion_id: ZED, play: 10, win: 11 },
      { champion_id: 9_999, play: 10, win: 5 },
      { champion_id: LUX, play: 1_000, win: 560 },
    ]
    const text = JSON.stringify({ data: { summary: { id: champion }, counters, trends: { win: [{ version: '16.24' }] } } })
    return { body: JSON.stringify({ result: { content: [{ text }] } }) }
  }
  play(AHRI, 6)
  await join()
  const stored = async () => Object.fromEntries((await world.store.publicValues([AHRI])).filter(({ source }) => source === 'opgg').map(({ opponentId, games }) => [opponentId, games]))
  expect(await stored()).toEqual({ [LUX]: 1_000 })

  // In place of an impossible value, the one stored before stays.
  const { fault } = world.sources
  world.sources.fault = undefined
  world.sources.pair('opgg', AHRI, MID, ZED, 55, 4_000)
  world.pass(4 * DAY)
  await world.restart()
  expect((await stored())[ZED]).toBe(4_000)
  world.sources.fault = fault
  world.pass(4 * DAY)
  await world.restart()
  expect(await stored()).toEqual({ [ZED]: 4_000, [LUX]: 1_000 })
})

it('@spec CNTR-012.S4 the same for the general list, and a much shorter one is not believed', async () => {
  const list = (rows: string) => ({ body: JSON.stringify({ result: { content: [{ text: `class Positions: top,jungle,mid,adc,support\nclass T: champion,play,win\nX(Data(Positions(${Array(5).fill(`[${rows}]`).join()})))` }] } }) })
  play(AHRI, 6)
  world.sources.strength(ZED, MID, 52)
  await join()
  const zed = async () => (await world.store.championStats()).find(({ championId, role }) => championId === ZED && role === MID)
  const next = async (rows: string) => {
    world.sources.fault = ({ champion }) => (champion === 0 ? list(rows) : undefined)
    world.pass(4 * DAY)
    await world.restart()
  }
  await next('T("Zed",10,5),T("Ahri",10,5)')
  expect(await world.store.championStats()).toHaveLength(5 * ALL_CHAMPIONS.length)
  expect(await zed()).toMatchObject({ games: 10_000, wins: 5_200 })
  await next(ALL_CHAMPIONS.map(({ name }) => `T(${JSON.stringify(name)},10,${name === 'Zed' ? 11 : 5})`).join())
  expect(await zed()).toMatchObject({ games: 10_000, wins: 5_200 })
  expect((await world.store.championStats()).find(({ championId }) => championId === AHRI)).toMatchObject({ games: 10 })
})

it('@spec CNTR-012.S4 an answer about another champion replaces nothing', async () => {
  play(AHRI, 6)
  await join()
  const before = await world.store.publicValues([AHRI])
  world.sources.fault = ({ site, champion }) => {
    if (champion === 0) return undefined
    const text = JSON.stringify({ data: { summary: { id: LUX }, counters: [{ champion_id: ZED, play: 9, win: 9 }], trends: { win: [{ version: '16.24' }] } } })
    return site === 'opgg' ? { body: JSON.stringify({ result: { content: [{ text }] } }) } : { body: '<script type="qwik/json">{"objs":[{"enemy":"1"}]}</script>' }
  }
  world.pass(4 * DAY)
  await world.restart()
  expect(await world.store.publicValues([AHRI])).toEqual(before)
})

const general = async (enemy = ZED) => (await pick(MID, enemy)).general!
const open = async (enemy = ZED) => {
  await world.service.loadEnemy(enemy, MID)
  await world.idle()
}

it('@spec CNTR-001.S6 CNTR-016.S5 an enemy is asked for only when its general counters are opened, once, and not counted', async () => {
  play(AHRI, 6)
  await join()
  await pick(MID, ZED)
  expect(world.sources.asked()).toEqual([AHRI, AHRI])
  expect((await general()).rows).toEqual([])
  await open()
  expect(world.sources.asked()).toEqual([AHRI, AHRI, ZED, ZED])
  expect((await pick(MID, ZED)).public).toMatchObject({ loaded: 1, wanted: 1 })
  expect((await general()).rows.length).toBeGreaterThan(1)
  await open()
  world.pass(DAY)
  await open()
  expect(world.sources.asked()).toHaveLength(4)
  world.pass(2 * DAY)
  await open()
  // Then the enemy again, and before the pool.
  expect(world.sources.asked()).toEqual([AHRI, AHRI, ZED, ZED, ZED, ZED, AHRI, AHRI])
})

it('@spec CNTR-001.S6 the enemy goes before the champions that are still to be loaded, one request at a time', async () => {
  const pool = ALL_CHAMPIONS.slice(0, 4).map(({ key }) => Number(key))
  for (const id of pool) play(id, 5)
  let opened = false
  world.sources.fault = ({ champion }) => {
    if (champion > 0 && !opened) {
      opened = true
      void world.service.loadEnemy(ZED, MID)
    }
    return undefined
  }
  await join()
  const asked = world.sources.asked()
  expect(asked.slice(2, 4)).toEqual([ZED, ZED])
  expect(asked).toHaveLength(10)
  expect(world.together).toBe(1)
})

it('@spec CNTR-016.S5 the page says that the numbers are being loaded until both sources have answered', async () => {
  play(AHRI, 6)
  await join()
  const seen: { loading: boolean; rows: number }[] = []
  const looks: Promise<void>[] = []
  world.sources.fault = () => {
    looks.push(general().then(({ public: state, rows }) => void seen.push({ loading: state.loading, rows: rows.length })))
    return undefined
  }
  await open()
  await Promise.all(looks)
  expect(seen[0]).toEqual({ loading: true, rows: 0 })
  expect((await general()).public.loading).toBe(false)
})

it('@spec CNTR-016.S5 without an answer of any source there is no list, and nothing is loading any more', async () => {
  play(AHRI, 6)
  await join()
  world.sources.fault = () => ({ status: 500 })
  await open()
  const { rows, public: state } = await general()
  expect(rows).toEqual([])
  expect(state).toMatchObject({ loading: false, sources: [{ loadedAt: null }, { loadedAt: null }] })
})

it('@spec CNTR-016.S2 CNTR-016.S4 CNTR-016.S6 the numbers of the enemy count for champions nobody here plays, and own results never', async () => {
  world.sources.pair('opgg', ZED, MID, LUX, 44, 2_000)
  world.sources.pair('lolalytics', ZED, MID, LUX, -6, 2_000)
  world.sources.pair('lolalytics', ZED, MID, YASUO, -20, 40)
  play(AHRI, 8, { win: false })
  await join()
  await open()
  const row = async (id: number, results: Results = 'with') => (await pick(MID, ZED, results)).general!.rows.find(({ champion }) => champion.id === id)!
  const lux = await row(LUX)
  expect(lux.parts.matchup).toBeGreaterThan(3)
  expect(lux.played).toBeNull()
  // Few games stay few, so that the page can leave them out of the three at the top.
  expect(Math.max(...(await row(YASUO)).sources.map(({ games }) => games))).toBeLessThan(1_000)
  const [counted, mine] = [await row(AHRI), await row(AHRI, 'mine')]
  expect(mine).toEqual(counted)
  expect(counted.parts).toMatchObject({ average: 50, own: null })
  expect(counted.played).toBe(8)
  // The same number as on the first tab with all players.
  expect(counted.total).toBe((await against(ZED, AHRI, 'all')).row.total)
})

it('@spec CNTR-016.S3 the champions played in the role are marked, also those played more in another one, and none without a game', async () => {
  play(AHRI, 8)
  play(LUX, 9, { role: 'TOP' })
  play(LUX, 2)
  await join()
  await world.service.savePlan(YASUO, 20, '')
  await open()
  const rows = (await general()).rows
  expect(rows.filter(({ played }) => played !== null).map(({ champion, played }) => [champion.id, played]).toSorted()).toEqual([[AHRI, 8], [LUX, 2]].toSorted())
  expect(rows.find(({ champion }) => champion.id === YASUO)!.played).toBeNull()
})

it('@spec CNTR-001.S6 an enemy opened while the app looks for others to load is not forgotten', async () => {
  play(AHRI, 6)
  await join()
  await world.service.setPoolStatus(AHRI, 'parked')
  await world.idle()
  // Nothing is to be loaded, and the enemy is opened at every moment of finding that out.
  for (let steps = 0; steps < 25; steps++) {
    world.pass(4 * DAY)
    const before = world.sources.asked().length
    const other = world.service.setPoolStatus(AHRI, 'parked')
    for (let i = 0; i < steps; i++) await Promise.resolve()
    await world.service.loadEnemy(ZED, MID)
    await other
    await world.idle()
    expect([steps, ...world.sources.asked().slice(before)]).toEqual([steps, ZED, ZED])
  }
})

it('@spec CNTR-016 only a champion and a role get through', () => {
  expect(counterInputs.loadEnemy.safeParse([ZED, MID]).success).toBe(true)
  for (const wrong of [[ZED, 'https://example.org'], ['Zed', MID], [-1, MID], [ZED]]) expect(counterInputs.loadEnemy.safeParse(wrong).success).toBe(false)
})
