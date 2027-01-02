// What is entered by hand, in two or three apps with one shared database. spec: TEAM-007
import { readFileSync } from 'node:fs'
import { dirname, join as inFolder } from 'node:path'
import Database from 'better-sqlite3'
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
import type { EntryKind } from '../../src/core/entry'
import type { FixtureGame } from '../../src/core/fixture'
import { NOTES_LENGTH } from '../../src/core/preparation'
import { teamProblem, type PlayerInput, type TeamInput } from '../../src/core/team'
import { TEAM_CHECKS } from '../../src/core/teamCheck'
import { SharedError } from '../../src/data/shared/sql'
import { type FakeAlpineMatch } from '../leaguePages'
import { createNeon, OWNER_LOGIN, type Neon } from '../sharedNeon'
import { createWorld, DAY, HOUR, LEFTOVER, MINUTE, type World } from './world'

const [AATROX, AHRI, DARIUS, LUX] = [266, 103, 122, 99]

let neon: Neon
/** The app of the owner, whose player is called Lin, and those of two friends. */
let boss: World
let friend: World
let third: World
beforeAll(async () => {
  neon = await createNeon()
})
afterAll(() => neon.close())
beforeEach(async () => {
  await neon.reset()
  boss = createWorld()
  friend = createWorld()
  third = createWorld()
  for (const world of [boss, friend, third]) world.connect = neon.connect
  return async () => {
    await Promise.all([boss.close(), friend.close(), third.close()])
  }
})

const riotId = (name: string) => `${name}#EUW`
const member = (name: string, change: Partial<PlayerInput> = {}): PlayerInput => ({ id: null, name, me: false, role: null, substitute: false, riotIds: [riotId(name)], ...change })
const enter = (world: World, kind: TeamInput['kind'], name: string, players: PlayerInput[], id: string | null = null) =>
  world.store.teams.save({ id, kind, name, region: 'euw1', players }, world.now())

const teams = async (world: World) => (await world.store.teams.list()).sort((a, b) => a.name.localeCompare(b.name))
const teamCalled = async (world: World, name: string) => (await teams(world)).find((each) => each.name === name)
const ownTeam = async (world: World) => (await teams(world)).find(({ kind }) => kind === 'own')
/** As it would stand in the form. */
async function inputOf(world: World, name: string): Promise<PlayerInput[]> {
  const { players } = (await teamCalled(world, name))!
  return players.map(({ id, name, me, role, substitute, accounts }) => ({ id, name, me, role, substitute, riotIds: accounts.map((each) => `${each.name}#${each.tag}`) }))
}
/** "Ada: Ada#EUW, AdaTwo#EUW" */
const lineOf = (players: { name: string; accounts: { name: string; tag: string }[] }[]) =>
  players.map(({ name, accounts }) => `${name}: ${accounts.map((each) => `${each.name}#${each.tag}`).join(', ')}`)
const ownAccounts = async (world: World) => (await world.state()).accounts.map(({ name }) => name)
const matches = (world: World) => world.store.fixtures.list()
const entry = (world: World, kind: 'team' | 'match', id: string) => world.store.entries.news(kind, id, world.now())
const rows = (kind: EntryKind) =>
  neon.owner(`select key, value, version, deleted_at is not null as deleted from ltp.entry where kind = '${kind}' order by key`) as Promise<{ key: string; value: Record<string, unknown>; version: number; deleted: boolean }[]>
const versions = () => neon.owner('select kind, key, version from ltp.entry order by kind, key')

/** The time goes on in every app alike. */
function pass(ms: number): void {
  for (const world of [boss, friend, third]) world.pass(ms)
}
async function exchange(...worlds: World[]): Promise<void> {
  for (const world of worlds) {
    await world.exchange.run()
    expect(world.sharing.sharing()).toMatchObject({ problem: null })
  }
}

/** What is there was entered long ago: the clock of the database does not go on with `pass`. */
async function age(): Promise<void> {
  await neon.owner('alter table ltp.entry disable trigger user')
  await neon.owner("update ltp.entry set made_at = made_at - interval '1 day'")
  await neon.owner('alter table ltp.entry enable trigger user')
}

/** A code for a player of the own team of the owner, or for somebody who is in no team. */
async function join(world: World, who: string, guest = false): Promise<string> {
  const opened = await boss.sharing.openOwner(OWNER_LOGIN)
  if (opened.ok && opened.page.tables === 'none') await boss.sharing.setUpTables()
  const player = (await ownTeam(boss))?.players.find(({ name }) => name === who)
  const made = await boss.sharing.makeCodeFor(guest ? { name: who } : { player: player!.id })
  await boss.sharing.closeOwner()
  if (!made.ok) throw new Error(made.reason)
  expect(await world.sharing.enterCode(made.code)).toEqual({ ok: true, name: who })
  return made.code
}

/** The own team of the owner with Ada and Nova, in all three apps. Returns the code of Ada. */
async function together(): Promise<string> {
  await boss.store.addAccount({ name: 'Lin', tag: 'EUW', region: 'euw1', puuid: null }, boss.now())
  await enter(boss, 'own', 'Alpenfalken', [member('Lin', { me: true, riotIds: [], captain: true }), member('Ada', { riotIds: [riotId('Ada'), riotId('AdaTwo')] }), member('Nova')])
  await join(boss, 'Lin')
  await exchange(boss)
  const code = await join(friend, 'Ada')
  await join(third, 'Nova')
  await exchange(friend, third)
  return code
}
async function enterLawine(world: World) {
  const id = await enter(world, 'enemy', 'Lawine', [member('Foe', { role: 'TOP' }), member('Fog'), member('Fox', { substitute: true })])
  const match = await world.store.fixtures.add({ teamId: id, date: '2027-01-16', league: 'alpine', withDraft: true, fearless: true }, 'us', world.now())
  return { id, match }
}
const game = (change: Partial<FixtureGame> = {}): FixtureGame => ({ number: 1, first: 'us', result: null, log: [], roles: {}, ...change })

it('@spec TEAM-007.S6 TEAM-007.S8 in an empty app the own team stands under "Teams" after the first exchange, and "me" is the player of the code', async () => {
  await together()
  const own = (await ownTeam(boss))!
  for (const [world, me] of [[friend, 'Ada'], [third, 'Nova']] as const) {
    const team = (await ownTeam(world))!
    expect(team).toMatchObject({ id: own.id, name: 'Alpenfalken', kind: 'own', createdAt: own.createdAt })
    expect(team.players.map(({ id }) => id)).toEqual(own.players.map(({ id }) => id))
    expect(team.players.filter((each) => each.me).map(({ name }) => name)).toEqual([me])
    expect(team.players.filter(({ captain }) => captain).map(({ name }) => name)).toEqual(['Lin'])
    expect(await teams(world)).toHaveLength(1)
  }
  // "Me" stands for the accounts of the sidebar, and everybody else has those of their own app.
  expect(lineOf((await ownTeam(friend))!.players)).toEqual(['Lin: Lin#EUW', 'Ada: ', 'Nova: Nova#EUW'])
  expect(await ownAccounts(friend)).toEqual(['Ada', 'AdaTwo'])
  expect(lineOf((await ownTeam(third))!.players)).toEqual(['Lin: Lin#EUW', 'Ada: Ada#EUW, AdaTwo#EUW', 'Nova: '])
  expect(await ownAccounts(third)).toEqual(['Nova'])
  // "Me" itself never travels.
  expect(JSON.stringify(await rows('player'))).not.toContain('"me"')
})

it('@spec TEAM-007.S7 a team and a match from one app stand in the others with the next exchange, and then nothing more is sent', async () => {
  await together()
  const { id, match } = await enterLawine(friend)
  await friend.store.fixtures.saveGame(match, game({ result: 'won', log: [{ kind: 'ban', side: 'us', champion: LUX }, { kind: 'pick', side: 'us', champion: AHRI }], roles: { [AHRI]: 'MIDDLE' }, blind: 'TOP' }), friend.now())
  await friend.store.fixtures.addGame(match, 'them', friend.now())
  await exchange(friend, boss, third)

  for (const world of [boss, third]) {
    expect(await teamCalled(world, 'Lawine')).toMatchObject({ id, kind: 'enemy', matches: [{ id: match, date: '2027-01-16', league: 'alpine' }] })
    expect(lineOf((await teamCalled(world, 'Lawine'))!.players)).toEqual(['Foe: Foe#EUW', 'Fog: Fog#EUW', 'Fox: Fox#EUW'])
    expect((await teamCalled(world, 'Lawine'))!.players).toMatchObject([{ role: 'TOP', substitute: false }, { role: null }, { substitute: true }])
    expect(await matches(world)).toEqual(await matches(friend))
  }

  const before = await versions()
  const sent = neon.asked.length
  await exchange(boss, friend, third, boss)
  expect(await versions()).toEqual(before)
  expect(neon.asked.slice(sent).filter(({ text }) => text.includes('insert into ltp.entry'))).toEqual([])
})

it('@spec TEAM-007.S1 two people who change two players of a team both keep their change', async () => {
  await together()
  const { id } = await enterLawine(boss)
  await exchange(boss, friend)
  const [foe, fog, fox] = await inputOf(boss, 'Lawine')
  await enter(boss, 'enemy', 'Lawine', [{ ...foe!, role: 'JUNGLE' }, fog!, fox!], id)
  pass(MINUTE)
  await enter(friend, 'enemy', 'Lawine', [foe!, { ...fog!, riotIds: [riotId('Fog'), riotId('FogTwo')] }, fox!, member('Fir')], id)
  await exchange(boss, friend, boss)
  for (const world of [boss, friend]) {
    const team = (await teamCalled(world, 'Lawine'))!
    expect(lineOf(team.players)).toEqual(['Foe: Foe#EUW', 'Fog: Fog#EUW, FogTwo#EUW', 'Fox: Fox#EUW', 'Fir: Fir#EUW'])
    expect(team.players[0]!.role).toBe('JUNGLE')
    expect(entry(world, 'team', id)?.overtakenBy).toBeNull()
  }

  // One who leaves changes nobody else.
  const before = new Map((await rows('player')).map(({ key, version }) => [key, version]))
  await enter(friend, 'enemy', 'Lawine', (await inputOf(friend, 'Lawine')).slice(1), id)
  await exchange(friend, boss)
  expect(lineOf((await teamCalled(boss, 'Lawine'))!.players).map((line) => line.split(':')[0])).toEqual(['Fog', 'Fox', 'Fir'])
  expect((await rows('player')).filter(({ key, version }) => before.get(key) !== version)).toMatchObject([{ key: foe!.id, deleted: true }])
})

it('@spec TEAM-007.S1 of two changes of the same player the last one counts, the page says whose, and who was overtaken reads it once', async () => {
  await together()
  const { id } = await enterLawine(boss)
  await exchange(boss, friend)
  const [foe, ...others] = await inputOf(boss, 'Lawine')
  expect(entry(friend, 'team', id)).toMatchObject({ by: 'Lin', overtakenBy: null })
  expect(entry(boss, 'team', id)).toMatchObject({ by: null, overtakenBy: null })

  await enter(friend, 'enemy', 'Lawine', [{ ...foe!, role: 'MIDDLE' }, ...others], id)
  pass(MINUTE)
  await enter(boss, 'enemy', 'Lawine', [{ ...foe!, role: 'JUNGLE' }, ...others], id)
  const changedAt = boss.now()
  // Not given yet, and known here already.
  expect(entry(boss, 'team', id)).toMatchObject({ by: null, at: changedAt })
  pass(MINUTE)
  await exchange(boss)
  pass(MINUTE)
  await exchange(friend)

  for (const world of [boss, friend]) expect((await teamCalled(world, 'Lawine'))!.players[0]!.role).toBe('JUNGLE')
  const news = entry(friend, 'team', id)!
  expect(news).toMatchObject({ by: 'Lin', overtakenBy: 'Lin' })
  expect(news.at).toBeGreaterThanOrEqual(changedAt)
  expect(news.at).toBeLessThanOrEqual(friend.now())
  expect(entry(boss, 'team', id)?.overtakenBy).toBeNull()
  friend.store.entries.read('team', id)
  expect(entry(friend, 'team', id)).toMatchObject({ by: 'Lin', overtakenBy: null })
  // What was overtaken is not lost.
  expect(await neon.owner(`select old -> 'value' ->> 'role' as role from ltp.history where kind = 'player' and row_key = '${foe!.id}' and old ->> 'written_by' <> replaced_by`)).toContainEqual({ role: 'MIDDLE' })
})

it('@spec TEAM-007.S2 a change without connection is sent later, and does not overwrite a newer one', async () => {
  await together()
  const { id, match } = await enterLawine(boss)
  const other = await enter(boss, 'enemy', 'Murmel', [member('Mole')])
  await exchange(boss, friend)

  neon.offline = true
  const rename = async (world: World, team: string, from: string, to: string) => enter(world, 'enemy', to, await inputOf(world, from), team)
  await rename(friend, id, 'Lawine', 'Lawine Zug')
  await rename(friend, other, 'Murmel', 'Murmeltiere')
  await friend.store.fixtures.change(match, { teamId: id, date: '2027-01-17', league: 'alpine', withDraft: true, fearless: false }, friend.now())
  await friend.exchange.run()
  expect(friend.sharing.sharing()).toMatchObject({ problem: 'offline' })
  neon.offline = false
  pass(HOUR)
  await rename(boss, id, 'Lawine', 'Lawine Bern')
  await exchange(boss)
  pass(HOUR)
  await exchange(friend, boss)

  for (const world of [boss, friend]) {
    expect((await teams(world)).map(({ name }) => name)).toEqual(['Alpenfalken', 'Lawine Bern', 'Murmeltiere'])
    expect(await matches(world)).toMatchObject([{ date: '2027-01-17', fearless: false }])
  }
  expect(entry(friend, 'team', id)?.overtakenBy).toBe('Lin')
  expect(entry(friend, 'team', other)?.overtakenBy).toBeNull()
})

/** The form of a team, opened now and stored later. */
async function openForm(world: World, name: string) {
  const { id, kind } = (await teamCalled(world, name))!
  const before: TeamInput = { id, kind, name, region: 'euw1', players: await inputOf(world, name) }
  return (change: (players: PlayerInput[]) => PlayerInput[]) => world.store.teams.save({ ...before, players: change(before.players) }, world.now(), before)
}

it('@spec TEAM-007.S10 a form that stood open does not undo what came from the others meanwhile', async () => {
  await together()
  const { id } = await enterLawine(boss)
  await exchange(boss, friend)
  const save = await openForm(boss, 'Lawine')
  pass(MINUTE)
  const [foe, fog] = await inputOf(friend, 'Lawine')
  await enter(friend, 'enemy', 'Lawine Bern', [foe!, { ...fog!, riotIds: [riotId('Fog'), riotId('FogTwo')] }, member('Fir')], id)
  await exchange(friend, boss)
  await save((players) => players.map((each) => (each.name === 'Foe' ? { ...each, role: 'JUNGLE' } : each)))
  await exchange(boss, friend)
  for (const world of [boss, friend]) {
    const team = (await teamCalled(world, 'Lawine Bern'))!
    expect(lineOf(team.players)).toEqual(['Foe: Foe#EUW', 'Fog: Fog#EUW, FogTwo#EUW', 'Fir: Fir#EUW'])
    expect(team.players[0]!.role).toBe('JUNGLE')
  }
  expect(await playersThere(id)).toEqual(['Fir', 'Foe', 'Fog'])

  // The own team, whose "me" has no accounts in the form.
  const saveOwn = await openForm(boss, 'Alpenfalken')
  const own = (await ownTeam(friend))!
  await enter(friend, 'own', 'Alpenfalken', (await inputOf(friend, 'Alpenfalken')).map((each) => (each.name === 'Nova' ? { ...each, riotIds: [riotId('Nova'), riotId('NovaTwo')] } : each)), own.id)
  await exchange(friend, boss)
  await saveOwn((players) => players.map((each) => (each.name === 'Lin' ? { ...each, role: 'TOP' } : each)))
  await exchange(boss, friend)
  expect(lineOf((await ownTeam(boss))!.players)).toEqual(['Lin: ', 'Ada: Ada#EUW, AdaTwo#EUW', 'Nova: Nova#EUW, NovaTwo#EUW'])
  expect((await ownTeam(friend))!.players[0]).toMatchObject({ name: 'Lin', role: 'TOP', me: false })
  expect((await ownTeam(boss))!.players[0]).toMatchObject({ me: true })
})
/** Who is in the team for everybody. */
async function playersThere(team: string): Promise<unknown[]> {
  return (await rows('player')).filter(({ value, deleted }) => !deleted && value.team === team).map(({ value }) => value.name).sort()
}

it('@spec TEAM-007.S10 notes that stand open keep what somebody else wrote meanwhile', async () => {
  await together()
  const { id } = await enterLawine(boss)
  await boss.store.preparation.save(id, { text: 'They ban Lux.\nFoe plays safe.', answers: {} }, boss.now())
  await exchange(boss, friend)
  const { text: seen } = await boss.store.preparation.notes(id)
  pass(MINUTE)
  await friend.store.preparation.save(id, { text: 'They always ban Lux.\nFoe plays safe.' }, friend.now(), { text: seen })
  await exchange(friend, boss)
  await boss.store.preparation.save(id, { text: 'They ban Lux.\nFoe plays very safe.' }, boss.now(), { text: seen })
  await exchange(boss, friend)
  for (const world of [boss, friend]) expect((await world.store.preparation.notes(id)).text).toBe('They always ban Lux.\nFoe plays very safe.')
})

it('@spec TEAM-007.S10 two long notes are kept whole, and what the others would not take is not stored', async () => {
  await together()
  const { id } = await enterLawine(boss)
  await exchange(boss, friend)
  const [mine, theirs] = ['m', 't'].map((letter) => letter.repeat(NOTES_LENGTH - 1))
  await friend.store.preparation.save(id, { text: theirs! }, friend.now(), { text: '' })
  await exchange(friend, boss)
  await boss.store.preparation.save(id, { text: mine! }, boss.now(), { text: '' })
  await exchange(boss, friend)
  for (const world of [boss, friend]) expect((await world.store.preparation.notes(id)).text).toBe(`${theirs}\n${mine}`)
  await expect(friend.store.preparation.save(id, { text: 'One more' }, friend.now(), { text: '' })).rejects.toThrow('Too long')
  expect((await friend.store.preparation.notes(id)).text).toHaveLength(2 * NOTES_LENGTH - 1)
})

it('@spec TEAM-007.S10 two answers to the same question stand in one line', async () => {
  await together()
  const { id } = await enterLawine(boss)
  await boss.store.preparation.save(id, { answers: { ban: 'Lux', pair: 'Lee Sin' } }, boss.now())
  await exchange(boss, friend)
  const { answers } = await boss.store.preparation.notes(id)
  await friend.store.preparation.save(id, { answers: { ban: 'Lux and Ahri' } }, friend.now(), { answers })
  await exchange(friend, boss)
  await boss.store.preparation.save(id, { answers: { ban: 'Lux or Darius ' } }, boss.now(), { answers })
  await exchange(boss, friend)
  for (const world of [boss, friend]) expect((await world.store.preparation.notes(id)).answers).toEqual({ ban: 'Lux and Ahri / Lux or Darius', pair: 'Lee Sin' })
  // Taken away on purpose, by somebody who saw it.
  const seen = await friend.store.preparation.notes(id)
  await friend.store.preparation.save(id, { answers: { ban: '' } }, friend.now(), seen)
  expect((await friend.store.preparation.notes(id)).answers).toEqual({ pair: 'Lee Sin' })
})

it('@spec TEAM-007.S10 the form of a new own team that stands open while the shared one comes takes nobody away', async () => {
  await boss.store.addAccount({ name: 'Lin', tag: 'EUW', region: 'euw1', puuid: null }, boss.now())
  await enter(boss, 'own', 'Alpenfalken', [member('Lin', { me: true, riotIds: [] }), member('Ada', { riotIds: [riotId('Ada'), riotId('AdaTwo')] })])
  await join(boss, 'Lin')
  await exchange(boss)
  await join(friend, 'Ada')
  const blank: TeamInput = { id: null, kind: 'own', name: 'Our team', region: 'euw1', players: [member('Me', { me: true, riotIds: [] })] }
  await exchange(friend)
  await friend.store.teams.save({ ...blank, players: [{ ...blank.players[0]!, role: 'TOP' }, member('Fir')] }, friend.now(), blank)
  await exchange(friend, boss)
  expect(lineOf((await ownTeam(boss))!.players).sort()).toEqual(['Ada: Ada#EUW, AdaTwo#EUW', 'Fir: Fir#EUW', 'Lin: '])
  expect((await ownTeam(boss))!.name).toBe('Alpenfalken')
  expect((await ownTeam(friend))!.players.find(({ me }) => me)).toMatchObject({ name: 'Ada', role: 'TOP' })
  expect(await ownAccounts(friend)).toEqual(['Ada', 'AdaTwo'])
})

it('@spec TEAM-007.S10 a form and notes that were opened before the team got its shared ID are stored in that team', async () => {
  await together()
  await enterLawine(boss)
  const { id: former } = await enterLawine(friend)
  const save = await openForm(friend, 'Lawine')
  await exchange(boss, friend)
  const { id } = (await teamCalled(friend, 'Lawine'))!
  expect(id).not.toBe(former)
  await save((players) => players.map((each) => (each.name === 'Foe' ? { ...each, role: 'JUNGLE' } : each)))
  await friend.store.preparation.save(former, { text: 'Bans first' }, friend.now(), { text: '' })
  await friend.store.fixtures.add({ teamId: former, date: '2027-01-20', league: 'alpine', withDraft: true, fearless: true }, 'us', friend.now())
  await exchange(friend, boss)
  for (const world of [boss, friend]) {
    expect((await teams(world)).map(({ name }) => name)).toEqual(['Alpenfalken', 'Lawine'])
    const team = (await teamCalled(world, 'Lawine'))!
    expect(lineOf(team.players)).toEqual(['Foe: Foe#EUW', 'Fog: Fog#EUW', 'Fox: Fox#EUW'])
    expect(team.players[0]!.role).toBe('JUNGLE')
    expect(team.matches.map(({ date }) => date)).toContain('2027-01-20')
    expect((await world.store.preparation.notes(id)).text).toBe('Bans first')
  }
})

it('@spec TEAM-007.S10 storing the form of a team that somebody else deleted meanwhile brings it back', async () => {
  await together()
  const { id } = await enterLawine(boss)
  await boss.store.preparation.save(id, { text: 'Bans first' }, boss.now())
  await exchange(boss, friend)
  const save = await openForm(boss, 'Lawine')
  await friend.store.teams.remove(id, friend.now())
  await exchange(friend, boss)
  expect(await teamCalled(boss, 'Lawine')).toBeUndefined()
  pass(MINUTE)
  await save((players) => players.map((each) => (each.name === 'Foe' ? { ...each, role: 'JUNGLE' } : each)))
  await exchange(boss, friend)
  for (const world of [boss, friend]) {
    const team = (await teamCalled(world, 'Lawine'))!
    expect(team).toMatchObject({ id, matches: [{ date: '2027-01-16' }] })
    expect(lineOf(team.players)).toEqual(['Foe: Foe#EUW', 'Fog: Fog#EUW', 'Fox: Fox#EUW'])
    expect(team.players[0]!.role).toBe('JUNGLE')
    expect((await world.store.preparation.notes(id)).text).toBe('Bans first')
  }
  // Without a form that stood open it is a mistake, as before.
  await boss.store.teams.remove(id, boss.now())
  await expect(enter(boss, 'enemy', 'Lawine', [member('Foe')], id)).rejects.toThrow('Unknown team')
})

it('@spec TEAM-007.S11 what the app fills in from Riot does not overtake what somebody entered by hand', async () => {
  await together()
  const { id, match } = await enterLawine(boss)
  await boss.store.fixtures.saveGame(match, game(), boss.now())
  await exchange(boss, friend)
  const [fixture] = await matches(boss)
  await age()
  pass(HOUR)
  const edited = boss.now()
  await boss.store.fixtures.saveGame(match, game({ result: 'lost' }), edited)
  pass(HOUR)
  // The friend fills in later, without having seen the edit.
  await friend.store.fixtures.finishLook({ id: match, date: fixture!.date, team: { id } } as never, ['EUW1_1'], true, (games) => games.map((each) => ({ ...each, result: 'won' as const, riotGame: 'EUW1_1' })), friend.now())
  await exchange(friend, boss, friend)
  for (const world of [boss, friend]) expect((await matches(world))[0]!.games[0]).toMatchObject({ result: 'lost' })
  // So the friend looks once more.
  expect((await friend.store.fixtures.looks()).get(match)?.at).toBeNull()
})

it('@spec TEAM-007.S4 a deletion counts from when it was made, not from when it was sent', async () => {
  await together()
  const { id, match } = await enterLawine(boss)
  const other = await enter(boss, 'enemy', 'Murmel', [member('Mole'), member('Mink')])
  await exchange(boss, friend)
  await age()
  neon.offline = true
  pass(HOUR)
  // Renamed first and deleted later: gone.
  await enter(boss, 'enemy', 'Lawine Zug', await inputOf(boss, 'Lawine'), id)
  await enter(boss, 'enemy', 'Murmel', (await inputOf(boss, 'Murmel')).map((each) => ({ ...each, role: 'TOP' as const })), other)
  pass(HOUR)
  await friend.store.teams.remove(id, friend.now())
  await enter(friend, 'enemy', 'Murmel', (await inputOf(friend, 'Murmel')).slice(0, 1), other)
  neon.offline = false
  await exchange(boss, friend, boss)
  for (const world of [boss, friend]) {
    expect((await teams(world)).map(({ name }) => name)).toEqual(['Alpenfalken', 'Murmel'])
    expect(lineOf((await teamCalled(world, 'Murmel'))!.players)).toEqual(['Mole: Mole#EUW'])
    // Its match stays, with its name.
    expect(await matches(world)).toMatchObject([{ id: match, team: { id: null, name: expect.stringMatching(/^Lawine/) } }])
  }
})

it('@spec TEAM-003.S6 an app with the accounts of somebody else asks before it takes the code of a player', async () => {
  const code = await together()
  await boss.store.addToPool(LUX, 'main', 'MIDDLE', boss.now())
  await friend.store.addToPool(AHRI, 'main', 'MIDDLE', friend.now())
  await exchange(boss, friend, third)
  const before = await versions()

  // Nova has used this app before.
  expect(await third.sharing.enterCode(code)).toEqual({ ok: false, reason: 'notYou', name: 'Ada' })
  expect(third.sharing.sharing()).toMatchObject({ name: 'Nova' })
  expect(await ownAccounts(third)).toEqual(['Nova'])
  // Without a code from before it is the accounts that say who it is.
  const fresh = createWorld()
  fresh.connect = neon.connect
  await fresh.store.addAccount({ name: 'Zoe', tag: 'EUW', region: 'euw1', puuid: null }, fresh.now())
  expect(await fresh.sharing.enterCode(code)).toMatchObject({ ok: false, reason: 'notYou' })
  expect(fresh.sharing.sharing()).toBeNull()
  expect(await versions()).toEqual(before)
  expect(await fresh.sharing.enterCode(code, true)).toEqual({ ok: true, name: 'Ada' })
  await fresh.close()
  // The same player once more is not asked.
  expect(await friend.sharing.enterCode(code)).toEqual({ ok: true, name: 'Ada' })
})

it('@spec TEAM-003.S6 the pool that came for one player does not become that of the next', async () => {
  const code = await together()
  await third.store.addToPool(LUX, 'main', 'MIDDLE', third.now())
  await third.store.addToPool(DARIUS, 'main', 'TOP', third.now())
  await friend.store.addToPool(AHRI, 'main', 'MIDDLE', friend.now())
  await exchange(third, friend)
  expect(await third.sharing.enterCode(code, true)).toEqual({ ok: true, name: 'Ada' })
  await exchange(third, friend)
  const pool = async (world: World) => (await world.store.poolEntries()).map(({ champion }) => champion.id).sort()
  expect(await pool(third)).not.toContain(DARIUS)
  expect(await pool(friend)).toContain(AHRI)
  expect(await pool(friend)).not.toContain(DARIUS)
})

it('@spec TEAM-003.S6 a code for nobody in between hides no player who used the app before', async () => {
  const code = await together()
  await third.store.addToPool(DARIUS, 'main', 'TOP', third.now())
  await exchange(third)
  await join(third, 'Coach', true)
  await exchange(third)
  expect(await third.sharing.enterCode(code)).toEqual({ ok: false, reason: 'notYou', name: 'Ada' })
  expect(await third.sharing.enterCode(code, true)).toEqual({ ok: true, name: 'Ada' })
  await exchange(third, friend)
  expect((await friend.store.poolEntries()).map(({ champion }) => champion.id)).not.toContain(DARIUS)
})

it('@spec TEAM-007.S8 a code that is entered again brings the accounts of today', async () => {
  const code = await together()
  await friend.service.removeAccount((await friend.state()).accounts.find(({ name }) => name === 'AdaTwo')!.id)
  await exchange(friend)
  const fresh = createWorld()
  fresh.connect = neon.connect
  expect(await fresh.sharing.enterCode(code)).toEqual({ ok: true, name: 'Ada' })
  await exchange(fresh, friend)
  for (const world of [fresh, friend]) expect(await ownAccounts(world)).toEqual(['Ada'])
  await fresh.close()
})

it('@spec TEAM-007.S5 when two enter the same enemy at the same time, the last change of a player counts', async () => {
  await together()
  await enter(boss, 'enemy', 'Lawine', [member('Foe', { role: 'TOP' }), member('Fog'), member('Fox')])
  pass(MINUTE)
  await enter(friend, 'enemy', 'Lawine Bern', [member('Foe', { role: 'JUNGLE', riotIds: [riotId('Foe'), riotId('FoeTwo')] }), member('Fog', { substitute: true }), member('Fox')])
  await exchange(boss, friend, boss)
  for (const world of [boss, friend]) {
    expect((await teams(world)).map(({ name }) => name)).toEqual(['Alpenfalken', 'Lawine Bern'])
    const team = (await teamCalled(world, 'Lawine Bern'))!
    expect(lineOf(team.players)).toEqual(['Foe: Foe#EUW, FoeTwo#EUW', 'Fog: Fog#EUW', 'Fox: Fox#EUW'])
    expect(team.players).toMatchObject([{ role: 'JUNGLE' }, { substitute: true }, {}])
  }
})

it('@spec TEAM-007.S4 a deleted team goes everywhere, and anybody brings it back with its players, notes and matches', async () => {
  await together()
  const { id, match } = await enterLawine(boss)
  await boss.store.preparation.save(id, { text: 'Bans first', answers: {} }, boss.now())
  await exchange(boss, friend, third)
  const before = await teamCalled(boss, 'Lawine')

  await boss.store.teams.remove(id, boss.now())
  expect(boss.store.entries.deleted('team', boss.now())).toEqual([{ id, name: 'Lawine', date: null, by: null, at: null }])
  await exchange(boss, friend)
  for (const world of [boss, friend]) {
    expect(await teamCalled(world, 'Lawine')).toBeUndefined()
    expect(await matches(world)).toMatchObject([{ id: match, team: { id: null, name: 'Lawine' } }])
    // Nobody else needs these accounts. spec: SCOUT-009
    expect((await world.store.allAccounts()).map(({ name }) => name)).not.toContain('Foe')
  }
  expect(friend.store.entries.deleted('team', friend.now())).toMatchObject([{ id, name: 'Lawine', by: 'Lin' }])
  // Only the team: its players are not deleted one by one.
  expect((await rows('player')).filter(({ deleted }) => deleted)).toEqual([])

  pass(29 * DAY)
  friend.store.entries.bringBack('team', id, friend.now())
  expect(friend.store.entries.deleted('team', friend.now())).toEqual([])
  await exchange(friend, boss, third)
  for (const world of [boss, friend, third]) {
    const team = (await teamCalled(world, 'Lawine'))!
    expect(lineOf(team.players)).toEqual(lineOf(before!.players))
    expect(team.players.map(({ id }) => id)).toEqual(before!.players.map(({ id }) => id))
    expect(team.matches).toHaveLength(1)
    expect(await world.store.preparation.notes(id)).toEqual({ text: 'Bans first', answers: {} })
    expect(world.store.entries.deleted('team', world.now())).toEqual([])
  }
  const settled = await versions()
  await exchange(boss, friend, third)
  expect(await versions()).toEqual(settled)
})

it('@spec TEAM-007.S4 a deleted match can be brought back for 30 days, and no longer', async () => {
  await together()
  const { match } = await enterLawine(friend)
  await friend.store.fixtures.saveGame(match, game({ result: 'lost', log: [{ kind: 'pick', side: 'them', champion: DARIUS }] }), friend.now())
  await exchange(friend, boss)
  const before = await matches(boss)
  await boss.store.fixtures.remove(match, boss.now())
  await exchange(boss, friend)
  expect(await matches(friend)).toEqual([])
  expect(friend.store.entries.deleted('match', friend.now())).toMatchObject([{ id: match, name: 'Lawine', date: '2027-01-16', by: 'Lin' }])
  expect(friend.store.entries.deleted('match', friend.now() + 30 * DAY + MINUTE)).toEqual([])
  friend.store.entries.bringBack('match', match, friend.now())
  await exchange(friend, boss)
  expect(await matches(boss)).toEqual(before)
  expect(await matches(friend)).toEqual(before)
})

it('@spec TEAM-007.S4 what was written about a team that somebody else deleted meanwhile comes back with it', async () => {
  await together()
  const { id } = await enterLawine(boss)
  await boss.store.preparation.save(id, { text: 'Old' }, boss.now())
  await exchange(boss, friend)
  await boss.store.teams.remove(id, boss.now())
  await exchange(boss)
  pass(MINUTE)
  await friend.store.preparation.save(id, { text: 'Written for an hour' }, friend.now())
  await exchange(friend)
  expect(await teamCalled(friend, 'Lawine')).toBeUndefined()
  boss.store.entries.bringBack('team', id, boss.now())
  await exchange(boss, friend, boss)
  for (const world of [boss, friend]) expect(await world.store.preparation.notes(id)).toEqual({ text: 'Written for an hour', answers: {} })
})

it('@spec TEAM-007.S4 a player who was taken out of a team is gone as well where its order had been changed meanwhile', async () => {
  await together()
  const { id } = await enterLawine(boss)
  await exchange(boss, friend)
  const order = async (world: World, names: string[]) => {
    const players = await inputOf(world, 'Lawine')
    await enter(world, 'enemy', 'Lawine', names.map((name) => players.find((each) => each.name === name)!), id)
  }
  await order(friend, ['Fog', 'Foe', 'Fox'])
  await order(boss, ['Fox', 'Fog'])
  await exchange(boss, friend, boss)
  for (const world of [boss, friend]) expect((await teamCalled(world, 'Lawine'))!.players.map(({ name }) => name).sort()).toEqual(['Fog', 'Fox'])
})

it('@spec TEAM-007.S4 something that somebody changed after it was deleted elsewhere without connection stays', async () => {
  await together()
  const { id } = await enterLawine(boss)
  await exchange(boss, friend)
  neon.offline = true
  await friend.store.teams.remove(id, friend.now())
  neon.offline = false
  pass(HOUR)
  await enter(boss, 'enemy', 'Lawine Zug', await inputOf(boss, 'Lawine'), id)
  await exchange(boss)
  pass(HOUR)
  await exchange(friend, boss)
  for (const world of [boss, friend]) expect(lineOf((await teamCalled(world, 'Lawine Zug'))!.players)).toHaveLength(3)
  expect(entry(friend, 'team', id)).toMatchObject({ overtakenBy: 'Lin' })
})

it('@spec TEAM-007.S3 TEAM-007.S9 everybody sees the champion pool of a player, without the note, and nobody else changes it', async () => {
  await together()
  await friend.store.addToPool(AHRI, 'main', 'MIDDLE', friend.now())
  await friend.store.setRating(AHRI, 4, friend.now())
  await friend.store.addToPool(LUX, 'playing', 'MIDDLE', friend.now())
  await friend.store.savePlan(LUX, 20, 'Only for me', friend.now())
  await boss.store.addToPool(AATROX, 'main', 'TOP', boss.now())
  await exchange(friend, boss, friend)

  const ada = (await ownTeam(boss))!.players[1]!.id
  const lin = (await ownTeam(boss))!.players[0]!.id
  expect(boss.store.entries.poolOf(ada).sort((a, b) => b.championId - a.championId)).toEqual([
    { championId: AHRI, status: 'main', role: 'MIDDLE', rating: 4, goal: null, plannedAt: null },
    { championId: LUX, status: 'playing', role: 'MIDDLE', rating: null, goal: 20, plannedAt: expect.any(Number) },
  ])
  expect(friend.store.entries.poolOf(lin)).toMatchObject([{ championId: AATROX, status: 'main' }])
  expect(JSON.stringify(await neon.owner('select value from ltp.entry'))).not.toContain('Only for me')
  // The own pool stays the own one.
  expect((await boss.store.poolEntries()).map(({ champion }) => champion.id)).toEqual([AATROX])
  expect((await friend.store.poolEntries()).find(({ champion }) => champion.id === LUX)).toMatchObject({ plan: { note: 'Only for me', goal: 20 } })
})

it('@spec TEAM-007.S9 the notes of the draft preparation are the same for all', async () => {
  await together()
  const { id } = await enterLawine(boss)
  await exchange(boss, friend)
  pass(MINUTE)
  await friend.store.preparation.save(id, { text: 'They always ban Lux', answers: {} }, friend.now())
  await exchange(friend, boss)
  expect(await boss.store.preparation.notes(id)).toEqual({ text: 'They always ban Lux', answers: {} })
  expect(entry(boss, 'team', id)).toMatchObject({ by: 'Ada' })
})

it('@spec TEAM-007.S8 an account that somebody else adds to a player becomes an own one there, and only they themself take one away', async () => {
  await together()
  const own = (await ownTeam(boss))!.id
  const [lin, ada, nova] = await inputOf(boss, 'Alpenfalken')
  await enter(boss, 'own', 'Alpenfalken', [lin!, { ...ada!, riotIds: [riotId('Ada'), riotId('AdaThree')] }, nova!], own)
  await exchange(boss, friend, boss)
  expect(await ownAccounts(friend)).toEqual(['Ada', 'AdaTwo', 'AdaThree'])
  expect(lineOf((await ownTeam(boss))!.players)[1]!.split(/[:,] /).slice(1).sort()).toEqual(['Ada#EUW', 'AdaThree#EUW', 'AdaTwo#EUW'])

  const two = (await friend.state()).accounts.find(({ name }) => name === 'AdaTwo')!
  await friend.service.removeAccount(two.id)
  await exchange(friend, boss, friend)
  expect(await ownAccounts(friend)).toEqual(['Ada', 'AdaThree'])
  expect(lineOf((await ownTeam(boss))!.players)[1]).toBe('Ada: Ada#EUW, AdaThree#EUW')
  const settled = await versions()
  await exchange(boss, friend, third, boss)
  expect(await versions()).toEqual(settled)
})

it('@spec SCOUT-003.S4 the own team needs no name, and one of up to 40 characters is fine', () => {
  const named = (kind: TeamInput['kind'], name: string): TeamInput => ({ id: null, kind, name, region: 'euw1', players: [member('Ada', { riotIds: ['Ada#EUW'] })] })
  expect([named('own', ''), named('own', ' Alpenfalken '), named('own', 'x'.repeat(41)), named('enemy', ' ')].map(teamProblem)).toEqual([null, null, { ok: false, reason: 'name' }, { ok: false, reason: 'name' }])
})

it('@spec TEAM-007.S8 the own team can be changed also where a player came with many accounts, which an enemy cannot have', () => {
  const team = (kind: TeamInput['kind'], accounts: number): TeamInput => ({ id: null, kind, name: 'Lawine', region: 'euw1', players: [member('Ada', { riotIds: Array.from({ length: accounts }, (_, n) => riotId(`Ada${n}`)) })] })
  expect([teamProblem(team('own', 12)), teamProblem(team('own', 31)), teamProblem(team('enemy', 5)), teamProblem(team('enemy', 6))]).toMatchObject([null, { reason: 'tooMany' }, null, { reason: 'tooMany' }])
})

it('@spec TEAM-007.S1 labels, own labels, rules and checks are the same for all, and the newest change counts', async () => {
  await together()
  await boss.store.setLabels(LUX, [['engage', 'no']], boss.now())
  await boss.store.saveOwnLabel({ id: 'own-poke', name: 'Poke', meaning: 'Hits from far away' }, boss.now())
  await boss.store.saveAnswerRules([{ id: 'own-rule', they: ['engage'], we: ['own-poke'], deleted: false }], boss.now())
  await boss.store.setCheck(TEAM_CHECKS[0], false, boss.now())
  await exchange(boss, friend)
  expect(await friend.store.answerRules()).toEqual([{ id: 'own-rule', they: ['engage'], we: ['own-poke'], deleted: false }])
  expect(await friend.store.checksOff()).toEqual([TEAM_CHECKS[0]])
  expect(await friend.store.labelChanges()).toEqual(await boss.store.labelChanges())
  expect(await friend.store.ownLabels()).toEqual([{ id: 'own-poke', name: 'Poke', meaning: 'Hits from far away' }])
  pass(MINUTE)
  await friend.store.setLabels(LUX, [['engage', 'yes']], friend.now())
  await friend.store.deleteOwnLabel('own-poke', friend.now())
  await friend.store.setCheck(TEAM_CHECKS[0], true, friend.now())
  await exchange(friend, boss)
  expect(await boss.store.ownLabels()).toEqual([])
  expect(await boss.store.checksOff()).toEqual([])
  expect(await boss.store.labelChanges()).toMatchObject([{ championId: LUX, label: 'engage', value: 'yes' }])
})

it('@spec TEAM-007.S1 whoever was overtaken on a label or a rule reads once by whom', async () => {
  await together()
  const rule = (we: string) => [{ id: 'own-rule', they: ['engage'], we: [we], deleted: false }]
  const on = (world: World) => [world.store.entries.overtakenOn('labels'), world.store.entries.overtakenOn('rules')]
  await friend.store.setLabels(LUX, [['engage', 'yes']], friend.now())
  await friend.store.saveAnswerRules(rule('poke'), friend.now())
  pass(MINUTE)
  await boss.store.setLabels(LUX, [['engage', 'no']], boss.now())
  await boss.store.saveAnswerRules(rule('peel'), boss.now())
  await exchange(boss, friend, boss)
  expect(await friend.store.answerRules()).toEqual(rule('peel'))
  expect([on(friend), on(boss)]).toEqual([['Lin', 'Lin'], [null, null]])
  friend.store.entries.readOn('labels')
  expect(on(friend)).toEqual([null, 'Lin'])
  friend.store.entries.readOn('rules')
  await exchange(friend)
  expect(on(friend)).toEqual([null, null])
})

it('@spec TEAM-007.S2 a match that is being filled in loses nothing, whatever arrives meanwhile', async () => {
  await together()
  const { id, match } = await enterLawine(boss)
  await exchange(boss, friend)
  const values = { teamId: id, date: '2027-01-16', league: 'alpine' as const, withDraft: true, fearless: true }
  const log: FixtureGame['log'] = []
  for (const champion of [LUX, AHRI, DARIUS, AATROX]) {
    log.push({ kind: 'ban', side: 'us', champion })
    await boss.store.fixtures.saveGame(match, game({ log: [...log] }), boss.now())
    // Somebody else gives an older change of the same match at every step.
    if (champion === AHRI) {
      await friend.store.fixtures.change(match, { ...values, league: 'prime' }, friend.now() - HOUR)
      await exchange(friend)
    }
    await exchange(boss)
    expect((await matches(boss))[0]!.games[0]!.log).toEqual(log)
    pass(MINUTE)
  }
  await exchange(friend)
  expect((await matches(friend))[0]!.games[0]!.log).toEqual(log)
})

it('@spec TEAM-007.S2 what is entered while an exchange is running is kept, and given with the next one', async () => {
  await together()
  const { match } = await enterLawine(boss)
  await exchange(boss, friend)
  const pick = (champion: number) => game({ log: [{ kind: 'pick', side: 'us', champion }] })
  await friend.store.fixtures.saveGame(match, pick(LUX), friend.now())
  pass(MINUTE)
  await boss.store.fixtures.saveGame(match, pick(AHRI), boss.now())
  await exchange(boss)
  // While the overtaken change is on its way, the next one is entered.
  pass(MINUTE)
  neon.asking = async (_login, text) => {
    if (!text.includes('insert into ltp.entry')) return
    neon.asking = undefined
    await friend.store.fixtures.saveGame(match, pick(DARIUS), friend.now())
  }
  await exchange(friend)
  expect((await matches(friend))[0]!.games[0]!.log).toMatchObject([{ champion: DARIUS }])
  await exchange(friend, boss)
  for (const world of [boss, friend]) expect((await matches(world))[0]!.games[0]!.log).toMatchObject([{ champion: DARIUS }])
})

it('@spec TEAM-007.S2 an exchange that breaks off goes on with the next one', async () => {
  await together()
  const { match } = await enterLawine(boss)
  for (const part of ['insert into ltp.entry', 'from ltp.entry e']) {
    await boss.store.fixtures.saveGame(match, game({ log: [{ kind: 'ban', side: 'us', champion: part.length }] }), boss.now())
    const [giving, taking] = part.startsWith('insert') ? [boss, friend] : [friend, boss]
    if (taking === boss) await exchange(boss)
    neon.asking = (_login, text) => {
      if (text.includes(part)) throw new SharedError(null)
    }
    await giving.exchange.run()
    expect(giving.sharing.sharing()).toMatchObject({ problem: 'offline' })
    neon.asking = undefined
    await exchange(boss, friend)
    expect(await matches(friend)).toEqual(await matches(boss))
    expect(await teams(friend)).toHaveLength(2)
  }
})

it('@spec TEAM-007.S8 a player with the same code on two PCs has the same accounts and pool on both', async () => {
  const code = await together()
  await third.sharing.enterCode(code, true)
  await exchange(friend, third)
  expect((await ownTeam(third))!.players.filter(({ me }) => me).map(({ name }) => name)).toEqual(['Ada'])
  // This PC had the code of Nova before, whose accounts stay those of Nova.
  await exchange(boss)
  expect(lineOf((await ownTeam(boss))!.players)).toEqual(['Lin: ', 'Ada: Ada#EUW, AdaTwo#EUW', 'Nova: Nova#EUW'])
  // Another order in the sidebar is nothing that the others have to know.
  await third.service.moveAccount((await third.state()).accounts.find(({ name }) => name === 'AdaTwo')!.id, 0)
  await friend.store.addToPool(LUX, 'main', 'MIDDLE', friend.now())
  await exchange(friend, third)
  const settled = await versions()
  await exchange(friend, third, friend, third)
  expect(await versions()).toEqual(settled)
  expect((await third.store.poolEntries()).map(({ champion }) => champion.id)).toEqual([LUX])

  await friend.service.removeAccount((await friend.state()).accounts.find(({ name }) => name === 'AdaTwo')!.id)
  await exchange(friend, third, friend)
  for (const world of [friend, third]) expect(await ownAccounts(world)).not.toContain('AdaTwo')
})

it('@spec TEAM-013.S4 a row that is not in the expected form is passed over', async () => {
  await together()
  const { id } = await enterLawine(boss)
  await exchange(boss)
  await neon.owner(`insert into ltp.entry (kind, key, value, version, made_at) values
    ('team', 'broken', '{"kind": "enemy", "name": 7}', 1, now()),
    ('match', 'broken', '{"games": "many"}', 1, now()),
    ('player', 'broken', '{"team": "${id}", "name": "X", "accounts": [{"region": "moon", "name": "X", "tag": "Y"}]}', 1, now())`)
  await exchange(friend)
  expect((await teams(friend)).map(({ name }) => name)).toEqual(['Alpenfalken', 'Lawine'])
  expect((await teamCalled(friend, 'Lawine'))!.players).toHaveLength(3)
  expect(await matches(friend)).toHaveLength(1)
})

it('@spec TEAM-004.S1 with a new database everything is given again', async () => {
  await together()
  await enterLawine(boss)
  await exchange(boss, friend)
  await neon.owner('delete from ltp.entry')
  await neon.owner(`update ltp.meta set database_id = gen_random_uuid()`)
  await exchange(boss)
  expect((await rows('team')).map(({ value }) => value.name).sort()).toEqual(['Alpenfalken', 'Lawine'])
  await exchange(friend)
  expect((await teams(friend)).map(({ name }) => name)).toEqual(['Alpenfalken', 'Lawine'])
  expect(friend.store.entries.deleted('team', friend.now())).toEqual([])
})

// ---- an app that joins

/** The app of Ada had its own teams before the code: nobody in them has an ID that the others know. */
async function adaBefore() {
  await friend.store.addAccount({ name: 'Ada', tag: 'EUW', region: 'euw1', puuid: null }, friend.now())
  const own = await enter(friend, 'own', 'Mine', [
    member('Zoe', { captain: true }),
    member('Me', { me: true, riotIds: [], role: 'MIDDLE' }),
    member('Linus', { riotIds: ['lin#euw', riotId('LinSmurf')] }),
    member('Nova', { riotIds: [riotId('OtherNova')] }),
  ])
  return { own, players: new Map((await ownTeam(friend))!.players.map(({ id, name }) => [name, id])) }
}

it('@spec TEAM-007.S5 TEAM-007.S6 an app that has an own team already gets the shared one, and nobody is lost', async () => {
  const { own, players } = await adaBefore()
  const foe = await enter(friend, 'enemy', 'Murmel', [member('Mole')])
  const match = await friend.store.fixtures.add({ teamId: foe, date: '2027-01-16', league: 'alpine', withDraft: true, fearless: false }, 'us', friend.now())
  await friend.store.fixtures.setLineup(match, [players.get('Linus')!, players.get('Zoe')!], friend.now())
  await friend.store.ask.keep({ id: 'analysis', ownTeamId: own, teamId: foe, createdAt: 1, gamesUs: 1, gamesThem: 1, stored: 1, asked: '[]', question: '', answer: '{}', model: null, prompt: null, updatedAt: 1 }, 5)
  await together()

  const shared = (await ownTeam(boss))!
  const mine = (await ownTeam(friend))!
  expect(shared.id).not.toBe(own)
  expect(mine).toMatchObject({ id: shared.id, name: 'Alpenfalken' })
  expect(mine.players.map(({ id, name, me, role, captain }) => ({ id, name, me, role, captain }))).toEqual(
    shared.players.map(({ id, name, role, captain }) => ({ id, name, me: name === 'Ada', role, captain })),
  )
  // Linus is Lin, however the account was typed, and all know both accounts now.
  await exchange(boss, friend, third)
  expect(lineOf((await ownTeam(third))!.players)).toEqual(['Lin: lin#euw, LinSmurf#EUW', 'Ada: Ada#EUW, AdaTwo#EUW', 'Nova: '])
  expect(await ownAccounts(boss)).toEqual(['Lin', 'LinSmurf'])

  // Those who are nobody in the shared team stand in one of their own.
  for (const world of [friend, boss]) expect(lineOf((await teamCalled(world, LEFTOVER))!.players)).toEqual(['Zoe: Zoe#EUW', 'Nova: OtherNova#EUW'])
  expect((await teamCalled(friend, LEFTOVER))!.kind).toBe('enemy')
  // Everything that named one of the old IDs names the shared one.
  const lin = shared.players[0]!.id
  for (const world of [friend, boss]) expect((await matches(world))[0]).toMatchObject({ id: match, team: { name: 'Murmel' }, lineup: [lin, players.get('Zoe')] })
  expect(await friend.store.ask.analyses(shared.id, foe)).toMatchObject([{ id: 'analysis' }])
  expect((await teams(friend)).map(({ name }) => name)).toEqual((await teams(boss)).map(({ name }) => name))
})

it('@spec TEAM-007.S5 an own team with nobody but the player of the app leaves nothing behind', async () => {
  await enter(friend, 'own', '', [member('Myself', { me: true, riotIds: [] })])
  await together()
  expect((await teams(friend)).map(({ name }) => name)).toEqual(['Alpenfalken'])
  expect((await ownTeam(friend))!.players.map(({ name, me }) => [name, me])).toEqual([['Lin', false], ['Ada', true], ['Nova', false]])
})

it('@spec TEAM-007.S5 an enemy team with three accounts in common is the same one, and any other one is given', async () => {
  const theirs = await enter(friend, 'enemy', 'Lawine (old)', [member('Fuchs', { riotIds: [riotId('FOX'), riotId('FoxTwo')] }), member('Foe'), member('Fog'), member('Fern')])
  const near = await enter(friend, 'enemy', 'Almost', [member('Foe'), member('Fog'), member('Fips')])
  const match = await friend.store.fixtures.add({ teamId: theirs, date: '2027-01-23', league: 'alpine', withDraft: true, fearless: false }, 'them', friend.now())
  await friend.store.preparation.save(theirs, { text: 'Seen in spring', answers: {} }, friend.now())
  const lawine = await enterLawine(boss)
  await together()
  await exchange(boss, friend, boss)

  for (const world of [friend, boss]) {
    expect((await teams(world)).map(({ name }) => name)).toEqual(['Almost', 'Alpenfalken', 'Lawine'])
    const team = (await teamCalled(world, 'Lawine'))!
    expect(team.id).toBe(lawine.id)
    expect(lineOf(team.players).map((line) => line.toLowerCase())).toEqual(['foe: foe#euw', 'fog: fog#euw', 'fox: fox#euw, foxtwo#euw', 'fern: fern#euw'])
    expect(team.matches.map(({ id }) => id).sort()).toEqual([lawine.match, match].sort())
    expect(await world.store.preparation.notes(lawine.id)).toEqual({ text: 'Seen in spring', answers: {} })
    expect((await teamCalled(world, 'Almost'))!.id).toBe(near)
  }
  const settled = await versions()
  await exchange(friend, boss, third, friend)
  expect(await versions()).toEqual(settled)
})

it('@spec TEAM-007.S6 an app whose code is for nobody of its own team waits with it, and gives everything else', async () => {
  await boss.store.addAccount({ name: 'Lin', tag: 'EUW', region: 'euw1', puuid: null }, boss.now())
  await enter(boss, 'own', 'Alpenfalken', [member('Lin', { me: true, riotIds: [] }), member('Ada')])
  await adaBefore()
  await enterLawine(friend)
  // The friend is there first, before the owner gave anything.
  await join(friend, 'Ada')
  await exchange(friend)
  expect((await rows('team')).map(({ value }) => value.name)).toEqual(['Lawine'])
  expect(await ownTeam(friend)).toMatchObject({ name: 'Mine' })
  await join(boss, 'Lin')
  await exchange(boss, friend)
  expect(await ownTeam(friend)).toMatchObject({ id: (await ownTeam(boss))!.id, name: 'Alpenfalken' })
  expect((await rows('team')).filter(({ value }) => value.kind === 'own')).toHaveLength(1)
})

it('@spec TEAM-007.S6 somebody who is no player gets the own team as well, and gives no pool', async () => {
  await together()
  await third.sharing.removeCode()
  const guest = createWorld()
  guest.connect = neon.connect
  await guest.store.addAccount({ name: 'Coach', tag: 'EUW', region: 'euw1', puuid: null }, guest.now())
  await enter(guest, 'own', 'Mine', [member('Myself', { me: true, riotIds: [] }), member('Ada')])
  await join(guest, 'Coach', true)
  await guest.store.addToPool(LUX, 'main', 'MIDDLE', guest.now())
  await exchange(guest)
  const team = (await ownTeam(guest))!
  expect(lineOf(team.players)).toEqual(['Lin: Lin#EUW', 'Ada: Ada#EUW, AdaTwo#EUW', 'Nova: Nova#EUW'])
  expect(team.players.some(({ me }) => me)).toBe(false)
  expect(await rows('pool')).toEqual([])
  expect(lineOf((await teamCalled(guest, LEFTOVER))!.players)).toEqual(['Myself: Coach#EUW'])
  expect(await ownAccounts(guest)).toEqual(['Coach'])
  await guest.close()
})

it('@spec TEAM-007.S5 of a label that two apps had before, the newest change counts', async () => {
  await boss.store.setLabels(LUX, [['engage', 'no']], boss.now())
  await boss.store.setLabels(AHRI, [['engage', 'no']], boss.now() + HOUR)
  pass(2 * HOUR)
  await friend.store.setLabels(LUX, [['engage', 'yes']], friend.now() - HOUR / 2)
  await friend.store.setLabels(AHRI, [['engage', 'yes']], friend.now() - 3 * HOUR)
  await together()
  await exchange(boss, friend)
  for (const world of [boss, friend]) {
    const changes = new Map((await world.store.labelChanges()).map(({ championId, value }) => [championId, value]))
    expect(Object.fromEntries(changes)).toEqual({ [LUX]: 'yes', [AHRI]: 'no' })
  }
})

it('@spec TEAM-007.S1 players that one puts in between stand there for the others too, also after these took some away', async () => {
  await enter(boss, 'enemy', 'Lawine', ['Foe', 'Fog', 'Fox', 'Fern', 'Fips'].map((name) => member(name)))
  await together()
  await exchange(boss, friend)
  const of = async (world: World) => (await teamCalled(world, 'Lawine'))!
  await enter(friend, 'enemy', 'Lawine', (await inputOf(friend, 'Lawine')).filter(({ name }) => name !== 'Fog' && name !== 'Fox'), (await of(friend)).id)
  pass(MINUTE)
  await exchange(friend, boss)
  const [first, ...rest] = await inputOf(boss, 'Lawine')
  await enter(boss, 'enemy', 'Lawine', [first!, member('Nord'), member('Nova'), ...rest], (await of(boss)).id)
  pass(MINUTE)
  await exchange(boss, friend, boss)
  for (const world of [boss, friend]) expect((await of(world)).players.map(({ name }) => name)).toEqual(['Foe', 'Nord', 'Nova', 'Fern', 'Fips'])
})

it('@spec TEAM-007.S1 TEAM-007.S2 TEAM-007.S4 whatever three people do one after the other, in the end all have the same, and it stays so', async () => {
  await together()
  const apps = [boss, friend, third]
  let seed = 7
  const random = (n: number) => (seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648) % n
  const one = <T,>(list: T[]) => list[random(list.length)]
  const steps: ((world: World) => Promise<unknown>)[] = [
    (world) => enter(world, 'enemy', `Team ${random(1000)}`, [member('Foe', { riotIds: [riotId(`Foe${random(9)}`)] }), member('Fog', { riotIds: [riotId(`Fog${random(9)}`)] })]),
    async (world) => {
      const team = one((await teams(world)).filter(({ players }) => players.length < 9))
      if (team) await enter(world, team.kind, team.name, [...(await inputOf(world, team.name)), member(`New ${random(1000)}`, { riotIds: [riotId(`New${random(1000)}`)] })], team.id)
    },
    async (world) => {
      const team = one((await teams(world)).filter(({ kind, players }) => kind === 'enemy' && players.length > 1))
      if (!team) return
      const players = await inputOf(world, team.name)
      players.splice(random(players.length), 1)
      await enter(world, 'enemy', team.name, players.reverse(), team.id)
    },
    async (world) => {
      const team = one((await teams(world)).filter(({ kind }) => kind === 'enemy'))
      if (team) await world.store.fixtures.add({ teamId: team.id, date: `2027-01-${10 + random(20)}`, league: 'alpine', withDraft: true, fearless: false }, 'us', world.now())
    },
    async (world) => {
      const match = one(await matches(world))
      if (match) await world.store.fixtures.saveGame(match.id, { ...match.games[0]!, log: [{ kind: 'ban', side: 'us', champion: 1 + random(100) }] }, world.now())
    },
    async (world) => {
      const match = one(await matches(world))
      if (match && match.games.length > 1) await world.store.fixtures.removeGame(match.id, 1, world.now())
      else if (match) await world.store.fixtures.addGame(match.id, 'them', world.now())
    },
    async (world) => {
      const team = one((await teams(world)).filter(({ kind }) => kind === 'enemy'))
      if (team) await world.store.preparation.save(team.id, { text: `Note ${random(1000)}` }, world.now())
    },
    async (world) => {
      const team = one((await teams(world)).filter(({ kind }) => kind === 'enemy'))
      if (team) await world.store.teams.remove(team.id, world.now())
    },
    async (world) => {
      const match = one(await matches(world))
      if (match) await world.store.fixtures.remove(match.id, world.now())
    },
    async (world) => {
      const kind = one(['team', 'match'] as const)!
      const gone = one(world.store.entries.deleted(kind, world.now()))
      if (gone) world.store.entries.bringBack(kind, gone.id, world.now())
    },
    (world) => world.store.setLabels(one([LUX, AHRI, DARIUS])!, [['engage', one(['yes', 'no', null] as const)!]], world.now()),
    (world) => exchange(world),
    (world) => exchange(world),
  ]
  for (let i = 0; i < 400; i++) {
    await one(steps)!(one(apps)!)
    pass(random(5) * MINUTE)
  }
  await exchange(...apps, ...apps)

  const seen = async (world: World) => ({
    teams: (await teams(world)).map(({ id, kind, name, players, matches }) => ({ ...{ id, kind, name }, players: players.map(({ id, name, role }) => ({ id, name, role })), matches: matches.map(({ id }) => id).sort() })).sort((a, b) => a.id.localeCompare(b.id)),
    accounts: (await teams(world)).filter(({ kind }) => kind === 'enemy').map(({ id, players }) => [id, ...lineOf(players)]).sort(),
    matches: (await matches(world)).sort((a, b) => a.id.localeCompare(b.id)),
    notes: await Promise.all((await teams(world)).map(async ({ id }) => [id, (await world.store.preparation.notes(id)).text])).then((notes) => notes.sort()),
    labels: (await world.store.labelChanges()).sort((a, b) => a.championId - b.championId),
    deleted: world.store.entries.deleted('team', world.now()).map(({ id }) => id).sort(),
  })
  const first = await seen(boss)
  expect(first.teams.length).toBeGreaterThan(5)
  expect(first.deleted.length).toBeGreaterThan(0)
  for (const world of [friend, third]) expect(await seen(world)).toEqual(first)
  const settled = await versions()
  await exchange(...apps)
  expect(await versions()).toEqual(settled)
}, 60_000)

// ---- from the leagues

const WE = { slug: 'falken', name: 'Alpenfalken', riotIds: ['Lin', 'Ada', 'Nova'].map(riotId) }
const THEY = { slug: 'lawine', name: 'Lawine', riotIds: ['Foe', 'Fog', 'Fox', 'Fir', 'Fay', 'Fen'].map(riotId) }
const ID = '0a1b2c3d-0000-4000-8000-00000000000a'
const MATCH = `alpine-${ID}`
const startsAt = new Date(2027, 0, 16, 20).getTime()
/** The Alpine League has the next match of the own team, which has its link. */
async function atLeague(change: Partial<FakeAlpineMatch> = {}) {
  for (const { sources } of [boss, friend, third]) Object.assign(sources.alpine, { teams: [WE, THEY], matches: [{ id: ID, at: startsAt, sides: [WE, THEY], ...change }] })
  const own = (await ownTeam(boss))!
  const players = own.players.map(({ id, name, me, role, substitute, captain, accounts }) => ({ id, name, me, role, substitute, captain, riotIds: me ? [] : accounts.map((each) => `${each.name}#${each.tag}`) }))
  await boss.store.teams.save({ id: own.id, kind: 'own', name: own.name, region: 'euw1', players, pages: { alpine: WE.slug } }, boss.now())
}
async function look(...worlds: World[]): Promise<void> {
  for (const world of worlds) world.leagueLook.tick()
  for (const world of worlds) await world.idle()
}
const asked = (world: World) => world.sources.alpineRequests.length
/** What the update does to the data, without the new columns. */
const AFTER_UPDATE = readFileSync('drizzle/0034_leagues.sql', 'utf8').split('--> statement-breakpoint').filter((statement) => !statement.includes('ALTER')).join('\n')
/** As another version of the app left it. */
function inDatabase(world: World, statements: string): void {
  const db = new Database(inFolder(dirname(world.keyFile), 'planner.sqlite'))
  db.exec(statements)
  db.close()
}

it('@spec IMP-009.S1 one look at the Alpine League a day is enough for all', async () => {
  await together()
  await atLeague()
  await exchange(boss, friend, third)
  expect((await ownTeam(friend))!.pages).toEqual({ alpine: 'falken' })
  await look(boss)
  await exchange(boss, friend, third)
  await look(friend, third)
  expect([boss, friend, third].map(asked)).toEqual([3, 0, 0])
  for (const world of [boss, friend, third]) {
    expect(await matches(world)).toEqual(await matches(boss))
    expect((await matches(world))[0]).toMatchObject({ id: MATCH, startsAt, page: { found: true } })
    expect((await teamCalled(world, 'Lawine'))!.pages).toEqual({ alpine: 'lawine' })
    expect((await world.leagueLook.getLeagueStatus())!.lookedAt).toBe((await boss.leagueLook.getLeagueStatus())!.lookedAt)
    // Everybody sees once that it is new. spec: A-469
    expect((await world.fixtures.getFixtures()).fresh).toEqual([MATCH])
  }
  await boss.fixtures.noteOpened(MATCH)
  expect((await friend.fixtures.getFixtures()).fresh).toEqual([MATCH])

  // A refusal counts for all as well. spec: IMP-009.S3
  friend.sources.alpineFault = () => ({ status: 403 })
  pass(DAY + MINUTE)
  await look(friend)
  await exchange(friend, boss)
  await boss.leagueLook.update()
  await boss.idle()
  expect([asked(boss), await boss.leagueLook.getLeagueStatus()]).toEqual([3, expect.objectContaining({ off: true })])
  // Nobody reads on a page of the library that somebody changed something there.
  expect(boss.store.entries.overtakenOn('labels')).toBeNull()
})

it('@spec IMP-008.S9 two apps that find the same match at the same time have one match and one enemy', async () => {
  await together()
  await atLeague()
  await exchange(boss, friend, third)
  await Promise.all([look(boss), look(friend)])
  expect([asked(boss), asked(friend)]).toEqual([3, 3])
  await exchange(boss, friend, boss, friend, third)
  for (const world of [boss, friend, third]) {
    expect((await teams(world)).map(({ name }) => name)).toEqual(['Alpenfalken', 'Lawine'])
    expect(await matches(world)).toHaveLength(1)
    expect((await matches(world))[0]).toMatchObject({ id: MATCH, team: { id: (await teamCalled(boss, 'Lawine'))!.id } })
    expect((await teamCalled(world, 'Lawine'))!.players).toHaveLength(6)
  }
})

it('@spec IMP-008.S5 a match that somebody else deleted does not come back', async () => {
  await together()
  await atLeague()
  await look(boss)
  await exchange(boss, friend)
  await friend.fixtures.removeFixture(MATCH)
  await exchange(friend, boss)
  pass(DAY)
  await look(boss)
  await exchange(boss, friend)
  expect([await matches(boss), await matches(friend)]).toEqual([[], []])
})

it('@spec IMP-009.S7 changes nothing in a match that somebody writes right now', async () => {
  await together()
  await atLeague()
  await look(boss)
  await exchange(boss, friend)
  await atLeague({ at: startsAt + DAY })
  pass(DAY)
  boss.writers.learn([{ match: MATCH, by: 'Ada', mine: false }])
  // The short look of an exchange would hear that nobody writes.
  const { others } = boss.writers
  boss.writers.others = () => ({ [MATCH]: 'Ada' })
  await look(boss)
  expect((await matches(boss))[0]!.startsAt).toBe(startsAt)
  boss.writers.others = others
  boss.writers.learn([])
  pass(DAY)
  await look(boss)
  expect((await matches(boss))[0]!.startsAt).toBe(startsAt + DAY)
})

it('@spec IMP-005.S2 IMP-003.S1 the five and the time of a match are the same for all', async () => {
  await together()
  await atLeague()
  await look(boss)
  await exchange(boss, friend)
  const five = (await teamCalled(friend, 'Lawine'))!.players.slice(1).map(({ id }) => id)
  await friend.fixtures.setFixtureLineup(MATCH, five)
  await exchange(friend, boss)
  expect((await matches(boss))[0]).toMatchObject({ lineup: five, startsAt })
  const before = await versions()
  await exchange(boss, friend, boss)
  expect(await versions()).toEqual(before)
})

it('@spec IMP-010.S2 IMP-003.S4 another date from an app of an older version keeps the time of day, and stays when the league moves the match', async () => {
  await together()
  await atLeague()
  await look(boss)
  await exchange(boss, friend)
  await age()
  await neon.owner(`update ltp.entry set value = (value - 'startsAt' - 'page') || '{"date": "2027-01-17"}', base = version, made_at = now() where key = '${MATCH}'`)
  await exchange(boss, boss, friend)
  const entered = new Date(2027, 0, 17, 20).getTime()
  for (const world of [boss, friend]) {
    expect((await matches(world))[0]).toMatchObject({ date: '2027-01-17', startsAt: entered })
    expect((await world.leagues.getPageNews(MATCH))!.offers).toEqual({ when: startsAt })
  }
  await atLeague({ at: startsAt + 7 * DAY })
  pass(DAY)
  await look(boss)
  expect((await matches(boss))[0]).toMatchObject({ date: '2027-01-17', startsAt: entered })
  expect(await boss.leagues.getPageNews(MATCH)).toMatchObject({ movedFrom: null, offers: { when: startsAt + 7 * DAY } })
})

it('@spec IMP-003.S2 changing something else where the time is not known takes it away from nobody', async () => {
  await together()
  await atLeague()
  await look(boss)
  await exchange(boss, friend)
  inDatabase(friend, "update fixture set starts_at = null; update shared_entry set value = json_remove(value, '$.startsAt') where kind = 'match'")
  await age()
  const [{ id, team, date, league, withDraft }] = (await matches(friend)) as [Awaited<ReturnType<typeof matches>>[0]]
  await friend.fixtures.saveFixture({ id, teamId: team.id!, date, league, withDraft, fearless: false, startsAt: null })
  await exchange(friend, boss)
  expect((await matches(boss))[0]).toMatchObject({ fearless: false, startsAt })
})

it('@spec IMP-003.S1 IMP-008.S1 an app that is updated later than the others takes what it left out until then', async () => {
  await together()
  await atLeague()
  await look(boss)
  const gone = await enterLawine(boss)
  await exchange(boss, friend)
  await boss.fixtures.removeFixture(gone.match)
  await exchange(boss, friend)
  const all = await matches(boss)
  // As an app of an older version has it.
  inDatabase(
    friend,
    `update fixture set starts_at = null, page = null; update team set pages = null; delete from setting where id = 'alpineLook'; delete from shared_entry where key = 'alpine';
     update shared_entry set value = json_remove(value, '$.startsAt', '$.page', '$.pages') where kind in ('match', 'team')`,
  )
  await friend.fixtures.setFixtureLineup(MATCH, [])
  await exchange(friend)
  expect((await matches(friend))[0]!.startsAt).toBeUndefined()
  const before = await versions()

  inDatabase(friend, AFTER_UPDATE)
  await exchange(friend)
  expect(await matches(friend)).toEqual(all)
  expect((await ownTeam(friend))!.pages).toEqual({ alpine: 'falken' })
  expect((await friend.leagueLook.getLeagueStatus())!.lookedAt).toBe((await boss.leagueLook.getLeagueStatus())!.lookedAt)
  // Nobody is told of a change, and nothing goes back and forth.
  await exchange(friend, boss, friend)
  expect(await versions()).toEqual(before)
  expect(await matches(boss)).toEqual(all)
})

it('what an app of an older version leaves out of a match and a team stays, and is given again', async () => {
  await together()
  await atLeague()
  await look(boss)
  await exchange(boss, friend)
  await age()
  // As it would come from there: without the parts it does not know.
  await neon.owner(`update ltp.entry set value = (value - 'startsAt' - 'page') || '{"fearless": false}', base = version, made_at = now() where key = '${MATCH}'`)
  await neon.owner(`update ltp.entry set value = (value - 'pages') || '{"name": "Lawine 2"}', base = version, made_at = now() where kind = 'team' and value->>'name' = 'Lawine'`)
  await exchange(boss, boss, friend)
  for (const world of [boss, friend]) {
    expect((await matches(world))[0]).toMatchObject({ fearless: false, startsAt, page: { found: true } })
    expect((await teamCalled(world, 'Lawine 2'))!.pages).toEqual({ alpine: 'lawine' })
  }
  expect((await rows('match'))[0]!.value).toMatchObject({ fearless: false, startsAt })
})
