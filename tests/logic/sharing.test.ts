// The codes from both ends: the app of the owner, which makes and blocks them, and the one of a friend, which enters one.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { makeCode, readCode, type Access } from '../../src/core/activation'
import type { MadeCode, OwnerPage } from '../../src/core/sharing'
import type { TeamInput } from '../../src/core/team'
import { closeLog, openLog, reportText } from '../../src/main/log'
import { createNeon, DATABASE, HOST, OWNER_LOGIN, OWNER_PASSWORD, type Neon } from '../sharedNeon'
import { createWorld, HOUR, KEY, type World } from './world'

let neon: Neon
/** The app of the owner, and that of a friend. */
let boss: World
let friend: World
beforeAll(async () => {
  neon = await createNeon()
})
afterAll(() => neon.close())
beforeEach(async () => {
  await neon.reset()
  boss = createWorld()
  friend = createWorld()
  for (const world of [boss, friend]) world.connect = neon.connect
  return async () => {
    await Promise.all([boss.close(), friend.close()])
  }
})

const riotId = (name: string) => `${name}#EUW`
/** Of the own team: the owner with the accounts of the sidebar, and friends with theirs. */
async function enterTeam(...friends: string[]): Promise<Map<string, string>> {
  const input: TeamInput = {
    ...{ id: null, kind: 'own', name: '', region: 'euw1' },
    players: [
      { id: null, name: 'Myself', me: true, role: null, substitute: false, riotIds: [] },
      ...friends.map((name) => ({ id: null, name, me: false, role: null, substitute: false, riotIds: [riotId(name), riotId(`${name}Two`)] })),
    ],
  }
  await boss.store.teams.save(input, boss.now())
  const [team] = await boss.store.teams.list()
  return new Map(team!.players.map(({ id, name }) => [name, id]))
}

async function openOwner(world = boss): Promise<OwnerPage> {
  const opened = await world.sharing.openOwner(OWNER_LOGIN)
  if (!opened.ok) throw new Error(opened.reason)
  if (opened.page.tables === 'ready') return opened.page
  const made = await world.sharing.setUpTables()
  if (!made.ok) throw new Error(made.reason)
  return made.page
}
function codeOf(made: MadeCode): string {
  if (!made.ok) throw new Error(made.reason)
  return made.code
}
const codeFor = async (name: string) => codeOf(await boss.sharing.makeCodeFor({ name }))
function accessOf(code: string): Access {
  const read = readCode(code)
  if (!read.ok) throw new Error(read.reason)
  return read.access
}
const ownNames = async (world: World) => (await world.state()).accounts.map(({ name }) => name)
const sharedSource = async (world: World) => (await world.state()).status.sources.find(({ source }) => source === 'shared')!

it('@spec TEAM-012.S1 TEAM-012.S2 the owner gets in with the login of Neon, makes the tables once and finds them again', async () => {
  expect(await boss.sharing.openOwner(OWNER_LOGIN)).toEqual({ ok: true, page: { tables: 'none', people: [], players: [] } })
  expect(await neon.owner(`select to_regclass('ltp.meta') is null as none`)).toEqual([{ none: true }])
  expect(await boss.sharing.setUpTables()).toEqual({ ok: true, page: { tables: 'ready', people: [], players: [] } })
  await codeFor('Pico')
  await boss.sharing.closeOwner()

  // Another time nothing of it is lost, whatever is clicked.
  expect((await openOwner()).people.map(({ name }) => name)).toEqual(['Pico'])
  expect(await boss.sharing.setUpTables()).toMatchObject({ ok: true, page: { tables: 'ready', people: [{ name: 'Pico' }] } })
})

it('@spec TEAM-012.S7 a wrong login, the one of a friend and a foreign address are named, and nothing is changed', async () => {
  await openOwner()
  const code = await codeFor('Pico')
  const { login, password } = accessOf(code)
  await boss.sharing.closeOwner()
  const before = await neon.owner('select (select count(*) from ltp.member)::integer as people')
  const at = (user: string, word: string, host = HOST) => `postgresql://${user}:${word}@${host}/${DATABASE}?sslmode=require`
  const reasons = []
  for (const input of ['', code, 'something', at('ltp_owner', OWNER_PASSWORD, 'db.example.com'), at('ltp_owner', 'wrong-password'), at(login, password)]) {
    const answer = await boss.sharing.openOwner(input)
    reasons.push(answer.ok ? 'open' : answer.reason)
  }
  expect(reasons).toEqual(['notALogin', 'notALogin', 'notALogin', 'notALogin', 'refused', 'notTheOwner'])
  neon.offline = true
  expect(await boss.sharing.openOwner(OWNER_LOGIN)).toEqual({ ok: false, reason: 'offline' })
  neon.offline = false
  // None of them left the part for the owner open.
  expect(await boss.sharing.makeCodeFor({ name: 'Ada' })).toEqual({ ok: false, reason: 'closed' })
  expect(await neon.owner('select (select count(*) from ltp.member)::integer as people')).toEqual(before)
  expect(neon.closed).toBe(neon.connections)
})

it('@spec TEAM-012.S3 TEAM-003.S1 a code for a player brings the friend in with their accounts, without a Riot key', async () => {
  const players = await enterTeam('Pico', 'Nova')
  const page = await openOwner()
  expect(page.players.map(({ name }) => name)).toEqual(['Myself', 'Pico', 'Nova'])
  const made = await boss.sharing.makeCodeFor({ player: players.get('Pico')! })
  expect(made).toMatchObject({ ok: true, name: 'Pico', page: { people: [{ name: 'Pico', player: players.get('Pico'), lastAt: null, blockedSince: null }] } })
  expect(made.page!.players.map(({ name }) => name)).toEqual(['Myself', 'Nova'])

  friend.riot.requests.length = 0
  expect(await friend.sharing.enterCode(codeOf(made))).toEqual({ ok: true, name: 'Pico' })
  expect(await ownNames(friend)).toEqual(['Pico', 'PicoTwo'])
  expect((await friend.state()).accounts.every(({ selected }) => selected)).toBe(true)
  expect(friend.sharing.sharing()).toMatchObject({ name: 'Pico', end: codeOf(made).slice(-4), problem: null, checking: false })
  expect(await sharedSource(friend)).toMatchObject({ state: 'working' })
  // Nothing is asked of Riot without a key, and no fault is made of it.
  await friend.idle()
  expect(friend.riot.requests).toEqual([])
  expect((await friend.state()).sync).toMatchObject({ running: false })

  // The owner sees that it was used, and with which version.
  await openOwner()
  const again = await boss.sharing.openOwner(OWNER_LOGIN)
  expect(again).toMatchObject({ ok: true, page: { people: [{ name: 'Pico', lastAt: expect.any(Number) }] } })
  expect(await neon.owner('select app from ltp.seen')).toEqual([{ app: '1.2.3' }])
})

it('@spec TEAM-003.S1 a key that is entered later loads these accounts as always', async () => {
  for (const name of ['Pico', 'PicoTwo']) {
    const player = friend.riot.player(name)
    friend.riot.play([player], { startedAt: friend.now() - HOUR, minutes: 30 })
  }
  const players = await enterTeam('Pico')
  await openOwner()
  await friend.sharing.enterCode(codeOf(await boss.sharing.makeCodeFor({ player: players.get('Pico')! })))
  expect(await friend.service.submitKey(KEY)).toEqual({ ok: true })
  await friend.idle()
  expect((await friend.overview()).games).toBe(2)
})

it('@spec TEAM-003.S2 TEAM-003.S4 own accounts stay, only missing ones are added, and all stay when the code is removed', async () => {
  for (const name of ['Solo', 'PicoTwo']) friend.riot.player(name)
  await friend.service.submitKey(KEY)
  const [, two] = await friend.add(riotId('Solo'), riotId('PicoTwo'))
  // Written differently, as names are; and one that was removed comes back with what it has.
  const players = await enterTeam('pico')
  await friend.service.removeAccount(two!)
  await openOwner()
  const code = codeOf(await boss.sharing.makeCodeFor({ player: players.get('pico')! }))
  await friend.sharing.enterCode(code)
  expect((await ownNames(friend)).map((name) => name.toLowerCase())).toEqual(['solo', 'pico', 'picotwo'])
  expect((await friend.state()).accounts.at(-1)!.id).toBe(two)
  // Entering it again adds none twice.
  await friend.sharing.enterCode(code)
  expect(await ownNames(friend)).toHaveLength(3)

  // What is being exchanged at this moment ends with the step it is in.
  await friend.idle()
  expect(friend.sharing.removeCode()).toBe(true)
  neon.asked.length = 0
  await friend.sharing.check()
  await friend.restart()
  await friend.sharing.check()
  expect([friend.sharing.sharing(), neon.asked]).toEqual([null, []])
  expect(await ownNames(friend)).toHaveLength(3)
})

it('@spec TEAM-003.S3 a code for a free name brings no accounts', async () => {
  await openOwner()
  expect(await friend.sharing.enterCode(await codeFor('  Ada   L. '))).toEqual({ ok: true, name: 'Ada L.' })
  expect(await ownNames(friend)).toEqual([])
})

it('@spec TEAM-001.S2 what is wrong with a code is named, and nothing of it is kept', async () => {
  await openOwner()
  const code = await codeFor('Pico')
  const access = accessOf(code)
  const count = neon.connections
  const enter = async (input: string) => {
    const answer = await friend.sharing.enterCode(input)
    expect(friend.sharing.sharing()).toBeNull()
    return answer.ok ? 'in' : answer.reason
  }
  expect(await enter('hello')).toBe('notACode')
  expect(await enter(KEY)).toBe('notACode')
  expect(await enter(code.slice(0, -6))).toBe('incomplete')
  // None of these was sent anywhere.
  expect(neon.connections).toBe(count)
  expect(await enter(makeCode({ ...access, password: 'another-invented-password-0123456789' }))).toBe('refused')
  expect(await enter(makeCode({ ...access, database: 'elsewhere' }))).toBe('refused')
  neon.offline = true
  expect(await enter(code)).toBe('offline')
  neon.offline = false
  friend.encryption = false
  expect(await enter(code)).toBe('notStored')
  friend.encryption = true
  expect(readdirSync(dirname(friend.keyFile)).filter((name) => name.startsWith('activation'))).toEqual([])
  expect(await ownNames(friend)).toEqual([])
  expect(await friend.sharing.enterCode(code)).toEqual({ ok: true, name: 'Pico' })
})

it('@spec TEAM-001.S3 without a code the shared database is never asked', async () => {
  friend.riot.player('Solo')
  await friend.service.submitKey(KEY)
  await friend.add(riotId('Solo'))
  await friend.sharing.check()
  await friend.update()
  await friend.restart()
  await friend.sharing.check(true)
  expect([neon.connections, neon.asked]).toEqual([0, []])
  expect(await sharedSource(friend)).toMatchObject({ state: 'never', lastErrorAt: null })
})

it('@spec TEAM-001.S5 TEAM-012.S5 a blocked code is named and asks no more, until another one is entered', async () => {
  await openOwner()
  const code = await codeFor('Pico')
  const other = await codeFor('Nova')
  await friend.sharing.enterCode(code)
  const { login } = accessOf(code)
  const blocked = await boss.sharing.blockPerson(login)
  expect(blocked).toMatchObject({ ok: true, page: { people: [{ name: 'Nova', blockedSince: null }, { name: 'Pico', blockedSince: expect.any(Number) }] } })

  await friend.sharing.check()
  expect(friend.sharing.sharing()).toMatchObject({ problem: 'blocked', name: 'Pico' })
  expect(await sharedSource(friend)).toMatchObject({ state: 'failing', lastError: 'rejected' })
  // Also after a restart nothing is asked any more by itself.
  const count = neon.connections
  await friend.restart()
  await friend.sharing.check()
  expect([friend.sharing.sharing()!.problem, neon.connections]).toEqual(['blocked', count])

  // The others are untouched.
  const third = createWorld()
  third.connect = neon.connect
  expect(await third.sharing.enterCode(other)).toEqual({ ok: true, name: 'Nova' })
  await third.sharing.check()
  expect(third.sharing.sharing()!.problem).toBeNull()
  await third.close()

  // "New code" lets the person in again, and the code before stays useless.
  const next = codeOf(await boss.sharing.newCodeFor(login))
  await friend.sharing.check(true)
  expect(friend.sharing.sharing()!.problem).toBe('blocked')
  expect(await friend.sharing.enterCode(next)).toEqual({ ok: true, name: 'Pico' })
  expect(friend.sharing.sharing()).toMatchObject({ problem: null, end: next.slice(-4) })
  expect(await sharedSource(friend)).toMatchObject({ state: 'working' })
})

it('@spec TEAM-001.S5 looking again finds a code that works once more, and being offline is no block', async () => {
  await openOwner()
  const code = await codeFor('Pico')
  await friend.sharing.enterCode(code)
  neon.offline = true
  await friend.sharing.check()
  expect(friend.sharing.sharing()!.problem).toBe('offline')
  neon.offline = false
  await friend.sharing.check()
  expect(friend.sharing.sharing()!.problem).toBeNull()

  await neon.owner(`alter role ${accessOf(code).login} nologin`)
  await friend.sharing.check()
  expect(friend.sharing.sharing()!.problem).toBe('blocked')
  await neon.owner(`alter role ${accessOf(code).login} login`)
  await friend.sharing.check()
  expect(friend.sharing.sharing()!.problem).toBe('blocked')
  await friend.sharing.check(true)
  expect(friend.sharing.sharing()!.problem).toBeNull()
})

it('@spec TEAM-001.S6 a database of a newer or an older app is named, and nothing is written', async () => {
  await openOwner()
  const code = await codeFor('Pico')
  await neon.owner('update ltp.meta set oldest_app = 99')
  expect(await friend.sharing.enterCode(code)).toEqual({ ok: false, reason: 'newerDatabase' })
  await neon.owner('update ltp.meta set oldest_app = 1')
  await friend.sharing.enterCode(code)
  const seen = () => neon.owner('select exchanged_at::text from ltp.seen')
  const before = await seen()

  await neon.owner('update ltp.meta set oldest_app = 99')
  await friend.sharing.check()
  expect(friend.sharing.sharing()!.problem).toBe('newerDatabase')
  await neon.owner('update ltp.meta set oldest_app = 1, version = 0')
  await friend.sharing.check()
  expect(friend.sharing.sharing()!.problem).toBe('olderDatabase')
  expect(await seen()).toEqual(before)
  await neon.owner('update ltp.meta set version = 99')
  expect(await boss.sharing.openOwner(OWNER_LOGIN)).toEqual({ ok: false, reason: 'newerDatabase' })
})

it('@spec TEAM-001.S2 a database that is not set up yet says so', async () => {
  await openOwner()
  const code = await codeFor('Pico')
  await neon.owner('alter table ltp.meta rename to gone')
  expect(await friend.sharing.enterCode(code)).toEqual({ ok: false, reason: 'noTables' })
})

it('@spec TEAM-012.S3 a code that may too much or too little is blocked at once, and nobody gets it', async () => {
  await openOwner()
  // Somebody gave the group of the codes more than it should have.
  await neon.owner('grant delete on ltp.account to ltp_code')
  const made = await boss.sharing.makeCodeFor({ name: 'Pico' })
  expect(made).toMatchObject({ ok: false, reason: 'trial', page: { people: [{ name: 'Pico', blockedSince: expect.any(Number) }] } })
  const { login } = made.page!.people[0]!
  expect(await neon.owner('select rolcanlogin from pg_roles where rolname = $1', [login])).toEqual([{ rolcanlogin: false }])
  await neon.owner('revoke delete on ltp.account from ltp_code')
  await neon.owner('revoke insert on ltp.match_part from ltp_code')
  expect(await boss.sharing.newCodeFor(login)).toMatchObject({ ok: false, reason: 'trial' })
  await neon.owner('grant insert on ltp.match_part to ltp_code')
  expect(await boss.sharing.newCodeFor(login)).toMatchObject({ ok: true, name: 'Pico', page: { people: [{ blockedSince: null }] } })
  // The trial left nothing behind.
  for (const table of ['account', 'match_part', 'match_account', 'request', 'history']) expect(await neon.owner(`select 1 from ltp.${table}`), table).toEqual([])
})

it('@spec TEAM-012.S3 a login that is not known everywhere yet is waited for', async () => {
  await openOwner()
  let refusals = 2
  neon.asking = (login) => {
    if (login.startsWith('friend_') && refusals-- > 0) throw Object.assign(new Error('not yet'), { code: '28P01' })
  }
  expect(await boss.sharing.makeCodeFor({ name: 'Pico' })).toMatchObject({ ok: true })
  expect(boss.waits.map(({ ms }) => ms)).toEqual([2_000, 2_000])
})

it('@spec TEAM-012.S4 one code for each person: a second one is the way over "New code", which ends the first', async () => {
  const players = await enterTeam('Pico')
  await openOwner()
  const first = codeOf(await boss.sharing.makeCodeFor({ player: players.get('Pico')! }))
  for (const whom of [{ player: players.get('Pico')! }, { name: 'PICO' }]) expect(await boss.sharing.makeCodeFor(whom)).toMatchObject({ ok: false, reason: 'taken' })
  for (const whom of [{ name: ' ' }, { name: 'x'.repeat(41) }, { player: 'nobody' }]) expect(await boss.sharing.makeCodeFor(whom)).toMatchObject({ ok: false, reason: 'noName' })
  // Two clicks at once make one.
  const both = await Promise.all([boss.sharing.makeCodeFor({ name: 'Nova' }), boss.sharing.makeCodeFor({ name: 'Nova' })])
  expect(both.map((made) => (made.ok ? 'made' : made.reason))).toEqual(['made', 'taken'])

  const second = codeOf(await boss.sharing.newCodeFor(accessOf(first).login))
  expect(accessOf(second).login).toBe(accessOf(first).login)
  expect(await friend.sharing.enterCode(first)).toEqual({ ok: false, reason: 'refused' })
  expect(await friend.sharing.enterCode(second)).toEqual({ ok: true, name: 'Pico' })
  expect(accessOf(first).password).toMatch(/^[\w-]{43}$/)
})

it('@spec TEAM-012.S6 TEAM-001.S4 the login of the owner is forgotten, and no secret is on the disk, in the log or in an answer', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const folder = dirname(boss.keyFile)
  openLog(join(folder, 'planner.log'), '1.2.3', 'win32')
  const answers: unknown[] = [await openOwner()]
  const code = await codeFor('Pico')
  // Each way of failing as well, and the own app of the owner with a code.
  neon.asking = (_, text) => {
    if (/make_login/.test(text)) throw Object.assign(new Error(`no: ${text} ${OWNER_LOGIN}`), { code: 'XX000' })
  }
  answers.push(await boss.sharing.makeCodeFor({ name: 'Nova' }))
  neon.asking = undefined
  answers.push(await boss.sharing.openOwner(OWNER_LOGIN.replace(OWNER_PASSWORD, 'npg_wrong')), await boss.sharing.openOwner(OWNER_LOGIN))
  await boss.sharing.enterCode(code)
  await boss.sharing.blockPerson(accessOf(code).login)
  await boss.sharing.check()
  answers.push(boss.sharing.sharing(), await boss.state())
  await boss.sharing.closeOwner()
  for (const answer of [await boss.sharing.setUpTables(), await boss.sharing.newCodeFor(accessOf(code).login), await boss.sharing.blockPerson(accessOf(code).login)]) {
    expect(answer).toEqual({ ok: false, reason: 'closed' })
  }
  expect(neon.closed).toBe(neon.connections)

  const { password, login } = accessOf(code)
  await boss.store.saveCopy(join(folder, 'copy.sqlite'))
  const files = readdirSync(folder).filter((name) => statSync(join(folder, name)).isFile())
  expect(files).toEqual(expect.arrayContaining(['activation.bin', 'copy.sqlite', 'planner.log']))
  const texts = [...files.map((name) => readFileSync(join(folder, name), 'latin1')), reportText(null), JSON.stringify(answers)]
  for (const text of texts) {
    for (const secret of [OWNER_PASSWORD, 'npg_wrong', HOST, password, code.slice(10, 60)]) expect(text.includes(secret), secret.slice(0, 4)).toBe(false)
  }
  // The login of a friend is a handle for the buttons of the owner, and nothing else.
  for (const text of texts.slice(0, -1)) expect(text.includes(login)).toBe(false)
  closeLog()
})

it('@spec TEAM-012.S6 keeps no login whose answer comes after "Close"', async () => {
  let go = () => {}
  const answered = new Promise<void>((done) => (go = done))
  neon.asking = () => answered
  const opening = boss.sharing.openOwner(OWNER_LOGIN)
  await boss.sharing.closeOwner()
  go()
  expect(await opening).toEqual({ ok: false, reason: 'closed' })
  expect(await boss.sharing.setUpTables()).toEqual({ ok: false, reason: 'closed' })
})
