// Who is ahead in the lane at 15 minutes: the maths, the loading and the page. spec: CNTR-019
import { beforeEach, describe, expect, it } from 'vitest'
import { againstEnemy, FEW_LANES, laneRows, lanesInOrder, mixedLead, OWN_WEIGHT, type OwnLane, type PublicLead } from '../../src/core/laneCounters'
import type { Role } from '../../src/core/match'
import { sortBy } from '../../src/core/sort'
import { counterInputs } from '../../src/main/inputs'
import { wantedLanes } from '../../src/main/service'
import type { FakePlayer } from '../fakeRiot'
import { createWorld, DAY, HOUR, KEY, MINUTE, type World } from './world'

const [AHRI, ZED, LUX, YASUO, WUKONG, LEBLANC, SYNDRA, DARIUS] = [103, 238, 99, 157, 62, 7, 134, 122]
const MID = 'MIDDLE'

const lead = (games: number, gold: number, cs = 0, xp = 0): PublicLead => ({ games, gold, cs, xp })
const mine = (count: number, gold: number, championId = AHRI, more: Partial<OwnLane> = {}): OwnLane[] => Array.from({ length: count }, () => ({ championId, gold, cs: 0, xp: 0, ...more }))
const champion = (id: number) => ({ id, name: `Champion ${id}` })

describe('the lead', () => {
  it('@spec CNTR-019.S2 58 own games weigh as much as the public number, fewer weigh less', () => {
    expect(OWN_WEIGHT).toBe(58)
    const everybody = lead(5_000, 100)
    expect(mixedLead(everybody, [], 'gold')).toBe(100)
    expect(mixedLead(everybody, mine(58, 300), 'gold')).toBeCloseTo(200, 9)
    expect(mixedLead(everybody, mine(29, 400), 'gold')).toBeCloseTo((2 * 100 + 400) / 3, 9)
    expect(mixedLead(everybody, mine(1, 5_900), 'gold')).toBeCloseTo(100 + 5_800 / 59, 9)
  })

  it('@spec CNTR-019.S3 is pulled to 0 the more, the fewer games of the pair there are', () => {
    expect(FEW_LANES).toBe(200)
    expect([200, 150, 100, 20].map((games) => mixedLead(lead(games, 400), [], 'gold'))).toEqual([400, 300, 200, 40])
    // Own games count for how much is known.
    expect(mixedLead(lead(150, 400), mine(50, 400), 'gold')).toBeCloseTo(400, 9)
    // Alone they are mixed with 0.
    expect(mixedLead(null, mine(58, 400), 'gold')).toBeCloseTo(200, 9)
    expect(mixedLead(null, mine(2, 600), 'gold')).toBeCloseTo(20, 9)
  })

  it('@spec CNTR-019 what is not known is missing, and never 0', () => {
    expect(mixedLead(null, [], 'gold')).toBeNull()
    expect(mixedLead({ games: 30, gold: null, cs: null, xp: null }, [], 'cs')).toBeNull()
    // A game without a course counts for the gold alone.
    const games = [...mine(3, 300, AHRI, { cs: null, xp: null }), ...mine(1, 300, AHRI, { cs: 10, xp: 50 })]
    expect(mixedLead(null, games, 'gold')).toBeCloseTo((4 * 300) / 62, 9)
    expect(mixedLead(null, games, 'cs')).toBeCloseTo(10 / 59, 9)
  })
})

describe('the rows', () => {
  const rowsOf = (everybody: [number, PublicLead][], own: OwnLane[] = [], pool = [AHRI]) =>
    laneRows({ champions: [AHRI, LUX, YASUO, LEBLANC, ZED].map(champion), pool: new Set(pool), enemyId: ZED, answered: everybody.length > 0, everybody: new Map(everybody), own })

  it('@spec CNTR-019.S1 CNTR-019.S2 the highest lead in gold first, with both averages, and only who has a number', () => {
    const rows = rowsOf([[AHRI, lead(900, -50, -2, -90)], [LUX, lead(400, 120, 3, 40)], [ZED, lead(999, 9)]], mine(2, 310, AHRI, { cs: 4, xp: 100 }))
    expect(rows.map((row) => row.champion.id)).toEqual([LUX, AHRI])
    expect(rows[0]).toEqual({ champion: champion(LUX), pool: false, gold: 120, cs: 3, xp: 40, few: false, public: lead(400, 120, 3, 40), own: null })
    expect(rows[1]).toMatchObject({ pool: true, few: false, public: { games: 900, gold: -50 }, own: { games: 2, gold: 310, cs: 4, xp: 100 } })
    expect(rows[1]!.gold).toBeCloseTo((58 * -50 + 2 * 310) / 60, 9)
  })

  it('@spec CNTR-019.S3 a pair with few games stands after all others, however the rows are sorted', () => {
    const rows = rowsOf([[AHRI, lead(199, 900, 9)], [LUX, lead(200, -300, 1)], [YASUO, lead(5_000, 40, -5)], [LEBLANC, lead(40, 800, 30)]])
    expect(rows.map((row) => [row.champion.id, row.few])).toEqual([[YASUO, false], [LUX, false], [AHRI, true], [LEBLANC, true]])
    const byCs = (descending: boolean) => lanesInOrder(rows, (list) => sortBy(list, ({ cs }) => cs, descending)).map((row) => row.champion.id)
    expect(byCs(true)).toEqual([LUX, YASUO, AHRI, LEBLANC])
    expect(byCs(false)).toEqual([YASUO, LUX, LEBLANC, AHRI])
  })

  it('@spec POOL-012.S2 what I am bad at stands after those with few games as well, in every order', () => {
    const rows = laneRows({
      ...{ champions: [AHRI, LUX, YASUO].map(champion), pool: new Set([AHRI, YASUO]), held: new Map([[AHRI, 'bad' as const]]), enemyId: ZED, answered: true, own: [] },
      everybody: new Map([[AHRI, lead(900, 400)], [LUX, lead(400, 120)], [YASUO, lead(20, 90)]]),
    })
    expect(rows.map((row) => [row.champion.id, row.held])).toEqual([[LUX, undefined], [YASUO, undefined], [AHRI, 'bad']])
    expect(lanesInOrder(rows, (list) => sortBy(list, ({ gold }) => gold, false)).at(-1)!.champion.id).toBe(AHRI)
  })

  it('@spec CNTR-019.S1 a champion of my pool that the page does not name has a row without a number, at the end', () => {
    const rows = rowsOf([[YASUO, lead(40, 90)]], [], [AHRI])
    expect(rows.map((row) => [row.champion.id, row.pool, row.gold])).toEqual([[YASUO, false, 18], [AHRI, true, null]])
    expect(rowsOf([], [], [AHRI])).toEqual([])
  })

  it('@spec CNTR-019.S5 own games alone have rows as well, but not a game that ended before minute 15', () => {
    const rows = rowsOf([], [...mine(3, 200), { championId: LUX, gold: null, cs: null, xp: null }])
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ champion: { id: AHRI }, few: true, public: null, own: { games: 3, gold: 200 } })
  })

  it('@spec CNTR-019.S6 takes the page of the enemy, and the pages of others for whom it does not name', () => {
    const pair = (championId: number, opponentId: number, gold: number) => ({ championId, opponentId, ...lead(500, gold, 0, -7) })
    const found = againstEnemy([pair(ZED, AHRI, 60), pair(ZED, LUX, -30), pair(AHRI, ZED, 999), pair(YASUO, ZED, 45)], ZED)
    expect([...found.everybody].map(([id, { gold, xp }]) => [id, gold, xp])).toEqual([[AHRI, -60, 7], [LUX, 30, 7], [YASUO, 45, -7]])
    expect(Object.is(found.everybody.get(AHRI)!.cs, 0)).toBe(true)
    expect([...found.pages]).toEqual([ZED, YASUO])
  })
})

describe('the loading', () => {
  let world: World
  let player: FakePlayer
  beforeEach(async () => {
    world = createWorld({ withLanes: true })
    await world.service.submitKey(KEY)
    await world.update()
    player = world.riot.player('Rowan')
    return () => world.close()
  })
  function play(championId: number, count: number, { role = MID as Role, against = ZED, gold = 0, minutes = 20 } = {}) {
    for (let i = 0; i < count; i++) world.riot.play([player], { startedAt: world.now() - HOUR - i * MINUTE, minutes, championId, role, gold, against: { [role]: against } })
  }
  const join = () => world.add('Rowan#EUW')
  const asked = () => world.sources.laneRequests.map((request) => request.champion)
  const status = async () => (await world.state()).status.sources.find(({ source }) => source === 'metabot')!
  async function lane(enemy = ZED, role: Role = MID) {
    const page = await world.service.getLane(enemy, role)
    if (page.kind === 'empty') throw new Error(page.reason)
    return page
  }
  async function open(enemy = ZED, role: Role = MID) {
    await world.service.loadLane(enemy, role)
    const meanwhile = await lane(enemy, role)
    await world.idle()
    return { meanwhile, after: await lane(enemy, role) }
  }
  /** Of the page of Zed: he is behind Ahri, and ahead of Lux. */
  const zed = () => world.sources.lanes(ZED, MID, { [AHRI]: [4_000, 150, 4.5, 90], [LUX]: [1_000, -200, -8, -300], [SYNDRA]: [120, 500, 10, 200] })

  it('@spec CNTR-019.S4 NFR-PRIV-001 asks for the pool in the background, one page after the other, once for each patch', async () => {
    play(AHRI, 5)
    play(LUX, 5)
    play(WUKONG, 5, { role: 'TOP', against: DARIUS })
    // Too few games for the pool.
    play(YASUO, 1)
    await join()
    expect(asked().toSorted()).toEqual([AHRI, LUX, WUKONG].toSorted())
    expect((await wantedLanes(world.store, world.now())).map(({ championId }) => championId).toSorted()).toEqual([AHRI, LUX, WUKONG].toSorted())
    const requests = world.sources.laneRequests
    expect(Math.min(...requests.slice(1).map(({ at }, i) => at - requests[i]!.at))).toBeGreaterThanOrEqual(3_000)
    expect(requests.map(({ text }) => text).toSorted()).toEqual(['Ahri', 'Lux', 'MonkeyKing'].map((key) => `/en/league/champion/${key}/counters`))
    for (const { text, headers } of requests) {
      expect(headers).toEqual({ 'user-agent': 'Planner/1.0' })
      expect(JSON.stringify([text, headers])).not.toMatch(/rowan|euw|RGAPI|puuid/i)
    }
    expect(await status()).toMatchObject({ state: 'working', lastError: null })
    // The same patch is never asked for again.
    world.pass(20 * DAY)
    await world.update()
    expect(asked()).toHaveLength(3)
    world.riot.patch = '16.25.1'
    world.sources.lanePatch = '26.25'
    world.pass(2 * DAY)
    await world.update()
    expect(asked()).toHaveLength(6)
    world.pass(2 * DAY)
    await world.update()
    expect(asked()).toHaveLength(6)
  })

  it('@spec CNTR-019.S4 CNTR-019.S1 CNTR-019.S6 the enemy is loaded when the tab is opened, and the page says so meanwhile', async () => {
    zed()
    play(AHRI, 5)
    await join()
    expect(asked()).toEqual([AHRI])
    expect((await lane()).state).toBe('failed')
    const { meanwhile, after } = await open()
    expect(meanwhile.state).toBe('loading')
    expect(asked()).toEqual([AHRI, ZED])
    expect(after).toMatchObject({ state: 'ready', lane: null, failing: false })
    expect(after.pages).toEqual([{ champion: expect.objectContaining({ id: ZED }), patch: '16.24', elo: 'Emerald+', loadedAt: expect.any(Number) }])
    // The page of the enemy says how far each opponent is ahead of it. The few games stand at the end.
    expect(after.rows.map((row) => [row.champion.id, row.few])).toEqual([[AHRI, false], [LUX, false], [SYNDRA, true]])
    expect(after.rows[0]).toMatchObject({ pool: true, public: { games: 4_000, gold: 150, cs: 4.5, xp: 90 }, own: { games: 5, gold: 0 } })
    expect(after.rows[1]).toMatchObject({ pool: false, gold: -200, cs: -8, xp: -300, own: null })
    expect(after.rows[2]!.gold).toBeCloseTo((500 * 120) / 200, 9)
    expect(await world.service.lanePageOf(ZED)).toBe('https://metabot.gg/en/league/champion/Zed/counters')
    // Opened again, nothing is asked.
    world.pass(3 * DAY)
    await open()
    expect(asked()).toEqual([AHRI, ZED])
  })

  it('@spec CNTR-019.S2 the own part has the gold of each game, and minions and experience of its course', async () => {
    zed()
    play(AHRI, 4, { gold: 400 })
    play(AHRI, 1, { gold: 9_999, minutes: 14 })
    play(AHRI, 2, { gold: 700, against: YASUO })
    await join()
    const { after } = await open()
    const row = after.rows.find((each) => each.champion.id === AHRI)!
    expect(row.own).toMatchObject({ games: 4, gold: 400 })
    // In the stand-in the players of the second side have five more from the jungle, and everybody has the same experience.
    expect(row.own).toMatchObject({ cs: -5, xp: 0 })
    expect(row.gold).toBeCloseTo((58 * 150 + 4 * 400) / 62, 9)
    expect(row.cs).toBeCloseTo((58 * 4.5 + 4 * -5) / 62, 9)
  })

  it('@spec CNTR-019.S5 a page of another form gives own games alone, and is asked for again on the next day', async () => {
    zed()
    world.sources.laneFault = (_, body) => ({ body: body.replaceAll('CS @15', 'CS @14') })
    play(AHRI, 5, { gold: 300 })
    await join()
    const { after } = await open()
    expect(after).toMatchObject({ state: 'failed', failing: true, pages: [] })
    expect(after.rows).toEqual([expect.objectContaining({ public: null, few: true, own: expect.objectContaining({ games: 5, gold: 300 }) })])
    expect(await status()).toMatchObject({ state: 'failing', lastError: 'unexpected' })
    expect(asked()).toEqual([AHRI, ZED])
    world.sources.laneFault = undefined
    world.pass(20 * HOUR)
    await open()
    expect(asked()).toEqual([AHRI, ZED])
    world.pass(5 * HOUR)
    expect((await open()).after).toMatchObject({ state: 'ready', failing: false })
    expect(asked().toSorted()).toEqual([AHRI, AHRI, ZED, ZED].toSorted())
  })

  it('@spec CNTR-019.S5 CNTR-012 stored numbers stay with their patch while the source fails', async () => {
    zed()
    play(AHRI, 5)
    await join()
    await open()
    world.riot.patch = '16.25.1'
    world.sources.laneFault = () => ({ status: 503 })
    world.pass(2 * DAY)
    await world.update()
    const { after } = await open()
    expect(after).toMatchObject({ state: 'ready', failing: true, pages: [{ patch: '16.24' }] })
    expect(after.rows).toHaveLength(3)
  })

  it('@spec CNTR-019.S7 an old page of a champion that nobody asks for any more does not count for another enemy', async () => {
    world.sources.lanes(AHRI, MID, { [ZED]: [2_000, 130, 3, 40] })
    play(AHRI, 5)
    await join()
    await world.idle()
    const gold = async () => (await lane()).rows.find(({ champion }) => champion.id === AHRI)?.public?.gold ?? null
    expect(await gold()).toBe(-130)
    world.pass(41 * DAY)
    expect(await gold()).toBe(-130)
    world.pass(2 * DAY)
    expect(await gold()).toBeNull()
    // Its own page says from which patch it is, so it stays.
    expect((await lane(AHRI)).state).toBe('ready')
  })

  it('@spec CNTR-019.S5 a source that says no is left alone for a day, and one that fails three times until the next look', async () => {
    for (const id of [AHRI, LUX, YASUO, LEBLANC, SYNDRA]) play(id, 5)
    world.sources.laneFault = () => ({ status: 500 })
    await join()
    expect(asked()).toHaveLength(3)
    world.sources.laneFault = () => ({ status: 403 })
    await open()
    expect(asked()).toHaveLength(4)
    await open(DARIUS, 'TOP')
    await world.update()
    expect(asked()).toHaveLength(4)
    expect((await lane()).state).toBe('failed')
    world.pass(DAY + HOUR)
    world.sources.laneFault = undefined
    await open(DARIUS, 'TOP')
    expect(asked()).toHaveLength(4 + 1 + 5)
  })

  it('@spec CNTR-019.S5 without a connection nothing counts as asked', async () => {
    play(AHRI, 5)
    await join()
    world.offline = true
    expect((await open()).after).toMatchObject({ state: 'failed', failing: true })
    world.offline = false
    expect((await open()).after).toMatchObject({ state: 'ready', failing: false })
  })

  it('@spec CNTR-019.S5 says when the source has the enemy in another lane only, and shows what the pages of the pool say', async () => {
    world.sources.lanes(AHRI, MID, { [YASUO]: [700, 80, 2, 10], [LUX]: [900, 0, 0, 0] })
    world.sources.lanes(YASUO, 'TOP', { [DARIUS]: [900, 60, 1, 5] })
    play(AHRI, 5, { against: LUX })
    await join()
    const { after } = await open(YASUO)
    expect(after).toMatchObject({ state: 'otherLane', lane: 'TOP', pages: [{ champion: { id: AHRI } }] })
    expect(after.rows).toEqual([expect.objectContaining({ gold: -80, cs: -2, xp: -10, public: expect.objectContaining({ games: 700 }), own: null })])
    expect((await open(YASUO, 'TOP')).after).toMatchObject({ state: 'ready', lane: null })
    expect(asked()).toEqual([AHRI, YASUO])
  })

  it('@spec CNTR-019.S5 a champion without a page is no fault of the source', async () => {
    play(AHRI, 5)
    await join()
    world.sources.laneFault = (id) => (id === ZED ? { status: 404, body: '' } : undefined)
    expect((await open()).after).toMatchObject({ state: 'missing', failing: false })
    world.pass(3 * DAY)
    await open()
    expect(asked()).toEqual([AHRI, ZED])
  })

  it('@spec CNTR-019.S4 thin numbers of a new patch wait until there are half as many games', async () => {
    zed()
    play(AHRI, 5)
    await join()
    await open()
    world.riot.patch = '16.25.1'
    world.sources.lanePatch = '26.25'
    world.sources.lanes(ZED, MID, { [AHRI]: [300, 999, 9, 9] })
    world.pass(2 * DAY)
    await world.update()
    expect((await open()).after).toMatchObject({ state: 'ready', pages: [{ patch: '16.24' }] })
    world.sources.lanes(ZED, MID, { [AHRI]: [3_000, 70, 9, 9] })
    world.pass(DAY + HOUR)
    const { after } = await open()
    expect(after.pages).toMatchObject([{ patch: '16.25' }])
    expect(after.rows.map(({ champion, public: found }) => [champion.id, found?.gold])).toEqual([[AHRI, 70]])
  })

  it('@spec CNTR-019.S4 an enemy goes before the pool that is still to be loaded', async () => {
    for (const id of [AHRI, LUX, YASUO, LEBLANC]) play(id, 5)
    world.answered = () => {
      if (world.sources.laneRequests.length === 1) void world.service.loadLane(SYNDRA, MID)
    }
    await join()
    expect(asked()[1]).toBe(SYNDRA)
    expect(asked()).toHaveLength(5)
  })

  it('@spec CNTR-019.S6 only a champion and a role get through, and only a page of the source is opened', async () => {
    expect(counterInputs.lane.safeParse([ZED, MID]).success).toBe(true)
    for (const input of [[ZED], [ZED, 'MID'], ['https://example.org', MID], [ZED, MID, 1]]) expect(counterInputs.lane.safeParse(input).success).toBe(false)
    for (const input of [['https://example.org'], [], [-1]]) expect(counterInputs.lanePage.safeParse(input).success).toBe(false)
    const load = { championId: ZED, role: MID as Role, askedAt: 1, loadedAt: 1, patch: '16.24', elo: 'Emerald+', missing: false }
    for (const page of ['https://example.org/en/league/champion/Zed/counters', 'https://metabot.gg/en/league/champion/Zed/counters?x=1', 'file:///C:/x.exe', null]) {
      await world.store.laneLeads.save({ ...load, page }, null, 1)
      await expect(world.service.lanePageOf(ZED)).rejects.toThrow('Unknown page')
    }
  })
})
