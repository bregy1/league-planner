import { beforeEach, expect, it } from 'vitest'
import { highestRank, shownRank } from '../../src/core/rank'
import type { Account, Filters, Rank, Ranks } from '../../src/core/types'
import { TOURNAMENT, type FakePlayer, type GameOptions } from '../fakeRiot'
import { ALL_GAMES, createWorld, DAY, HOUR, KEY, type World } from './world'

const AHRI = 103
let world: World
let a: FakePlayer
let b: FakePlayer
beforeEach(async () => {
  world = createWorld()
  a = world.riot.player('A')
  b = world.riot.player('B')
  await world.service.submitKey(KEY)
  return () => world.close()
})

/** Games in the order they were played, an hour apart. */
function play(player: FakePlayer, games: GameOptions[], startsAt = world.now() - games.length * HOUR) {
  games.forEach((game, index) => world.riot.play([player], { startedAt: startsAt + index * HOUR, ...game }))
}
const results = (wins: number, games: number) => Array.from({ length: games }, (_, i) => ({ win: i < wins }))
/** The key numbers stand on the page of a champion. */
const number = async (measure: string) => (await world.champion(AHRI)).numbers.find((n) => n.measure === measure)!

it('@spec STAT-001.S1 ACC-004.S1 one win rate from all games of the ticked accounts', async () => {
  play(a, results(5, 10))
  play(b, results(21, 30))
  const [idA, idB] = await world.add('A#EUW', 'B#EUW')
  expect(await world.overview()).toMatchObject({ accounts: 2, games: 40, wins: 26, losses: 14 })

  await world.service.selectAccounts([idA!])
  expect(await world.overview()).toMatchObject({ accounts: 1, games: 10, wins: 5, losses: 5 })
  await world.service.selectAccounts([idB!])
  expect(await world.overview()).toMatchObject({ accounts: 1, games: 30, wins: 21, losses: 9 })
})

it('@spec STAT-001.S3 says how many games and since when', async () => {
  const first = world.now() - 100 * DAY
  play(a, [{ startedAt: first }, {}, {}])
  await world.add('A#EUW')
  expect(await world.overview()).toMatchObject({ accounts: 1, games: 3, since: first })
})

it('@spec STAT-002.S1 STAT-002.S2 STAT-002.S3 counts only finished ranked games', async () => {
  play(a, Array(6).fill({ queue: 420 }))
  play(a, Array(4).fill({ queue: 440 }))
  play(a, [{ remake: true }, { result: 'Abort_Unexpected' }, { result: 'Abort_TooFewPlayers' }])
  await world.add('A#EUW')
  expect((await world.state()).status.storedMatches).toBe(13)
  expect((await world.overview()).games).toBe(10)
  // Other modes are only fetched when the player asks for them, and count nowhere: STAT-034.S2.
  for (const queue of [400, 450, 480, 700]) {
    const id = world.riot.play([a], { queue })
    const match = world.riot.matchText(id, KEY)
    const { readMatch } = await import('../../src/sources/riot')
    await world.store.saveMatch(readMatch(match), match, [{ accountId: (await world.state()).accounts[0]!.id, number: 1 }], 1)
  }
  expect((await world.state()).status.storedMatches).toBe(13)
  expect((await world.overview()).games).toBe(10)
  expect((await world.overview(50)).recent).toHaveLength(10)
})

it('@spec STAT-002.S4 counts Ranked 5s and tournament games as well, and says of which queues there are games', async () => {
  play(a, Array(6).fill({ queue: 420 }))
  play(a, Array(4).fill({ queue: 440 }))
  await world.add('A#EUW')
  const queues = async () => (await world.state()).accounts[0]!.queues.toSorted()
  expect(await queues()).toEqual(['flex', 'solo'])

  play(a, [{ queue: 710 }, { queue: 710 }, { queue: TOURNAMENT }], world.now() - 30 * 60_000)
  world.pass(DAY)
  await world.update()
  expect((await world.overview()).games).toBe(13)
  expect((await world.overview(20, { queue: 'fives' })).games).toBe(2)
  expect((await world.overview(20, { queue: 'tournament' })).games).toBe(1)
  expect(await queues()).toEqual(['fives', 'flex', 'solo', 'tournament'])
})

it('@spec STAT-002.S3 STAT-002.S5 a game of Clash or of an unknown queue never counts, and everything else works', async () => {
  play(a, [{}])
  const [id] = await world.add('A#EUW')
  const { readMatch } = await import('../../src/sources/riot')
  // Clash is played with a tournament code; an unknown queue without one.
  for (const [queue, tournamentCode] of [[700, 'CODE'], [720, 'CODE'], [9999, '']] as const) {
    const answer = JSON.parse(world.riot.matchText(world.riot.play([a], { queue }), KEY)) as { info: object }
    const text = JSON.stringify({ ...answer, info: { ...answer.info, tournamentCode } })
    await world.store.saveMatch(readMatch(text), text, [{ accountId: id!, number: 1 }], 1)
  }
  await world.update()
  // Those with a code are on the list of tournament games. The other one is only a game of another mode.
  expect((await world.state()).status.storedMatches).toBe(3)
  expect((await world.overview()).games).toBe(1)
  expect((await world.state()).accounts[0]!.queues).toEqual(['solo'])
  expect((await world.state()).sync.failed).toBe(false)
})

it('@spec STAT-024.S4 STAT-024.S5 STAT-024.S6 ACC-007.S4 the rank is that of the chosen queue, and the highest of any without one', async () => {
  a.rank = { tier: 'GOLD', rank: 'II', leaguePoints: 45 }
  a.otherRanks = { RANKED_FLEX_SR: { tier: 'PLATINUM', rank: 'IV', leaguePoints: 10 }, RANKED_PREMADE_5x5: { tier: 'SILVER', rank: 'I', leaguePoints: 2 } }
  await world.add('A#EUW')
  const [account] = (await world.state()).accounts
  const shown = (queue: Parameters<typeof shownRank>[1]) => {
    const best = highestRank([account!], queue)
    return best && [best.queue, best.rank.tier]
  }
  expect([shown('solo'), shown('flex'), shown('fives'), shown(null), shown('tournament')]).toEqual([
    ['solo', 'GOLD'],
    ['flex', 'PLATINUM'],
    ['fives', 'SILVER'],
    ['flex', 'PLATINUM'],
    ['flex', 'PLATINUM'],
  ])
  // The smurf label and the pages of the teams keep the solo rank.
  expect(account!.rank).toMatchObject({ tier: 'GOLD' })
  const ranks: Ranks = { solo: { tier: 'GOLD', division: 'II', points: 45 } }
  expect(shownRank(ranks, 'flex')).toBeNull()
})

it('@spec STAT-003.S1 STAT-003.S3 calculates from the sums, not from averages', async () => {
  play(a, [
    { championId: AHRI, kills: 6, deaths: 1, assists: 7, cs: 200, minutes: 25, vision: 30 },
    { championId: AHRI, kills: 0, deaths: 5, assists: 3, cs: 100, minutes: 20, vision: 6 },
  ])
  await world.add('A#EUW')
  expect((await number('kda')).value).toBe(2.67)
  expect((await number('cs')).value).toBe(6.7)
  expect((await number('vision')).value).toBe(0.8)
})

it('@spec STAT-003.S2 calculates KDA without a death as with one', async () => {
  play(a, [{ championId: AHRI, kills: 4, deaths: 0, assists: 5 }])
  await world.add('A#EUW')
  expect((await number('kda')).value).toBe(9)
  expect((await world.overview()).recent[0]!.kda).toBe(9)
})

it('@spec STAT-011.S5 the mastery points of all ticked accounts together, whatever the filters are', async () => {
  a.mastery = { 103: 300_000 }
  b.mastery = { 103: 12_400, 122: 50 }
  play(a, [{ championId: 103 }, { championId: 122 }])
  const [idA] = await world.add('A#EUW', 'B#EUW')
  await world.update()
  expect((await world.overview()).mastery).toEqual({ 103: 312_400, 122: 50 })
  await world.service.selectAccounts([idA!])
  expect((await world.overview()).mastery).toEqual({ 103: 300_000 })
})

it('@spec STAT-025.S1 STAT-025.S2 kills, deaths and assists of an average game stand beside every KDA', async () => {
  play(a, [{ championId: AHRI, kills: 6, deaths: 1, assists: 7 }, { championId: AHRI, kills: 0, deaths: 5, assists: 3 }, { championId: AHRI, kills: 1, deaths: 1, assists: 1 }])
  await world.add('A#EUW')
  const score = { kills: 2.3, deaths: 2.3, assists: 3.7 }
  expect(await number('kda')).toMatchObject({ value: 2.57, score })
  expect((await number('winRate')).score).toBeNull()
  expect((await world.overview()).mostPlayed[0]).toMatchObject({ kda: 2.57, score })
})

it('@spec STAT-035.S3 STAT-035.S4 record and roles are those of the chosen queue, the most played role first', async () => {
  play(a, [
    ...[true, true, false].map((win) => ({ role: 'UTILITY' as const, win })),
    ...[true, false].map((win) => ({ role: 'TOP' as const, win })),
    ...[false, false].map((win) => ({ role: 'JUNGLE' as const, win })),
    { role: '' as const, win: true },
    ...Array(4).fill({ role: 'BOTTOM', win: true, queue: 440 }),
  ])
  await world.add('A#EUW')
  const roles = async (queue: Filters['queue']) => (await world.overview(20, { queue })).roles.map(({ key, games, winRate }) => [key, games, winRate])
  // As many games: in the order of the roles. A game without a role is in the record only.
  expect(await roles('solo')).toEqual([['UTILITY', 3, 66.7], ['TOP', 2, 50], ['JUNGLE', 2, 0]])
  expect(await world.overview(20, { queue: 'solo' })).toMatchObject({ wins: 4, losses: 4 })
  expect(await roles(null)).toEqual([['BOTTOM', 4, 100], ['UTILITY', 3, 66.7], ['TOP', 2, 50], ['JUNGLE', 2, 0]])
  expect(await world.overview()).toMatchObject({ wins: 8, losses: 4 })
})

it('@spec STAT-036.S1 STAT-036.S2 counts the games of each queue in the period, whatever queue is chosen', async () => {
  play(a, [{ startedAt: world.now() - 45 * DAY }, {}, {}, { queue: 440 }, { queue: 710 }, { queue: TOURNAMENT }])
  await world.add('A#EUW')
  const counts = async (filters: Partial<Filters>) => (await world.service.getOverview({ ...ALL_GAMES, ...filters }, 20)).byQueue
  const all = { all: 6, solo: 3, flex: 1, fives: 1, tournament: 1 }
  expect(await counts({})).toEqual(all)
  expect(await counts({ queue: 'flex' })).toEqual(all)
  expect(await counts({ period: 'days30', queue: 'solo' })).toEqual({ ...all, all: 5, solo: 2 })
  // Also when nothing is left for the page.
  world.pass(60 * DAY)
  expect(await world.service.getOverview({ ...ALL_GAMES, period: 'days30' }, 20)).toMatchObject({ kind: 'empty', byQueue: { all: 0, solo: 0 } })
})

it('@spec STAT-011.S6 champions with points and without a counted game are there in "All" only', async () => {
  a.mastery = { 103: 40_000, 122: 90_000, 64: 1_000 }
  play(a, [{ championId: 103 }, { championId: 62, queue: 440 }])
  await world.add('A#EUW')
  await world.update()
  const unplayed = async (queue: Filters['queue']) => (await world.overview(20, { queue })).unplayed.map(({ id }) => id).toSorted()
  expect(await unplayed(null)).toEqual([122, 64])
  expect(await unplayed('solo')).toEqual([])
})

it('@spec STAT-037.S1 STAT-037.S3 STAT-030.S1 several accounts have one record together and no history of ranks', async () => {
  for (const [player, points] of [[a, 45], [b, 10]] as const) player.rank = { tier: 'GOLD', rank: 'II', leaguePoints: points }
  a.mastery = { 103: 1_000 }
  b.mastery = { 103: 500 }
  play(a, [{ championId: 103, role: 'TOP', win: true }, { championId: 103, role: 'TOP', win: false }])
  play(b, [{ championId: 103, role: 'TOP', win: true }])
  const [idA] = await world.add('A#EUW', 'B#EUW')
  await world.update()
  const both = await world.overview()
  expect(both).toMatchObject({ accounts: 2, games: 3, wins: 2, losses: 1, mastery: { 103: 1_500 } })
  expect(both.mostPlayed.map(({ games }) => games)).toEqual([3])
  expect(both.roles.map(({ key, games }) => [key, games])).toEqual([['TOP', 3]])
  expect(both).not.toHaveProperty('history')
  await world.service.selectAccounts([idA!])
  expect((await world.overview()).history).toMatchObject({ queue: 'solo', peak: { tier: 'GOLD', points: 45 }, past: { years: [] } })
})

it('@spec STAT-005.S1 STAT-005.S2 lists the newest games with the opponent of the same role', async () => {
  play(a, results(10, 25))
  play(a, [{ championId: 62, role: 'UTILITY', queue: 440, kills: 1, deaths: 2, assists: 9, cs: 30, vision: 60, minutes: 30, win: true }], world.now() - 60_000)
  play(b, [{ role: '' }], world.now() - 30_000)
  const [idA, idB] = await world.add('A#EUW', 'B#EUW')
  await world.update()
  const { recent, games } = await world.overview()
  expect(games).toBe(27)
  expect(recent).toHaveLength(20)
  expect(recent[0]).toMatchObject({ accountId: idB, role: null, opponent: null })
  expect(recent[1]).toMatchObject({
    accountId: idA,
    win: true,
    champion: { id: 62, name: 'Wukong' },
    role: 'UTILITY',
    kills: 1,
    deaths: 2,
    assists: 9,
    kda: 5,
    cs: 1,
    vision: 2,
    queue: 'flex',
  })
  const raw = JSON.parse((await world.store.rawMatch('EUW1_7000000026'))!) as {
    info: { participants: { teamId: number; teamPosition: string; championId: number }[] }
  }
  const opponent = raw.info.participants.find((p) => p.teamId === 200 && p.teamPosition === 'UTILITY')!
  expect(recent[1]!.opponent!.id).toBe(opponent.championId)
  expect(recent.map((g) => g.startedAt)).toEqual(recent.map((g) => g.startedAt).sort((x, y) => y - x))
  expect((await world.overview(40)).recent).toHaveLength(27)
})

it('@spec STAT-006.S1 STAT-006.S2 STAT-006.S3 STAT-006.S4 ACC-004.S2 says why there is nothing to show', async () => {
  const reason = async () => {
    const overview = await world.service.getOverview(ALL_GAMES, 20)
    return overview.kind === 'empty' ? overview.reason : overview.kind
  }
  expect(await reason()).toBe('noAccount')
  const [idA] = await world.add('A#EUW')
  expect(await reason()).toBe('noGames')
  await world.service.selectAccounts([])
  expect(await reason()).toBe('noneTicked')

  play(b, results(1, 3))
  let loading: string | undefined
  world.riot.fault = (_host, path) => (/EUW1_/.test(path) ? { status: 503 } : undefined)
  world.answered = () => {
    if (world.riot.matchRequests().length === 1) void reason().then((r) => (loading = r))
  }
  await world.add('B#EUW')
  expect(loading).toBe('loading')
  expect(await reason()).toBe('notLoaded')
  world.riot.fault = undefined
  await world.update()
  expect(await reason()).toBe('numbers')
  await world.service.selectAccounts([idA!])
  expect(await reason()).toBe('noGames')
})

const rank = (tier: string, division: string, points: number): Rank => ({ tier, division, points })
/** The name of the account that is shown. */
function highest(...accounts: [name: string, rank: Rank | null, selected?: boolean][]) {
  const all = accounts.map(([name, rank, selected = true]): Account => ({ id: name, name, tag: 'EUW', region: 'euw1', selected, notFound: false, rank, ranks: rank ? { solo: rank } : {}, queues: [], level: 400, icon: null, solo: { games: 0, wins: 0 } }))
  return highestRank(all, null)?.account.name ?? null
}

it('@spec STAT-024.S1 the highest rank is that of the best chosen account', () => {
  const [gold, emerald] = [rank('GOLD', 'II', 90), rank('EMERALD', 'IV', 3)]
  expect(highest(['A', gold], ['B', emerald])).toBe('B')
  expect(highest(['A', gold], ['B', emerald, false])).toBe('A')
  const tiers = ['IRON', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'EMERALD', 'DIAMOND', 'MASTER', 'GRANDMASTER', 'CHALLENGER']
  for (const [i, tier] of tiers.entries()) if (i > 0) expect(highest(['A', rank(tiers[i - 1]!, 'I', 99)], ['B', rank(tier, 'IV', 0)]), tier).toBe('B')
  for (const [low, high] of [['IV', 'III'], ['III', 'II'], ['II', 'I']]) expect(highest(['A', rank('GOLD', low!, 99)], ['B', rank('GOLD', high!, 0)])).toBe('B')
})

it('@spec STAT-024.S2 in the same division, and from Master on, the points decide', () => {
  expect(highest(['A', rank('EMERALD', 'IV', 20)], ['B', rank('EMERALD', 'IV', 21)])).toBe('B')
  expect(highest(['A', rank('MASTER', 'I', 300)], ['B', rank('MASTER', 'IV', 301)])).toBe('B')
  expect(highest(['A', rank('CHALLENGER', 'I', 1_900)], ['B', rank('CHALLENGER', 'I', 800)])).toBe('A')
  // As many points: the first one in the list.
  expect(highest(['A', rank('GOLD', 'I', 50)], ['B', rank('GOLD', 'I', 50)])).toBe('A')
})

it('@spec STAT-024.S3 without a chosen account with a rank there is none', () => {
  expect(highest()).toBeNull()
  expect(highest(['A', null], ['B', rank('GOLD', 'I', 50), false])).toBeNull()
})

it('@spec ACC-003.S1 ACC-005.S1 ACC-005.S2 ACC-006.S2 keeps order and ticks after a restart', async () => {
  const [idA, idB, idC] = [...(await world.add('A#EUW', 'B#EUW')), ...(world.riot.player('C'), await world.add('C#EUW'))]
  await world.service.moveAccount(idC!, 0)
  await world.service.selectAccounts([idA!, idC!])
  await world.restart()
  const shown = async () => (await world.state()).accounts.map(({ id, selected }) => [id, selected])
  expect(await shown()).toEqual([
    [idC, true],
    [idA, true],
    [idB, false],
  ])
  await world.service.moveAccount(idC!, 2)
  await world.service.selectAccounts([idB!])
  expect(await shown()).toEqual([
    [idA, false],
    [idB, true],
    [idC, false],
  ])
})
