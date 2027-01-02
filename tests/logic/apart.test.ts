// The most important rule of the storage: nothing of other people reaches the own pages. spec: SCOUT-010, ADR-0006
import { allLinks } from '../../src/core/links'
import Database from 'better-sqlite3'
import { dirname, join } from 'node:path'
import { beforeEach, expect, it } from 'vitest'
import { findPlayer, QUEUES, ROLES } from '../../src/core/match'
import type { PlayerInput, TeamInput } from '../../src/core/team'
import type { Filters } from '../../src/core/types'
import { createComparison } from '../../src/main/comparison'
import { createFixtures } from '../../src/main/fixtures'
import { createPreparation } from '../../src/main/preparation'
import type { Service } from '../../src/main/service'
import { createTeamService } from '../../src/main/teamService'
import { readMatch } from '../../src/sources/riot'
import type { FakePlayer, GameOptions } from '../fakeRiot'
import { ALL_GAMES, createWorld, HOUR, KEY, MINUTE, type World } from './world'

let world: World
beforeEach(async () => {
  world = createWorld()
  await world.service.submitKey(KEY)
  return () => world.close()
})

/** Everything that changes something. Every other call of the service is read and compared below. */
type Writes =
  | 'setMark'
  | 'saveMatchupNote'
  | 'rateChampion'
  | 'setPoolStatus'
  | 'addToPool'
  | 'savePlan'
  | 'submitKey'
  | 'addAccount'
  | 'reconnectAccount'
  | 'adoptAccounts'
  | 'removeAccount'
  | 'moveAccount'
  | 'selectAccounts'
  | 'update'
  | 'loadEnemy'
  | 'wantOnPage'
  | 'loadChampion'
  | 'loadLane'
  | 'open'
  | 'loadPastRanks'
  | 'loadNormals'
  | 'stopNormals'
  | 'loadMinutes'
const writes: Record<Writes, true> = {
  ...{ setMark: true, saveMatchupNote: true, rateChampion: true, setPoolStatus: true, addToPool: true, savePlan: true, submitKey: true },
  ...{ addAccount: true, reconnectAccount: true, adoptAccounts: true, removeAccount: true, moveAccount: true, selectAccounts: true, update: true, open: true, loadEnemy: true },
  ...{ wantOnPage: true, loadChampion: true, loadLane: true },
  ...{ loadPastRanks: true, loadNormals: true, stopNormals: true, loadMinutes: true },
}

/**
 * The times of the last update move with every update, whatever is in the teams. `ms`: how long a load would take, which
 * depends on what Riot was asked just before.
 */
const TIMES = new Set(['lastAt', 'lastSuccessAt', 'lastErrorAt', 'versionAt', 'ms'])

/** What every page of the area "Solo" shows, for all sorts of choices on it. */
async function pages(): Promise<unknown> {
  const { service } = world
  const filters: Filters[] = [ALL_GAMES, { ...ALL_GAMES, period: 'season' }, { ...ALL_GAMES, queue: QUEUES[0] }]
  const champions = await service.getChampions()
  const each = <T, R>(values: readonly T[], read: (value: T) => Promise<R>) => Promise.all(values.map(read))
  const reads: Record<Exclude<keyof Service, Writes>, () => Promise<unknown>> = {
    getState: () => service.getState(),
    isFriend: () => service.isFriend(),
    getOverview: () => each(filters, (filter) => service.getOverview(filter, 100)),
    getSideBySide: () => each(filters, (filter) => service.getSideBySide(filter)),
    getChampion: () => each(champions, ({ id }) => service.getChampion(ALL_GAMES, id, 'lane', 100)),
    getGame: async () => {
      const page = await service.getOverview(ALL_GAMES, 100)
      return each(page.recent, ({ id }) => service.getGame(id))
    },
    getMinutes: async () => {
      const page = await service.getOverview(ALL_GAMES, 100)
      return each(page.recent, ({ id }) => service.getMinutes(id))
    },
    getPool: () => service.getPool(),
    getChampions: () => service.getChampions(),
    getPlayedIn: () => service.getPlayedIn(),
    getCounterPick: () => each(ROLES, (role) => service.getCounterPick(role, null, 'with')),
    getBlindPick: () => each(ROLES, (role) => service.getBlindPick(role, [])),
    getLane: () => each(ROLES, (role) => each(champions, ({ id }) => service.getLane(id, role))),
    // Without a stored page there is none to open.
    lanePageOf: () => each(champions, ({ id }) => service.lanePageOf(id).catch(() => 'none')),
    guideOf: () => each(champions, ({ id }) => service.guideOf(id, 'TOP')),
    getProfile: () => service.getProfile('nobody'),
    getSeasons: () => service.getSeasons(),
    select: () => each(filters, (filter) => service.select(filter)),
    linkAccount: async () => each((await service.getState()).accounts, async ({ id }) => allLinks(await service.linkAccount(id))),
  }
  // A new call of the service belongs into one of the two lists.
  expect(Object.keys(service).sort()).toEqual([...Object.keys(reads), ...Object.keys(writes)].sort())
  const answers: Record<string, unknown> = {}
  for (const [name, read] of Object.entries(reads)) answers[name] = await read()
  // spec: STAT-039 — a service of its own, for the same accounts.
  answers.strengths = await each(filters, (filter) => world.strengths.getStrengths(filter, null))
  // spec: POOL-014 — and so is this one.
  answers.gaps = await each(ROLES, (role) => world.gaps.getGaps(role))
  // Older games weigh less, and the clock of the test goes on, so the last digits move.
  const steady = (key: string, value: unknown) =>
    TIMES.has(key) ? undefined : typeof value === 'number' && !Number.isInteger(value) ? Number(value.toFixed(3)) : value
  return JSON.parse(JSON.stringify(answers, steady))
}

/** Every table but those of the teams. */
function tables(): Record<string, unknown[]> {
  const db = new Database(join(dirname(world.keyFile), 'planner.sqlite'), { readonly: true })
  const names = db.prepare("select name from sqlite_master where type = 'table' and name not like 'team%' and name not like 'sqlite%'").pluck().all()
  // These have no ID of their own.
  const order: Record<string, string> = {
    ...{ champion_label: 'champion_id, label', match_measure: 'match_id, number', shared_entry: 'kind, key' },
    ...{ shared_account: 'account_id', shared_part: 'riot_match_id, part', shared_seat: 'riot_match_id, account_id', shared_request: 'account_id' },
  }
  const rows = (name: string) =>
    (db.prepare(`select * from "${name}" order by ${order[name] ?? 'id'}`).all() as Record<string, unknown>[]).map((row) =>
      // Whose place in a shared match it was may be written again.
      name === 'match_player' ? { ...row, updated_at: 0 } : row,
    )
  const all = Object.fromEntries((names as string[]).map((name) => [name, rows(name)]))
  db.close()
  return all
}

const played = new Map<FakePlayer, string[]>()
function play(players: FakePlayer[], options: GameOptions = {}): string {
  const id = world.riot.play(players, { startedAt: world.now() - HOUR, minutes: 14, ...options })
  for (const each of players) played.set(each, [...(played.get(each) ?? []), id])
  return id
}

const person = (name: string, riotIds: string[], me = false): PlayerInput => ({ id: null, name, me, role: null, substitute: false, riotIds })
const enemyTeam = (players: PlayerInput[]): TeamInput => ({
  ...{ id: null, kind: 'enemy', name: 'Owls', region: 'euw1', players },
})

/** What a load of the teams writes, the newest `newest` matches of everybody that only a team follows. */
async function load(people: FakePlayer[], newest = 100): Promise<void> {
  const { store } = world
  const at = world.now()
  for (const account of await store.teams.followed()) {
    const player = people.find(({ name }) => name === account.name)!
    if (!account.own) {
      const found = { puuid: world.riot.puuid(player, KEY), nameCheckedAt: at }
      await store.changeAccount(account.id, found, at)
      await store.saveRanks(account.id, { solo: { tier: 'CHALLENGER', division: 'I', points: 900 } }, at)
      await store.saveMastery(account.id, [{ championId: 999, points: 5_000_000 }, { championId: 266, points: 9 }], at)
    }
    const known = await store.knownMatches(account.id)
    await store.addJobs(account.id, (played.get(player) ?? []).slice(-newest).filter((id) => !known.has(id)), at)
    await store.teams.accountChecked(account.id, at, null)
  }
  for (const { matchId, accountId } of await store.openMatches((await store.teams.followed()).map(({ id }) => id))) {
    // Riot does not deliver one of them.
    if (matchId === 'EUW1_1') {
      await store.countTry(matchId, [accountId], at)
      continue
    }
    const text = (await store.rawMatch(matchId)) ?? world.riot.matchText(matchId, KEY)
    const match = readMatch(text)
    const links = (await store.teams.followed()).flatMap((account) => {
      const found = findPlayer(match, account)
      return found ? [{ accountId: account.id, number: found.number }] : []
    })
    await store.saveMatch(match, text, links, at)
  }
}

async function arrange() {
  played.clear()
  const names = ['Rowan', 'Second', 'Old', 'Foe', 'Mate', 'Fill', 'More', 'Else']
  const people = names.map((name) => world.riot.player(name))
  const [rowan, second, old, foe, mate, fill, more, other] = people as [
    FakePlayer, FakePlayer, FakePlayer, FakePlayer, FakePlayer, FakePlayer, FakePlayer, FakePlayer,
  ]
  for (let i = 0; i < 6; i++) play([rowan], { startedAt: world.now() - (20 + i) * HOUR, championId: 266, win: i % 2 === 0, minutes: 30 })
  for (let i = 0; i < 3; i++) play([second], { startedAt: world.now() - (30 + i) * HOUR, championId: 103, role: 'MIDDLE' })
  play([old], { startedAt: world.now() - 40 * HOUR })
  // Somebody on the own side and somebody on the other side.
  play([rowan, mate, fill, more, other, foe], { startedAt: world.now() - 10 * HOUR, championId: 266 })
  await world.add('Rowan#EUW', 'Second#EUW', 'Old#EUW')
  // With the names of Data Dragon, as after every start of the app.
  await world.update()
  const removed = (await world.store.accounts()).find(({ name }) => name === 'Old')!.id
  await world.service.removeAccount(removed)
  await world.service.rateChampion(266, 4)
  await world.service.savePlan(103, 20, 'note')
  await world.idle()

  // Everything that could leak: a new season, champions nobody else has, and games where the own ones played.
  play([foe], { patch: '17.1', championId: 999, startedAt: world.now() - HOUR })
  play([mate], { patch: '17.1', championId: 157, role: 'JUNGLE' })
  play([foe], { championId: 266, win: true, minutes: 30, against: { TOP: 122 } })
  play([foe], { number: 1 })

  async function addTeams(): Promise<string[]> {
    const at = world.now()
    const ids = [
      await world.store.teams.save(enemyTeam([person('F', ['Foe#EUW']), person('O', ['Old#EUW']), person('R', ['Rowan#EUW'])]), at),
      await world.store.teams.save(
        { ...enemyTeam([person('Me', [], true), person('S', ['Second#EUW']), person('M', ['Mate#EUW'])]), kind: 'own', name: '' },
        at,
      ),
    ]
    await load(people)
    return ids
  }
  const removeTeams = async (ids: string[]) => {
    for (const id of ids) await world.store.teams.remove(id, world.now())
  }
  return { addTeams, removeTeams }
}

it('@spec SCOUT-009.S3 adding, loading and deleting teams leaves every other row as it was', async () => {
  const { addTeams, removeTeams } = await arrange()
  const before = tables()
  const ids = await addTeams()
  // Something was loaded at all, also in the shared match.
  expect(tables().match!.length).toBe(before.match!.length + 3)
  expect(tables().account!.length).toBe(before.account!.length + 2)
  await removeTeams(ids)
  // The removed own account was looked at for its team. Nothing else is different, but for the damage that was added up
  // per champion, which says nothing about anybody (DRAFT-016).
  const looked = ({ damage_stat: _, ...all }: Record<string, unknown[]>) => ({
    ...all,
    account: (all.account as { name: string }[]).map((row) => (row.name === 'Old' ? { ...row, checked_at: 0, updated_at: 0 } : row)),
  })
  expect(looked(tables())).toEqual(looked(before))
}, 60_000)

it('@spec STAT-034.S2 no page and no other table changes with normal, ARAM and Arena games', async () => {
  const { addTeams } = await arrange()
  await addTeams()
  const [rowan] = played.keys()
  // Everything that could leak: a new season, a higher level, champions nobody else has, and one that only a mode has.
  const others: GameOptions[] = [
    { queue: 400, patch: '17.1', championId: 157, minutes: 30, win: true, gold: 900 },
    { queue: 450, role: '', championId: 103, startedAt: world.now() - 20 * HOUR },
    { queue: 1700, role: '', championId: 238, more: [{ placement: 1 }] },
    { queue: 1820, role: '', championId: 3147 },
    { queue: 0, championId: 517 },
  ]
  rowan!.level = 900
  rowan!.icon = 4_000
  for (const options of others) play([rowan!], { startedAt: world.now() - MINUTE, ...options })
  const before = { pages: await pages(), tables: tables() }
  const stored = await world.store.damage()
  await world.service.loadNormals()
  await world.idle()
  expect(await pages()).toEqual(before.pages)
  expect(await world.store.damage()).toEqual(stored)

  const after = tables()
  expect(after.match!.length).toBe(before.tables.match!.length + others.length)
  // What is stored of the new games, and that they were asked for.
  const ids = new Set((before.tables.match as { id: string }[]).map(({ id }) => id))
  const known = ({ match, match_player, match_raw, source_state: _, ...all }: Record<string, unknown[]>) => ({
    ...all,
    match: (match as { id: string }[]).filter(({ id }) => ids.has(id)),
    ofMatches: [match_player, match_raw].map((rows) => (rows as { match_id: string }[]).filter((row) => ids.has(row.match_id))),
    account: (all.account as object[]).map((row) => ({ ...row, normals_wanted: 0, normals_end: 0, updated_at: 0 })),
  })
  expect(known(after)).toEqual(known(before.tables))
})

it('@spec SCOUT-010.S1 SCOUT-010.S2 no own page changes with teams, after an own update and after they are gone', async () => {
  const { addTeams, removeTeams } = await arrange()
  const before = await pages()
  const ids = await addTeams()
  expect(await world.store.currentSeason()).toBe(16)
  expect(await pages()).toEqual(before)
  await world.update()
  expect(await pages()).toEqual(before)
  await removeTeams(ids)
  expect(await pages()).toEqual(before)
  await world.update()
  expect(await pages()).toEqual(before)
}, 60_000)

it('@spec LOOK-003.S1 SCOUT-010.S1 no page of mine, no team and no other table changes with guests, also after they are gone', async () => {
  const { addTeams } = await arrange()
  const teamIds = await addTeams()
  const people = [...played.keys()]
  /** What the area Team shows. */
  const ofTeams = async () => {
    const teamService = createTeamService({ store: world.store, riot: world.riotClient, sync: world.sync, teamLoad: { ...world.teamLoad, start: () => {} }, clock: { now: world.now, wait: async () => {} }, changed: () => {} } as never)
    return JSON.parse(JSON.stringify(await Promise.all(teamIds.map((id) => teamService.getTeams(id))), (key, value: unknown) => (key === 'doneAt' ? undefined : value)))
  }
  const before = { pages: await pages(), teams: await ofTeams(), tables: tables(), count: await world.store.countMatches() }
  // Somebody new, a player of a team, and somebody who was in a game of mine.
  const guests: string[] = []
  for (const name of ['Fill', 'Foe', 'More']) {
    const result = await world.guests.lookUpGuest(`${name}#EUW`, 'euw1', name === 'Fill')
    if (!result.ok) throw new Error(result.reason)
    guests.push(result.id)
  }
  play([people.find(({ name }) => name === 'Fill')!], { patch: '17.1', championId: 999, startedAt: world.now() - MINUTE, minutes: 30 })
  await load(people)
  const now = { pages: await pages(), teams: await ofTeams(), count: await world.store.countMatches() }
  expect(now).toEqual({ pages: before.pages, teams: before.teams, count: before.count })
  expect(tables().match!.length).toBeGreaterThan(before.tables.match!.length)
  expect([tables().damage_stat, tables().lane_stat]).toEqual([before.tables.damage_stat, before.tables.lane_stat])
  await world.update()
  expect(await pages()).toEqual(before.pages)

  for (const id of guests) await world.guests.removeGuest(id)
  expect(await pages()).toEqual(before.pages)
  expect(await ofTeams()).toEqual(before.teams)
  // The teams were looked at once more in the meantime, which writes these times, and ranks and mastery anew.
  const looks = new Set(['checked_at', 'name_checked_at', 'mastery_at', 'side_listed_at', 'last_at', 'tries', 'updated_at'])
  const rows = ({ source_state: _, ...all }: Record<string, unknown[]>) =>
    Object.entries(all).map(([name, each]) => {
      const isAnew = name === 'mastery' || name === 'account_rank'
      return [name, each.map((row) => JSON.stringify(row, (key, value: unknown) => (looks.has(key) || (isAnew && key === 'id') ? undefined : value))).sort()]
    })
  expect(rows(tables())).toEqual(rows(before.tables))
}, 60_000)

it('@spec SCOUT-010.S3 a team player who is added in the sidebar becomes an own account with all games', async () => {
  const foe = world.riot.player('Foe')
  for (let i = 130; i > 0; i--) play([foe], { startedAt: world.now() - i * HOUR })
  const teamId = await world.store.teams.save(enemyTeam([person('F', ['Foe#EUW'])]), world.now())
  await load([foe], 100)
  const theirs = (await world.store.allAccounts())[0]!
  expect(await world.store.countMatches()).toBe(0)
  // A try that was counted for the team.
  await world.store.addJobs(theirs.id, [played.get(foe)![0]!], world.now())
  for (let i = 0; i < 3; i++) await world.store.countTry(played.get(foe)![0]!, [theirs.id], world.now())

  const [id] = await world.add('Foe#EUW')
  expect(id).toBe(theirs.id)
  expect((await world.state()).accounts).toMatchObject([{ id, name: 'Foe', selected: true }])
  expect((await world.overview()).games).toBe(130)
  // Nothing the team had was asked for again.
  expect(world.riot.matchRequests()).toHaveLength(30)
  await world.store.teams.remove(teamId, world.now())
  expect((await world.overview()).games).toBe(130)
}, 60_000)

it('@spec SCOUT-010.S4 ACC-002.S3 a removed account that a team goes on loading comes back with every game', async () => {
  const rowan = world.riot.player('Rowan')
  for (let i = 0; i < 3; i++) play([rowan], { startedAt: world.now() - (500 + i) * HOUR })
  const [id] = await world.add('Rowan#EUW')
  const teamId = await world.store.teams.save(enemyTeam([person('R', ['Rowan#EUW'])]), world.now())
  await world.service.removeAccount(id!)
  // More than a page of Riot's list since then, of which the team loads the newest 100.
  for (let i = 130; i > 0; i--) play([rowan], { startedAt: world.now() - i * HOUR })
  await load([rowan], 100)
  expect((await world.state()).accounts).toEqual([])
  expect(await world.store.games([id!])).toHaveLength(103)

  await world.add('Rowan#EUW')
  expect((await world.overview()).games).toBe(133)
  await world.service.removeAccount(id!)
  expect(await world.store.games([id!])).toHaveLength(133)
  await world.store.teams.remove(teamId, world.now())
  expect(await world.store.countMatches()).toBe(133)
}, 60_000)

it('@spec ACC-013.S2 a removed own account gets the match that a team stored before the own update', async () => {
  const rowan = world.riot.player('Rowan')
  const old = world.riot.player('Old')
  const foe = world.riot.player('Foe')
  const [, removed] = await world.add('Rowan#EUW', 'Old#EUW')
  await world.service.removeAccount(removed!)
  await world.store.teams.save(enemyTeam([person('F', ['Foe#EUW'])]), world.now())
  const shared = play([rowan, old, foe])
  await load([foe])
  expect(await world.store.countMatches()).toBe(0)
  await world.update()
  expect(world.riot.matchRequests()).not.toContain(shared)
  expect(await world.store.games([removed!])).toHaveLength(1)
}, 60_000)

it('@spec SCOUT-010.S1 the calls for accounts do not touch an account of a team', async () => {
  world.riot.player('Rowan')
  const [own] = await world.add('Rowan#EUW')
  await world.store.teams.save(enemyTeam([person('F', ['Foe#EUW'])]), world.now())
  const theirs = (await world.store.teams.followed())[0]!
  await expect(world.service.removeAccount(theirs.id)).rejects.toThrow()
  await expect(world.service.reconnectAccount(theirs.id, 'Rowan#EUW')).rejects.toThrow()
  await world.service.moveAccount(theirs.id, 0)
  await world.service.selectAccounts([own!, theirs.id])
  expect((await world.store.teams.followed())[0]).toEqual(theirs)
  expect((await world.state()).accounts.map(({ id }) => id)).toEqual([own])
})

it('@spec SCOUT-010.S1 no own page changes with any call of the area "Team"', async () => {
  const { addTeams } = await arrange()
  const before = await pages()
  await addTeams()
  const { store, sync, teamLoad } = world
  // Public numbers are about champions, not about people, and they may show on the own pages: left out here.
  const counterLoad = { start: () => {}, isRunning: () => false }
  const clock = { now: world.now, wait: async () => {} }
  const teams = createTeamService({
    ...{ store, sync, teamLoad, counterLoad, clock, riot: world.riotClient, changed: world.changed },
    reconnect: world.service.reconnectAccount,
  })
  const comparison = createComparison({ store, sync, teamLoad, counterLoad, clock, shipped: [] })
  const loaded = async () => {
    await world.idle()
    expect(await pages()).toEqual(before)
  }

  const saved = await teams.saveTeam(enemyTeam([person('F', ['Foe#EUW']), person('W', ['Wrong#EUW'])]))
  if (!saved.ok) throw new Error(saved.reason)
  await loaded()
  const [, wrong] = (await teams.getTeams()).enemies.find(({ id }) => id === saved.id)!.players
  // The corrected Riot ID is that of a removed own account.
  await teams.correctRiotId(wrong!.accounts[0]!.id, 'Else#EUW')
  await loaded()
  await teams.setPlayerRole(wrong!.id, 'TOP')
  await teams.renewTeam(saved.id)
  const { teams: choices } = await comparison.getTeamChoices()
  await comparison.getAnalysis(choices.map(({ id }) => id).slice(0, 2), [], true)
  await loaded()
  // spec: SCOUT-010 — matches, drafts and results, also with champions that the own account played.
  const matches = createFixtures({ store, teamLoad, clock, changed: world.changed })
  const match = await matches.saveFixture({ id: null, teamId: saved.id, date: '2027-01-16', league: 'alpine', withDraft: true, fearless: true })
  if (!match.ok) throw new Error(match.reason)
  await loaded()
  await matches.saveGame(match.id, { number: 1, first: 'us', result: 'won', log: [{ kind: 'pick', side: 'us', champion: 266 }], roles: { 266: 'TOP' } })
  await matches.addGame(match.id)
  await matches.setFixtureLineup(match.id, [wrong!.id])
  await matches.getFixtures()
  await comparison.getDraft(match.id, 1, true)
  // spec: DRAFT-023, DRAFT-024 — the preparation against a team and what is written about it.
  const preparation = createPreparation({ store, clock })
  await comparison.getPreparation(saved.id, [wrong!.id], true)
  await preparation.savePreparationNotes(saved.id, { text: 'Darius', answers: { ban: 'Darius' } })
  await preparation.getPreparationNotes(saved.id)
  await matches.removeGame(match.id, 2)
  await loaded()
  await matches.removeFixture(match.id)
  await loaded()
  await teams.removeTeam(saved.id)
  await loaded()
}, 60_000)
