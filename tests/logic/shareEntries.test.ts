// What is entered by hand, in two or three apps with one shared database. spec: TEAM-007
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
import type { EntryKind } from '../../src/core/entry'
import type { FixtureGame } from '../../src/core/fixture'
import type { PlayerInput, TeamInput } from '../../src/core/team'
import { TEAM_CHECKS } from '../../src/core/teamCheck'
import { SharedError } from '../../src/data/shared/sql'
import { createNeon, OWNER_LOGIN, type Neon } from '../sharedNeon'
import { createWorld, DAY, HOUR, MINUTE, type World } from './world'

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
  friend.store.entries.bringBack('team', id, null, friend.now())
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
  await boss.store.fixtures.remove(match)
  await exchange(boss, friend)
  expect(await matches(friend)).toEqual([])
  expect(friend.store.entries.deleted('match', friend.now())).toMatchObject([{ id: match, name: 'Lawine', date: '2027-01-16', by: 'Lin' }])
  expect(friend.store.entries.deleted('match', friend.now() + 30 * DAY + MINUTE)).toEqual([])
  friend.store.entries.bringBack('match', match, null, friend.now())
  await exchange(friend, boss)
  expect(await matches(boss)).toEqual(before)
  expect(await matches(friend)).toEqual(before)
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
  await third.sharing.enterCode(code)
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
