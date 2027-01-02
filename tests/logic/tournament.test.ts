import { describe, expect, it } from 'vitest'
import { KITS } from '../../src/core/kits'
import { OWN_TEAM } from '../../src/core/analysis'
import { ROLES } from '../../src/core/match'
import type { PlayerInput, TeamInput } from '../../src/core/team'
import { addDays, dayOf } from '../../src/core/team'
import type { Lane } from '../../src/core/laning'
import { adviceFor, entryOf, linesOf, statsOf, summaryOf, type Opener, type Seat, type SideOfGame, type TournamentGame } from '../../src/core/tournament'
import { reduced } from '../../src/data/shared/forms'
import { createTeamService } from '../../src/main/teamService'
import { readMatch } from '../../src/sources/riot'
import { TOURNAMENT, type FakePlayer, type GameOptions } from '../fakeRiot'
import { createWorld, DAY, HOUR, KEY, type World } from './world'

const [AATROX, AHRI, JINX, THRESH, VI] = [266, 103, 222, 412, 254]
const PICKS = [AATROX, VI, AHRI, JINX, THRESH]

interface Given {
  win?: boolean
  minutes?: number
  side?: 'blue' | 'red'
  /** How far ahead at 15 minutes, from top to support. Null: nobody knows. */
  gold?: number[] | null
  champions?: number[]
  /** Shares in percent, from top to support. */
  damage?: number[] | null
  turrets?: number[]
  /** Late turrets taken alone. */
  alone?: number[] | null
  /** What both teams took, and whether ours was first. */
  took?: Partial<Record<'dragon' | 'horde' | 'riftHerald' | 'tower' | 'baron' | 'champion', [us: number, them: number, first?: boolean]>> | null
  bans?: [number[], number[]]
}
const USUAL = [22, 17, 26, 26, 9]
const ODD = [33, 10, 23, 29, 5]

let lastGame = 0
function game({ win = true, minutes = 30, side = 'blue', gold = [0, 0, 0, 0, 0], champions = PICKS, damage = USUAL, turrets = ODD, alone = [0, 0, 0, 0, 0], took = {}, bans = [[], []] }: Given = {}): TournamentGame {
  const half = (ours: boolean): SideOfGame => ({
    win: ours === win,
    players: ROLES.map((role, i) => ({
      role,
      championId: ours ? champions[i]! : 1,
      ...{ kills: ours ? 3 : 2, vision: 30, gold: gold && 5_000 + (ours ? gold[i]! : 0) },
      ...{ damage: damage && (ours ? damage : USUAL)[i]! * 100, turrets: (ours ? turrets : ODD)[i]! * 10, alone: alone && (ours ? alone : [0, 0, 0, 0, 0])[i]! },
    })),
    objectives: took && {
      ...Object.fromEntries((['dragon', 'horde', 'riftHerald', 'tower', 'baron', 'champion'] as const).map((name) => {
        const [us, them, first] = took[name] ?? [0, 0]
        return [name, { taken: ours ? us : them, first: first === ours }]
      })),
    } as SideOfGame['objectives'],
    bans: bans[ours ? 0 : 1],
  })
  return { riotId: `T_${++lastGame}`, startedAt: lastGame, seconds: minutes * 60, side, us: half(true), them: half(false), minutes: gold ? 'stored' : 'open' }
}
const times = (count: number, given: Given = {}) => Array.from({ length: count }, () => game(given))
const stats = (...games: TournamentGame[][]) => statsOf(games.flat(), (champion) => champion === JINX)
const short = (...games: TournamentGame[][]) => summaryOf(stats(...games))

describe('the sums of a team', () => {
  it('@spec SCOUT-055.S2 from five games on it says how a team plays, and not before', () => {
    expect(short(times(4))).toBeNull()
    expect(short(times(5))).not.toBeNull()
    expect(stats([])).toMatchObject({ games: 0, won: 0, known: 0, fights: null, picked: [], split: { of: 0 }, carry: { of: 0 } })
    expect(summaryOf(stats([]))).toBeNull()
  })

  it('@spec SCOUT-056.S1 a lane is ahead from 500 gold on, bot as a pair from 1,000 on', () => {
    const lanes = stats([game({ gold: [500, 499, -500, 600, 399] }), game({ gold: [-100, -700, -500, 600, 400] })]).lanes
    expect(lanes).toEqual([
      { lane: 'TOP', ahead: 1, even: 1, behind: 0, gold: 200 },
      { lane: 'JUNGLE', ahead: 0, even: 1, behind: 1, gold: -100.5 },
      { lane: 'MIDDLE', ahead: 0, even: 0, behind: 2, gold: -500 },
      { lane: 'BOTTOM', ahead: 1, even: 1, behind: 0, gold: 999.5 },
    ])
  })

  it('@spec SCOUT-056.S3 a game without the minutes, or with a role that is there twice, counts everywhere but in this lane', () => {
    const twice = game({ gold: [900, 0, 0, 0, 0] })
    twice.us.players[1]!.role = 'TOP'
    const found = stats([twice, ...times(2, { gold: null, took: { dragon: [3, 1, true] } })])
    expect(found).toMatchObject({ games: 3, won: 3, known: 1 })
    expect(found.lanes.map(({ ahead, even, behind, gold }) => [ahead + even + behind, gold])).toEqual([[0, null], [0, null], [1, 0], [1, 0]])
    expect(found.objectives[0]).toEqual({ objective: 'dragon', taken: 6, all: 8 })
  })

  it('@spec SCOUT-055.S1 SCOUT-056.S2 a lane is one of theirs from 60% of five games on, two at most', () => {
    const lead = (top: number, mid: number, bot: number, of = 10) => short(Array.from({ length: of }, (_, i) => game({ gold: [i < top ? 800 : 0, 0, i < mid ? 800 : 0, i < bot ? 1_200 : 0, 0] })))!.lanes
    expect(lead(6, 5, 0)).toEqual(['TOP'])
    expect(lead(6, 9, 7)).toEqual(['MIDDLE', 'BOTTOM'])
    expect(lead(5, 5, 5)).toEqual([])
    expect(short(times(4), times(3, { gold: null }))!.lanes).toBeNull()
  })

  it('@spec SCOUT-055.S1 SCOUT-057.S1 what they play for: what they get most, or which of drakes and grubs they clearly prefer', () => {
    const plays = (dragon: [number, number], horde: [number, number], riftHerald: [number, number] = [1, 1]) => short(times(5, { took: { dragon, horde, riftHerald } }))!.plays
    expect(plays([3, 2], [1, 5])).toEqual(['dragon'])
    expect(plays([1, 3], [5, 1], [1, 0])).toEqual(['riftHerald', 'horde'])
    expect(plays([1, 1], [1, 2])).toEqual(['dragon'])
    expect(plays([1, 1], [1, 1])).toEqual([])
    // Both are rarely theirs: then the better of both is nothing they play for.
    expect(plays([2, 3], [1, 5])).toEqual([])
    expect(short(times(5))!.plays).toBeNull()
  })

  it('@spec SCOUT-057.S1 SCOUT-057.S4 of the turrets only the first one counts, and games that do not say it are left out', () => {
    const found = stats(times(3, { took: { tower: [9, 2, true], baron: [1, 0, true] } }), times(1, { took: { tower: [2, 11, false] } }), times(2, { took: null }))
    expect(found.objectives.find(({ objective }) => objective === 'tower')).toEqual({ objective: 'tower', taken: 3, all: 4 })
    expect(found.decides.find(({ what }) => what === 'baron')).toEqual({ what: 'baron', with: { games: 3, won: 3 }, without: { games: 1, won: 1 } })
  })

  it('@spec SCOUT-058.S1 SCOUT-058.S6 the gold of the whole team, the length and the side', () => {
    const found = stats([
      game({ gold: [200, 200, 200, 200, 200], minutes: 27, side: 'red' }),
      game({ gold: [999, 0, 0, 0, 0], minutes: 28, win: false }),
      game({ gold: [-400, -600, 0, 0, 0], minutes: 35, win: false }),
      game({ gold: null, minutes: 34 }),
    ])
    expect(found.at15).toEqual({ ahead: { games: 1, won: 1 }, even: { games: 1, won: 0 }, behind: { games: 1, won: 0 } })
    expect(found.length).toEqual({ short: { games: 1, won: 1 }, middle: { games: 2, won: 1 }, long: { games: 1, won: 0 } })
    expect(found.sides).toEqual({ blue: { games: 3, won: 1 }, red: { games: 1, won: 1 } })
    expect(found.known).toBe(3)
  })

  it('@spec SCOUT-055.S4 how they win', () => {
    const [up, down] = [[2_000, 0, 0, 0, 0], [-2_000, 0, 0, 0, 0]]
    const lead = (won: number, of: number, back: number, ofBehind: number) => [times(won, { gold: up }), times(of - won, { gold: up, win: false }), times(back, { gold: down }), times(ofBehind - back, { gold: down, win: false })]
    expect(short(...lead(3, 4, 1, 4))!.wins).toBe('early')
    expect(short(...lead(3, 4, 2, 5))!.wins).toBe('comebacks')
    expect(short(...lead(3, 4, 1, 3))!.wins).toBe('open')
    // Two games behind say nothing.
    expect(short(...lead(4, 4, 0, 2))!.wins).toBe('open')
    const long = (won: number) => [times(1, { minutes: 20 }), times(2, { minutes: 20, win: false }), times(won, { minutes: 40 }), times(3 - won, { minutes: 40, win: false })]
    expect(short(...long(2))!.wins).toBe('scaling')
    expect(short(...long(1))!.wins).toBe('open')
    expect(short(times(6, { gold: null }))!.wins).toBeNull()
  })

  it('@spec SCOUT-059.S1 SCOUT-059.S2 SCOUT-059.S3 picks and bans, at most five, and no bans where nobody knows them', () => {
    const found = stats(times(3, { bans: [[AHRI, JINX], [VI]] }), times(1, { win: false, bans: [[AHRI], []], champions: [1, 2, JINX, 3, THRESH] }), times(1, { champions: [1, 2, 4, JINX, THRESH] }))
    expect(found.picked).toHaveLength(5)
    expect(found.picked.slice(0, 2)).toEqual([{ championId: JINX, games: 5, won: 4 }, { championId: THRESH, games: 5, won: 4 }])
    expect(found.picked.slice(2).every(({ games, won }) => games === 3 && won === 3)).toBe(true)
    expect(found.bans).toEqual({ of: 4, champions: [{ championId: AHRI, games: 4 }, { championId: JINX, games: 3 }] })
    expect(found.against).toEqual({ of: 3, champions: [{ championId: VI, games: 3 }] })
  })

  it('@spec SCOUT-059.S4 kills, vision and champions on average', () => {
    const { fights } = stats([game(), game({ champions: [1, VI, AHRI, JINX, THRESH] })])
    expect(fights).toMatchObject({ kills: 15, killsAgainst: 10, vision: 5, visionAgainst: 5, champions: 6 })
    expect(fights!.pace).toBeCloseTo(25 / 30)
  })

  it('@spec SCOUT-060.S1 splitpush needs late turrets alone and damage to turrets, both clearly more than usual', () => {
    const split = (taken: number, share: number) => short(Array.from({ length: 10 }, (_, i) => game({ alone: [i < taken ? 1 : 0, 0, 0, 0, 0], turrets: [share, 7, 20, 30 - (share - 38), 5] })))!.split!
    expect(split(7, 38)).toMatchObject({ word: 'yes', row: { role: 'TOP', games: 7 } })
    // As often as any top laner, or with no more of the damage.
    expect(split(6, 45).word).toBe('usual')
    expect(split(8, 37).word).toBe('usual')
    expect(split(4, 38).word).toBe('rarely')
    const mid = short(times(3, { alone: [0, 0, 2, 0, 0], turrets: [20, 10, 40, 25, 5] }), times(7, { turrets: [20, 10, 40, 25, 5] }))!.split!
    expect(mid).toMatchObject({ word: 'yes', row: { role: 'MIDDLE', games: 3, champions: [{ championId: AHRI, games: 3, won: 3 }] } })
  })

  it('@spec SCOUT-060.S2 a game that does not say who took the turrets is no game without them', () => {
    const found = stats(times(4, { alone: [1, 0, 0, 0, 0] }), times(3, { alone: null }))
    expect(found.split).toMatchObject({ of: 4, rows: [{ role: 'TOP', games: 4 }, { games: 0 }, { games: 0 }] })
    expect(summaryOf(found)!.split).toBeNull()
  })

  it('@spec SCOUT-061.S1 SCOUT-061.S2 a hypercarry has the label, or far more of the damage than is usual', () => {
    const none = [AATROX, VI, AHRI, THRESH, THRESH]
    const carry = (...games: TournamentGame[][]) => short(...games)!.carry!
    expect(carry(times(6), times(4, { champions: none }))).toMatchObject({ word: 'yes', row: { role: 'BOTTOM', games: 6, champions: [{ championId: JINX, games: 6 }] } })
    expect(carry(times(3), times(7, { champions: none }))).toMatchObject({ word: 'some', row: { role: 'BOTTOM', games: 3 } })
    expect(carry(times(2), times(8, { champions: none, damage: [22, 17, 30, 22, 9] }))).toMatchObject({ word: 'none', row: { role: 'MIDDLE', games: 0 } })
    expect(carry(times(6, { champions: none, damage: [34, 14, 22, 22, 8] }))).toMatchObject({ word: 'yes', row: { role: 'TOP', games: 6 } })
    expect(carry(times(6, { champions: none, damage: [33, 15, 22, 22, 8] }))).toMatchObject({ word: 'none' })
    expect(stats(times(2), times(3, { damage: null })).carry).toMatchObject({ of: 2, any: 2 })
  })
})

describe('what follows for us', () => {
  const ahead = (...lanes: Lane[]) => ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'].map((lane) => (lanes.includes(lane as Lane) ? 1_500 : 0))
  const behind = (...lanes: Lane[]) => ahead(...lanes).map((gold) => 0 - gold)

  it('@spec SCOUT-056.S4 a lane is named when it is clear on one side', () => {
    const us = stats(times(5, { gold: ahead('JUNGLE', 'MIDDLE', 'BOTTOM') }))
    expect(adviceFor(us, stats(times(5, { gold: behind('MIDDLE') })))!.lanes).toEqual({ JUNGLE: 'invade', MIDDLE: 'weakest', BOTTOM: 'ours' })
    expect(adviceFor(us, stats(times(5, { gold: ahead('TOP', 'BOTTOM') })))!.lanes).toEqual({ TOP: 'theirs', JUNGLE: 'invade', MIDDLE: 'ours', BOTTOM: 'both' })
    expect(adviceFor(us, stats(times(5, { gold: null })))!.lanes).toEqual({})
    expect(adviceFor(us, stats(times(4)))).toBeNull()
    expect(adviceFor(stats(times(4)), us)).toBeNull()
  })

  it('@spec SCOUT-057.S3 an objective is named when they get most or few of them', () => {
    const objectives = (games: number, dragon: [number, number], horde: [number, number]) => adviceFor(stats(times(5)), stats(times(games, { took: { dragon, horde } })))!.objectives
    expect(objectives(5, [2, 3], [3, 2])).toEqual({ dragon: 'give', horde: 'want' })
    expect(objectives(5, [1, 1], [5, 6])).toEqual({})
    // Of four drakes nobody can say who wants them.
    expect(adviceFor(stats(times(5)), stats(times(4, { took: { dragon: [1, 0] } }), times(1)))!.objectives).toEqual({})
  })

  it('@spec SCOUT-058.S4 SCOUT-058.S5 what decides their games is named when they win with it and hardly without', () => {
    const decides = (got: [won: number, of: number], without: [won: number, of: number]) => {
      const games = ([won, of]: [number, number], first: boolean) => [times(won, { took: { baron: [1, 0, first] } }), times(of - won, { win: false, took: { baron: [1, 0, first] } })]
      return adviceFor(stats(times(5)), stats(...games(got, true), ...games(without, false)))!.decides.baron
    }
    expect(decides([3, 3], [1, 4])).toBe('need')
    expect(decides([2, 2], [1, 4])).toBeUndefined()
    expect(decides([3, 3], [1, 3])).toBeUndefined()
    expect(decides([2, 4], [1, 4])).toBeUndefined()
    expect(decides([2, 3], [3, 5])).toBe('anyway')
    expect(decides([2, 3], [3, 4])).toBeUndefined()
  })
})

describe('the games one by one', () => {
  const seat = (role: Seat['role'], championId: number, accountId: string | null = null): Seat => ({ ...{ id: `row ${championId}`, accountId, role, championId }, ...{ kills: championId, deaths: 2, assists: 3 } })
  const player = (name: string, ...accountIds: string[]): Opener => ({ ...{ id: `id ${name}`, name, accountIds }, me: name === 'Me' })
  const ours = [seat('UTILITY', 5, 'e'), seat('MIDDLE', 3, 'c'), seat('TOP', 1), seat('JUNGLE', 2, 'b'), seat('BOTTOM', 4, 'me')]
  const theirs = ROLES.map((role, i) => seat(role, 11 + i))

  it('@spec SCOUT-063.S4 opens from me, then from whoever played in my role, then from the first one of the team', () => {
    const [b, c, e, me] = [player('B', 'b'), player('C', 'x', 'c'), player('E', 'e'), player('Me', 'me')]
    expect(entryOf(ours, theirs, [e, c, me, b], 'MIDDLE')).toEqual({ id: 'row 4', championId: 4, enemyId: 14, score: { kills: 4, deaths: 2, assists: 3 }, player: null })
    // My account is entered for somebody else as well.
    expect(entryOf(ours, theirs, [player('Q', 'me'), me], null)).toMatchObject({ id: 'row 4', player: null })
    expect(entryOf(ours, theirs, [e, c, b], 'MIDDLE')).toMatchObject({ id: 'row 3', enemyId: 13, player: { id: 'id C', name: 'C' } })
    expect(entryOf(ours, theirs, [e, c, b], 'TOP')).toMatchObject({ id: 'row 2', player: { name: 'B' } })
    expect(entryOf(ours, theirs, [e, c, b], null)).toMatchObject({ player: { name: 'B' } })
    expect(entryOf(ours, theirs, [player('Z', 'z')], null)).toBeNull()
    // Two in the same role: nobody knows which one it was against.
    expect(entryOf(ours, [...theirs, seat('MIDDLE', 21)], [c], null)).toMatchObject({ id: 'row 3', enemyId: null })
    // Without a role nobody knows the opponent.
    expect(entryOf([seat(null, 9, 'e')], theirs, [e], 'TOP')).toMatchObject({ id: 'row 9', enemyId: null })
  })

  it('@spec SCOUT-063.S1 SCOUT-063.S6 SCOUT-063.S7 a line has the champions by lane, the kills, and the lead when it is known', () => {
    const line = (roles: Seat['role'][], given: Given = {}) => {
      const { us, them, ...rest } = game(given)
      const seated = (side: SideOfGame) => ({ ...side, players: side.players.map((each, i) => ({ ...each, ...{ id: `${i}`, accountId: 'a', deaths: 0, assists: 0, role: roles[i]! } })) })
      return linesOf([{ ...rest, us: seated(us), them: seated(them) }], [player('A', 'a')], null)[0]!
    }
    expect(line([...ROLES], { win: false, gold: [500, 0, -100, 0, 50], minutes: 31 })).toMatchObject({ win: false, seconds: 31 * 60, us: PICKS, kills: { us: 15, them: 10 }, lead: 450 })
    expect(line([...ROLES], { gold: null }).lead).toBeNull()
    expect(line([null, 'UTILITY', 'TOP', null, 'MIDDLE'])).toMatchObject({ us: [AHRI, THRESH, VI, AATROX, JINX], from: { championId: AHRI } })
  })
})

describe('the games of a team', () => {
  async function open(setting: Parameters<typeof createWorld>[0] = {}) {
    const world = createWorld({ withTeams: true, shipped: KITS, ...setting })
    await world.service.submitKey(KEY)
    await world.update()
    const clock = { now: world.now, wait: async () => {} }
    const teams = createTeamService({
      ...{ store: world.store, riot: world.riotClient, sync: world.sync, teamLoad: world.teamLoad, counterLoad: world.counterLoad },
      ...{ clock, changed: world.changed, reconnect: world.service.reconnectAccount },
    })
    async function save(kind: 'own' | 'enemy', players: PlayerInput[]) {
      const input: TeamInput = { ...{ id: null, kind, name: kind === 'own' ? '' : 'Owls', region: 'euw1' }, players }
      const result = await teams.saveTeam(input)
      if (!result.ok) throw new Error(result.reason)
      if (kind === 'enemy') await world.store.fixtures.add({ teamId: result.id, date: addDays(dayOf(world.now()), 3), league: 'alpine', withDraft: true, fearless: true }, 'us', world.now())
      world.teamLoad.start()
      await world.idle()
      return result.id
    }
    return { world, save, renew: teams.renewTeam }
  }
  const person = (world: World, name: string) => world.riot.player(name, 'EUW', 'euw1')
  const member = (name: string, more: Partial<PlayerInput> = {}): PlayerInput => ({ ...{ id: null, name, me: false, role: null, substitute: false, riotIds: [`${name}#EUW`] }, ...more })
  const five = (world: World, prefix: string) => ROLES.map((_, i) => person(world, `${prefix}${i + 1}`))
  const membersOf = (players: FakePlayer[]) => players.map(({ name }, i) => member(name, { role: ROLES[i]! }))
  let hour = 0
  const played = (world: World, players: FakePlayer[], more: GameOptions = {}) =>
    world.riot.play(players, { queue: TOURNAMENT, champions: PICKS, startedAt: world.now() - DAY - ++hour * HOUR, minutes: 30, ...more })

  it('@spec SCOUT-054.S2 four of its players on one side make a game of the team, with every account and the substitutes', async () => {
    const { world, save } = await open()
    const [us, sub, second] = [five(world, 'U'), person(world, 'Sub'), person(world, 'U1b')]
    const strangers = five(world, 'S')
    played(world, us)
    // A second account, and a substitute.
    played(world, [second, us[1]!, us[2]!, us[3]!, strangers[0]!])
    played(world, [us[0]!, us[1]!, us[2]!, sub, strangers[0]!], { win: false })
    // On red, with five others on blue.
    played(world, [...strangers, ...us], { win: false })
    // Only three, two accounts of one of them, half of them against the others, ranked, and Clash.
    played(world, [us[0]!, us[1]!, us[2]!, ...strangers.slice(0, 2)])
    played(world, [us[0]!, second, us[1]!, us[2]!, strangers[0]!])
    played(world, [...us.slice(0, 3), ...strangers.slice(0, 2), ...us.slice(3)])
    played(world, us, { queue: 440 })
    played(world, us, { queue: 700 })
    const id = await save('own', [member('U1', { role: 'TOP', riotIds: ['U1#EUW', 'U1b#EUW'] }), ...membersOf(us).slice(1), member('Sub', { role: 'BOTTOM', substitute: true })])
    const page = await world.tournament.getTournamentStats([OWN_TEAM])
    expect(page.teams).toMatchObject([{ id, stats: { games: 4, won: 3, sides: { blue: { games: 3, won: 2 }, red: { games: 1, won: 1 } } }, summary: null }])
    expect(page.advice).toBeNull()
    await world.close()
  })

  it('@spec SCOUT-054.S1 SCOUT-054.S5 SCOUT-054.S6 two teams in the order they are shown, out of the answers of Riot', async () => {
    const { world, save, renew } = await open()
    const [us, them] = [five(world, 'U'), five(world, 'T')]
    const objectives = { dragon: { blue: 3, red: 1, first: 'blue' as const }, horde: { blue: 0, red: 6 }, riftHerald: { blue: 1, red: 0 }, tower: { blue: 8, red: 2, first: 'red' as const }, baron: { blue: 1, red: 0, first: 'blue' as const }, champion: { blue: 20, red: 9, first: 'blue' as const } }
    const more = ROLES.map((_, i) => ({ totalDamageDealtToChampions: 1_000 * USUAL[i]!, damageDealtToTurrets: 100 * ODD[i]!, challenges: { dragonTakedowns: 1, ...(i === 0 && { soloTurretsLategame: 2 }) } }))
    played(world, [...us, ...them], { bans: [[AHRI, -1], []], objectives, more: [...more, ...more] })
    // Passed on by somebody whose app did not know these numbers.
    played(world, us, { win: false })
    const own = await save('own', membersOf(us))
    const enemy = await save('enemy', membersOf(them))
    const page = await world.tournament.getTournamentStats([OWN_TEAM, enemy])
    expect(page.teams.map(({ id, stats: { games, won } }) => [id, games, won])).toEqual([[own, 2, 1], [enemy, 1, 0]])
    const [ours, theirs] = page.teams.map(({ stats }) => stats)
    expect(ours!.objectives).toEqual([
      { objective: 'dragon', taken: 3, all: 4 },
      { objective: 'horde', taken: 0, all: 6 },
      { objective: 'riftHerald', taken: 1, all: 1 },
      { objective: 'tower', taken: 0, all: 1 },
      { objective: 'baron', taken: 1, all: 1 },
    ])
    expect(theirs!.objectives[1]).toEqual({ objective: 'horde', taken: 6, all: 6 })
    expect(ours).toMatchObject({ bans: { of: 1, champions: [{ championId: AHRI, games: 1 }] }, against: { of: 0, champions: [] }, split: { of: 1, rows: [{ role: 'TOP', games: 1 }, {}, {}] }, carry: { of: 1 } })
    expect(page.champions.find(({ id }) => id === AHRI)).toEqual({ id: AHRI, name: 'Ahri' })

    // spec: SCOUT-061.S3, SCOUT-039.S4 — a label by hand changes what a carry is.
    const carries = async () => (await world.tournament.getTournamentStats([own])).teams[0]!.stats.carry.any
    expect(await carries()).toBe(1)
    await world.store.setLabels(JINX, [['late', 'no']], world.now())
    expect(await carries()).toBe(0)

    // One more game: the numbers follow.
    played(world, us, { startedAt: world.now() })
    await renew(own)
    await world.idle()
    expect((await world.tournament.getTournamentStats([own])).teams).toMatchObject([{ stats: { games: 3 } }])
    // A team that is gone, and one without a game.
    const none = await save('enemy', membersOf(five(world, 'N')))
    expect((await world.tournament.getTournamentStats(['gone', none])).teams).toMatchObject([{ id: none, stats: { games: 0 }, summary: null }])
    await world.close()
  })

  it('@spec SCOUT-063.S1 SCOUT-063.S4 SCOUT-063.S8 lists the games of both teams, each from its side, and mine as mine', async () => {
    const { world, save } = await open()
    const [us, them] = [five(world, 'U'), five(world, 'T')]
    await world.add('U3#EUW')
    // Against each other, and one without me.
    const ofBoth = played(world, [...us, ...them], { win: false, against: { TOP: 122, JUNGLE: 59, MIDDLE: 7, BOTTOM: 99, UTILITY: 89 } })
    const sub = person(world, 'Sub')
    played(world, [us[0]!, us[1]!, sub, us[3]!, us[4]!])
    // I play mid the most, but in this team I am entered as the support.
    const mine = member('Me', { me: true, role: 'UTILITY', riotIds: [] })
    const members = [...membersOf(us).slice(0, 2), mine, ...membersOf(us).slice(3)]
    const own = await save('own', members)
    const enemy = await save('enemy', membersOf(them))
    await world.update()
    await world.idle()
    const page = await world.tournament.getTournamentStats([own, enemy])
    const [ours, theirs] = page.teams.map(({ games }) => games)
    expect(ours).toMatchObject([
      { win: false, us: PICKS, from: { championId: AHRI, player: null } },
      { win: true, us: PICKS, from: { championId: THRESH, player: { name: 'U5' } } },
    ])
    expect(theirs).toMatchObject([{ win: true, them: PICKS, startedAt: ours![0]!.startedAt, from: { player: { name: 'T5' } } }])
    expect(theirs![0]!.us).toEqual(ours![0]!.them)
    expect(theirs![0]!.kills).toEqual({ us: ours![0]!.kills.them, them: ours![0]!.kills.us })
    // A champion that stands in no other list of the page has its name all the same.
    const { champions } = await world.tournament.getTournamentStats([own])
    expect(champions.map((each) => each.id)).toEqual(expect.arrayContaining([...PICKS, 122, 59, 7, 99, 89]))
    // What the line names is the game.
    expect(await world.service.getGame(ours![0]!.from.id)).toMatchObject({ won: 200, me: 3 })
    expect(world.riot.matchRequests()).toContain(ofBoth)
    // Without a role entered for me it is the one I play the most.
    await world.store.teams.save({ ...{ id: own, kind: 'own', name: '', region: 'euw1' }, players: members.map((each) => (each.me ? { ...each, role: null } : each)) }, world.now())
    expect((await world.tournament.getTournamentStats([enemy])).teams[0]!.games).toMatchObject([{ from: { player: { name: 'T3' } } }])
    await world.close()
  })

  it('@spec SCOUT-056.S5 SCOUT-056.S6 SCOUT-056.S7 loads the minutes of their games with a click, one request for each, and can be stopped', async () => {
    const { world, save } = await open()
    const them = five(world, 'T')
    const golds = [6_000, 5_000, 5_000, 5_000, 5_000, 5_000, 5_000, 5_000, 5_000, 5_000]
    const recent = Array.from({ length: 3 }, () => played(world, them, { golds }))
    // Riot keeps the minutes for a year, and a short game has none at 15.
    played(world, them, { golds, startedAt: world.now() - 400 * DAY })
    const id = await save('enemy', membersOf(them))
    const page = () => world.tournament.getTournamentStats([id])
    const before = await page()
    const { games, known } = before.teams[0]!.stats
    const asked = () => world.riot.courseRequests().length
    const already = asked()
    expect({ games, known, offer: before.offer, loading: before.loading, hasKey: before.hasKey }).toEqual({ games, known: 0, offer: { games: 3, ms: expect.any(Number) }, loading: null, hasKey: true })

    // Riot does not answer: it says so, and what is left can be given up.
    world.riot.fault = (_, path) => (path.endsWith('/timeline') ? { status: 500 } : undefined)
    await world.tournament.loadTournamentMinutes([id])
    await world.idle()
    expect((await page()).loading).toMatchObject({ left: 3, state: 'failed' })
    await world.tournament.stopTournamentMinutes([id])
    expect(await page()).toMatchObject({ loading: null, offer: { games: 3 } })

    world.riot.fault = undefined
    const failed = asked()
    await world.tournament.loadTournamentMinutes([id])
    await world.idle()
    expect(asked() - failed).toBe(3)
    expect(world.riot.courseRequests().slice(failed).toSorted()).toEqual(recent.toSorted())
    const after = await page()
    expect(after).toMatchObject({ offer: null, loading: null, teams: [{ stats: { known: 3, lanes: [{ lane: 'TOP', ahead: 3, gold: 1_000 }, {}, {}, {}], at15: { ahead: { games: 3 } } } }] })
    expect(already).toBe(0)
    await world.close()
  })

  it('@spec SCOUT-056.S7 without a key Riot is not asked', async () => {
    const { world, save } = await open()
    const them = five(world, 'T')
    played(world, them)
    const id = await save('enemy', membersOf(them))
    // Riot does not take the key any more.
    world.riot.fault = () => ({ status: 403 })
    await world.tournament.loadTournamentMinutes([id])
    await world.idle()
    const asked = world.riot.requests.length
    await world.tournament.loadTournamentMinutes([id])
    await world.idle()
    expect(world.riot.requests).toHaveLength(asked)
    expect(await world.tournament.getTournamentStats([id])).toMatchObject({ hasKey: false, offer: { games: 1 }, loading: { left: 1, state: 'failed' } })
    await world.close()
  })

  it('@spec SCOUT-054.S6 what is passed on to the others has these numbers as well', async () => {
    const { world } = await open()
    const objectives = { dragon: { blue: 3, red: 1, first: 'blue' as const } }
    const text = world.riot.matchText(played(world, five(world, 'U'), { bans: [[AHRI], [VI]], objectives, more: [{ challenges: { soloTurretsLategame: 2, dragonTakedowns: 1, notUsed: 5 } }] }), KEY)
    const { teams, participants } = JSON.parse(reduced(text)).info
    expect(teams[0]).toMatchObject({ teamId: 100, bans: [{ championId: AHRI }], objectives: { dragon: { kills: 3, first: true } } })
    expect(teams[1]).toMatchObject({ teamId: 200, objectives: { dragon: { kills: 1, first: false } } })
    expect(participants[0].challenges).toEqual({ soloTurretsLategame: 2, dragonTakedowns: 1 })
    await world.close()
  })

  it('@spec SCOUT-054.S4 is there at once with 100 tournament games', { timeout: 60_000 }, async () => {
    const { world, save } = await open()
    const [us, them] = [five(world, 'U'), five(world, 'T')]
    const own = await save('own', membersOf(us))
    const accounts = (await world.store.teams.list()).flatMap(({ players }) => players.map(({ accounts }) => accounts[0]!.id))
    for (let i = 0; i < 100; i++) {
      const id = played(world, [...us, ...them], { win: i % 3 > 0, startedAt: world.now() - DAY - i * HOUR })
      const text = world.riot.matchText(id, KEY)
      const match = readMatch(text)
      await world.store.saveMatch(match, text, accounts.map((accountId, i) => ({ accountId, number: i + 1 })), world.now())
    }
    const time = async () => {
      const start = performance.now()
      const { teams } = await world.tournament.getTournamentStats([own])
      expect(teams[0]!.stats.games).toBe(100)
      return performance.now() - start
    }
    const first = await time()
    const again = Math.min(await time(), await time(), await time())
    // The first one reads every stored answer, and on a busy computer it also measures the others.
    expect(first).toBeLessThan(1_000)
    expect(again).toBeLessThan(200)
    await world.close()
  })
})
