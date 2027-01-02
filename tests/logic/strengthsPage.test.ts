// The comparison with the lane opponents, from Riot's answers to what the page Strengths gets, and the kills of older games.
import Database from 'better-sqlite3'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import type { StrengthMeasure, StrengthsPage } from '../../src/core/strengths'
import type { PlayerInput } from '../../src/core/team'
import type { Filters, ProfileChoice } from '../../src/core/types'
import { reduced } from '../../src/data/shared/forms'
import { strengthInputs } from '../../src/main/inputs'
import { createTeamService } from '../../src/main/teamService'
import { TOURNAMENT, type FakePlayer, type GameOptions } from '../fakeRiot'
import { ALL_GAMES, createWorld, DAY, HOUR, KEY, MINUTE, type World } from './world'

let world: World
beforeEach(async () => {
  world = createWorld({ withTeams: true })
  await world.service.submitKey(KEY)
  return () => world.close()
})

/** What Riot sends of a player besides the plain numbers. */
const challenges = (values: Record<string, unknown> = {}) => ({
  challenges: {
    ...{ laningPhaseGoldExpAdvantage: 0, takedownsFirstXMinutes: 4, laneMinionsFirst10Minutes: 66, jungleCsBefore10Minutes: 4 },
    ...{ soloKills: 2, controlWardsPlaced: 2, wardTakedowns: 3, killParticipation: 0.5, dragonTakedowns: 1, voidMonsterKill: 2, baronTakedowns: 1 },
    ...values,
  },
})
/** The first player and the lane opponent, who are at the first and at the sixth place. */
const both = (mine: Record<string, unknown> = {}, theirs: Record<string, unknown> = {}) =>
  Array.from({ length: 10 }, (_, i) => challenges(i === 0 ? mine : i === 5 ? theirs : {}))

/** One every hour, the newest one an hour ago. They end before 15 minutes, so that no course is asked for. */
function play(player: FakePlayer, count: number, options: GameOptions = {}, before = 0): string[] {
  return Array.from({ length: count }, (_, i) =>
    world.riot.play([player], { startedAt: world.now() - before - (count - i) * HOUR, minutes: 14, role: 'MIDDLE', win: i % 2 === 0, more: both(), ...options }),
  )
}
/** Games of the last season, whose course nobody asks for by itself. A short one in another role says that there is a new season. */
function older(player: FakePlayer, count: number, options: GameOptions = {}): string[] {
  play(player, 1, { role: 'JUNGLE' })
  return play(player, count, { patch: '15.20', minutes: 30, ...options }, 60 * DAY)
}

type Numbers = Extract<StrengthsPage, { kind: 'numbers' }>
async function page(filters: Partial<Filters> = {}, of: ProfileChoice | null = null): Promise<Numbers> {
  const found = await world.strengths.getStrengths({ ...ALL_GAMES, ...filters }, of)
  if (found.kind !== 'numbers') throw new Error(found.reason)
  return found
}
const rowOf = ({ measures }: Numbers, measure: StrengthMeasure) => measures.find((row) => row.measure === measure)!
const read = <T>(sql: string): T[] => {
  const db = new Database(join(dirname(world.keyFile), 'planner.sqlite'), { readonly: true })
  const rows = db.prepare(sql).all() as T[]
  db.close()
  return rows
}
/** The last statement of the migration. */
const MEASURE_AGAIN = readFileSync('drizzle/0032_objectives_and_wards.sql', 'utf8').split('--> statement-breakpoint').at(-1)!
const change = (sql: string) => {
  const db = new Database(join(dirname(world.keyFile), 'planner.sqlite'))
  db.exec(sql)
  db.close()
}

const member = (name: string, change: Partial<PlayerInput> = {}): PlayerInput => ({
  ...{ id: null, name, me: false, role: null, substitute: false, riotIds: [`${name}#EUW`] },
  ...change,
})
function teamService() {
  return createTeamService({
    ...{ store: world.store, riot: world.riotClient, sync: world.sync, teamLoad: world.teamLoad, counterLoad: { start: () => {} } },
    ...{ clock: { now: world.now, wait: async () => {} }, changed: world.changed, reconnect: world.service.reconnectAccount },
  })
}
async function team(players: PlayerInput[], kind: 'own' | 'enemy' = 'enemy') {
  const result = await teamService().saveTeam({ id: null, kind, name: kind === 'own' ? '' : 'Owls', region: 'euw1', players })
  if (!result.ok) throw new Error(result.reason)
  await world.idle()
  return (await world.store.teams.list()).find(({ id }) => id === result.id)!
}

describe('the games that are compared', () => {
  it('@spec STAT-039.S1 STAT-007.S1 starts with the role with the most games', async () => {
    const player = world.riot.player('Rowan')
    for (const [role, n] of Object.entries({ TOP: 2, JUNGLE: 1, MIDDLE: 3, UTILITY: 1 })) play(player, n, { role })
    await world.add('Rowan#EUW')
    expect(await page()).toMatchObject({
      role: 'MIDDLE',
      games: 3,
      roles: [
        { role: 'TOP', games: 2 },
        { role: 'JUNGLE', games: 1 },
        { role: 'MIDDLE', games: 3 },
        { role: 'UTILITY', games: 1 },
      ],
    })
  })

  it('@spec STAT-039.S2 STAT-007.S3 another role, queue or period: every box has exactly those games', async () => {
    const player = world.riot.player('Rowan')
    play(player, 22, { championId: 103, against: { MIDDLE: 238 } })
    play(player, 21, { queue: 440, championId: 112, against: { MIDDLE: 99 } })
    play(player, 20, { championId: 517, against: { MIDDLE: 134 }, patch: '15.20' }, 50 * DAY)
    play(player, 5, { role: 'TOP', championId: 266, against: { TOP: 122 } })
    await world.add('Rowan#EUW')
    const boxes = async (filters: Partial<Filters>) => {
      const { games, measures, champions, kills, against, since } = await page(filters)
      expect(new Set(measures.map((row) => row.games))).toEqual(new Set([games, ...(measures.some(({ measure }) => measure === 'csLater') ? [0] : [])]))
      expect(kills.of).toBe(games)
      expect(since).toBeLessThan(world.now())
      return { games, champions: champions.map(({ champion, games }) => [champion.name, games]), met: against.met }
    }
    expect(await boxes({})).toEqual({ games: 63, champions: [['Ahri', 22], ['Viktor', 21], ['Sylas', 20]], met: 3 })
    expect(await boxes({ period: 'season' })).toEqual({ games: 43, champions: [['Ahri', 22], ['Viktor', 21]], met: 2 })
    expect(await boxes({ period: [15] })).toEqual({ games: 20, champions: [['Sylas', 20]], met: 1 })
    expect(await boxes({ queue: 'flex' })).toEqual({ games: 21, champions: [['Viktor', 21]], met: 1 })
    expect(await boxes({ role: 'TOP' })).toEqual({ games: 5, champions: [['Aatrox', 5]], met: 1 })
  })

  it('@spec STAT-039.S3 several ticked accounts are counted together', async () => {
    play(world.riot.player('Rowan'), 3, { more: both({ takedownsFirstXMinutes: 8 }) })
    play(world.riot.player('Birke'), 1, { more: both({ takedownsFirstXMinutes: 4 }) })
    const [rowan] = await world.add('Rowan#EUW', 'Birke#EUW')
    const together = await page()
    expect(together).toMatchObject({ accounts: 2, games: 4 })
    expect(rowOf(together, 'earlyTakedowns')).toMatchObject({ mine: 7, theirs: 4, gap: 3 })
    await world.service.selectAccounts([rowan!])
    const alone = await page()
    expect(alone).toMatchObject({ accounts: 1, games: 3 })
    expect(rowOf(alone, 'earlyTakedowns').mine).toBe(8)
  })

  it('@spec STAT-039.S1 STAT-039.S2 each role and each queue says how many games it would have', async () => {
    const player = world.riot.player('Rowan')
    play(player, 4, { championId: 103 })
    play(player, 1, { championId: 112 })
    play(player, 2, { queue: 440, championId: 112 })
    play(player, 3, { queue: 440, role: 'TOP', championId: 266 })
    await world.add('Rowan#EUW')
    const mid = { all: 7, solo: 5, flex: 2, fives: 0, tournament: 0 }
    expect(await page()).toMatchObject({ role: 'MIDDLE', games: 7, byQueue: mid, mostPlayed: { id: 103 } })
    // In the flex games another role has the most, until one is chosen.
    expect(await page({ queue: 'flex' })).toMatchObject({ role: 'TOP', games: 3, byQueue: { all: 3, solo: 0, flex: 3 }, mostPlayed: { id: 266 } })
    expect(await page({ queue: 'flex', role: 'MIDDLE' })).toMatchObject({ role: 'MIDDLE', games: 2, byQueue: mid, roles: [{ role: 'TOP', games: 3 }, { role: 'MIDDLE', games: 2 }] })
    // Nothing in this queue: the tabs still say where there is something.
    const none = await world.strengths.getStrengths({ ...ALL_GAMES, queue: 'tournament' }, null)
    expect(none).toMatchObject({ kind: 'empty', reason: 'filtered', roles: [], byQueue: mid })
  })

  it('@spec STAT-039.S4 a player of a team with their own ticks', async () => {
    play(world.riot.player('Mine'), 4)
    await world.add('Mine#EUW')
    play(world.riot.player('Ann'), 3, { more: both({ soloKills: 5 }) })
    play(world.riot.player('Annsmurf'), 2, { more: both({ soloKills: 0 }), queue: 440 })
    const { players } = await team([member('Ann', { riotIds: ['Ann#EUW', 'Annsmurf#EUW'] })])
    const of = (off: string[] = []) => ({ player: players[0]!.id, off })
    expect(await page({}, of())).toMatchObject({ accounts: 2, games: 5 })
    expect(await page({ queue: 'flex' }, of())).toMatchObject({ games: 2 })
    const alone = await page({}, of([players[0]!.accounts[1]!.id]))
    expect(alone).toMatchObject({ accounts: 1, games: 3 })
    expect(rowOf(alone, 'soloKills')).toMatchObject({ mine: 5, theirs: 2.1, against: 'usual' })
    expect(await page()).toMatchObject({ games: 4 })
  })

  it('@spec STAT-039.S5 a game without a role or without one lane opponent does not count', async () => {
    const player = world.riot.player('Rowan')
    play(player, 2)
    play(player, 1, { role: '' })
    // Riot names two enemies in the role.
    play(player, 1, { more: both().map((more, i) => (i === 6 ? { ...more, teamPosition: 'MIDDLE' } : more)) })
    // And none.
    play(player, 1, { more: both().map((more, i) => (i === 5 ? { ...more, teamPosition: '' } : more)) })
    await world.add('Rowan#EUW')
    expect((await world.overview()).games).toBe(5)
    expect(await page()).toMatchObject({ games: 2, waiting: 0, roles: [{ role: 'MIDDLE', games: 2 }] })
  })

  it('@spec STAT-039.S6 STAT-007.S6 says why there is nothing', async () => {
    const reason = async (filters: Partial<Filters> = {}) => {
      const found = await world.strengths.getStrengths({ ...ALL_GAMES, ...filters }, null)
      return found.kind === 'empty' ? [found.reason, found.roles] : found.kind
    }
    expect(await reason()).toEqual(['noAccount', []])
    play(world.riot.player('Rowan'), 2)
    const [id] = await world.add('Rowan#EUW')
    expect(await reason({ queue: 'flex' })).toEqual(['filtered', []])
    // The other roles are still there to choose from.
    expect(await reason({ role: 'TOP' })).toEqual(['filtered', [{ role: 'MIDDLE', games: 2 }]])
    await world.service.selectAccounts([])
    expect(await reason()).toEqual(['noneTicked', []])
    await world.service.selectAccounts([id!])
    expect(await reason()).toBe('numbers')
  })

  it('@spec STAT-039.S6 games that match the filters, none of them with a lane opponent', async () => {
    const player = world.riot.player('Rowan')
    play(player, 2, { role: '' })
    play(player, 1, { queue: 440, more: both().map((more, i) => (i === 5 ? { ...more, teamPosition: '' } : more)) })
    play(player, 1, { role: 'TOP' })
    await world.add('Rowan#EUW')
    const reason = async (filters: Partial<Filters>) => ((found) => (found.kind === 'empty' ? found.reason : found.kind))(await world.strengths.getStrengths({ ...ALL_GAMES, ...filters }, null))
    expect(await reason({ queue: 'flex' })).toBe('noOpponent')
    expect(await reason({ role: 'MIDDLE' })).toBe('noOpponent')
    expect(await reason({ role: 'BOTTOM' })).toBe('filtered')
    expect(await reason({ role: 'MIDDLE', queue: 'solo' })).toBe('filtered')
    expect(await reason({})).toBe('numbers')
  })
})

/** What both teams took: 5 and 2. */
const TOOK: GameOptions['took'] = [{ dragon: 2, horde: 1, riftHerald: 1, baron: 1 }, { dragon: 1, horde: 0, riftHerald: 0, baron: 1 }]

describe('the measures of a match', () => {
  it('@spec STAT-040.S1 STAT-047.S5 STAT-047.S6 come from Riot’s answer, for both', async () => {
    const numbers = { deaths: 3, visionScore: 24, wardsPlaced: 11, totalMinionsKilled: 150, neutralMinionsKilled: 10 }
    const more = both({
      ...{ laningPhaseGoldExpAdvantage: 1, takedownsFirstXMinutes: 7, laneMinionsFirst10Minutes: 70.2, jungleCsBefore10Minutes: 4 },
      ...{ soloKills: 3, controlWardsPlaced: 5, wardTakedowns: 6, killParticipation: 0.625 },
    })
    play(world.riot.player('Rowan'), 1, { minutes: 20, took: TOOK, more: more.map((each, i) => ({ ...each, wardsPlaced: 7, ...(i === 0 && numbers) })) })
    await world.add('Rowan#EUW')
    const found = await page()
    expect(Object.fromEntries(found.measures.map(({ measure, mine }) => [measure, mine]))).toEqual({
      ...{ laneWon: 100, earlyTakedowns: 7, cs10: 74.2, soloKills: 3, csLater: 8.6 },
      // One drake, one of the grubs and heralds, and the Baron.
      objectives: 60,
      ...{ vision: 1.2, wardsPlaced: 11, controlWards: 5, wardsCleared: 6, deaths: 3, killShare: 63 },
    })
    expect(rowOf(found, 'killShare').theirs).toBe(50)
    expect(rowOf(found, 'objectives').theirs).toBe(100)
    expect(rowOf(found, 'wardsPlaced').theirs).toBe(7)
  })

  it('@spec STAT-047.S3 the objectives are not known when one number is missing', async () => {
    const sent: [string, GameOptions][] = [
      ['all of them', { took: TOOK }],
      ['nothing about objectives', {}],
      ['no grubs', { took: [{ dragon: 2, riftHerald: 1, baron: 1 }, TOOK![1]] }],
      ['no grubs of the others', { took: [TOOK![0], { dragon: 1, riftHerald: 0, baron: 1 }] }],
      ['no drakes of the player', { took: TOOK, more: both({ dragonTakedowns: undefined }) }],
      ['a strange number', { took: TOOK, more: both({}, { voidMonsterKill: 'many' }) }],
    ]
    for (const [i, [, options]] of sent.entries()) play(world.riot.player(`Rowan${i}`), 1, options)
    for (const [i, [what]] of sent.entries()) {
      const [id] = await world.add(`Rowan${i}#EUW`)
      await world.service.selectAccounts([id!])
      expect(rowOf(await page(), 'objectives'), what).toMatchObject(i === 0 ? { games: 1, mine: 60 } : { games: 0, mine: null })
    }
  })

  it('@spec STAT-047.S3 the copy of a shared match has them too', () => {
    const id = play(world.riot.player('Rowan'), 1, { took: TOOK })[0]!
    const info = JSON.parse(reduced(world.riot.matchText(id, KEY))).info
    expect(info.teams.map(({ objectives }: { objectives: unknown }) => objectives)).toEqual(TOOK!.map((took) => Object.fromEntries(Object.entries(took).map(([kind, kills]) => [kind, { kills, first: false }]))))
    expect(info.participants[0].challenges).toMatchObject({ dragonTakedowns: 1, voidMonsterKill: 2, baronTakedowns: 1 })
  })

  it('@spec STAT-047.S4 what an earlier version measured stays there until it is measured again, step by step', async () => {
    play(world.riot.player('Rowan'), 25, { took: TOOK, more: both({ takedownsFirstXMinutes: 8 }).map((each) => ({ ...each, wardsPlaced: 7 })) })
    await world.add('Rowan#EUW')
    const now = await page()
    expect(rowOf(now, 'objectives')).toMatchObject({ games: 25, mine: 60 })
    await world.restart()
    // As the update finds it: the new columns are empty.
    change('update match_measure set dragons = null, void_monsters = null, barons = null, team_dragons = null, team_early = null, team_barons = null, wards_placed = null')
    change(MEASURE_AGAIN)

    const before = await page()
    expect(before).toMatchObject({ games: 25, waiting: 0 })
    expect(rowOf(before, 'earlyTakedowns')).toEqual(rowOf(now, 'earlyTakedowns'))
    for (const measure of ['objectives', 'wardsPlaced'] as const) expect(rowOf(before, measure)).toMatchObject({ games: 0, verdict: 'few' })
    expect(await world.store.countDamage(10, 1)).toBe(10)
    const half = await page()
    for (const measure of ['objectives', 'wardsPlaced'] as const) expect(rowOf(half, measure).games).toBe(10)
    expect(rowOf(half, 'earlyTakedowns').games).toBe(25)
    expect([await world.store.countDamage(20, 2), await world.store.countDamage(20, 3)]).toEqual([15, 0])
    expect((await page()).measures).toEqual(now.measures)
    expect(read('select number from match_measure')).toHaveLength(250)
  })

  it('@spec STAT-047.S4 a stored answer that cannot be read keeps its earlier numbers', async () => {
    const [broken] = play(world.riot.player('Rowan'), 2, { took: TOOK })
    await world.add('Rowan#EUW')
    await world.restart()
    change('update match_measure set team_dragons = null')
    change(MEASURE_AGAIN)
    change(`update match_raw set body = x'00' where match_id = (select id from match where riot_id = '${broken}')`)
    expect(await world.store.countDamage(10, 1)).toBe(2)
    const found = await page()
    expect([found.games, rowOf(found, 'deaths').games, rowOf(found, 'objectives').games]).toEqual([2, 2, 1])
  })

  it('what Riot does not send is not known, and not 0', async () => {
    play(world.riot.player('Rowan'), 2, { more: [challenges({ killParticipation: undefined, jungleCsBefore10Minutes: undefined, soloKills: 'many' })] })
    play(world.riot.player('Birke'), 1, { more: [] })
    await world.add('Rowan#EUW', 'Birke#EUW')
    const found = await page()
    expect(found.games).toBe(3)
    // The opponents have none of the further numbers.
    for (const measure of ['laneWon', 'cs10', 'soloKills', 'killShare'] as const) expect(rowOf(found, measure)).toMatchObject({ measure, games: 0, mine: null })
    expect(rowOf(found, 'deaths').games).toBe(3)
  })

  it('are only kept for games that count, for each of the ten players', async () => {
    const player = world.riot.player('Rowan')
    play(player, 1)
    play(player, 1, { queue: TOURNAMENT })
    play(player, 1, { remake: true })
    play(player, 1, { queue: 400 })
    await world.add('Rowan#EUW')
    await world.service.loadNormals(null)
    await world.idle()
    expect(read('select id from match')).toHaveLength(4)
    expect(read('select number from match_measure')).toHaveLength(20)
    expect(read('select id from match where not measured')).toEqual([])
  })

  it('@spec STAT-040.S10 of the matches that were stored before come in small steps, and only once', async () => {
    play(world.riot.player('Rowan'), 25, { more: both({ takedownsFirstXMinutes: 8 }) })
    await world.add('Rowan#EUW')
    const before = await page()
    const kept = read('select * from damage_stat')
    await world.restart()
    // As a data file from before this was there.
    change('delete from match_measure; update match set measured = 0')

    expect(await page()).toMatchObject({ games: 0, waiting: 25, role: 'MIDDLE', roles: [{ role: 'MIDDLE', games: 25 }] })
    expect(await world.store.countDamage(10, 1)).toBe(10)
    expect(await page()).toMatchObject({ games: 10, waiting: 15, roles: [{ role: 'MIDDLE', games: 25 }] })
    expect(await world.store.countDamage(10, 2)).toBe(10)
    expect(await world.store.countDamage(10, 3)).toBe(5)
    expect(await world.store.countDamage(10, 4)).toBe(0)
    const { kills: _, ...now } = await page()
    expect(now).toEqual(expect.objectContaining({ games: 25, waiting: 0 }))
    expect(now.measures).toEqual(before.measures)
    // What was counted before is not counted again.
    expect(read('select * from damage_stat')).toEqual(kept)
  })

  it('an answer that cannot be read holds up nothing, and its game does not count', async () => {
    const [broken] = play(world.riot.player('Rowan'), 3)
    await world.add('Rowan#EUW')
    await world.restart()
    change(`delete from match_measure; update match set measured = 0; update match_raw set body = x'00' where match_id = (select id from match where riot_id = '${broken}')`)
    expect(await world.store.countDamage(10, 1)).toBe(3)
    expect(await page()).toMatchObject({ games: 2, waiting: 0 })
  })

  it('when the work is given up, nothing says that it goes on', async () => {
    play(world.riot.player('Rowan'), 2)
    await world.add('Rowan#EUW')
    await world.restart()
    change('delete from match_measure; update match set measured = 0')
    expect(await page()).toMatchObject({ waiting: 2 })
    world.store.lanesGivenUp()
    expect(await world.strengths.getStrengths(ALL_GAMES, null)).toMatchObject({ kind: 'empty', reason: 'noOpponent' })
  })

  it('go together with the matches of a team', async () => {
    play(world.riot.player('Ann'), 3, { minutes: 30 })
    const { id } = await team([member('Ann')])
    expect(read('select number from match_measure')).toHaveLength(30)
    await teamService().removeTeam(id)
    expect([read('select id from match'), read('select number from match_measure'), read('select id from match_kills')]).toEqual([[], [], []])
  })
})

it('@spec STAT-041.S4 offers all stored games and another role when this one has too few', async () => {
  const player = world.riot.player('Rowan')
  play(player, 12)
  play(player, 30, { patch: '15.20' }, 50 * DAY)
  play(player, 20, { role: 'TOP' }, 10 * DAY)
  await world.add('Rowan#EUW')
  expect((await page({ period: 'season', role: 'MIDDLE' })).work).toEqual({ kind: 'few', missing: 8, all: 42, role: { role: 'TOP', games: 20 } })
  expect((await page({ period: 'season', role: 'MIDDLE', queue: 'solo' })).work).toMatchObject({ all: 42 })
  expect((await page({ role: 'MIDDLE' })).work.kind).toBe('none')
})

it('@spec SCOUT-050.S1 SCOUT-050.S2 SCOUT-050.S3 SCOUT-050.S6 the five of a team, each in their role', async () => {
  const blind = { more: both().map((more, i) => (i === 0 ? { ...more, visionScore: 2 } : more)) }
  play(world.riot.player('Ann'), 40, blind)
  play(world.riot.player('Bob'), 42, { ...blind, role: 'UTILITY' })
  play(world.riot.player('Cleo'), 10, { ...blind, role: 'JUNGLE' })
  play(world.riot.player('Dora'), 45)
  const { id, players } = await team([
    member('Ann', { role: 'MIDDLE' }),
    member('Bob', { role: 'UTILITY' }),
    member('Cleo', { role: 'JUNGLE' }),
    member('Dora', { role: 'MIDDLE', substitute: true }),
  ])
  const [ann, bob, cleo, dora] = players.map((player) => player.id)
  const found = (await world.strengths.getTeamStrengths(id, []))!
  expect(found.waiting).toBe(0)
  expect(found.rows.map(({ role, player, games, missing, first }) => [role, player?.name ?? null, games, missing, first])).toEqual([
    ['TOP', null, 0, 20, null],
    ['JUNGLE', 'Cleo', 10, 10, null],
    ['MIDDLE', 'Ann', 40, 0, 'vision'],
    ['BOTTOM', null, 0, 20, null],
    ['UTILITY', 'Bob', 42, 0, 'vision'],
  ])
  expect(found.rows[1]!.player!.id).toBe(cleo)
  expect(found.shared).toEqual([{ measure: 'vision', players: [ann, bob] }])
  // A substitute who was put into the line-up takes the place, as on the other pages about teams.
  const other = (await world.strengths.getTeamStrengths(id, [dora!]))!
  expect(other.rows[2]).toMatchObject({ player: { name: 'Dora' }, games: 45, first: null })
  expect(other.shared).toEqual([])
  // What is still to go through is not missing. spec: SCOUT-050.S3
  await world.restart()
  change('delete from match_measure; update match set measured = 0')
  const early = (await world.strengths.getTeamStrengths(id, []))!
  expect(early.waiting).toBe(92)
  expect(early.rows.map(({ games, waiting }) => [games, waiting])).toEqual([[0, 0], [0, 10], [0, 40], [0, 0], [0, 42]])
  expect(await world.strengths.getTeamStrengths('nobody', [])).toBeNull()
  expect(await world.strengths.getTeamStrengths('own', [])).toBeNull()
})

describe('the kills', () => {
  /** In the middle the player is number 1 and the lane opponent 6; the junglers are 3 and 8. */
  const kill = (victimId: number, killerId: number, minute: number, assistingParticipantIds?: number[]) => ({
    ...{ type: 'CHAMPION_KILL' as const, timestamp: minute * MINUTE, killerId, victimId, position: { x: 3_000, y: 3_000 } },
    ...(assistingParticipantIds && { assistingParticipantIds }),
  })
  beforeEach(() => {
    world.riot.kills = [kill(1, 8, 4), kill(1, 6, 7), kill(6, 1, 9), kill(1, 6, 20)]
  })
  const asked = () => world.riot.courseRequests()
  async function load(filters: Partial<Filters> = {}) {
    await world.strengths.loadKills({ ...ALL_GAMES, ...filters }, null)
    await world.idle()
  }

  it('@spec STAT-044.S1 STAT-044.S3 are there for the games whose course is loaded anyway', async () => {
    play(world.riot.player('Rowan'), 3, { minutes: 30 })
    await world.add('Rowan#EUW')
    const { kills } = await page()
    expect(kills).toMatchObject({ games: 3, of: 3, offer: null, loading: null, hasKey: true, placesOf: 3 })
    expect(kills.kinds).toMatchObject([
      { kind: 'ganked', deaths: 3, mine: 1, theirs: 0, verdict: 'few', enemyHalf: 0 },
      { kind: 'solo', deaths: 3, mine: 1, theirs: 1, verdict: 'few' },
    ])
    expect(kills.kinds[0]!.minutes).toEqual([0, 0, 0, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
    expect(kills.places).toHaveLength(6)
  })

  it('@spec STAT-044.S1 STAT-044.S9 are found in the courses that were stored before', async () => {
    play(world.riot.player('Rowan'), 12, { minutes: 30 })
    await world.add('Rowan#EUW')
    const before = (await page()).kills
    await world.restart()
    change('delete from match_kills')
    // Nothing is offered or called gone before it is known what the stored courses have.
    expect((await page()).kills).toMatchObject({ games: 0, of: 12, unread: 12, gone: 0, offer: null })
    expect(await world.store.countDamage(10, 1)).toBe(10)
    expect((await page()).kills).toMatchObject({ games: 10, unread: 2, gone: 0, offer: null })
    expect(await world.store.countDamage(10, 1)).toBe(2)
    expect(await world.store.countDamage(10, 1)).toBe(0)
    expect((await page()).kills).toEqual(before)
  })

  it('of stored courses that the app gave up on can be had from Riot again', async () => {
    play(world.riot.player('Rowan'), 3, { minutes: 30 })
    await world.add('Rowan#EUW')
    await world.restart()
    change('delete from match_kills')
    world.store.lanesGivenUp()
    expect((await page()).kills).toMatchObject({ games: 0, unread: 0, gone: 0, offer: { games: 3 } })
    await load()
    expect((await page()).kills).toMatchObject({ games: 3, offer: null })
  })

  it('@spec STAT-044.S5 STAT-044.S7 says from how many games it is, and offers those of the last year', async () => {
    const player = world.riot.player('Rowan')
    play(player, 2, { minutes: 30 })
    older(player, 100)
    // Two of them are less than a year old.
    play(player, 5, { patch: '15.1', minutes: 30 }, 365 * DAY - 2.5 * HOUR)
    play(player, 1, { role: 'TOP', patch: '15.20', minutes: 30 }, 50 * DAY)
    await world.add('Rowan#EUW')
    expect(asked()).toHaveLength(2)
    const { kills } = await page()
    expect(kills).toMatchObject({ games: 2, of: 107, offer: { games: 102 }, loading: null, gone: 3, unread: 0 })
    // 60 of the 100 requests that Riot allows in two minutes.
    expect(kills.offer!.ms).toBeGreaterThan(1.5 * MINUTE)
    expect(kills.offer!.ms).toBeLessThan(5 * MINUTE)
    expect((await page({ role: 'TOP' })).kills.offer).toMatchObject({ games: 1 })
    // Nothing is asked for by itself. spec: ACC-012
    await world.update()
    await world.restart()
    expect(asked()).toHaveLength(2)
  })

  it('@spec STAT-044.S6 a click asks for each of them once, the newest first, and changes nothing else of them', async () => {
    const player = world.riot.player('Rowan')
    const mine = older(player, 70)
    older(player, 3, { role: 'TOP' })
    await world.add('Rowan#EUW')
    const rest = () => [read('select * from match order by id'), read('select * from match_player order by id'), read('select * from match_course'), read('select id, match_id from match_raw order by id')]
    const before = rest()
    world.riot.requests.length = 0
    await load()
    expect(asked()).toEqual(mine.toReversed())
    expect(world.riot.requests).toHaveLength(70)
    expect(world.riot.overLimit).toBe(0)
    expect(rest()).toEqual(before)
    const { kills } = await page()
    expect(kills).toMatchObject({ games: 70, of: 70, offer: null, loading: null, placesOf: 70 })
    expect(kills.kinds[0]).toMatchObject({ kind: 'ganked', deaths: 70, mine: 1, theirs: 0, verdict: 'more' })
    expect(kills.kinds[1]).toMatchObject({ kind: 'solo', mine: 1, theirs: 1, verdict: 'even' })
    await load()
    expect(asked()).toHaveLength(70)
  })

  it('@spec STAT-044.S6 uses a smaller part of the limits than everything else', async () => {
    older(world.riot.player('Rowan'), 90)
    await world.add('Rowan#EUW')
    world.pass(10 * MINUTE)
    world.riot.requests.length = 0
    await load()
    const [first] = world.riot.requests
    expect(world.riot.requests.filter(({ at }) => at < first!.at + 2 * MINUTE)).toHaveLength(60)
  })

  it('@spec STAT-044.S6 says how far it is, and can be stopped', async () => {
    older(world.riot.player('Rowan'), 90)
    await world.add('Rowan#EUW')
    const seen: Numbers['kills'][] = []
    world.waiting = async () => {
      const { kills } = await page()
      if (!kills.loading) return
      seen.push(kills)
      if (asked().length >= 30) await world.strengths.stopKills(ALL_GAMES, null)
    }
    await load()
    world.waiting = undefined
    for (const { games, offer, loading } of seen) {
      expect(offer).toBeNull()
      expect(loading).toMatchObject({ state: 'loading', left: 90 - games })
      expect(loading!.doneAt).toBeGreaterThan(0)
    }
    const loaded = asked().length
    expect(loaded).toBeGreaterThanOrEqual(30)
    expect(loaded).toBeLessThan(90)
    expect((await page()).kills).toMatchObject({ games: loaded, offer: { games: 90 - loaded }, loading: null })
    await world.update()
    await world.restart()
    expect(asked()).toHaveLength(loaded)
    await load()
    expect(new Set(asked()).size).toBe(90)
    expect(asked()).toHaveLength(90)
  })

  it('@spec STAT-044.S6 stopped on one page, those of another one go on', async () => {
    const player = world.riot.player('Rowan')
    older(player, 80, { role: 'TOP' })
    older(player, 80)
    await world.add('Rowan#EUW')
    world.waiting = async () => {
      if (asked().length < 30) return
      world.waiting = undefined
      await world.strengths.stopKills({ ...ALL_GAMES, role: 'TOP' }, null)
    }
    await world.strengths.loadKills({ ...ALL_GAMES, role: 'TOP' }, null)
    await load({ role: 'MIDDLE' })
    expect((await page({ role: 'MIDDLE' })).kills).toMatchObject({ games: 80, offer: null, loading: null })
    const { kills } = await page({ role: 'TOP' })
    expect(kills.games).toBeLessThan(80)
    expect(kills).toMatchObject({ offer: { games: 80 - kills.games }, loading: null })
  })

  it('@spec STAT-044.S8 of an account that is removed are not asked for any more, unless another account or a player of a team has the game', async () => {
    const [rowan, sage, ann] = ['Rowan', 'Sage', 'Ann'].map((name) => world.riot.player(name))
    const alone = older(rowan!, 90)
    const together = [sage!, ann!].map((other) => world.riot.play([rowan!, other], { startedAt: world.now() - 90 * DAY, minutes: 30, patch: '15.20', role: 'MIDDLE', more: both() }))
    await world.add('Rowan#EUW', 'Sage#EUW')
    const { id } = (await world.store.accounts()).find(({ name }) => name === 'Rowan')!
    await team([member('Ann')])
    world.waiting = async () => {
      if (asked().length < 30) return
      world.waiting = undefined
      await world.service.removeAccount(id)
    }
    await load()
    expect(world.waiting).toBeUndefined()
    const own = alone.filter((id) => asked().includes(id))
    expect(own.length).toBeGreaterThan(20)
    expect(own.length).toBeLessThan(90)
    for (const id of together) expect(asked()).toContain(id)
    // What is loaded stays, and the rest is only offered when the account comes back.
    await world.add('Rowan#EUW')
    const before = asked().length
    await world.idle()
    expect(asked()).toHaveLength(before)
    expect((await page()).kills).toMatchObject({ offer: { games: 90 - own.length }, loading: null })
  })

  it('@spec STAT-044.S6 STAT-044.S10 goes on after a restart, and nothing has failed before', async () => {
    older(world.riot.player('Rowan'), 20)
    await world.add('Rowan#EUW')
    let closing: Promise<void> | undefined
    world.answered = () => {
      if (asked().length >= 8) closing ??= world.killLoad.stop()
    }
    await world.strengths.loadKills(ALL_GAMES, null)
    while (!closing) await new Promise((done) => setTimeout(done, 1))
    await closing
    world.answered = undefined
    // Nothing has started it yet, as right after a start.
    expect((await page()).kills).toMatchObject({ games: 7, loading: { left: 13, state: 'waiting', doneAt: null } })
    await world.restart()
    expect((await page()).kills).toMatchObject({ games: 20, loading: null })
    // The one that was cut off is asked for again.
    expect(asked()).toHaveLength(21)
  })

  it('@spec SET-024.S2 begins no further one before the app restarts for an update, and goes on when that came to nothing', async () => {
    older(world.riot.player('Rowan'), 20)
    await world.add('Rowan#EUW')
    let held: Promise<void> | undefined
    world.answered = () => {
      if (asked().length >= 8) held ??= world.killLoad.finish()
    }
    await world.strengths.loadKills(ALL_GAMES, null)
    while (!held) await new Promise((done) => setTimeout(done, 1))
    await held
    world.answered = undefined
    world.killLoad.start()
    await world.idle()
    expect(asked()).toHaveLength(8)
    expect((await page()).kills).toMatchObject({ games: 7, loading: { left: 13, state: 'waiting' } })
    world.killLoad.resume()
    await world.idle()
    expect((await page()).kills).toMatchObject({ games: 20, loading: null })
  })

  it('@spec STAT-044.S6 STAT-044.S10 waits for everything else that Riot is asked for, and the gold brings the kills along', async () => {
    const player = world.riot.player('Rowan')
    const old = older(player, 10)
    await world.add('Rowan#EUW')
    const fresh = play(player, 30, { minutes: 30 })
    play(player, 20, { queue: 450, role: '' })
    world.riot.requests.length = 0
    const update = world.service.update()
    await world.service.loadNormals(null)
    await world.strengths.loadKills(ALL_GAMES, null)
    expect((await page()).kills.loading).toEqual({ left: 10, state: 'waiting', doneAt: null })
    await update
    await world.idle()
    expect(asked()).toEqual([...fresh.toReversed(), ...old.toReversed()])
    // The last of all requests are those for the kills.
    expect(world.riot.requests.slice(-10).every(({ path }) => path.endsWith('/timeline'))).toBe(true)
    expect(world.riot.matchRequests()).toHaveLength(50)
    expect((await page()).kills).toMatchObject({ games: 40, of: 40 })
  })

  it('@spec STAT-044.S7 a course that Riot does not have any more is not asked for again, and not offered', async () => {
    const [gone] = older(world.riot.player('Rowan'), 3)
    await world.add('Rowan#EUW')
    world.riot.forget(gone!)
    await load()
    expect(asked()).toHaveLength(3)
    expect((await page()).kills).toMatchObject({ games: 2, of: 3, gone: 1, offer: null, loading: null })
    await load()
    await world.restart()
    expect(asked()).toHaveLength(3)
  })

  it('@spec STAT-044.S7 an answer without readable kills counts as none, and one that makes no sense after three tries', async () => {
    const [strange, without] = older(world.riot.player('Rowan'), 3)
    await world.add('Rowan#EUW')
    world.riot.fault = (_, path) => {
      if (path.includes(`${strange}/timeline`)) return { status: 200, body: '{}' }
      if (!path.includes(`${without}/timeline`)) return undefined
      const answer = JSON.parse(world.riot.courseText(without!, KEY))
      for (const frame of answer.info.frames) delete frame.events
      return { status: 200, body: JSON.stringify(answer) }
    }
    await load()
    expect((await page()).kills).toMatchObject({ games: 1, offer: null, loading: { left: 1, state: 'failed' } })
    await load()
    await load()
    expect((await page()).kills).toMatchObject({ games: 1, gone: 2, offer: null, loading: null })
    expect(asked().filter((id) => id === strange)).toHaveLength(3)
    expect(asked().filter((id) => id === without)).toHaveLength(1)
  })

  it('a worse answer takes nothing away from a game', async () => {
    const [id] = play(world.riot.player('Rowan'), 1, { minutes: 30, gold: 700 })
    await world.add('Rowan#EUW')
    const before = [(await page()).kills, read('select body from match_course'), read('select gold from match_player order by number')]
    await world.store.strengths.saveKills(id!, null, 1)
    expect([(await page()).kills, read('select body from match_course'), read('select gold from match_player order by number')]).toEqual(before)
  })

  it('without internet it stops, keeps what was asked for, and a click goes on', async () => {
    older(world.riot.player('Rowan'), 5)
    await world.add('Rowan#EUW')
    world.offline = true
    await load()
    expect((await page()).kills).toMatchObject({ games: 0, offer: null, loading: { left: 5, state: 'failed', doneAt: null } })
    world.offline = false
    await load()
    expect((await page()).kills).toMatchObject({ games: 5, loading: null })
  })

  it('what was asked for and is older than a year by now is not asked for', async () => {
    older(world.riot.player('Rowan'), 2)
    await world.add('Rowan#EUW')
    world.offline = true
    await load()
    world.offline = false
    world.pass(320 * DAY)
    world.riot.requests.length = 0
    world.killLoad.start()
    await world.idle()
    expect(asked()).toEqual([])
    expect((await page()).kills).toMatchObject({ offer: null, loading: null })
  })
})

it('takes only choices that a page can make', () => {
  const good = [{ period: 'season', queue: null, role: 'TOP' }, null]
  expect(strengthInputs.ofPage.safeParse(good).success).toBe(true)
  expect(strengthInputs.ofPage.safeParse([{ period: [16, 15], queue: 'solo', role: null }, { player: 'a', off: [] }]).success).toBe(true)
  expect(strengthInputs.ofPage.safeParse([{ period: 'season', queue: null, role: 'ROAMING' }, null]).success).toBe(false)
  expect(strengthInputs.getTeamStrengths.safeParse(['own', ['a']]).success).toBe(true)
  expect(strengthInputs.getTeamStrengths.safeParse(['own']).success).toBe(false)
})
