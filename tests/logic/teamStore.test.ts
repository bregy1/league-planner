import Database from 'better-sqlite3'
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, expect, it } from 'vitest'
import type { PlayerInput, TeamInput } from '../../src/core/team'
import { openStore, type Store } from '../../src/data/store'
import { readMatch } from '../../src/sources/riot'
import { createFakeRiot, type FakePlayer } from '../fakeRiot'

let file: string
let store: Store
let riot: ReturnType<typeof createFakeRiot>
beforeEach(() => {
  file = join(mkdtempSync(join(tmpdir(), 'ltp-teams-')), 'planner.sqlite')
  const opened = openStore(file, 'drizzle')
  if (!opened.ok) throw new Error(opened.problem)
  store = opened.store
  riot = createFakeRiot()
  return () => store.close()
})

const player = (name: string, riotIds: string[], more: Partial<PlayerInput> = {}): PlayerInput => ({
  ...{ id: null, name, me: false, role: null, substitute: false, riotIds },
  ...more,
})
const enemy = (players: PlayerInput[], more: Partial<TeamInput> = {}): TeamInput => ({
  ...{ id: null, kind: 'enemy', name: 'Owls', region: 'euw1', players },
  ...more,
})
const ownTeam = (players: PlayerInput[]): TeamInput => enemy(players, { kind: 'own', name: '' })
const teamOf = async (id: string) => (await store.teams.list()).find((each) => each.id === id)!
const accountsOf = async (id: string) => (await teamOf(id)).players.flatMap((each) => each.accounts)
const addOwn = (name: string) => store.addAccount({ name, tag: 'EUW', region: 'euw1', puuid: `puuid-${name}` }, 1)
/** The team as the form sends it back. */
async function inputOf(id: string): Promise<TeamInput> {
  const { players, ...team } = await teamOf(id)
  return enemy(
    players.map((each) => player(each.name, each.accounts.map(({ name, tag }) => `${name}#${tag}`), { id: each.id, role: each.role })),
    { id, name: team.name },
  )
}
/** Stores a match of these players as the loader would, linked to the given accounts in their order. */
async function save(players: FakePlayer[], accountIds: (string | null)[]): Promise<string> {
  const text = riot.matchText(riot.play(players), 'KEY')
  const match = readMatch(text)
  const links = accountIds.flatMap((accountId, index) => (accountId ? [{ accountId, number: index + 1 }] : []))
  await store.saveMatch(match, text, links, 1)
  return match.id
}
const linksOf = (matchId: string) => {
  const db = new Database(file, { readonly: true })
  const rows = db
    .prepare('select p.number, p.account_id from match_player p join match m on m.id = p.match_id where m.riot_id = ? and p.account_id is not null')
    .all(matchId) as { number: number; account_id: string }[]
  db.close()
  return Object.fromEntries(rows.map((row) => [row.number, row.account_id]))
}

it('@spec SCOUT-001.S1 SCOUT-001.S4 stores a team without a connection, and a Riot ID entered twice once', async () => {
  const id = await store.teams.save(enemy([player(' Kai ', ['Kai#EUW', 'KAI # euw', 'Second#1']), player('Lu', ['kai#EUW', 'Lu#2'])]), 5)
  const team = await teamOf(id)
  expect(team).toMatchObject({ kind: 'enemy', name: 'Owls', matches: [], createdAt: expect.any(Number), lookedAt: null, renewedAt: null })
  expect(team.players.map((each) => [each.name, each.accounts.map((a) => a.name)])).toEqual([['Kai', ['Kai', 'Second']], ['Lu', ['Lu']]])
  expect(team.players[0]!.accounts[0]).toMatchObject({ own: false, selected: false, puuid: null, nameCheckedAt: null, checkedAt: null })
  expect((await store.teams.followed()).map((row) => row.name).sort()).toEqual(['Kai', 'Lu', 'Second'])
  expect(await store.accounts()).toEqual([])
  expect(await store.allAccounts()).toHaveLength(3)
})

it('@spec SCOUT-001.S1 links a Riot ID that is known already instead of doubling it', async () => {
  const own = await addOwn('Rowan')
  const first = await store.teams.save(enemy([player('Kai', ['Kai#EUW'])]), 1)
  const second = await store.teams.save(enemy([player('K', ['KAI#euw']), player('Me', ['rowan#EUW'])]), 2)
  const [kai, rowan] = await accountsOf(second)
  expect(kai!.id).toBe((await accountsOf(first))[0]!.id)
  expect(rowan).toMatchObject({ id: own, own: true })
  // The own one is loaded by the own update, so the team does not follow it.
  expect((await store.teams.followed()).map((row) => row.name)).toEqual(['Kai'])
  // The same name in another region is somebody else.
  const third = await store.teams.save(enemy([player('K', ['Kai#EUW'])], { region: 'na1' }), 3)
  expect((await accountsOf(third))[0]!.id).not.toBe(kai!.id)
})

it('@spec SCOUT-004.S1 SCOUT-004.S2 keeps players, accounts and what was loaded when a team changes', async () => {
  const id = await store.teams.save(enemy([player('Kai', ['Kai#EUW']), player('Lu', ['Lu#EUW'])]), 1)
  const [kai, lu] = await accountsOf(id)
  await store.changeAccount(kai!.id, { puuid: 'k', checkedAt: 7, nameCheckedAt: 7 }, 7)
  const before = await teamOf(id)
  const input = await inputOf(id)
  input.players[0]!.role = 'MIDDLE'
  input.players.push(player('New', ['New#EUW']))
  await store.teams.save(input, 8)
  const after = await teamOf(id)
  expect(after.players.map((each) => each.id).slice(0, 2)).toEqual(before.players.map((each) => each.id))
  expect(after.players[0]).toMatchObject({ role: 'MIDDLE' })
  expect(after.players[0]!.accounts[0]).toMatchObject({ id: kai!.id, checkedAt: 7, puuid: 'k' })
  expect(after.players[1]!.accounts[0]!.id).toBe(lu!.id)
  expect(after.players).toHaveLength(3)

  // Without the second player, their account goes too.
  input.players = [after.players[0]!].map((each) => player(each.name, ['Kai#EUW'], { id: each.id }))
  await store.teams.save(input, 9)
  expect((await store.allAccounts()).map((row) => row.name)).toEqual(['Kai'])
})

it('@spec SCOUT-003.S1 there is one own team, and "me" has no accounts of its own', async () => {
  const id = await store.teams.save(ownTeam([player('Me', ['Ignored#1'], { me: true }), player('Also', ['Mate#1'], { me: true })]), 1)
  const again = await store.teams.save(ownTeam([player('Me', [], { id: (await teamOf(id)).players[0]!.id, me: true })]), 2)
  expect(again).toBe(id)
  expect(await store.teams.list()).toHaveLength(1)
  expect((await teamOf(id)).players).toMatchObject([{ me: true, accounts: [] }])
  expect(await store.allAccounts()).toEqual([])
})

it('@spec SCOUT-024.S1 SCOUT-024.S2 one player of the own team is the captain, or nobody', async () => {
  const captains = async (id: string) => (await teamOf(id)).players.filter(({ captain }) => captain).map(({ name }) => name)
  const [me, kai] = [player('Me', [], { me: true }), player('Kai', ['Kai#EUW'])]
  const id = await store.teams.save(ownTeam([me, { ...kai, captain: true }]), 1)
  expect(await captains(id)).toEqual(['Kai'])
  const [first, second] = (await teamOf(id)).players
  const known = [{ ...me, id: first!.id }, { ...kai, id: second!.id }] as const

  await store.teams.save(ownTeam([{ ...known[0], captain: true }, known[1]]), 2)
  expect(await captains(id)).toEqual(['Me'])
  // Never two, whatever is sent.
  await store.teams.save(ownTeam(known.map((each) => ({ ...each, captain: true }))), 3)
  expect(await captains(id)).toEqual(['Me'])

  await store.teams.save(ownTeam([known[1]]), 4)
  expect(await captains(id)).toEqual([])
  await store.teams.save(ownTeam([{ ...known[1], captain: true }]), 5)
  expect(await captains(id)).toEqual(['Kai'])

  const enemyId = await store.teams.save(enemy([player('Owl', ['Owl#EUW'], { captain: true })]), 6)
  expect(await captains(enemyId)).toEqual([])
})

it('does not turn an unknown ID into a new enemy team', async () => {
  await expect(store.teams.save(enemy([player('Kai', ['Kai#EUW'])], { id: 'gone' }), 1)).rejects.toThrow('Unknown team')
  expect(await store.teams.list()).toEqual([])
  expect(await store.allAccounts()).toEqual([])
})

it('@spec SCOUT-009.S3 ACC-013.S3 deleting a team takes only what nobody else needs', async () => {
  const own = await addOwn('Rowan')
  const first = await store.teams.save(enemy([player('Kai', ['Kai#EUW']), player('Both', ['Both#EUW'])]), 1)
  const second = await store.teams.save(enemy([player('Lu', ['Lu#EUW']), player('Both', ['Both#EUW'])]), 1)
  const [kai, both] = await accountsOf(first)
  const lu = (await accountsOf(second))[0]!
  const [rowan, k, l, b] = ['Rowan', 'Kai', 'Lu', 'Both'].map((name) => riot.player(name)) as [FakePlayer, FakePlayer, FakePlayer, FakePlayer]
  const alone = await save([k], [kai!.id])
  const withOwn = await save([rowan, k], [own, kai!.id])
  const withLu = await save([k, l], [kai!.id, lu.id])
  const ofBoth = await save([b], [both!.id])
  // Somebody has it on their list and has not come to it yet.
  const listed = await save([k], [kai!.id])
  await store.addJobs(lu.id, [listed], 1)
  await store.saveMastery(kai!.id, [{ championId: 1, points: 5 }], 1)
  await store.addJobs(kai!.id, ['EUW1_1'], 1)

  await store.teams.remove(first, 2)
  expect((await store.allAccounts()).map((row) => row.name).sort()).toEqual(['Both', 'Lu', 'Rowan'])
  expect(await store.rawMatch(alone)).toBeNull()
  for (const kept of [withOwn, withLu, ofBoth, listed]) expect(await store.rawMatch(kept), kept).not.toBeNull()
  expect(linksOf(withOwn)).toEqual({ 1: own })
  expect(linksOf(withLu)).toEqual({ 2: lu.id })
  expect(await store.mastery([kai!.id])).toEqual(new Map())
  expect(await store.openMatches([kai!.id])).toEqual([])
  expect(await store.countMatches()).toBe(1)

  await store.teams.remove(second, 3)
  expect((await store.allAccounts()).map((row) => row.name)).toEqual(['Rowan'])
  for (const gone of [withLu, ofBoth, listed]) expect(await store.rawMatch(gone), gone).toBeNull()
  expect(await store.rawMatch(withOwn)).not.toBeNull()
})

it('@spec SCOUT-010.S4 a removed own account keeps its matches when the team goes', async () => {
  const own = await addOwn('Old')
  const id = await store.teams.save(enemy([player('Old', ['Old#EUW']), player('Kai', ['Kai#EUW'])]), 1)
  await store.changeAccount(own, { removedAt: 2 }, 2)
  expect((await store.teams.followed()).map((row) => row.name).sort()).toEqual(['Kai', 'Old'])
  const match = await save([riot.player('Old')], [own])
  await store.teams.remove(id, 3)
  expect((await store.allAccounts()).map((row) => row.name)).toEqual(['Old'])
  expect(await store.rawMatch(match)).not.toBeNull()
})

it('@spec SCOUT-010.S1 an account of a team never takes the place of an own one', async () => {
  const own = await addOwn('Rowan')
  const removed = await addOwn('Old')
  await store.changeAccount(removed, { removedAt: 2 }, 2)
  const id = await store.teams.save(enemy([player('Kai', ['Kai#EUW'])]), 1)
  const kai = (await accountsOf(id))[0]!.id
  const match = await save([riot.player('Rowan')], [own])
  for (const other of [kai, removed]) await store.linkMatch(match, [{ accountId: other, number: 1 }], 3)
  expect(linksOf(match)).toEqual({ 1: own })
  // The other way round, the own one gets it, and a removed own one goes before one of a team.
  const theirs = await save([riot.player('Kai')], [kai])
  await store.linkMatch(theirs, [{ accountId: removed, number: 1 }], 3)
  expect(linksOf(theirs)).toEqual({ 1: removed })
  await store.linkMatch(theirs, [{ accountId: kai, number: 1 }], 3)
  await store.linkMatch(theirs, [{ accountId: own, number: 1 }], 3)
  expect(linksOf(theirs)).toEqual({ 1: own })
})

it('@spec SCOUT-001.S3 two rows that are one person become one, and an own row always stays', async () => {
  const id = await store.teams.save(enemy([player('Kai', ['Old name#EUW', 'New name#EUW'])]), 1)
  const [old, next] = await accountsOf(id)
  const match = await save([riot.player('Kai')], [old!.id])
  await store.addJobs(old!.id, ['EUW1_1'], 1)
  await store.teams.replaceAccount(old!.id, next!.id, 2)
  expect((await accountsOf(id)).map((row) => row.id)).toEqual([next!.id])
  expect(linksOf(match)).toEqual({ 1: next!.id })
  expect(await store.openMatches([old!.id])).toEqual([])

  const own = await addOwn('Rowan')
  await store.changeAccount(own, { checkedAt: 5 }, 5)
  await expect(store.teams.replaceAccount(own, next!.id, 3)).rejects.toThrow()
  await store.teams.replaceAccount(next!.id, own, 3)
  expect((await accountsOf(id)).map((row) => row.id)).toEqual([own])
  // It got matches it never listed itself, so it looks at everything again.
  expect((await store.accounts())[0]!.checkedAt).toBeNull()
})

it('@spec ACC-017.S5 two rows that are one person: the normals that were asked for stay asked for', async () => {
  const id = await store.teams.save(enemy([player('Kai', ['Old name#EUW', 'New name#EUW'])]), 1)
  const [old, next] = await accountsOf(id)
  await store.changeAccount(old!.id, { normalsWanted: 100, normalsEnd: true }, 1)
  await store.addJobs(old!.id, ['EUW1_1'], 1, 'normal')
  await store.teams.replaceAccount(old!.id, next!.id, 2)
  // Listed once more, because what was still to be fetched is gone.
  expect((await accountsOf(id))[0]).toMatchObject({ id: next!.id, normalsWanted: 100, normalsEnd: false })
  expect(await store.openNormals([old!.id, next!.id])).toEqual([])
})

it('@spec SCOUT-008.S1 SCOUT-008.S3 keeps what the daily look needs', async () => {
  const own = await addOwn('Rowan')
  const id = await store.teams.save(enemy([player('Kai', ['Kai#EUW']), player('R', ['Rowan#EUW'])]), 1)
  const kai = (await accountsOf(id))[0]!.id
  await store.teams.looked(id, 10)
  await store.teams.renew(id, 20)
  await store.teams.setRole((await teamOf(id)).players[0]!.id, 'TOP', 30)
  expect(await teamOf(id)).toMatchObject({ lookedAt: 10, renewedAt: 20, players: [{ role: 'TOP' }, { role: null }] })
  // Changing the team does not forget any of that.
  await store.teams.save(await inputOf(id), 40)
  expect(await teamOf(id)).toMatchObject({ lookedAt: 10, renewedAt: 20 })

  await store.teams.accountChecked(kai, 50, null)
  await store.teams.accountChecked(own, 50, null)
  expect((await store.allAccounts()).map((row) => [row.name, row.checkedAt])).toEqual([['Rowan', null], ['Kai', 50]])
})

it('@spec SCOUT-006.S7 counts a try only for the accounts it was made for', async () => {
  const own = await addOwn('Rowan')
  const id = await store.teams.save(enemy([player('Kai', ['Kai#EUW'])]), 1)
  const kai = (await accountsOf(id))[0]!.id
  for (const account of [own, kai]) await store.addJobs(account, ['EUW1_1'], 1)
  for (let i = 0; i < 3; i++) await store.countTry('EUW1_1', [kai], 2)
  expect(await store.openMatches([own, kai])).toEqual([{ matchId: 'EUW1_1', accountId: own, tries: 0, tournament: false }])
  expect(await store.progress([kai])).toMatchObject({ open: 0, unavailable: 1 })
})

it('@spec SCOUT-010.S1 nothing to choose from changes nothing', async () => {
  await addOwn('Rowan')
  await store.teams.save(enemy([player('Kai', ['Kai#EUW'])]), 1)
  await store.selectAccounts([], 2)
  expect((await store.allAccounts()).map((row) => row.selected)).toEqual([false, false])
  expect(await store.games([])).toEqual([])
  expect(await store.openMatches([])).toEqual([])
  await store.countTry('EUW1_1', [], 2)
  await store.teams.remove('gone', 2)
  expect(await store.allAccounts()).toHaveLength(2)
})

it('@spec SCOUT-010.S1 the migrations of teams and later only add to the data', () => {
  const later = readdirSync('drizzle').filter((name) => name.endsWith('.sql') && Number(name.slice(0, 4)) >= 5)
  expect(later.length).toBeGreaterThan(0)
  // A rebuilt table drops the old one inside the transaction, which could take matches with it (ADR-0006).
  for (const name of later) expect(readFileSync(join('drizzle', name), 'utf8'), name).not.toMatch(/DROP\s+TABLE|__new_|ON DELETE cascade/i)
})

const person = (name: string, puuid = `puuid-${name}`) => ({ puuid, name, tag: 'EUW' })
/** A team with a wrong Riot ID that Riot does not know, and one match that was loaded under it before. */
async function wrongId(players = [player('Kai', ['Wrong#EUW'])]) {
  const id = await store.teams.save(enemy(players), 1)
  const wrong = (await accountsOf(id))[0]!
  const match = await save([riot.player('Wrong')], [wrong.id])
  await store.addJobs(wrong.id, ['EUW1_555'], 1)
  await store.changeAccount(wrong.id, { puuid: null, notFound: true }, 2)
  return { id, wrong, match }
}

it('@spec SCOUT-005.S1 SCOUT-010.S1 gives the team a row for another person, and nothing of the former one stays', async () => {
  const { id, wrong, match } = await wrongId()
  const { id: next, existed } = await store.teams.correct(wrong.id, person('Right'), 'euw1', 3)
  expect(existed).toBe(false)
  expect(next).not.toBe(wrong.id)
  expect(await accountsOf(id)).toMatchObject([{ id: next, name: 'Right', puuid: 'puuid-Right', own: false, notFound: false, checkedAt: null }])
  expect((await store.allAccounts()).map((row) => row.id)).toEqual([next])
  expect(await store.games([next])).toEqual([])
  expect(await store.openMatches([next, wrong.id])).toEqual([])
  expect(await store.rawMatch(match)).toBeNull()
})

it('@spec SCOUT-005.S1 keeps the row and what was loaded when it is the same person', async () => {
  const id = await store.teams.save(enemy([player('Kai', ['Old#EUW'])]), 1)
  const row = (await accountsOf(id))[0]!
  await store.changeAccount(row.id, { puuid: 'puuid-Kai', notFound: true }, 2)
  const match = await save([riot.player('Old')], [row.id])
  expect(await store.teams.correct(row.id, person('New', 'puuid-Kai'), 'euw1', 3)).toEqual({ id: row.id, existed: true })
  expect(await accountsOf(id)).toMatchObject([{ id: row.id, name: 'New', notFound: false }])
  expect(await store.games([row.id])).toHaveLength(1)
  expect(await store.rawMatch(match)).not.toBeNull()
})

it('@spec SCOUT-005.S1 SCOUT-010.S4 never makes a removed own account another person', async () => {
  const own = await addOwn('Mine')
  await store.changeAccount(own, { removedAt: 2, puuid: null, notFound: true }, 2)
  const id = await store.teams.save(enemy([player('Kai', ['Mine#EUW'])]), 3)
  expect((await accountsOf(id))[0]!.id).toBe(own)
  const match = await save([riot.player('Mine')], [own])

  const { id: next } = await store.teams.correct(own, person('Other'), 'euw1', 4)
  expect(await accountsOf(id)).toMatchObject([{ id: next, name: 'Other', own: false }])
  expect((await store.accounts())[0]).toMatchObject({ id: own, name: 'Mine', own: true, puuid: null, notFound: true, removedAt: 2 })
  expect(await store.games([own])).toHaveLength(1)
  expect(await store.games([next])).toEqual([])
  expect(await store.countMatches()).toBe(1)
  expect(await store.rawMatch(match)).not.toBeNull()
})

it('@spec SCOUT-005.S1 takes the own row of the person that exists', async () => {
  const own = await addOwn('Rowan')
  const { id, wrong } = await wrongId()
  expect(await store.teams.correct(wrong.id, person('Rowan'), 'euw1', 3)).toEqual({ id: own, existed: true })
  expect(await accountsOf(id)).toMatchObject([{ id: own, own: true, selected: true }])
  expect((await store.allAccounts()).map((row) => row.id)).toEqual([own])
})

it('@spec SCOUT-005.S1 corrects the same wrong Riot ID in every team that has it', async () => {
  const { id, wrong } = await wrongId()
  const second = await store.teams.save(enemy([player('K', ['wrong#euw'])], { name: 'Hawks' }), 2)
  const { id: next } = await store.teams.correct(wrong.id, person('Right'), 'euw1', 3)
  for (const each of [id, second]) expect((await accountsOf(each)).map((row) => row.id)).toEqual([next])
  expect(await store.allAccounts()).toHaveLength(1)
})

it('@spec SCOUT-005.S3 tells whether a team that has the account has the person already', async () => {
  const id = await store.teams.save(enemy([player('Kai', ['Wrong#EUW']), player('Lu', ['Lu#EUW'])]), 1)
  await store.teams.save(enemy([player('Mo', ['Mo#EUW'])], { name: 'Hawks' }), 1)
  const [wrong, lu] = await accountsOf(id)
  expect(await store.teams.holds(wrong!.id, person('lu'), 'euw1')).toBe(true)
  // By the person, when the row knows who it is: whatever the name is now.
  await store.changeAccount(lu!.id, { puuid: 'puuid-lu' }, 2)
  expect(await store.teams.holds(wrong!.id, person('Renamed', 'puuid-lu'), 'euw1')).toBe(true)
  // In another team only, or nowhere; and the account itself does not count.
  expect(await store.teams.holds(wrong!.id, person('Mo'), 'euw1')).toBe(false)
  expect(await store.teams.holds(wrong!.id, person('Wrong'), 'euw1')).toBe(false)
})
