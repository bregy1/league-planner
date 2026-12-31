// The matches of the own team: stored, moved over from the teams, and drafted. spec: MATCH, DRAFT, SCOUT-018, SCOUT-020, A-104
import Database from 'better-sqlite3'
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { beforeEach, expect, it } from 'vitest'
import type { Entry, FixtureGame, FixtureInput } from '../../src/core/fixture'
import { KITS } from '../../src/core/kits'
import type { Role } from '../../src/core/match'
import { addDays, dayOf, type PlayerInput } from '../../src/core/team'
import { copyBeforeUpdate, openStore, type Store } from '../../src/data/store'
import { createComparison } from '../../src/main/comparison'
import { createFixtures } from '../../src/main/fixtures'
import { fixtureInputs, teamInputs } from '../../src/main/inputs'
import { createTeamService } from '../../src/main/teamService'
import { readPage } from '../../src/sources/lolalytics'
import type { FakePlayer } from '../fakeRiot'
import { createWorld, DAY, HOUR, KEY, type World } from './world'

const [AATROX, AHRI, DARIUS, JINX, THRESH, ZED, LUX] = [266, 103, 122, 222, 412, 238, 99]

let world: World
beforeEach(async () => {
  world = createWorld({ withSources: true })
  await world.service.submitKey(KEY)
  await world.update()
  return () => world.close()
})

const clock = () => ({ now: world.now, wait: async () => {} })
const loader = { start: () => world.teamLoad.start() }
const matches = () => createFixtures({ store: world.store, teamLoad: loader, clock: clock(), changed: world.changed })
const drafts = () => createComparison({ store: world.store, sync: world.sync, teamLoad: world.teamLoad, counterLoad: world.counterLoad, clock: clock(), shipped: KITS })
const teams = () =>
  createTeamService({
    ...{ store: world.store, riot: world.riotClient, sync: world.sync, teamLoad: world.teamLoad, counterLoad: world.counterLoad },
    ...{ clock: clock(), changed: world.changed, reconnect: world.service.reconnectAccount },
  })

const member = (name: string, change: Partial<PlayerInput> = {}): PlayerInput => ({
  ...{ id: null, name, me: false, role: null, substitute: false, riotIds: [`${name}#EUW`] },
  ...change,
})
async function team(name: string, players: PlayerInput[] = [member(`${name}one`)], kind: 'own' | 'enemy' = 'enemy'): Promise<string> {
  const result = await teams().saveTeam({ id: null, kind, name: kind === 'own' ? '' : name, region: 'euw1', players })
  if (!result.ok) throw new Error(result.reason)
  return result.id
}
const inDays = (days: number) => addDays(dayOf(world.now()), days)
const input = (teamId: string, change: Partial<FixtureInput> = {}): FixtureInput => ({
  ...{ id: null, teamId, date: inDays(3), league: 'alpine', withDraft: true, fearless: true },
  ...change,
})
async function create(teamId: string, change: Partial<FixtureInput> = {}): Promise<string> {
  const result = await matches().saveFixture(input(teamId, change))
  if (!result.ok) throw new Error(result.reason)
  return result.id
}
const listed = async () => (await matches().getFixtures()).fixtures
const only = async () => (await listed())[0]!
const pickOf = (champion: number, side: Entry['side'] = 'us'): Entry => ({ kind: 'pick', side, champion })
const banOf = (champion: number, side: Entry['side'] = 'us'): Entry => ({ kind: 'ban', side, champion })
async function enter(id: string, number: number, change: Partial<FixtureGame>): Promise<void> {
  const game = (await listed()).find((each) => each.id === id)!.games.find((each) => each.number === number)!
  await matches().saveGame(id, { ...game, ...change })
}
const draft = async (id: string, number = 1) => (await drafts().getDraft(id, number, true))!

function person(name: string): FakePlayer {
  return world.riot.player(name, 'EUW', 'euw1', { tier: 'GOLD', rank: 'II', leaguePoints: 45 })
}
let minute = 0
function play(player: FakePlayer, role: Role, championId: number, games: number, win = (i: number) => i % 2 === 0) {
  for (let i = 0; i < games; i++) {
    world.riot.play([player], { startedAt: world.now() - HOUR - ++minute * 60_000, minutes: 14, role, championId, win: win(i) })
  }
}
async function loaded() {
  world.teamLoad.start()
  await world.idle()
  world.counterLoad.start()
  await world.idle()
}
/** An own team and an enemy with loaded games, both in the top lane. */
async function twoTeams() {
  const mate = person('Mate')
  play(mate, 'TOP', AATROX, 12)
  play(mate, 'TOP', AHRI, 12)
  const foe = person('Foe')
  play(foe, 'TOP', DARIUS, 18)
  play(foe, 'TOP', JINX, 12)
  const own = await team('', [member('Mate')], 'own')
  const enemy = await team('Owls', [member('Foe')])
  const id = await create(enemy)
  await loaded()
  return { own, enemy, id }
}

it('@spec MATCH-001.S2 creates a match with its first game, in which the draft begins', async () => {
  const owls = await team('Owls')
  const id = await create(owls, { league: 'prime', date: inDays(5) })
  expect(await only()).toEqual({
    ...{ id, team: { id: owls, name: 'Owls' }, date: inDays(5), league: 'prime', withDraft: true, fearless: true, lineup: [] },
    games: [{ number: 1, first: 'us', result: null, log: [], roles: {}, notes: {} }],
  })
  expect((await draft(id)).advice.next).toEqual({ kind: 'ban', side: 'us', number: 1 })
  expect((await teams().getTeams()).enemies[0]!.match).toEqual({ id, date: inDays(5), league: 'prime', daysLeft: 5 })
})

it('@spec MATCH-001.S3 offers no team without an enemy, and saves nothing for one that is not there', async () => {
  await team('', [member('Mate')], 'own')
  expect(await matches().getFixtures()).toMatchObject({ teams: [], fixtures: [], own: { id: expect.any(String) } })
  expect(await matches().saveFixture(input('gone'))).toEqual({ ok: false, reason: 'team' })
  const owls = await team('Owls')
  expect(await matches().saveFixture(input(owls, { date: '2027-02-30' }))).toEqual({ ok: false, reason: 'date' })
  expect(await matches().saveFixture(input(owls, { id: 'gone' }))).toEqual({ ok: false, reason: 'gone' })
  expect(await listed()).toEqual([])
})

it('@spec MATCH-002.S1 MATCH-002.S2 adds a game in which the other side picks first, and removes one that was too many', async () => {
  const id = await create(await team('Owls'))
  await matches().addGame(id)
  await matches().addGame(id)
  expect((await only()).games.map(({ number, first }) => [number, first])).toEqual([[1, 'us'], [2, 'them'], [3, 'us']])
  await enter(id, 2, { first: 'us' })
  await enter(id, 3, { result: 'won' })
  await matches().removeGame(id, 2)
  expect((await only()).games.map(({ number, first, result }) => [number, first, result])).toEqual([[1, 'us', null], [2, 'us', 'won']])
  await matches().removeGame(id, 2)
  await matches().removeGame(id, 1)
  expect((await only()).games).toHaveLength(1)
})

it('@spec MATCH-003.S1 MATCH-003.S2 keeps the result of a game, and takes it back', async () => {
  const id = await create(await team('Owls'))
  await matches().addGame(id)
  await enter(id, 1, { result: 'won' })
  expect((await only()).games.map(({ result }) => result)).toEqual(['won', null])
  await enter(id, 1, { result: null })
  expect((await only()).games[0]!.result).toBeNull()
})

it('@spec MATCH-004.S1 keeps the results of a match without a draft when the draft is added', async () => {
  const owls = await team('Owls')
  const id = await create(owls, { withDraft: false })
  await enter(id, 1, { result: 'lost' })
  await create(owls, { id, withDraft: true })
  expect(await only()).toMatchObject({ id, withDraft: true, games: [{ result: 'lost' }] })
})

it('@spec MATCH-005.S1 DRAFT-017.S1 has a draft after a restart as it was entered', async () => {
  const id = await create(await team('Owls'))
  const log = [pickOf(AATROX), pickOf(DARIUS, 'them'), pickOf(JINX, 'them'), pickOf(AHRI)]
  await enter(id, 1, { log, roles: { [AATROX]: 'TOP' }, notes: { ban: 'Zed', pair: '  ' } })
  await world.restart()
  expect((await only()).games[0]).toEqual({ number: 1, first: 'us', result: null, log, roles: { [AATROX]: 'TOP' }, notes: { ban: 'Zed' } })
})

it('refuses a draft that cannot be: a champion twice, or one that is gone from an earlier game', async () => {
  const id = await create(await team('Owls'))
  await expect(enter(id, 1, { log: [banOf(AATROX), pickOf(AATROX)] })).rejects.toThrow()
  await enter(id, 1, { log: [pickOf(AATROX)] })
  await matches().addGame(id)
  await expect(enter(id, 2, { log: [pickOf(AATROX)] })).rejects.toThrow()
  await expect(matches().saveGame('gone', { number: 1, first: 'us', result: null, log: [], roles: {}, notes: {} })).rejects.toThrow()
  expect((await only()).games[1]!.log).toEqual([])
})

it('@spec MATCH-005.S2 deletes a match with its games', async () => {
  const owls = await team('Owls')
  const id = await create(owls)
  await matches().addGame(id)
  await matches().removeFixture(id)
  expect(await listed()).toEqual([])
  expect((await teams().getTeams()).enemies[0]!.match).toBeNull()
  expect(await drafts().getDraft(id, 1, true)).toBeNull()
})

it('@spec SCOUT-042 SCOUT-044 the draft comes with what the lanes are worked out from, and with ten picks with how to win', async () => {
  const { id } = await twoTeams()
  const open = await draft(id)
  expect(open.lanes.labels.get(DARIUS)).toContain('snowball')
  expect(open.lanes.sums).toEqual(await world.store.lanes())
  expect(open.win).toBeNull()
  const picks = [...[1, 2, 3, 4, 5].map((champion) => pickOf(champion, 'us')), ...[10, 11, 12, 13, 14].map((champion) => pickOf(champion, 'them'))]
  await enter(id, 1, { log: picks })
  const full = await draft(id)
  expect(full.win?.jungle.ways).toHaveLength(3)
})

it('@spec MATCH-005.S3 keeps the matches of a deleted team with its name, picks and results, without advice', async () => {
  const { enemy, id } = await twoTeams()
  await enter(id, 1, { log: [pickOf(DARIUS, 'them')], result: 'won' })
  await teams().removeTeam(enemy)
  expect(await only()).toMatchObject({ id, team: { id: null, name: 'Owls' }, games: [{ result: 'won', log: [pickOf(DARIUS, 'them')] }] })
  const page = await draft(id)
  expect(page).toMatchObject({ comparison: null, own: { id: expect.any(String) } })
  expect(page.advice.next).not.toBeNull()
  expect(page.advice.places.us.map(({ role, player }) => [role, player])).toEqual(['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'].map((role) => [role, null]))
  expect(page.advice.places.them.filter(({ champion }) => champion?.id === DARIUS)).toHaveLength(1)
  expect(page.advice.picks.every(({ options }) => options.length === 0)).toBe(true)
  expect(await drafts().getDraft(id, 2, true)).toBeNull()
})

it('@spec MATCH-005.S3 keeps the matches of an archived team with advice', async () => {
  const { id } = await twoTeams()
  world.pass(30 * DAY)
  expect((await teams().getTeams()).archive).toHaveLength(1)
  expect(await only()).toMatchObject({ team: { name: 'Owls' } })
  expect((await draft(id)).comparison!.lanes[0]!.theirs.length).toBeGreaterThan(0)
})

it('@spec MATCH-006.S1 lists the newest date first, and offers archived teams last', async () => {
  const owls = await team('Owls')
  const old = await create(owls, { date: inDays(-40) })
  const next = await create(owls, { date: inDays(7) })
  const gone = await team('Gone')
  const middle = await create(gone, { date: inDays(-20) })
  expect((await listed()).map(({ id }) => id)).toEqual([next, middle, old])
  expect((await matches().getFixtures()).teams.map(({ name }) => name)).toEqual(['Owls', 'Gone'])
})

it('@spec MATCH-007.S1 MATCH-007.S2 counts the games with a result, and what we picked in them', async () => {
  const id = await create(await team('Owls'), { fearless: false })
  for (let i = 0; i < 5; i++) await matches().addGame(id)
  const results = ['won', 'won', 'won', 'lost', 'lost', null] as const
  for (const [i, result] of results.entries()) await enter(id, i + 1, { result, log: [pickOf(AATROX), pickOf(DARIUS, 'them')] })
  const page = await matches().getFixtures()
  expect(page.together).toEqual({ won: 3, games: 5, picked: [{ champion: { id: AATROX, name: 'Aatrox' }, games: 5, won: 3 }] })
  expect(page.champions.map(({ name }) => name)).toEqual(['Aatrox', 'Darius'])
})

it('@spec SCOUT-018.S1 SCOUT-018.S2 DRAFT-011.S1 calculates the open game without what is gone, and as before once it is taken back', async () => {
  const { id } = await twoTeams()
  const before = await draft(id)
  const top = before.comparison!.lanes[0]!
  expect(top.theirs.map(({ champion }) => champion.id)).toEqual([DARIUS, JINX])

  await enter(id, 1, { log: [banOf(DARIUS), pickOf(AATROX)] })
  const without = (await draft(id)).comparison!.lanes[0]!
  expect(without.theirs.map(({ champion, gone, share }) => [champion.id, gone, share])).toEqual([[JINX, false, 1], [DARIUS, true, 0]])
  expect(without.ours.find(({ champion }) => champion.id === AATROX)!.gone).toBe(true)

  await enter(id, 1, { log: [] })
  expect((await draft(id)).comparison!.lanes).toEqual(before.comparison!.lanes)

  // Picked in the first game: gone in the second. A ban counted for the first only.
  await enter(id, 1, { log: [banOf(DARIUS), pickOf(AATROX)] })
  await matches().addGame(id)
  const second = await draft(id, 2)
  expect(second.advice.gone.map(({ id }) => id)).toEqual([AATROX])
  expect(second.comparison!.lanes[0]!.ours.find(({ champion }) => champion.id === AATROX)!.gone).toBe(true)
  expect(second.comparison!.lanes[0]!.theirs.every(({ gone }) => !gone)).toBe(true)
})

it('@spec SCOUT-020.S3 keeps the substitute who was chosen with the match', async () => {
  play(person('Mate'), 'TOP', AATROX, 12)
  play(person('Spare'), 'TOP', AHRI, 12)
  play(person('Foe'), 'TOP', DARIUS, 12)
  await team('', [member('Mate', { role: 'TOP' }), member('Spare', { role: 'TOP' })], 'own')
  const owls = await team('Owls', [member('Foe')])
  const id = await create(owls)
  const other = await create(owls)
  await loaded()
  const spare = (await draft(id)).comparison!.lanes[0]!.choice.us[1]!
  await matches().setFixtureLineup(id, [spare.id])
  await world.restart()
  const page = await draft(id)
  expect(page.comparison!.lanes[0]!.us).toMatchObject({ name: 'Spare' })
  expect(page.advice.places.us[0]!.player).toMatchObject({ name: 'Spare' })
  expect((await draft(other)).comparison!.lanes[0]!.us).toMatchObject({ name: 'Mate' })
})

it('@spec DRAFT-016 measures the damage of a champion from the stored matches, from five games on', async () => {
  world.riot.damage.set(AATROX, [6_000, 3_000, 1_000])
  world.riot.damage.set(DARIUS, [9_000, 0, 1_000])
  const { id } = await twoTeams()
  play(person('Rare'), 'TOP', LUX, 4)
  await team('Few', [member('Rare')])
  await loaded()
  const sums = await world.store.damage()
  expect(sums.get(AATROX)!.games).toBeGreaterThanOrEqual(12)
  await enter(id, 1, { log: [pickOf(AATROX), pickOf(DARIUS)] })
  const share = (await draft(id)).advice.damage.us!
  expect(share.physical).toBeCloseTo((0.6 + 0.9) / 2)
  expect(share.magic).toBeCloseTo((0.3 + 0) / 2)
  expect(share.real).toBeCloseTo(0.1)
})

it('refuses inputs the screens must not send', () => {
  const game = { number: 1, first: 'us', result: null, log: [], roles: {}, notes: {} }
  const { getDraft, saveGame, saveFixture } = fixtureInputs
  expect(saveGame.safeParse(['id', game]).success).toBe(true)
  for (const broken of [
    { number: 0 },
    { first: 'blue' },
    { result: 'draw' },
    { log: Array(21).fill(banOf(1)) },
    { log: [{ kind: 'take', side: 'us', champion: 1 }] },
    { roles: { x: 'TOP' } },
    { roles: { 1: 'MID' } },
    { notes: { nothing: 'x' } },
    { notes: { ban: 'x'.repeat(501) } },
    { more: 1 },
  ]) {
    expect(saveGame.safeParse(['id', { ...game, ...broken }]).success).toBe(false)
  }
  const match = { id: null, teamId: 't', date: '2027-01-16', league: 'alpine', withDraft: true, fearless: true }
  expect(saveFixture.safeParse([match]).success).toBe(true)
  expect(saveFixture.safeParse([{ ...match, league: 'other' }]).success).toBe(false)
  expect(teamInputs.getAnalysis.safeParse([['own', 't'], [], false]).success).toBe(true)
  for (const wrong of [[[], [], true], [['a', 'b', 'c'], [], true], [['a'], Array(501).fill('a'), true], [['a'], []], [['a'], [], 'yes']]) {
    expect(teamInputs.getAnalysis.safeParse(wrong).success).toBe(false)
  }
  expect(getDraft.safeParse(['id', 1, false]).success).toBe(true)
  for (const wrong of [['id', 1], ['id', 101, true], ['id', 0, true], ['id', 1, 1]]) expect(getDraft.safeParse(wrong).success).toBe(false)
})

/** Writes into the data file past the app. */
function tamper(file: string, sql: string, ...values: unknown[]) {
  const db = new Database(file)
  db.prepare(sql).run(...values)
  db.close()
}

it('reads a match with broken rows without failing, and leaves out only what is broken', async () => {
  const id = await create(await team('Owls'))
  await matches().addGame(id)
  await enter(id, 2, { result: 'won', notes: { ban: 'Zed' } })
  const file = join(world.keyFile, '..', 'planner.sqlite')
  await world.close()
  tamper(file, `update fixture set lineup = 'oops', league = 'cup'`)
  tamper(file, `update fixture_game set log = '{"a":1}', roles = '[', first = 'blue' where number = 1`)
  tamper(file, `update fixture_game set log = '[{"kind":"pick","side":"us","champion":-1}]', result = 'draw' where number = 2`)
  await world.restart()
  expect(await only()).toMatchObject({
    ...{ lineup: [], league: 'alpine' },
    games: [
      { number: 1, first: 'us', log: [], roles: {} },
      { number: 2, result: null, log: [], notes: { ban: 'Zed' } },
    ],
  })
  expect(await drafts().getDraft(id, 1, true)).not.toBeNull()
})

/** The data file as the version before this one left it. */
function oldData() {
  const folder = mkdtempSync(join(tmpdir(), 'ltp-old-'))
  const old = join(folder, 'drizzle')
  cpSync('drizzle', old, { recursive: true })
  const journal = JSON.parse(readFileSync(join(old, 'meta', '_journal.json'), 'utf8')) as { entries: { tag: string }[] }
  journal.entries = journal.entries.filter(({ tag }) => tag < '0007')
  writeFileSync(join(old, 'meta', '_journal.json'), JSON.stringify(journal))
  const file = join(folder, 'planner.sqlite')
  const opened = openStore(file, old)
  if (!opened.ok) throw new Error(opened.problem)
  opened.store.close()
  return file
}
const query = <T>(file: string, sql: string) => {
  const db = new Database(file, { readonly: true })
  const rows = db.prepare(sql).all() as T[]
  db.close()
  return rows
}
function open(file: string): Store {
  const opened = openStore(file, 'drizzle')
  if (!opened.ok) throw new Error(opened.problem)
  return opened.store
}

it('@spec A-104 turns every enemy team with a match day into a match, once, and loses nothing', async () => {
  const file = oldData()
  const addTeam = `insert into team (id, updated_at, kind, name, league, match_day, kept, whole_season) values (?, ?, ?, ?, ?, ?, 0, 0)`
  tamper(file, addTeam, 'a', 1, 'enemy', 'Owls', 'other', '2027-01-16')
  tamper(file, addTeam, 'b', 2, 'enemy', 'Foxes', 'prime', '2026-12-01')
  tamper(file, addTeam, 'c', 3, 'enemy', 'Undated', 'alpine', null)
  tamper(file, addTeam, 'd', 4, 'own', '', null, null)
  tamper(file, `insert into account (id, updated_at, name, tag, region, position, selected, not_found, own) values ('acc', 1, 'Ann', 'EUW', 'euw1', 0, 0, 0, 0)`)
  tamper(file, `insert into team_player (id, updated_at, team_id, name, substitute, position, me) values ('p', 1, 'a', 'Ann', 0, 0, 0)`)
  tamper(file, `insert into team_account (id, updated_at, player_id, account_id, position) values ('l', 1, 'p', 'acc', 0)`)
  tamper(file, `insert into match (id, updated_at, riot_id, queue_id, started_at, seconds, patch, outcome) values ('m', 1, 'EUW1_1', 420, 1, 1800, '16.24', 'finished')`)
  const participants = [{ championId: AATROX, physicalDamageDealtToChampions: 3, magicDamageDealtToChampions: 1, trueDamageDealtToChampions: 0 }]
  tamper(file, `insert into match_raw (id, updated_at, match_id, body) values ('r', 1, 'm', ?)`, gzipSync(JSON.stringify({ info: { participants } })))
  tamper(file, `insert into match_player (id, updated_at, match_id, account_id, number, side, champion_id, champion_name, win, kills, deaths, assists, cs, vision) values ('mp', 1, 'm', 'acc', 1, 100, 266, 'Aatrox', 1, 1, 1, 1, 1, 1)`)
  tamper(file, `insert into matchup_stat (id, updated_at, source, champion_id, role, opponent_id, games, edge) values ('s', 1, 'lolalytics', 266, 'TOP', 122, 10, 1.5)`)

  let store = open(file)
  const made = await store.fixtures.list()
  expect(made.map(({ team, date, league, withDraft, fearless, games }) => [team, date, league, withDraft, fearless, games])).toEqual([
    [{ id: 'a', name: 'Owls' }, '2027-01-16', 'alpine', true, true, [{ number: 1, first: 'us', result: null, log: [], roles: {}, notes: {} }]],
    [{ id: 'b', name: 'Foxes' }, '2026-12-01', 'prime', true, true, [{ number: 1, first: 'us', result: null, log: [], roles: {}, notes: {} }]],
  ])
  const stored = await store.teams.list()
  expect(stored.map(({ id, createdAt, matches }) => [id, createdAt, matches.length])).toEqual([['a', 1, 1], ['b', 2, 1], ['c', 3, 0], ['d', 4, 0]])
  expect(stored[0]!.players[0]!.accounts.map(({ name }) => name)).toEqual(['Ann'])
  expect((await store.games(['acc'])).map(({ champion }) => champion.id)).toEqual([AATROX])
  expect(await store.publicValues([AATROX])).toMatchObject([{ role: 'TOP', opponentRole: 'TOP', opponentId: DARIUS, games: 10, edge: 1.5 }])
  // spec: DRAFT-016 — the matches from before are counted afterwards, in steps, and each once.
  expect((await store.damage()).size).toBe(0)
  expect(await store.countDamage(10, 2)).toBe(1)
  expect(await store.countDamage(10, 2)).toBe(0)
  expect((await store.damage()).get(AATROX)).toEqual({ games: 1, physical: 3, magic: 1, pure: 0 })
  store.close()
  // The copy from before the update is the old state.
  expect(query(copyBeforeUpdate(file), `select name from sqlite_master where name = 'fixture'`)).toEqual([])
  expect(query(copyBeforeUpdate(file), 'select id from team')).toHaveLength(4)

  store = open(file)
  expect(await store.fixtures.list()).toEqual(made)
  store.close()
})

it('@spec DRAFT-012 reads the enemies of all five roles from the page, without another request', async () => {
  const mine = person('Myself')
  play(mine, 'TOP', AATROX, 12)
  world.sources.pair('lolalytics', AATROX, 'TOP', DARIUS, 2, 700)
  world.sources.pair('lolalytics', AATROX, 'TOP', JINX, -3, 500, 'BOTTOM')
  world.sources.pair('lolalytics', AATROX, 'TOP', THRESH, 1, 400, 'UTILITY')
  world.sources.pair('lolalytics', AATROX, 'TOP', AHRI, 4, 300, 'MIDDLE')
  world.sources.pair('lolalytics', AATROX, 'TOP', ZED, 5, 200, 'JUNGLE')
  await world.add('Myself#EUW')
  expect(world.sources.asked('lolalytics')).toEqual([AATROX])
  const all = (await world.store.matchupValues([AATROX])).filter(({ source }) => source === 'lolalytics')
  const other = all.filter(({ opponentRole }) => opponentRole !== 'TOP').map(({ opponentRole, opponentId, edge }) => [opponentRole, opponentId, edge])
  expect(other.sort()).toEqual([['BOTTOM', JINX, -3], ['JUNGLE', ZED, 5], ['MIDDLE', AHRI, 4], ['UTILITY', THRESH, 1]])
  // How much is known of a patch counts the lane only, as before.
  const [load] = (await world.store.publicLoads()).filter(({ source, championId }) => source === 'lolalytics' && championId === AATROX)
  expect(load!.games).toBe(all.filter(({ opponentRole }) => opponentRole === 'TOP').reduce((sum, { games }) => sum + games, 0))
})

it('@spec CNTR-005.S1 shows the same numbers in the counter pick, whatever is stored about other roles', async () => {
  play(person('Myself'), 'TOP', AATROX, 12)
  world.sources.pair('lolalytics', AATROX, 'TOP', DARIUS, 2, 700)
  await world.add('Myself#EUW')
  const pick = async () => {
    const page = await world.service.getCounterPick('TOP', DARIUS, 'with')
    if (page.kind !== 'counter') throw new Error(page.kind)
    return page.rows
  }
  const before = await pick()
  const lane = await world.store.publicValues([AATROX])
  expect(lane.every(({ role, opponentRole }) => role === opponentRole)).toBe(true)
  const file = join(world.keyFile, '..', 'planner.sqlite')
  await world.close()
  tamper(
    file,
    `insert into matchup_stat (id, updated_at, source, champion_id, role, opponent_id, opponent_role, games, edge) values ('x', 1, 'lolalytics', ?, 'TOP', ?, 'MIDDLE', 100000, -40)`,
    AATROX,
    DARIUS,
  )
  await world.restart()
  expect((await world.store.matchupValues([AATROX])).length).toBe(lane.length + 1)
  expect((await pick()).map(({ total, parts, sources }) => ({ total, parts, sources }))).toEqual(before.map(({ total, parts, sources }) => ({ total, parts, sources })))
})

it('reads a page without the other roles, and refuses one without the lane', () => {
  const page = (enemy: Record<string, unknown[]>) => {
    const objs: unknown[] = []
    const put = (value: unknown): string => {
      const stored = Array.isArray(value)
        ? value.map(put)
        : typeof value === 'object' && value !== null
          ? Object.fromEntries(Object.entries(value).map(([name, each]) => [name, put(each)]))
          : value
      return (objs.push(stored) - 1).toString(36)
    }
    put({ header: { cid: 1, lane: 'top', patch: '16.24' }, enemy_h: ['id', 'wr', 'd1', 'd2', 'pr', 'n'], enemy, enemy_h2: [] })
    return `<script type="qwik/json">${JSON.stringify({ objs })}</script>`
  }
  const row = (id: number, games: number) => [id, 50, 1, 1, 5, games]
  expect(readPage(page({ top: [row(2, 10)] }), 1, 'top').records).toEqual([{ opponentId: 2, opponentRole: 'TOP', games: 10, edge: 1 }])
  expect(readPage(page({ top: [row(2, 10)], support: [row(3, 0)] }), 1, 'top').impossible).toEqual([{ opponentId: 3, opponentRole: 'UTILITY' }])
  expect(() => readPage(page({ middle: [row(2, 10)] }), 1, 'top')).toThrow()
})
