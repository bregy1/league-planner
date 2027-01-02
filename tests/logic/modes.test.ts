// Normals, ARAM and Arena on a page of their own. spec: MODE-001 to MODE-006
import { beforeEach, describe, expect, it } from 'vitest'
import { arenaOf, arenaSizes, evenPlace, modesOf, type ModeGame } from '../../src/core/modes'
import type { Game } from '../../src/core/stats'
import type { Filters, ModesPage } from '../../src/core/types'
import { createModes } from '../../src/main/modes'
import { arenaGame, TOURNAMENT, type FakePlayer, type GameOptions } from '../fakeRiot'
import { createWorld, DAY, HOUR, KEY, type World } from './world'

const CHAMPIONS = { Ahri: 103, Azir: 268, Galio: 3, Leona: 89, Ziggs: 115 }
type Name = keyof typeof CHAMPIONS
const of = (name: Name) => ({ id: CHAMPIONS[name], name })
const NOON = new Date(2026, 11, 20, 12).getTime()
let number = 0
const base = (champion: Name) => ({
  ...{ id: `g${++number}`, matchId: `m${number}`, accountId: 'birke', patch: '16.24', startedAt: NOON, seconds: 1_200, role: null, opponent: null },
  ...{ champion: of(champion), win: true, kills: 4, deaths: 2, assists: 6, cs: 0, vision: 0, gold: null },
})
const game = (queue: ModeGame['queue'], champion: Name = 'Ahri', more: Partial<ModeGame> = {}): ModeGame => ({ ...base(champion), queue, place: null, teams: 0, partners: [], ...more })
const arena = (place: number, champion: Name = 'Ahri', partners: Name[] = ['Leona', 'Ziggs'], more: Partial<ModeGame> = {}) => {
  const teams = partners.length === 2 ? 6 : 8
  return game('arena', champion, { place, win: place <= teams / 2, teams, partners: partners.map(of), ...more })
}
const ranked = (champion: Name = 'Ahri', more: Partial<Game> = {}): Game => ({ ...base(champion), queue: 'solo', role: 'MIDDLE', ...more })
const times = <T>(count: number, make: (i: number) => T) => Array.from({ length: count }, (_, i) => make(i))
const NONE = () => []

describe('the modes side by side', () => {
  it('@spec MODE-001.S1 MODE-001.S2 adds up the time, and takes the ranked games since the day of the oldest one', () => {
    const found = modesOf(
      [game('normal', 'Azir', { seconds: 1_800 }), game('aram', 'Ahri', { startedAt: NOON - DAY, seconds: 600, win: false }), arena(2, 'Galio', undefined, { startedAt: NOON - 2 * DAY })],
      // The same day counts from its start on, and the day before does not.
      [ranked('Ahri', { seconds: 2_400 }), ranked('Ahri', { startedAt: NOON - 2 * DAY - 11 * HOUR, seconds: 2_400, win: false }), ranked('Ahri', { startedAt: NOON - 2 * DAY - 13 * HOUR })],
      NONE,
    )!
    expect(found).toMatchObject({ since: NOON - 2 * DAY, games: 3, seconds: 3_600 })
    expect(found.ranked).toMatchObject({ games: 2, wins: 1, seconds: 4_800, lastAt: NOON, last: [{ win: true }, { win: false }] })
    expect(found.rows.normal).toMatchObject({ games: 1, wins: 1, kda: 5, seconds: 1_800, lastAt: NOON })
    expect(found.rows.aram).toMatchObject({ games: 1, wins: 0, seconds: 600 })
    const shares = [found.rows.normal, found.rows.aram, found.rows.arena, found.ranked!].map(({ share }) => Math.round(share))
    expect(shares).toEqual([21, 7, 14, 57])
  })

  it('@spec MODE-001.S2 begins for each account with its own oldest game, and leaves out an account without one', () => {
    const list = [ranked('Ahri', { startedAt: NOON - DAY }), ranked('Ahri', { accountId: 'buche', startedAt: NOON - DAY }), ranked('Ahri', { accountId: 'erle' })]
    const found = modesOf([game('aram'), game('aram', 'Ahri', { accountId: 'buche', startedAt: NOON - 3 * DAY })], list, NONE)!
    expect(found.ranked).toMatchObject({ games: 1 })
    expect(modesOf([game('aram')], [], NONE)!.ranked).toBeNull()
  })

  it('@spec MODE-001.S1 names the champions with the most games first, and of as many the first by name', () => {
    const { rows } = modesOf([game('aram', 'Ziggs'), game('aram', 'Azir', { startedAt: NOON - HOUR }), game('aram', 'Ziggs'), game('aram', 'Ahri'), game('aram', 'Azir')], [], NONE)!
    expect(rows.aram.champions.map(({ champion, games }) => `${champion.name} ${games}`)).toEqual(['Azir 2', 'Ziggs 2', 'Ahri 1'])
    expect(rows.aram.champions[0]!.lastAt).toBe(NOON - HOUR)
  })

  it('@spec MODE-001.S3 counts the upper half and the first places of Arena', () => {
    const { rows } = modesOf([arena(1), arena(3), arena(4), arena(1, 'Ahri', ['Leona']), arena(4, 'Ahri', ['Leona'])], [], NONE)!
    expect(rows.arena).toMatchObject({ games: 5, wins: 4, firsts: 2 })
    expect(rows.normal.firsts).toBe(0)
  })

  it('@spec MODE-001.S4 two own accounts in one game: its time once, its result for both', () => {
    const both = [game('aram', 'Ahri', { matchId: 'same' }), game('aram', 'Azir', { matchId: 'same', accountId: 'buche' })]
    const found = modesOf(both, [], NONE)!
    expect(found.rows.aram).toMatchObject({ games: 2, wins: 2, seconds: 1_200, share: 100 })
    expect(found.seconds).toBe(1_200)
  })

  it('@spec MODE-001.S6 a mode without a game has nothing but zeros, and modes that come and go are not there', () => {
    const found = modesOf([game('urf'), game('aram')], [], NONE)!
    expect(found.games).toBe(1)
    expect(found.rows.normal).toEqual({ games: 0, wins: 0, kda: 0, seconds: 0, share: 0, firsts: 0, last: [], lastAt: null, champions: [] })
    expect(modesOf([game('urf')], [ranked()], NONE)).toBeNull()
  })

  it('@spec MODE-001.S7 the last ten results, the newest first, with the place in Arena', () => {
    const { rows } = modesOf([...times(12, (i) => game('normal', 'Ahri', { id: `n${i}`, win: i % 2 === 0 })), arena(5, 'Ahri', undefined, { id: 'a' })], [], NONE)!
    expect(rows.normal.last).toHaveLength(10)
    expect(rows.normal.last.slice(0, 2)).toMatchObject([{ id: 'n0', win: true, place: null, champion: { name: 'Ahri' } }, { id: 'n1', win: false, place: null }])
    expect(rows.arena.last).toMatchObject([{ id: 'a', win: false, place: 5 }])
  })
})

describe('normals', () => {
  it('@spec MODE-003.S1 stands beside the ranked games with the same champion, of the whole period', () => {
    const { normals } = modesOf(
      [...times(3, () => game('normal', 'Azir', { role: 'MIDDLE', cs: 160 })), game('normal', 'Leona', { role: 'UTILITY' })],
      // Also before the first loaded normal.
      [ranked('Azir'), ranked('Azir', { win: false, startedAt: NOON - 90 * DAY }), ranked('Ahri')],
      NONE,
    )!
    expect(normals.champions).toMatchObject([
      { champion: { name: 'Azir' }, games: 3, wins: 3, cs: 8, kda: 5, role: 'MIDDLE', ranked: { games: 2, winRate: 50 } },
      { champion: { name: 'Leona' }, games: 1, role: 'UTILITY', ranked: null },
    ])
  })

  it('@spec MODE-003.S3 the share of each role is of the games with a role', () => {
    const { normals } = modesOf(
      [...times(3, () => game('normal', 'Ahri', { role: 'MIDDLE' })), game('normal', 'Leona', { role: 'UTILITY', win: false }), game('normal')],
      [ranked(), ranked('Galio', { role: 'TOP' })],
      NONE,
    )!
    expect(normals.roles).toEqual([
      { role: 'MIDDLE', games: 3, wins: 3, share: 75, ranked: 50 },
      { role: 'UTILITY', games: 1, wins: 0, share: 25, ranked: 0 },
    ])
    expect(modesOf([game('normal', 'Ahri', { role: 'MIDDLE' })], [], NONE)!.normals.roles[0]!.ranked).toBeNull()
  })

  it('@spec MODE-003.S4 names the role in which a champion was played most', () => {
    const { normals } = modesOf([game('normal', 'Galio', { role: 'TOP' }), ...times(2, () => game('normal', 'Galio', { role: 'MIDDLE' })), game('normal', 'Ahri')], [], NONE)!
    expect(normals.champions.map(({ role }) => role)).toEqual(['MIDDLE', null])
  })
})

describe('ARAM', () => {
  const LABELS: Record<number, string[]> = { [CHAMPIONS.Ziggs]: ['poke', 'mage'], [CHAMPIONS.Leona]: ['engage'] }
  const labels = (id: number) => LABELS[id] ?? []

  it('@spec MODE-004.S1 MODE-004.S2 a game counts for every label of its champion, and a label needs five games', () => {
    const games = [...times(5, (i) => game('aram', 'Ziggs', { win: i < 2 })), ...times(4, () => game('aram', 'Leona')), game('aram', 'Ahri')]
    expect(modesOf(games, [], labels)!.labels).toEqual([
      { label: 'poke', games: 5, wins: 2 },
      { label: 'mage', games: 5, wins: 2 },
    ])
  })
  it('@spec MODE-004.S2 only games in ARAM count for a label', () => {
    expect(modesOf(times(6, () => game('normal', 'Ziggs')), [], labels)!.labels).toEqual([])
  })
})

describe('Arena', () => {
  const games = (list: ModeGame[]) => modesOf(list, [], NONE)!.arena
  const two: [Name] = ['Leona']

  it('@spec MODE-005.S1 keeps teams of two and of three apart, and begins with what was played last', () => {
    const list = games([arena(2), arena(7, 'Ahri', two), arena(4), arena(1, 'Ahri', two)])
    expect(arenaSizes(list)).toEqual([
      { size: 3, teams: 6, games: 2 },
      { size: 2, teams: 8, games: 2 },
    ])
    expect(arenaOf(list, arenaSizes(list)[0]!, null).all).toMatchObject({ games: 2, place: 3, upper: 1, firsts: 0 })
    expect(arenaOf(list, arenaSizes(list)[1]!, null).all).toMatchObject({ games: 2, place: 4, upper: 1, firsts: 1 })
    expect(arenaSizes(list.toReversed())[0]!.size).toBe(2)
  })

  it('@spec MODE-005.S2 the middle of six places is 3.5 and that of eight 4.5', () => {
    expect([6, 8].map(evenPlace)).toEqual([3.5, 4.5])
  })

  it('@spec MODE-005.S3 a chosen champion counts for the places and the partners, and the champions stay', () => {
    const list = games([arena(1, 'Ahri', ['Leona', 'Ziggs']), arena(6, 'Azir', ['Leona', 'Galio']), arena(3, 'Ahri', ['Galio', 'Ziggs'])])
    const [size] = arenaSizes(list)
    const all = arenaOf(list, size!, null)
    expect(all.places.map(({ games }) => games)).toEqual([1, 0, 1, 0, 0, 1])
    const chosen = arenaOf(list, size!, CHAMPIONS.Ahri)
    expect(chosen).toMatchObject({ games: 2, upper: 2, all: all.all, champions: all.champions })
    expect(chosen.places.map(({ games }) => games)).toEqual([1, 0, 1, 0, 0, 0])
    expect(chosen.partners.map(({ champion, games }) => `${champion.name} ${games}`)).toEqual(['Ziggs 2', 'Galio 1', 'Leona 1'])
  })

  it('@spec MODE-005.S4 both partners of a team of three count, each with the place', () => {
    const list = games([arena(2), arena(5, 'Azir', ['Leona', 'Galio'])])
    const { partners, champions } = arenaOf(list, arenaSizes(list)[0]!, null)
    expect(partners.map(({ champion, games, place, upper }) => [champion.name, games, place, upper])).toEqual([
      ['Leona', 2, 3.5, 1],
      ['Galio', 1, 5, 0],
      ['Ziggs', 1, 2, 1],
    ])
    expect(champions.map(({ champion, games }) => [champion.name, games])).toEqual([['Ahri', 1], ['Azir', 1]])
  })
})

describe('with the stored games', () => {
  let world: World
  let player: FakePlayer
  beforeEach(async () => {
    world = createWorld()
    await world.service.submitKey(KEY)
    player = world.riot.player('Rowan')
    return () => world.close()
  })
  const page = (period: Filters['period'] = 'all'): Promise<ModesPage> =>
    createModes({ store: world.store, clock: { now: world.now, wait: async () => {} }, loading: world.normalLoad.state, shipped: [] }).getModes(period)
  const play = (options: GameOptions, hoursAgo = 1) => world.riot.play([player], { startedAt: world.now() - hoursAgo * HOUR, minutes: 14, ...options })
  async function load() {
    await world.service.loadNormals()
    await world.idle()
  }

  it('@spec MODE-006.S1 says why there is nothing, and what the loading offers', async () => {
    expect(await page()).toEqual({ accounts: 0, modes: null, reason: 'noAccount', normals: null, names: {} })
    play({ queue: 450, role: '' }, 24 * 40)
    await world.add('Rowan#EUW')
    expect(await page()).toMatchObject({ accounts: 1, modes: null, reason: 'nothing', normals: { state: 'offer', next: { games: 100 } } })
    await load()
    expect(await page()).toMatchObject({ reason: null, modes: { games: 1 }, normals: { state: 'done', next: null } })
    expect(await page('days30')).toMatchObject({ reason: 'filtered', modes: null })
    const [account] = await world.store.accounts()
    await world.store.changeAccount(account!.id, { selected: false }, world.now())
    expect(await page()).toMatchObject({ accounts: 0, reason: 'noneTicked', normals: null })
  })

  it('@spec MODE-001.S5 MODE-002.S1 leaves out remakes, and tournament games are not ranked', async () => {
    play({ queue: 450, role: '' }, 5)
    play({ queue: 450, role: '', remake: true }, 4)
    play({ queue: 420 }, 3)
    play({ queue: TOURNAMENT }, 2)
    await world.add('Rowan#EUW')
    const before = await world.overview(200)
    await load()
    const { modes } = await page()
    expect(modes!.rows.aram.games).toBe(1)
    expect(modes!.ranked!.games).toBe(1)
    expect(await world.overview(200)).toEqual(before)
  })

  it('@spec MODE-005.S1 MODE-005.S4 MODE-005.S5 finds the partners and the size of an Arena game by the places', async () => {
    play({ ...arenaGame(2), champions: [103, 89, 115] }, 3)
    play({ ...arenaGame(7, 2), champions: [103, 3] }, 2)
    await world.add('Rowan#EUW')
    await load()
    const { arena } = (await page()).modes!
    expect(arena.map(({ place, size, teams, win, partners }) => ({ place, size, teams, win, partners: partners.map(({ id }) => id) }))).toEqual([
      { place: 7, size: 2, teams: 8, win: false, partners: [3] },
      { place: 2, size: 3, teams: 6, win: true, partners: [89, 115] },
    ])
    expect(JSON.stringify(arena)).not.toContain('Stranger')
  })
})
