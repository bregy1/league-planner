import { beforeEach, expect, it } from 'vitest'
import { highestRank, shownRank } from '../../src/core/rank'
import type { Account, Rank, Ranks } from '../../src/core/types'
import { TOURNAMENT, type FakePlayer, type GameOptions } from '../fakeRiot'
import { ALL_GAMES, createWorld, DAY, HOUR, KEY, type World } from './world'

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
const number = async (measure: string) => (await world.overview()).numbers.find((n) => n.measure === measure)!

it('@spec STAT-001.S1 ACC-004.S1 one win rate from all games of the ticked accounts', async () => {
  play(a, results(5, 10))
  play(b, results(21, 30))
  const [idA, idB] = await world.add('A#EUW', 'B#EUW')
  expect(await world.overview()).toMatchObject({ accounts: 2, games: 40, wins: 26, losses: 14 })
  expect((await number('winRate')).all).toBe(65)

  await world.service.selectAccounts([idA!])
  expect(await world.overview()).toMatchObject({ accounts: 1, games: 10, wins: 5, losses: 5 })
  expect((await number('winRate')).all).toBe(50)
  await world.service.selectAccounts([idB!])
  expect((await number('winRate')).all).toBe(70)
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
  // Other modes are not fetched; if one is stored after all, it does not count either.
  for (const queue of [400, 450, 480, 700]) {
    const id = world.riot.play([a], { queue })
    const match = world.riot.matchText(id, KEY)
    const { readMatch } = await import('../../src/sources/riot')
    await world.store.saveMatch(readMatch(match), match, [{ accountId: (await world.state()).accounts[0]!.id, number: 1 }], 1)
  }
  expect((await world.state()).status.storedMatches).toBe(17)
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
  expect((await world.overview()).queues.map(({ key, games }) => [key, games])).toEqual([['solo', 6], ['flex', 4], ['fives', 2], ['tournament', 1]])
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
  expect((await world.state()).status.storedMatches).toBe(4)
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
    { kills: 6, deaths: 1, assists: 7, cs: 200, minutes: 25, vision: 30 },
    { kills: 0, deaths: 5, assists: 3, cs: 100, minutes: 20, vision: 6 },
  ])
  await world.add('A#EUW')
  expect((await number('kda')).all).toBe(2.67)
  expect((await number('cs')).all).toBe(6.7)
  expect((await number('vision')).all).toBe(0.8)
})

it('@spec STAT-003.S2 calculates KDA without a death as with one', async () => {
  play(a, [{ kills: 4, deaths: 0, assists: 5 }])
  await world.add('A#EUW')
  expect((await number('kda')).all).toBe(9)
  expect((await world.overview()).recent[0]!.kda).toBe(9)
})

it('@spec STAT-004.S1 compares the last 20 games with all', async () => {
  // 70 games with 34 wins are 48.6%; 11 of the last 20 are won.
  play(a, [...results(23, 50), ...results(11, 20)])
  await world.add('A#EUW')
  expect(await number('winRate')).toEqual({ measure: 'winRate', digits: 1, score: null, games: 70, all: 48.6, last: 55, difference: 6.4 })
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
  play(a, [{ championId: 103, kills: 6, deaths: 1, assists: 7 }, { championId: 103, kills: 0, deaths: 5, assists: 3 }, { championId: 103, kills: 1, deaths: 1, assists: 1 }])
  await world.add('A#EUW')
  const score = { kills: 2.3, deaths: 2.3, assists: 3.7 }
  expect(await number('kda')).toMatchObject({ all: 2.57, score })
  expect((await number('winRate')).score).toBeNull()
  expect((await world.overview()).mostPlayed[0]).toMatchObject({ kda: 2.57, score })
})

it('@spec STAT-004.S2 the last 20 are the newest of all ticked accounts together', async () => {
  const start = world.now() - 200 * HOUR
  play(a, results(0, 30), start)
  play(b, [...results(0, 10), ...results(10, 10)], start + 100 * HOUR)
  play(a, results(10, 10), start + 150 * HOUR)
  await world.add('A#EUW', 'B#EUW')
  expect(await number('winRate')).toMatchObject({ all: 33.3, last: 100, difference: 66.7 })
})

it('@spec STAT-004.S3 does not compare when there are too few games', async () => {
  play(a, results(20, 39))
  await world.add('A#EUW')
  expect(await number('winRate')).toMatchObject({ last: 5, difference: null })
  world.riot.play([a])
  await world.update()
  expect((await number('winRate')).difference).not.toBeNull()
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
