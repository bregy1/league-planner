// What OP.GG knows of earlier seasons: its answer, when it is asked, and what is shown. spec: STAT-030
import { beforeEach, describe, expect, it } from 'vitest'
import { highestPast, rankHistory, type PastRank, type SeenRank } from '../../src/core/seen'
import { PAUSE } from '../../src/main/counterLoad'
import { readPastRanks } from '../../src/sources/opggRanks'
import { opggProfile } from '../fakeSources'
import { ALL_GAMES, createWorld, DAY, KEY } from './world'

const at = (time: string) => Date.parse(time)

describe('@spec STAT-030.S2 STAT-030.S5 STAT-030.S7 the answer of OP.GG', () => {
  it('has the end of every year, the newest first, and the peak where it is known', () => {
    const text = opggProfile(
      [[31, 'PLATINUM', 1, 88], [19, 'GOLD', 2, 40], [4, 'SILVER', 1, null], [3, 'BRONZE', null, null]],
      [[31, 'EMERALD', 4, 12, '2025-08-03T10:00:00+09:00']],
      [33, 'DIAMOND', 4, 61, '2026-05-02T10:00:00+09:00'],
    )
    expect(readPastRanks(text)).toEqual([
      { year: 2026, end: null, peak: { tier: 'DIAMOND', division: 'IV', points: 61, at: at('2026-05-02T01:00:00Z') } },
      { year: 2025, end: { tier: 'PLATINUM', division: 'I', points: 88 }, peak: { tier: 'EMERALD', division: 'IV', points: 12, at: at('2025-08-03T01:00:00Z') } },
      { year: 2022, end: { tier: 'GOLD', division: 'II', points: 40 }, peak: null },
      { year: 2014, end: { tier: 'SILVER', division: 'I', points: 0 }, peak: null },
      { year: 2013, end: { tier: 'BRONZE', division: '', points: 0 }, peak: null },
    ])
  })

  it('takes the last split of a year with several, and the highest known rank of all of them', () => {
    const text = opggProfile([[25, 'GOLD', 1, 10], [29, 'GOLD', 3, 20], [27, 'PLATINUM', 4, 5], [23, 'SILVER', 2, 1], [21, 'BRONZE', 1, 1]], [[29, 'GOLD', 2, 7, '2024-12-01T10:00:00+09:00']])
    expect(readPastRanks(text)).toEqual([
      { year: 2024, end: { tier: 'GOLD', division: 'III', points: 20 }, peak: { tier: 'PLATINUM', division: 'IV', points: 5, at: null } },
      { year: 2023, end: { tier: 'SILVER', division: 'II', points: 1 }, peak: { tier: 'BRONZE', division: 'I', points: 1, at: null } },
    ])
  })

  it('leaves out a season it does not know and one without a rank', () => {
    expect(readPastRanks(opggProfile([[35, 'GOLD', 1, 10], [12, 'GOLD', 1, 10], [31, null, null, null], [17, 'IRON', 4, 0]]))).toEqual([
      { year: 2021, end: { tier: 'IRON', division: 'IV', points: 0 }, peak: null },
    ])
    expect(readPastRanks(opggProfile([]))).toEqual([])
  })

  it('reads the fields in whatever order they are named', () => {
    const text = opggProfile([[31, 'GOLD', 2, 40]]).replace('TierInfo: tier,division,lp', 'TierInfo: lp,tier,division').replace('"GOLD",2,40', '40,"GOLD",2')
    expect(readPastRanks(text)).toEqual([{ year: 2025, end: { tier: 'GOLD', division: 'II', points: 40 }, peak: null }])
  })

  const good = opggProfile([[31, 'GOLD', 2, 40]])
  const unknown: [string, string][] = [
    ['nothing', ''],
    ['an empty list', '[]'],
    ['a page', '<html></html>'],
    ['JSON', '{"data":{"summoner":{}}}'],
    ['a tier that does not exist', good.replace('"GOLD"', '"COPPER"')],
    ['a fifth division', good.replace('"GOLD",2', '"GOLD",5')],
    ['a value too many', good.replace('"GOLD",2,40', '"GOLD",2,40,1')],
    ['a value too few', good.replace('"GOLD",2,40', '"GOLD",2')],
    ['other names of fields', good.replace('TierInfo: tier,', 'TierInfo: league,')],
    ['a part without a name', good.replace('class TierInfo: tier,division,lp\n', '')],
    ['the first half', good.slice(0, good.length - 20)],
    ['an endless depth', `class A: a\n\n${'A('.repeat(100_000)}`],
  ]
  it.each(unknown)('takes no rank from %s', (_, text) => {
    expect(() => readPastRanks(text)).toThrow(expect.objectContaining({ problem: 'unexpected' }))
  })
})

describe('@spec STAT-030.S4 STAT-030.S6 what is shown', () => {
  const rank = (tier: string, division = 'II', points = 0) => ({ tier, division, points })
  const seen = (season: number, more: Partial<SeenRank> = {}): SeenRank => ({
    ...{ accountId: 'a', queue: 'solo', season, games: 100, since: 1_000 * season },
    ...{ peak: { ...rank('DIAMOND', 'II', 42), at: 5 }, last: { ...rank('DIAMOND', 'III', 10), at: 9 } },
    ...more,
  })
  const known: PastRank[] = [
    { year: 2026, end: null, peak: { ...rank('DIAMOND', 'I'), at: 7 } },
    { year: 2025, end: rank('EMERALD'), peak: { ...rank('MASTER', 'I', 3), at: 3 } },
    { year: 2021, end: rank('GOLD'), peak: null },
  ]

  it('is what the app has seen, with the day since when, as long as OP.GG was not asked', () => {
    expect(rankHistory([seen(16)], 'a', null, 16)).toMatchObject({ since: 16_000, peak: { tier: 'DIAMOND', division: 'II', at: 5 }, past: { years: [] } })
  })

  it('is the higher peak of both, and the end the app has seen itself', () => {
    const history = rankHistory([seen(16), seen(15)], 'a', null, 16, known)!
    expect(history).toMatchObject({ queue: 'solo', since: null, peak: { division: 'I', at: 7 } })
    expect(history.past).toEqual({
      queue: 'solo',
      years: [
        { year: 2025, peak: { ...rank('MASTER', 'I', 3), at: 3 }, end: { ...rank('DIAMOND', 'III', 10), at: 9 } },
        { year: 2021, peak: null, end: rank('GOLD') },
      ],
    })
    const higher = seen(16, { peak: { ...rank('MASTER', 'I', 1), at: 6 } })
    expect(rankHistory([higher], 'a', null, 16, known)!.peak).toMatchObject({ tier: 'MASTER', at: 6 })
  })

  it('@spec STAT-030.S4 has the day since when also when OP.GG knows earlier seasons but nothing of this one', () => {
    const earlier = known.filter(({ year }) => year < 2026)
    expect(rankHistory([seen(16)], 'a', null, 16, earlier)).toMatchObject({ since: 16_000, peak: { tier: 'DIAMOND', at: 5 }, past: { years: [{ year: 2025 }, { year: 2021 }] } })
    expect(rankHistory([seen(17)], 'a', null, 17, known)).toMatchObject({ since: 17_000 })
  })

  it('is there for an account the app has never seen with a rank', () => {
    expect(rankHistory([], 'a', null, 16, known)).toMatchObject({ queue: 'solo', since: null, peak: { tier: 'DIAMOND' }, past: { years: [{ year: 2025 }, { year: 2021 }] } })
    expect(rankHistory([], 'a', null, 16, [])).toBeNull()
  })

  it('has the peak of the own queue in "Flex" and "Ranked 5s", and says that the seasons before are solo', () => {
    const flex = seen(16, { queue: 'flex', peak: { ...rank('GOLD'), at: 4 } })
    expect(rankHistory([flex], 'a', 'flex', 16, known)).toMatchObject({ queue: 'flex', since: 16_000, peak: { tier: 'GOLD' }, past: { queue: 'solo', years: [{ year: 2025 }, { year: 2021 }] } })
    expect(rankHistory([flex], 'a', 'fives', 16, known)).toMatchObject({ queue: 'fives', since: null, peak: null, past: { queue: 'solo' } })
    expect(rankHistory([flex], 'a', null, 16, known)).toMatchObject({ queue: 'solo', peak: { tier: 'DIAMOND' } })
  })

  it('makes the current year a past one as soon as the next has begun, if its end is known', () => {
    expect(rankHistory([], 'a', null, 17, known)!.past.years.map(({ year }) => year)).toEqual([2025, 2021])
    expect(rankHistory([seen(16)], 'a', null, 17, known)).toMatchObject({ peak: null, past: { years: [{ year: 2026, peak: { division: 'I' } }, { year: 2025 }, { year: 2021 }] } })
  })
})

describe('@spec STAT-030.S11 STAT-030.S13 the seasons before of several accounts', () => {
  const rank = (tier: string, division = 'II', points = 0) => ({ tier, division, points })
  const seen = (accountId: string, season: number, tier: string, more: Partial<SeenRank> = {}): SeenRank => ({
    ...{ accountId, queue: 'solo', season, games: 100, since: 1 },
    ...{ peak: { ...rank(tier, 'I'), at: 5 }, last: { ...rank(tier), at: 9 } },
    ...more,
  })
  const a: PastRank[] = [
    { year: 2025, end: rank('DIAMOND', 'IV', 3), peak: { ...rank('DIAMOND', 'II'), at: null } },
    { year: 2023, end: rank('GOLD'), peak: null },
  ]
  const b: PastRank[] = [
    { year: 2025, end: rank('EMERALD'), peak: { ...rank('MASTER', 'I', 12), at: 7 } },
    { year: 2024, end: rank('PLATINUM'), peak: { ...rank('PLATINUM', 'I'), at: null } },
  ]
  const known = new Map([['a', a], ['b', b]])

  it('has the highest end and the highest peak of each year, and whose they are', () => {
    expect(highestPast([], ['a', 'b', 'c'], null, 16, known)).toEqual({
      queue: 'solo',
      years: [
        { year: 2025, end: rank('DIAMOND', 'IV', 3), of: 'a', peak: { ...rank('MASTER', 'I', 12), at: 7 }, peakOf: 'b' },
        { year: 2024, end: rank('PLATINUM'), of: 'b', peak: { ...rank('PLATINUM', 'I'), at: null }, peakOf: 'b' },
        { year: 2023, end: rank('GOLD'), of: 'a', peak: null, peakOf: null },
      ],
    })
    expect(highestPast([], ['b'], null, 16, known).years.map(({ year }) => year)).toEqual([2025, 2024])
    expect(highestPast([], ['c'], null, 16, known)).toEqual({ queue: 'solo', years: [] })
  })

  it('takes the first account when two ended the same', () => {
    const same = new Map([['a', a], ['b', a]])
    expect(highestPast([], ['b', 'a'], null, 16, same).years[0]).toMatchObject({ of: 'b', peakOf: 'b' })
  })

  it('counts the season before for all as soon as the new one has begun for one', () => {
    const rows = [seen('a', 16, 'EMERALD'), seen('a', 17, 'GOLD'), seen('b', 16, 'DIAMOND')]
    expect(highestPast(rows, ['a', 'b'], null, 16, new Map()).years).toMatchObject([{ year: 2026, of: 'b', end: { tier: 'DIAMOND' } }])
    // Alone, the other one is still in its season.
    expect(highestPast(rows, ['b'], null, 16, new Map()).years).toEqual([])
  })

  it('never mixes the queues', () => {
    const flex = seen('b', 15, 'MASTER', { queue: 'flex' })
    expect(highestPast([flex], ['a', 'b'], 'flex', 16, known)).toMatchObject({ queue: 'flex', years: [{ year: 2025, of: 'b', end: { tier: 'MASTER' } }] })
    expect(highestPast([flex], ['a'], 'flex', 16, known)).toMatchObject({ queue: 'solo', years: [{ year: 2025, of: 'a' }, { year: 2023 }] })
    expect(highestPast([flex], ['a', 'b'], null, 16, known)).toMatchObject({ queue: 'solo', years: [{ of: 'a' }, { of: 'b' }, { of: 'a' }] })
    expect(highestPast([flex], ['b'], null, 16, new Map())).toMatchObject({ queue: 'flex', years: [{ year: 2025 }] })
  })
})

describe('when OP.GG is asked', () => {
  let world: ReturnType<typeof createWorld>
  beforeEach(async () => {
    world = createWorld()
    world.riot.player('Birke', 'EUW')
    world.riot.player('Rowan', 'EUW')
    await world.service.submitKey(KEY)
    return () => world.close()
  })
  const asked = () => world.sources.profileRequests.map(({ player }) => player)
  const answer = opggProfile([[31, 'PLATINUM', 1, 88]], [], [33, 'DIAMOND', 4, 61, '2026-05-02T10:00:00+09:00'])
  async function load(id: string, again = false) {
    await world.service.loadPastRanks(id, again)
    while (world.pastLoad.isRunning()) await new Promise((done) => setTimeout(done, 1))
  }
  const shown = (id: string) => world.service.selectAccounts([id]).then(() => world.service.getOverview(ALL_GAMES, 20))

  it('@spec STAT-030.S2 once in 30 days, with nothing but the Riot ID and the region', async () => {
    world.sources.profiles.set('Birke#EUW', answer)
    const [id] = await world.add('Birke#EUW')
    expect(await shown(id!)).toMatchObject({ past: { asked: { [id!]: { state: 'asking', loadedAt: null } } } })
    await load(id!)
    const [request] = world.sources.profileRequests
    expect(request).toMatchObject({ player: 'Birke#EUW', region: 'EUW' })
    expect(Object.keys(request!.input).sort()).toEqual(['desired_output_fields', 'game_name', 'region', 'tag_line'])
    expect(request!.text).not.toMatch(/puuid|RGAPI/i)
    expect(request!.headers).toMatchObject({ 'user-agent': 'Planner/1.0' })
    expect(await shown(id!)).toMatchObject({ past: { asked: { [id!]: { state: 'known', loadedAt: expect.any(Number) } } }, history: { peak: { tier: 'DIAMOND' }, past: { years: [{ year: 2025, end: { tier: 'PLATINUM' } }] } } })
    expect((await world.state()).status.sources.find(({ source }) => source === 'opgg')).toMatchObject({ state: 'working' })
    await load(id!)
    expect(asked()).toHaveLength(1)
    // Long after the change of the year, which is a case of its own (S9).
    world.pass(60 * DAY)
    await load(id!)
    expect(asked()).toHaveLength(2)
    world.pass(29 * DAY)
    await load(id!)
    expect(asked()).toHaveLength(2)
    world.pass(DAY)
    await load(id!)
    expect(asked()).toHaveLength(3)
  })

  it('@spec STAT-030.S2 only for the accounts that are opened, one after the other', async () => {
    const [birke, rowan] = await world.add('Birke#EUW', 'Rowan#EUW')
    const both = await world.service.getOverview(ALL_GAMES, 20)
    expect(both.past).toMatchObject({ years: [], asked: { [birke!]: { state: 'asking' }, [rowan!]: { state: 'asking' } } })
    expect(both).not.toHaveProperty('history')
    expect(asked()).toEqual([])
    await Promise.all([world.service.loadPastRanks(birke!, false), world.service.loadPastRanks(birke!, false), world.service.loadPastRanks(rowan!, false)])
    await load(birke!)
    expect(asked()).toEqual(['Birke#EUW', 'Rowan#EUW'])
    const [first, second] = world.sources.profileRequests
    expect(second!.at - first!.at).toBeGreaterThanOrEqual(PAUSE)
    expect(world.together).toBe(1)
  })

  it('@spec STAT-030.S1 STAT-030.S11 STAT-030.S12 of two accounts it shows the highest, and how the question went for each', async () => {
    const [birke, rowan] = await world.add('Birke#EUW', 'Rowan#EUW')
    const both = () => world.service.selectAccounts([birke!, rowan!]).then(() => world.service.getOverview(ALL_GAMES, 20))
    world.sources.profiles.set('Birke#EUW', answer)
    await load(birke!)
    world.sources.profileFault = () => ({ status: 500 })
    await load(rowan!)
    expect((await both()).past).toMatchObject({
      years: [{ year: 2025, of: birke, end: { tier: 'PLATINUM' } }],
      asked: { [birke!]: { state: 'known' }, [rowan!]: { state: 'failed', loadedAt: null } },
    })
    world.sources.profileFault = undefined
    world.sources.profiles.set('Rowan#EUW', opggProfile([[31, 'EMERALD', 4, 1]], [], [33, 'GOLD', 1, 2, '2026-05-02T10:00:00+09:00']))
    await load(rowan!, true)
    const now = await both()
    expect(now.past).toMatchObject({ queue: 'solo', years: [{ year: 2025, of: rowan, end: { tier: 'EMERALD' } }], asked: { [rowan!]: { state: 'known' } } })
    expect(now).not.toHaveProperty('history')
    // An account that is not chosen counts for nothing.
    expect((await shown(birke!)).past.years).toMatchObject([{ of: birke, end: { tier: 'PLATINUM' } }])
  })

  it('@spec STAT-030.S3 keeps what is there after a failure, and tries again after a day or when it is asked to', async () => {
    world.sources.profiles.set('Birke#EUW', answer)
    const [id] = await world.add('Birke#EUW')
    await load(id!)
    const { past: before } = await shown(id!)
    world.pass(31 * DAY)
    world.sources.profileFault = () => ({ status: 500 })
    await load(id!)
    expect(await shown(id!)).toMatchObject({ past: { asked: { [id!]: { state: 'failed', loadedAt: before.asked[id!]!.loadedAt } } }, history: { past: { years: [{ year: 2025 }] } } })
    expect((await world.state()).status.sources.find(({ source }) => source === 'opgg')).toMatchObject({ state: 'failing' })
    await load(id!)
    expect(asked()).toHaveLength(2)
    await load(id!, true)
    expect(asked()).toHaveLength(3)
    world.sources.profileFault = undefined
    world.pass(DAY)
    await load(id!)
    expect(asked()).toHaveLength(4)
    expect(await shown(id!)).toMatchObject({ past: { asked: { [id!]: { state: 'known' } } } })
  })

  it('@spec STAT-030.S3 STAT-030.S8 leaves OP.GG alone for a day when it refuses, for every account', async () => {
    const [birke, rowan] = await world.add('Birke#EUW', 'Rowan#EUW')
    world.sources.profileFault = () => ({ status: 403 })
    await load(birke!)
    await load(rowan!)
    expect(asked()).toEqual(['Birke#EUW'])
    expect(await shown(rowan!)).toMatchObject({ past: { asked: { [rowan!]: { state: 'resting', loadedAt: null } } } })
    expect(await shown(birke!)).toMatchObject({ past: { asked: { [birke!]: { state: 'resting', loadedAt: null } } } })
    await load(rowan!, true)
    await load(birke!, true)
    expect(asked()).toEqual(['Birke#EUW'])
    world.pass(DAY)
    await load(rowan!)
    expect(asked()).toEqual(['Birke#EUW', 'Rowan#EUW'])
  })

  it('@spec STAT-030.S3 without internet no question was asked, so the next look asks', async () => {
    const [id] = await world.add('Birke#EUW')
    world.offline = true
    await load(id!)
    expect(await shown(id!)).toMatchObject({ past: { asked: { [id!]: { state: 'failed' } } } })
    world.offline = false
    await load(id!)
    expect(await shown(id!)).toMatchObject({ past: { asked: { [id!]: { state: 'known' } } } })
  })

  it('@spec STAT-030.S7 takes nothing from an answer in an unknown form', async () => {
    world.sources.profiles.set('Birke#EUW', answer)
    const [id] = await world.add('Birke#EUW')
    await load(id!)
    world.sources.profiles.set('Birke#EUW', answer.replace('"PLATINUM"', '"COPPER"'))
    world.pass(31 * DAY)
    await load(id!)
    expect(await shown(id!)).toMatchObject({ past: { asked: { [id!]: { state: 'unreadable' } } }, history: { past: { years: [{ year: 2025, end: { tier: 'PLATINUM' } }] } } })
  })

  it('@spec STAT-030.S9 asks once more when the season before has its end', async () => {
    world.sources.profiles.set('Birke#EUW', answer)
    const [id] = await world.add('Birke#EUW')
    const january = (day: number) => Date.UTC(new Date(world.now()).getUTCFullYear() + 1, 0, day)
    const [second, thirteenth, fourteenth] = [january(2), january(14) - 1, january(15)]
    world.pass(second - world.now())
    await load(id!)
    world.pass(thirteenth - world.now())
    await load(id!)
    expect(asked()).toHaveLength(1)
    world.pass(fourteenth - world.now())
    await load(id!)
    expect(asked()).toHaveLength(2)
    world.pass(DAY)
    await load(id!)
    expect(asked()).toHaveLength(2)
  })

  it('@spec STAT-030.S10 asks again under a new name, and keeps what is there until then', async () => {
    world.sources.profiles.set('Birke#EUW', answer)
    const [id] = await world.add('Birke#EUW')
    await load(id!)
    await world.store.changeAccount(id!, { name: 'BIRKE', tag: 'euw' }, world.now())
    await load(id!)
    expect(asked()).toHaveLength(1)
    await world.store.changeAccount(id!, { name: 'Ulme', tag: 'EUW' }, world.now())
    expect(await shown(id!)).toMatchObject({ past: { asked: { [id!]: { state: 'known' } } }, history: { past: { years: [{ year: 2025 }] } } })
    await load(id!)
    expect(asked()).toEqual(['Birke#EUW', 'Ulme#EUW'])
  })

  it('takes it as an answer that OP.GG does not know the player', async () => {
    const [id] = await world.add('Birke#EUW')
    await load(id!)
    expect(await shown(id!)).toMatchObject({ past: { asked: { [id!]: { state: 'known' } } } })
    expect((await world.state()).status.sources.find(({ source }) => source === 'opgg')).toMatchObject({ state: 'working' })
  })

  it('does not ask for an account whose name Riot does not know any more', async () => {
    const [id] = await world.add('Birke#EUW')
    await world.store.changeAccount(id!, { notFound: true }, world.now())
    await load(id!, true)
    expect(asked()).toEqual([])
    expect(await shown(id!)).toMatchObject({ past: { years: [], asked: {} } })
  })

  it('forgets them when the account is reconnected to another player', async () => {
    world.sources.profiles.set('Birke#EUW', answer)
    const [id] = await world.add('Birke#EUW')
    await load(id!)
    await world.service.reconnectAccount(id!, 'Rowan#EUW')
    await world.idle()
    expect(await world.store.pastRanks(id!)).toEqual([])
    expect(await shown(id!)).toMatchObject({ past: { asked: { [id!]: { state: 'asking', loadedAt: null } } } })
  })
})
