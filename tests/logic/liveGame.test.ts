// The running game. spec: LIVE-001 to LIVE-009
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { guessLanes, laneCall, liveLabels, liveQueue, loadOrder, middleRank, shownStanding, stepsOf, type LiveNumbers, type Plays, type Standing } from '../../src/core/live'
import type { ChampionStat, PublicValue } from '../../src/core/counters'
import type { Role } from '../../src/core/match'
import { createTeamService } from '../../src/main/teamService'
import type { FakeLivePlayer, FakePlayer } from '../fakeRiot'
import { createWorld, KEY, MINUTE, OTHER_KEY, type World } from './world'

const SECOND = 1_000
const [FLASH, GHOST, HEAL, TELEPORT, SMITE, IGNITE, BARRIER] = [4, 6, 7, 12, 11, 14, 21]
const [AATROX, AHRI, DARIUS, LEE, THRESH, CAITLYN, JINX, SYNDRA, LEONA, ZED] = [266, 103, 122, 64, 412, 51, 222, 134, 89, 238]
const of = (championId: number, ...spells: number[]) => ({ championId, spells })
const PLAYS: Plays = new Map<number, Partial<Record<Role, number>>>([
  [AATROX, { TOP: 900, MIDDLE: 30 }],
  [AHRI, { MIDDLE: 1_000 }],
  [SYNDRA, { MIDDLE: 700, BOTTOM: 200 }],
  [LEE, { JUNGLE: 900, TOP: 60 }],
  [JINX, { BOTTOM: 1_000 }],
  [THRESH, { UTILITY: 1_000 }],
  [ZED, { MIDDLE: 500, JUNGLE: 450 }],
])

describe('the lanes', () => {
  it('@spec LIVE-003.S1 makes the one with Smite the jungler, whatever the champion is usually played as', () => {
    const team = [of(THRESH, FLASH, IGNITE), of(AATROX, SMITE, FLASH), of(LEE, FLASH, TELEPORT), of(JINX, FLASH, HEAL), of(AHRI, FLASH, IGNITE)]
    expect(guessLanes(team, PLAYS)!.map(({ role }) => role)).toEqual(['UTILITY', 'JUNGLE', 'TOP', 'BOTTOM', 'MIDDLE'])
    // With two of them, or none, the champions decide.
    const two = [of(THRESH, FLASH, IGNITE), of(LEE, SMITE, FLASH), of(AATROX, SMITE, FLASH), of(JINX, FLASH, HEAL), of(AHRI, FLASH, IGNITE)]
    expect(guessLanes(two, PLAYS)!.map(({ role }) => role)).toEqual(['UTILITY', 'JUNGLE', 'TOP', 'BOTTOM', 'MIDDLE'])
  })

  it('@spec LIVE-003.S2 says which lanes are not clear, and where the player is otherwise', () => {
    // Syndra and Jinx: both may be bot, and a champion nobody knows has to be somewhere.
    const team = [of(AATROX, FLASH, TELEPORT), of(LEE, SMITE, FLASH), of(SYNDRA, FLASH, 21), of(999, FLASH, 21), of(THRESH, FLASH, IGNITE)]
    const lanes = guessLanes(team, PLAYS)!
    expect(lanes.map(({ sure }) => sure)).toEqual([true, true, false, false, true])
    expect(lanes[2]).toMatchObject({ role: 'MIDDLE', other: 'BOTTOM' })
    expect(lanes[3]).toMatchObject({ role: 'BOTTOM', other: 'MIDDLE' })
    expect(lanes[0]!.other).toBeNull()
    // Without any numbers only the jungler is sure.
    expect(guessLanes(team.map(({ championId }, i) => of(championId, FLASH, i === 1 ? SMITE : GHOST)), new Map())!.map(({ sure }) => sure)).toEqual([false, true, false, false, false])
    expect(guessLanes(team.slice(1), PLAYS)).toBeNull()
  })

  it('@spec LIVE-003.S1 lets the second spell decide between two lanes', () => {
    const flex = new Map(PLAYS).set(SYNDRA, { MIDDLE: 500, BOTTOM: 500 }).set(ZED, { MIDDLE: 500, BOTTOM: 500 })
    const rest = [of(AATROX, FLASH, TELEPORT), of(LEE, SMITE, FLASH), of(THRESH, FLASH, IGNITE)]
    expect(guessLanes([of(SYNDRA, 21, FLASH), of(ZED, FLASH, TELEPORT), ...rest], flex)!.slice(0, 2)).toMatchObject([{ role: 'BOTTOM', sure: true }, { role: 'MIDDLE', sure: true }])
    expect(guessLanes([of(SYNDRA, FLASH, TELEPORT), of(ZED, FLASH, 21), ...rest], flex)!.slice(0, 2)).toMatchObject([{ role: 'MIDDLE', sure: true }, { role: 'BOTTOM', sure: true }])
  })

  it('@spec LIVE-002.S1 asks for my lane first, then for the other enemies, my team and me', () => {
    const roles: Role[] = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY']
    const players = [100, 200].flatMap((side) => roles.map((role) => ({ side, role, name: `${side} ${role}` })))
    const names = (me: number) => loadOrder(players, players[me]!).map(({ name }) => name)
    expect(names(2)[0]).toBe('200 MIDDLE')
    expect(names(2).at(-1)).toBe('100 MIDDLE')
    expect(names(2).slice(1, 5).every((name) => name.startsWith('200'))).toBe(true)
    expect(names(4).slice(0, 2)).toEqual(['200 UTILITY', '200 BOTTOM'])
    expect(loadOrder(players, null)).toEqual(players)
  })
})

const rank = (tier: string, division: string, points: number, wins: number | null = null, losses: number | null = null): Standing => ({ tier, division, points, wins, losses })
const numbers = (more: Partial<LiveNumbers> = {}): LiveNumbers => ({ standings: {}, level: 400, mastery: { champion: 30_000, all: 900_000 }, ...more })

describe('what stands out', () => {
  const kinds = (more: Partial<LiveNumbers>, middle: number | null = null) => liveLabels(numbers(more), 'solo', middle).map(({ kind }) => kind)

  it('@spec LIVE-005.S1 LIVE-005.S2 LIVE-005.S4 knows a one-trick, somebody new to it, and says nothing about the rest', () => {
    expect(kinds({ mastery: { champion: 100_000, all: 200_000 } })).toEqual(['oneTrick'])
    expect(kinds({ mastery: { champion: 100_000, all: 200_001 } })).toEqual([])
    expect(kinds({ mastery: { champion: 99_999, all: 120_000 } })).toEqual([])
    expect(kinds({ mastery: { champion: 1_999, all: 2_500 } })).toEqual(['new'])
    expect(kinds({ mastery: { champion: 2_000, all: 2_500 } })).toEqual([])
    expect(kinds({ mastery: null, standings: null, level: null })).toEqual([])
  })

  it('@spec LIVE-005.S3 has the limits of the smurf label', () => {
    expect(liveLabels(numbers({ standings: { solo: rank('DIAMOND', 'II', 40) }, level: 60 }), 'solo', null)).toMatchObject([{ kind: 'smurf', sign: 'sure' }])
    expect(kinds({ standings: { solo: rank('GOLD', 'IV', 10, 14, 6) } })).toEqual(['smurf'])
    expect(kinds({ standings: { solo: rank('GOLD', 'IV', 10, 13, 7) } })).toEqual([])
  })

  it('@spec LIVE-005.S5 compares a rank with the middle one of at least five', () => {
    const lobby = ['IV', 'III', 'III', 'II'].map((division) => rank('DIAMOND', division, 50))
    expect(middleRank(lobby)).toBeNull()
    const middle = middleRank([...lobby, rank('MASTER', 'I', 300)])!
    expect(middle).toBe(stepsOf(rank('DIAMOND', 'III', 50)))
    // Exactly one tier below, and a little less than that.
    expect(kinds({ standings: { solo: rank('EMERALD', 'III', 50) } }, middle)).toEqual(['below'])
    expect(kinds({ standings: { solo: rank('EMERALD', 'III', 51) } }, middle)).toEqual([])
    // From Master on LP decide: 250 are still no tier above Diamond III 50 LP.
    expect(kinds({ standings: { solo: rank('MASTER', 'I', 140) } }, middle)).toEqual([])
    expect(kinds({ standings: { solo: rank('CHALLENGER', 'I', 900) } }, middle)).toEqual(['above'])
    // A rank of another queue says nothing about this one.
    expect(liveLabels(numbers({ standings: { solo: rank('CHALLENGER', 'I', 900) } }), 'flex', middle)).toEqual([])
    expect(liveLabels(numbers({ standings: { solo: rank('CHALLENGER', 'I', 900) } }), 'normal', middle)).toEqual([])
  })

  it('@spec LIVE-005.S6 shows two at most, in their order', () => {
    const everything = { standings: { solo: rank('CHALLENGER', 'I', 900) }, level: 60 }
    expect(kinds({ ...everything, mastery: { champion: 500_000, all: 600_000 } }, 20)).toEqual(['smurf', 'oneTrick'])
    expect(kinds({ ...everything, mastery: { champion: 100, all: 600_000 } }, 20)).toEqual(['smurf', 'above'])
  })
})

it('@spec LIVE-002.S3 takes the rank of this queue, then that of another one', () => {
  const [solo, flex] = [rank('DIAMOND', 'I', 10), rank('GOLD', 'I', 20)]
  expect(shownStanding({ solo, flex }, 'flex')).toEqual({ queue: 'flex', standing: flex })
  expect(shownStanding({ flex }, 'solo')).toEqual({ queue: 'flex', standing: flex })
  expect(shownStanding({ solo, flex }, 'aram')).toEqual({ queue: 'solo', standing: solo })
  expect(shownStanding({}, 'solo')).toBeNull()
})

it('@spec LIVE-004.S1 LIVE-004.S2 calls the matchup from 0.7 points on, and the lane from 100 gold on', () => {
  expect(laneCall(0.7, 100)).toEqual({ matchup: 'easy', lane: 'won' })
  // As it is shown, with one decimal.
  expect(laneCall(0.65, 99.5)).toEqual({ matchup: 'easy', lane: 'won' })
  expect(laneCall(0.64, 99)).toEqual({ matchup: 'even', lane: 'even' })
  expect(laneCall(-0.7, -100)).toEqual({ matchup: 'hard', lane: 'lost' })
  expect(laneCall(null, null)).toEqual({ matchup: null, lane: null })
})

it('names the queue of a running game', () => {
  expect([420, 440, 710, 450, 400, 700, 3130, 0, null].map((id) => liveQueue(id, 'CLASSIC'))).toEqual(['solo', 'flex', 'fives', 'aram', 'normal', 'clash', 'tournament', 'custom', 'custom'])
  expect(liveQueue(1750, 'CHERRY')).toBe('arena')
})

describe('the game', () => {
  let world: World
  let me: FakePlayer
  let other: FakePlayer
  const ROLES: Role[] = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY']
  const BLUE = [AATROX, LEE, AHRI, JINX, THRESH]
  const RED = [DARIUS, 62, SYNDRA, 222, LEONA]
  const spellsOf = (i: number): [number, number] => [[FLASH, TELEPORT], [SMITE, FLASH], [FLASH, IGNITE], [FLASH, BARRIER], [FLASH, HEAL]][i] as [number, number]
  const team = (champions: number[], player?: FakePlayer, at = 2, more: (i: number) => Partial<FakeLivePlayer> = () => ({})): FakeLivePlayer[] =>
    champions.map((champion, i) => ({ champion, spells: spellsOf(i), ...(i === at && player && { player }), ...more(i) }))
  const page = () => world.liveGame.getLiveGame()
  const settle = async () => {
    await world.liveGame.tickLive()
    await world.liveGame.idleLive()
  }
  /** Opens the page and waits for the first look. */
  const open = async () => {
    await world.liveGame.watchLive(true)
    await settle()
    return page()
  }
  const askedFor = (part: string) => world.riot.requests.filter(({ path }) => path.includes(part))
  const spectated = () => askedFor('/spectator/').length
  /** Every champion in the lane it has above, and what more there is. */
  const publicNumbers = (more: ChampionStat[] = [], values?: PublicValue[]) => {
    const stats = [...new Map([...BLUE, ...RED].map((championId, i) => [championId, { role: ROLES[i % 5]!, championId, games: 1_000, wins: 500 }])).values(), ...more]
    const load = { source: 'opgg' as const, championId: SYNDRA, role: 'MIDDLE' as const, askedAt: world.now(), loadedAt: world.now(), patch: '16.24', games: 100_000, missing: false, newerSince: null }
    return world.store.savePublic(load, { stats, ...(values && { values }) }, world.now())
  }

  beforeEach(async () => {
    world = createWorld()
    await world.service.submitKey(KEY)
    me = world.riot.player('Birke')
    other = world.riot.player('Ahorn')
    world.riot.play([me], { startedAt: world.now() - 20 * MINUTE, role: 'MIDDLE', championId: AHRI })
    world.riot.play([other], { startedAt: world.now() - 90 * MINUTE })
    await world.add('Ahorn#EUW', 'Birke#EUW')
    await publicNumbers()
    world.riot.requests.length = 0
    return () => world.close()
  })

  it('@spec LIVE-001.S1 asks the account that played last first, and ends the search with the first game', async () => {
    world.riot.startLive(team(BLUE, me), team(RED))
    const { state, game, accounts } = await open()
    expect(state).toBe('found')
    expect(game).toMatchObject({ kind: 'rift', queue: 'solo', account: { name: 'Birke' }, isMine: true, isOver: false, done: 10, askable: 10 })
    expect(spectated()).toBe(1)
    expect(accounts.map(({ name }) => name)).toEqual(['Birke', 'Ahorn'])
    // Only ticked accounts are asked.
    await world.liveGame.watchLive(false)
    world.riot.endLive()
    await world.service.selectAccounts([(await world.store.accounts()).find(({ name }) => name === 'Ahorn')!.id])
    world.riot.requests.length = 0
    await world.liveGame.lookForGame()
    await open()
    expect(spectated()).toBe(1)
  })

  it('@spec LIVE-001.S2 LIVE-009.S1 asks again every 30 seconds for 10 minutes, and then stops', async () => {
    expect(await open()).toMatchObject({ state: 'pausing', looks: 1, game: null, accounts: [{ state: 'none' }, { state: 'none' }] })
    expect(spectated()).toBe(2)
    world.pass(29 * SECOND)
    await settle()
    expect(spectated()).toBe(2)
    world.pass(2 * SECOND)
    await settle()
    expect(spectated()).toBe(4)
    for (let i = 0; i < 40; i++) {
      world.pass(31 * SECOND)
      await settle()
    }
    const last = await page()
    expect(last).toMatchObject({ state: 'stopped', nextAt: null })
    expect(last.looks).toBeGreaterThanOrEqual(18)
    expect(last.looks).toBeLessThanOrEqual(20)
    await world.liveGame.lookForGame()
    await settle()
    expect(await page()).toMatchObject({ state: 'pausing', looks: 1 })
  })

  it('@spec LIVE-001.S3 asks nothing while the page is not open', async () => {
    world.pass(HOUR_AND_MORE)
    await settle()
    expect(spectated()).toBe(0)
    await open()
    await world.liveGame.watchLive(false)
    const before = spectated()
    world.pass(HOUR_AND_MORE)
    await settle()
    expect(spectated()).toBe(before)
  })
  const HOUR_AND_MORE = 70 * MINUTE

  it('@spec LIVE-001.S4 LIVE-001.S5 looks every 2 minutes whether it still runs, and keeps it when it is over', async () => {
    world.riot.startLive(team(BLUE, me), team(RED))
    await open()
    world.pass(MINUTE)
    await settle()
    expect(spectated()).toBe(1)
    world.pass(MINUTE)
    await settle()
    expect(spectated()).toBe(2)
    expect((await page()).game!.isOver).toBe(false)
    world.riot.endLive()
    world.pass(2 * MINUTE)
    await settle()
    expect((await page()).game).toMatchObject({ isOver: true, done: 10 })
    // Nobody is asked about it any more.
    world.pass(10 * MINUTE)
    await settle()
    expect(spectated()).toBe(3)
    // Coming back begins a new search.
    await world.liveGame.watchLive(false)
    expect(await open()).toMatchObject({ state: 'pausing', game: null })
  })

  it('@spec LIVE-001.S6 has the game at once on coming back, and asks whether it still runs', async () => {
    world.riot.startLive(team(BLUE, me), team(RED))
    await open()
    await world.liveGame.watchLive(false)
    expect((await page()).game).not.toBeNull()
    const before = world.riot.requests.length
    await open()
    expect(world.riot.requests.length).toBe(before + 1)
  })

  it('@spec LIVE-001.S7 goes on with a new key, which gives everybody another ID', async () => {
    world.riot.startLive(team(BLUE, me), team(RED))
    world.riot.fault = (_host, path) => (path.includes('/champion-mastery/') ? { status: 503 } : undefined)
    const before = (await open()).game!
    const [syndra, darius] = [SYNDRA, DARIUS].map((id) => before.players.find(({ champion }) => champion.id === id)!.number)
    await world.liveGame.swapLanes(before.id, syndra!, darius!)
    world.riot.fault = undefined
    world.riot.keys.delete(KEY)
    world.riot.keys.add(OTHER_KEY)
    await world.liveGame.watchLive(false)
    await world.service.submitKey(OTHER_KEY)
    const { game, lane } = await open()
    expect(game).toMatchObject({ id: before.id, isOver: false, done: 10 })
    expect(lane.map(({ champion }) => champion.id)).toEqual([DARIUS])
    // Once it is over, it says so as always.
    world.riot.endLive()
    world.pass(2 * MINUTE)
    await settle()
    expect((await page()).game!.isOver).toBe(true)
  })

  it('@spec LIVE-001.S8 leaves the game of an account that is not ticked any more', async () => {
    world.riot.startLive(team(BLUE, me), team(RED))
    expect((await open()).accounts).toHaveLength(2)
    await world.service.selectAccounts([(await world.store.accounts()).find(({ name }) => name === 'Ahorn')!.id])
    expect((await page()).game).toBeNull()
    await settle()
    expect(await page()).toMatchObject({ state: 'pausing', looks: 1, accounts: [{ name: 'Ahorn', state: 'none' }] })
    const before = spectated()
    world.pass(31 * SECOND)
    await settle()
    expect(spectated()).toBe(before + 1)
  })

  it('@spec LIVE-001.S2 is still looking after "Look again" was clicked twice', async () => {
    await open()
    await world.liveGame.lookForGame()
    await world.liveGame.lookForGame()
    // The first of the two looks has ended by now, and the second one has not.
    for (let i = 0; i < 3; i++) await Promise.resolve()
    expect((await page()).state).toBe('looking')
    await settle()
    expect(await page()).toMatchObject({ state: 'pausing', looks: 1 })
  })

  it('@spec LIVE-002.S1 has ten complete players with as few questions as possible, the enemy of my lane first', async () => {
    const game = world.riot.startLive(team(BLUE, me), team(RED))
    const enemy = game.sides[1][2]!.player!
    enemy.rank = { tier: 'DIAMOND', rank: 'II', leaguePoints: 54, wins: 60, losses: 40 }
    enemy.mastery = { [SYNDRA]: 250_000, [AHRI]: 10_000 }
    enemy.level = 300
    const { game: shown } = await open()
    expect(world.riot.overLimit).toBe(0)
    expect(askedFor('/lol/league/')[0]!.path).toContain(encodeURIComponent(world.riot.puuid(enemy, KEY)))
    expect(shown!.players.find(({ champion }) => champion.id === SYNDRA)).toMatchObject({
      ...{ name: enemy.name, tag: 'X', lane: { role: 'MIDDLE' }, isMe: false, isHidden: false, state: 'there' },
      ...{ shown: { queue: 'solo', standing: { tier: 'DIAMOND', wins: 60, losses: 40 } }, numbers: { level: 300, mastery: { champion: 250_000, all: 260_000 } } },
      labels: [{ kind: 'oneTrick' }],
    })
    // My side stands first, in the order of the lanes.
    expect(shown!.sides).toEqual([100, 200])
    expect(shown!.players.filter(({ side }) => side === 200).map(({ champion }) => champion.id)).toEqual(RED)
    // Four questions for each player at most, and the name was in the answer.
    expect(world.riot.requests.length).toBe(31)
  })

  it('@spec LIVE-002.S4 has my side first when I am red, and me without labels', async () => {
    me.mastery = { [SYNDRA]: 500 }
    world.riot.startLive(team(BLUE), team(RED, me))
    const { game } = await open()
    expect(game!.sides).toEqual([200, 100])
    expect(game!.players.filter(({ isMe }) => isMe)).toMatchObject([{ name: 'Birke', champion: { id: SYNDRA }, labels: [], known: null }])
  })

  it('@spec LIVE-002.S6 asks again for what Riot did not answer', async () => {
    world.riot.startLive(team(BLUE, me), team(RED))
    world.riot.fault = (_host, path) => (path.includes('/champion-mastery/') ? { status: 503 } : undefined)
    expect((await open()).game).toMatchObject({ done: 0, askable: 10 })
    expect((await page()).game!.players[0]).toMatchObject({ state: 'failed', numbers: { level: 400, mastery: null } })
    world.riot.fault = undefined
    world.pass(10 * SECOND)
    await settle()
    expect((await page()).game!.done).toBe(10)
    // Only what was missing, and nothing about the game itself.
    expect(askedFor('/summoner/')).toHaveLength(10)
    expect(spectated()).toBe(1)
  })

  it('@spec LIVE-002.S6 asks three times soon, also when Riot says nothing about the game, and then with every look at it', async () => {
    world.riot.startLive(team(BLUE, me), team(RED))
    world.riot.fault = (_host, path) => (path.includes('/champion-mastery/') ? { status: 503 } : undefined)
    await open()
    const masteries = () => askedFor('/champion-mastery/').length / 10
    world.riot.fault = (_host, path) => (path.includes('/champion-mastery/') || path.includes('/spectator/') ? { status: 503 } : undefined)
    const counts = []
    for (let i = 0; i < 8; i++) {
      world.pass(11 * SECOND)
      await settle()
      counts.push(masteries())
    }
    expect(counts).toEqual([2, 3, 4, 4, 4, 4, 4, 4])
    world.pass(MINUTE)
    await settle()
    expect(masteries()).toBe(5)
  })

  it('@spec LIVE-003.S3 swaps two lanes of a team, for this game', async () => {
    const live = world.riot.startLive(team(BLUE, me), team(RED))
    const before = (await open()).game!
    const at = (game: typeof before, id: number) => game.players.find(({ champion }) => champion.id === id)!
    await world.liveGame.swapLanes(before.id, at(before, SYNDRA).number, at(before, DARIUS).number)
    const swapped = await page()
    expect(at(swapped.game!, SYNDRA).lane).toMatchObject({ role: 'TOP', sure: true })
    expect(swapped.lane.map(({ champion }) => champion.id)).toEqual([DARIUS])
    // Not across the teams, and not for another game.
    await world.liveGame.swapLanes(before.id, at(before, SYNDRA).number, at(before, AHRI).number)
    await world.liveGame.swapLanes('1', at(before, SYNDRA).number, at(before, DARIUS).number)
    expect((await page()).lane.map(({ champion }) => champion.id)).toEqual([DARIUS])
    world.pass(2 * MINUTE)
    await settle()
    expect((await page()).lane.map(({ champion }) => champion.id)).toEqual([DARIUS])
    world.riot.endLive()
    world.riot.startLive(live.sides[0], live.sides[1])
    world.pass(2 * MINUTE)
    await settle()
    expect((await page()).lane.map(({ champion }) => champion.id)).toEqual([SYNDRA])
  })

  it('@spec LIVE-004.S1 LIVE-004.S3 has my matchup with its numbers, my record and the note of the counter pick', async () => {
    world.riot.startLive(team(BLUE, me), team(RED))
    for (let i = 0; i < 3; i++) world.riot.play([me], { startedAt: world.now() - (3 + i) * 60 * MINUTE, role: 'MIDDLE', championId: AHRI, against: { MIDDLE: SYNDRA }, win: i > 0, gold: -400 })
    await world.update()
    await publicNumbers([], [{ source: 'opgg', championId: SYNDRA, role: 'MIDDLE', opponentId: AHRI, opponentRole: 'MIDDLE', games: 9_000, edge: 2 }])
    await world.service.saveMatchupNote(AHRI, SYNDRA, 'Dodge E, then go.')
    const { lane } = await open()
    expect(lane).toHaveLength(1)
    expect(lane[0]).toMatchObject({ champion: { id: SYNDRA }, role: 'MIDDLE', isMine: true, call: { matchup: 'hard' }, row: { wins: 2, losses: 1, note: 'Dodge E, then go.' } })
    expect(lane[0]!.row.lane).toBeLessThanOrEqual(-0.7)
    // Three games alone say little, so they are pulled to 0.
    expect(lane[0]!.gold).toBeLessThan(0)
    expect(lane[0]!.gold).toBeGreaterThan(-400)
  })

  it('@spec LIVE-004.S2 has the record and the note without any numbers', async () => {
    world.riot.startLive(team(BLUE, me), team(RED))
    await world.service.saveMatchupNote(AHRI, SYNDRA, 'Poke her.')
    expect((await open()).lane).toMatchObject([{ call: { matchup: null, lane: null }, gold: null, row: { sources: [], note: 'Poke her.', wins: 0, losses: 0 } }])
  })

  it('@spec LIVE-004.S3 keeps the note against the same champion on the other side', async () => {
    world.riot.startLive(team(BLUE, me), team([DARIUS, 62, AHRI, 222, LEONA]), { queue: 480, mode: 'SWIFTPLAY' })
    await world.service.saveMatchupNote(AHRI, AHRI, 'Charm decides.')
    expect((await open()).lane).toMatchObject([{ champion: { id: AHRI }, row: { note: 'Charm decides.' } }])
  })

  it('@spec LIVE-004.S5 has both enemies of the bot lane, and numbers only for the one of my role', async () => {
    const LUX = 99
    // I have met a support Lux with Jinx before, whoever stood beside her.
    world.riot.play([me], { startedAt: world.now() - 5 * 60 * MINUTE, role: 'BOTTOM', championId: JINX, against: { UTILITY: LUX }, win: true })
    await world.update()
    world.riot.startLive(team([AATROX, LEE, AHRI, JINX, THRESH], me, 3), team([DARIUS, 62, SYNDRA, 51, LUX]))
    const { lane } = await open()
    expect(lane.map(({ role, isMine }) => [role, isMine])).toEqual([['BOTTOM', true], ['UTILITY', false]])
    expect(lane[1]).toMatchObject({ champion: { id: LUX }, call: { matchup: null, lane: null }, row: { wins: 1, losses: 0 } })
  })

  it('@spec LIVE-004.S6 says which other lane is possible', async () => {
    await publicNumbers([{ role: 'TOP', championId: SYNDRA, games: 900, wins: 450 }, { role: 'MIDDLE', championId: DARIUS, games: 900, wins: 450 }])
    world.riot.startLive(team(BLUE, me), team(RED, undefined, 2, () => ({})).map((each, i) => (i === 0 || i === 2 ? { ...each, spells: [FLASH, IGNITE] } : each)))
    const { game } = await open()
    const unclear = game!.players.filter(({ lane }) => !lane!.sure)
    expect(unclear.map(({ champion }) => champion.id).sort()).toEqual([DARIUS, SYNDRA].sort())
    expect(unclear.every(({ lane }) => lane!.other !== null)).toBe(true)
  })

  it('@spec LIVE-006.S1 LIVE-006.S2 has an address for each player with a name, for all, and for a ticked account', async () => {
    const live = world.riot.startLive(team(BLUE, me), team(RED, undefined, 2, (i) => ({ hidden: i === 0 })))
    const { game, accounts } = await open()
    const enemy = live.sides[1][2]!.player!
    const number = (id: number) => game!.players.find(({ champion }) => champion.id === id)!.number
    expect(await world.liveGame.livePageOf('opgg', { player: number(SYNDRA) })).toBe(`https://op.gg/summoners/euw/${encodeURIComponent(enemy.name)}-X`)
    expect(await world.liveGame.livePageOf('porofessor', null)).toBe('https://porofessor.gg/live/euw/Birke-EUW')
    const all = decodeURIComponent(await world.liveGame.livePageOf('opgg', null))
    expect(all.split('=')[1]!.split(',')).toHaveLength(9)
    await expect(world.liveGame.livePageOf('opgg', { player: number(DARIUS) })).rejects.toThrow()
    await world.liveGame.watchLive(false)
    await world.liveGame.lookForGame()
    expect(await world.liveGame.livePageOf('porofessor', { account: accounts[1]!.id })).toBe('https://porofessor.gg/live/euw/Ahorn-EUW')
  })

  it('@spec LIVE-007.S1 LIVE-007.S2 does not find out who a hidden player is', async () => {
    const friend = world.riot.player('Linde')
    world.riot.startLive(team(BLUE, me, 2, (i) => (i === 2 ? {} : { hidden: true })), team(RED, friend, 2, () => ({ hidden: true })))
    world.riot.requests.length = 0
    const { game, lane } = await open()
    const others = game!.players.filter(({ isMe }) => !isMe)
    expect(others).toHaveLength(9)
    expect(others.every(({ isHidden, name, tag, labels, shown, known, numbers: { level, mastery, standings } }) => isHidden && name === null && tag === '' && labels.length === 0 && shown === null && known === null && level === null && mastery === null && standings === null)).toBe(true)
    expect(game).toMatchObject({ done: 1, askable: 1 })
    expect(lane).toMatchObject([{ champion: { id: SYNDRA } }])
    // The game, and three questions about me.
    expect(world.riot.requests).toHaveLength(4)
  })

  it('@spec LIVE-007.S3 knows me when I am the only hidden one, and does not guess among several', async () => {
    world.riot.startLive(team(BLUE, me, 2, (i) => ({ hidden: i === 2 })), team(RED))
    expect((await open()).game).toMatchObject({ isMine: true, done: 10 })
    expect((await page()).game!.players.find(({ isMe }) => isMe)).toMatchObject({ name: 'Birke', tag: 'EUW', isHidden: false, champion: { id: AHRI } })
    await world.liveGame.watchLive(false)
    world.riot.endLive()
    world.riot.startLive(team(BLUE, me, 2, (i) => ({ hidden: i === 2 })), team(RED, undefined, 2, (i) => ({ hidden: i === 0 })))
    const { game, lane } = await open()
    expect(game).toMatchObject({ isMine: false, sides: [100, 200] })
    expect(game!.players.some(({ isMe }) => isMe)).toBe(false)
    expect(lane).toEqual([])
  })

  it('@spec LIVE-008.S1 LIVE-008.S2 knows the players of my teams, and keeps nothing of the others', async () => {
    const foe = world.riot.player('Fichte')
    const live = world.riot.startLive(team(BLUE, me), team(RED, foe))
    const teams = createTeamService({
      ...{ store: world.store, riot: world.riotClient, sync: world.sync, teamLoad: { ...world.teamLoad, start: () => {} }, counterLoad: { start: () => {} } },
      ...{ clock: { now: world.now, wait: async () => {} }, changed: world.changed, reconnect: world.service.reconnectAccount },
    })
    const result = await teams.saveTeam({ id: null, kind: 'enemy', name: 'Owls', region: 'euw1', players: [{ id: null, name: 'Tanne', me: false, role: 'MIDDLE', substitute: false, riotIds: ['Fichte#EUW'] }] })
    if (!result.ok) throw new Error(result.reason)
    const saved = (await world.store.teams.list())[0]!.players[0]!.id
    world.riot.requests.length = 0
    const { game } = await open()
    expect(game!.players.find(({ champion }) => champion.id === SYNDRA)!.known).toEqual({ playerId: saved, name: 'Tanne' })
    expect(game!.players.filter(({ known }) => known)).toHaveLength(1)
    const folder = dirname(world.keyFile)
    const stranger = live.sides[1][0]!.player!
    for (const file of readdirSync(folder)) {
      const text = readFileSync(join(folder, file)).toString('latin1')
      expect(text.includes(stranger.name)).toBe(false)
      expect(text.includes(world.riot.puuid(stranger, KEY))).toBe(false)
    }
  })

  it('@spec LIVE-009.S2 LIVE-009.S4 has two lists in ARAM, and no sides at all in Arena', async () => {
    world.riot.startLive(team(BLUE, me), team(RED), { queue: 450, mode: 'ARAM', map: 12 })
    expect(await open()).toMatchObject({ game: { kind: 'lists', queue: 'aram', done: 10 }, lane: [] })
    await world.liveGame.watchLive(false)
    world.riot.endLive()
    await world.liveGame.lookForGame()
    world.riot.startLive([...team(BLUE, me), ...team(BLUE)], team(RED), { queue: 1750, mode: 'CHERRY', map: 30 })
    world.riot.requests.length = 0
    expect(await open()).toMatchObject({ game: { kind: 'arena', queue: 'arena' }, lane: [] })
    // Nobody is asked about players who cannot be shown.
    expect(world.riot.requests).toHaveLength(1)
  })

  it('@spec LIVE-009.S3 says why Riot cannot be asked', async () => {
    world.offline = true
    expect(await open()).toMatchObject({ state: 'pausing', problem: 'offline', accounts: [{ state: 'failed' }, { state: 'open' }] })
    world.offline = false
    // The live service alone refuses: the key is as good as before.
    world.riot.fault = (_host, path) => (path.includes('/spectator/') ? { status: 403 } : undefined)
    world.pass(31 * SECOND)
    await settle()
    expect(await page()).toMatchObject({ state: 'pausing', problem: 'refused' })
    expect((await world.state()).keyRejected).toBe(false)
    world.riot.fault = undefined
    // The key itself has ended.
    world.riot.keys.delete(KEY)
    world.pass(31 * SECOND)
    await settle()
    expect((await page()).state).toBe('rejected')
    // With a valid one the search goes on by itself.
    world.riot.keys.add(KEY)
    await world.service.submitKey(KEY)
    await settle()
    expect((await page()).state).toBe('pausing')
  })

  it('@spec LIVE-009.S5 says when no account is ticked, or there is none', async () => {
    await world.service.selectAccounts([])
    expect(await open()).toMatchObject({ state: 'noneTicked', accounts: [] })
    await world.service.selectAccounts((await world.store.accounts()).map(({ id }) => id))
    await page()
    await settle()
    expect((await page()).state).toBe('pausing')
    for (const { id } of await world.store.accounts()) await world.service.removeAccount(id)
    expect((await page()).state).toBe('noAccount')
  })
})
