// What OP.GG knows of earlier seasons: its answer, when it is asked, and what is shown. spec: STAT-030
import { beforeEach, describe, expect, it } from 'vitest'
import { rankHistory, type PastRank, type SeenRank } from '../../src/core/seen'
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
    expect(await shown(id!)).toMatchObject({ past: { state: 'asking', loadedAt: null } })
    await load(id!)
    const [request] = world.sources.profileRequests
    expect(request).toMatchObject({ player: 'Birke#EUW', region: 'EUW' })
    expect(Object.keys(request!.input).sort()).toEqual(['desired_output_fields', 'game_name', 'region', 'tag_line'])
    expect(request!.text).not.toMatch(/puuid|RGAPI/i)
    expect(request!.headers).toMatchObject({ 'user-agent': 'Planner/1.0' })
    expect(await shown(id!)).toMatchObject({ past: { state: 'known', loadedAt: expect.any(Number) }, history: { peak: { tier: 'DIAMOND' }, past: { years: [{ year: 2025, end: { tier: 'PLATINUM' } }] } } })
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

  it('@spec STAT-030.S1 STAT-030.S2 only for the one account that is opened, one after the other', async () => {
    const [birke, rowan] = await world.add('Birke#EUW', 'Rowan#EUW')
    const both = await world.service.getOverview(ALL_GAMES, 20)
    expect(both).not.toHaveProperty('past')
    expect(both).not.toHaveProperty('history')
    expect(asked()).toEqual([])
    await Promise.all([world.service.loadPastRanks(birke!, false), world.service.loadPastRanks(birke!, false), world.service.loadPastRanks(rowan!, false)])
    await load(birke!)
    expect(asked()).toEqual(['Birke#EUW', 'Rowan#EUW'])
    const [first, second] = world.sources.profileRequests
    expect(second!.at - first!.at).toBeGreaterThanOrEqual(PAUSE)
    expect(world.together).toBe(1)
  })

  it('@spec STAT-030.S3 keeps what is there after a failure, and tries again after a day or when it is asked to', async () => {
    world.sources.profiles.set('Birke#EUW', answer)
    const [id] = await world.add('Birke#EUW')
    await load(id!)
    const { past: before } = await shown(id!)
    world.pass(31 * DAY)
    world.sources.profileFault = () => ({ status: 500 })
    await load(id!)
    expect(await shown(id!)).toMatchObject({ past: { state: 'failed', loadedAt: before!.loadedAt }, history: { past: { years: [{ year: 2025 }] } } })
    expect((await world.state()).status.sources.find(({ source }) => source === 'opgg')).toMatchObject({ state: 'failing' })
    await load(id!)
    expect(asked()).toHaveLength(2)
    await load(id!, true)
    expect(asked()).toHaveLength(3)
    world.sources.profileFault = undefined
    world.pass(DAY)
    await load(id!)
    expect(asked()).toHaveLength(4)
    expect(await shown(id!)).toMatchObject({ past: { state: 'known' } })
  })

  it('@spec STAT-030.S3 STAT-030.S8 leaves OP.GG alone for a day when it refuses, for every account', async () => {
    const [birke, rowan] = await world.add('Birke#EUW', 'Rowan#EUW')
    world.sources.profileFault = () => ({ status: 403 })
    await load(birke!)
    await load(rowan!)
    expect(asked()).toEqual(['Birke#EUW'])
    expect(await shown(rowan!)).toMatchObject({ past: { state: 'resting', loadedAt: null } })
    expect(await shown(birke!)).toMatchObject({ past: { state: 'resting', loadedAt: null } })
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
    expect(await shown(id!)).toMatchObject({ past: { state: 'failed' } })
    world.offline = false
    await load(id!)
    expect(await shown(id!)).toMatchObject({ past: { state: 'known' } })
  })

  it('@spec STAT-030.S7 takes nothing from an answer in an unknown form', async () => {
    world.sources.profiles.set('Birke#EUW', answer)
    const [id] = await world.add('Birke#EUW')
    await load(id!)
    world.sources.profiles.set('Birke#EUW', answer.replace('"PLATINUM"', '"COPPER"'))
    world.pass(31 * DAY)
    await load(id!)
    expect(await shown(id!)).toMatchObject({ past: { state: 'unreadable' }, history: { past: { years: [{ year: 2025, end: { tier: 'PLATINUM' } }] } } })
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
    expect(await shown(id!)).toMatchObject({ past: { state: 'known' }, history: { past: { years: [{ year: 2025 }] } } })
    await load(id!)
    expect(asked()).toEqual(['Birke#EUW', 'Ulme#EUW'])
  })

  it('takes it as an answer that OP.GG does not know the player', async () => {
    const [id] = await world.add('Birke#EUW')
    await load(id!)
    expect(await shown(id!)).toMatchObject({ past: { state: 'known' } })
    expect((await world.state()).status.sources.find(({ source }) => source === 'opgg')).toMatchObject({ state: 'working' })
  })

  it('does not ask for an account whose name Riot does not know any more', async () => {
    const [id] = await world.add('Birke#EUW')
    await world.store.changeAccount(id!, { notFound: true }, world.now())
    await load(id!, true)
    expect(asked()).toEqual([])
    expect(await shown(id!)).not.toHaveProperty('past')
  })

  it('forgets them when the account is reconnected to another player', async () => {
    world.sources.profiles.set('Birke#EUW', answer)
    const [id] = await world.add('Birke#EUW')
    await load(id!)
    await world.service.reconnectAccount(id!, 'Rowan#EUW')
    await world.idle()
    expect(await world.store.pastRanks(id!)).toEqual([])
    expect(await shown(id!)).toMatchObject({ past: { state: 'asking', loadedAt: null } })
  })
})
