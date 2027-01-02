// Two and three whole apps and one shared database: one loads from Riot, the others take it from there. spec: TEAM-004
import { gunzipSync, gzipSync } from 'node:zlib'
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
import { numberOf } from '../../src/core/match'
import { SharedError, USED_UP } from '../../src/data/shared/sql'
import { asSharedError } from '../../src/sources/neon'
import type { FakePlayer } from '../fakeRiot'
import { createNeon, type Neon } from '../sharedNeon'
import { together } from './together'
import { ALL_GAMES, createWorld, DAY, HOUR, KEY, MINUTE, type World } from './world'

let neon: Neon
/** Has a Riot key. */
let loader: World
/** Has none. */
let friend: World
let third: World
beforeAll(async () => {
  neon = await createNeon()
})
afterAll(() => neon.close())
beforeEach(async () => {
  await neon.reset()
  loader = createWorld({ withTeams: true })
  friend = createWorld({ withTeams: true, sameAs: loader })
  third = createWorld({ withTeams: true, sameAs: loader })
  const worlds = [loader, friend, third]
  for (const world of worlds) world.connect = neon.connect
  loader.riot.kills = [{ type: 'CHAMPION_KILL', timestamp: 300_000, killerId: 1, victimId: 6, position: { x: 2_000, y: 12_000 } }]
  await loader.service.submitKey(KEY)
  return async () => {
    await Promise.all(worlds.map((world) => world.close()))
  }
})

const { codeOf, setUp, join, exchange, pass, count } = together(() => neon, () => loader)
/** Ranked games with a course, one every hour, the newest an hour ago. */
function play(players: FakePlayer[], count: number, options: Parameters<World['riot']['play']>[1] = {}): string[] {
  return Array.from({ length: count }, (_, i) => loader.riot.play(players, { startedAt: loader.now() - (count - i) * HOUR, minutes: 30, win: i % 3 > 0, ...options }))
}
/** Everything that the pages of the area Solo show about somebody. */
async function pages(world: World) {
  const overview = await world.overview(50)
  const champions = await Promise.all(overview.mostPlayed.slice(0, 3).map(({ champion }) => world.champion(champion!.id, {}, 'lane', 50)))
  return { overview, champions, strengths: await world.strengths.getStrengths(ALL_GAMES, null) }
}

/** The pages without what differs in every app: its own IDs, when it looked, and whether it has a key. */
async function same(world: World): Promise<unknown> {
  const isOwn = (key: string, value: unknown) =>
    key === 'hasKey' || (typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f-]{27}$/.test(value)) || (/^(at|since)$/.test(key) && typeof value === 'number' && value > world.now() - 10 * MINUTE)
  const [account] = await world.store.allAccounts()
  return JSON.parse(JSON.stringify(await pages(world), (key, value: unknown) => (isOwn(key, value) ? undefined : value)).replaceAll(account!.id, 'the account'))
}

it('@spec TEAM-004.S2 TEAM-004.S5 TEAM-003.S3 a friend without a Riot key adds the account by hand and sees the same numbers', async () => {
  const player = loader.riot.player('Rowan', 'EUW', 'euw1', { tier: 'GOLD', rank: 'II', leaguePoints: 45 })
  Object.assign(player, { level: 312, mastery: { 103: 250_000, 222: 40_000 } })
  play([player], 30)
  await setUp('Myself', 'Pico')
  await join(loader, 'Myself')
  await loader.add('Rowan#EUW')
  // The match and its course. The kills are in the course.
  expect(await count('match_part')).toBe(60)

  await join(friend, 'Pico')
  const asked = loader.riot.requests.length
  expect(await friend.service.addAccount('rowan#euw', 'euw1')).toMatchObject({ ok: true, existed: false })
  await friend.idle()
  expect(loader.riot.requests).toHaveLength(asked)
  const [account] = (await friend.state()).accounts
  // The name as Riot writes it.
  expect(account).toMatchObject({ name: 'Rowan', tag: 'EUW', notFound: false, level: 312, rank: { tier: 'GOLD', division: 'II', points: 45 } })
  expect((await pages(friend)).overview.games).toBe(30)
  expect(await same(friend)).toEqual(await same(loader))
})

it('@spec TEAM-004.S2 an app with a key takes first, and asks Riot only for the rest', async () => {
  const player = loader.riot.player('Rowan')
  play([player], 30)
  await setUp('Myself', 'Pico')
  await join(loader, 'Myself')
  await loader.add('Rowan#EUW')
  const [newest] = play([player], 1, { startedAt: loader.now() - MINUTE })

  await join(friend, 'Pico')
  await friend.service.submitKey(KEY)
  loader.riot.requests.length = 0
  await friend.add('Rowan#EUW')
  expect(friend.riot.matchRequests()).toEqual([newest])
  expect(friend.riot.courseRequests()).toEqual([newest])
  expect((await friend.overview()).games).toBe(31)
  // And gives it to the others.
  await exchange(loader)
  expect((await loader.overview()).games).toBe(31)
  expect(loader.riot.matchRequests()).toEqual([newest])
})

it('@spec TEAM-004.S1 nothing is written a second time', async () => {
  const player = loader.riot.player('Rowan')
  play([player], 5)
  await setUp('Myself', 'Pico')
  await loader.add('Rowan#EUW')
  // Both had loaded it before they entered their codes.
  await friend.service.submitKey(KEY)
  await friend.add('Rowan#EUW')
  await join(loader, 'Myself')
  const rows = () => neon.owner('select match_id, part, copy, changed::text from ltp.match_part order by 1, 2, 3')
  const before = await rows()
  expect(before).toHaveLength(10)
  await join(friend, 'Pico')
  expect(await rows()).toEqual(before)
  neon.asked.length = 0
  await exchange(loader)
  expect(neon.asked.filter(({ text }) => /insert into ltp\.match/i.test(text))).toEqual([])
})

it('@spec TEAM-004.S3 many matches go in small steps, and after a restart it goes on where it was', async () => {
  const player = loader.riot.player('Rowan')
  play([player], 100, { minutes: 14 })
  await setUp('Myself', 'Pico')
  await loader.add('Rowan#EUW')
  let steps = 0
  const shown: unknown[] = []
  neon.asking = (_login, text) => {
    if (!/insert into ltp\.match_part/i.test(text)) return
    shown.push(loader.shareMatches.progress())
    // The app is closed while the second one is on its way.
    if (++steps === 2) void loader.sharing.stop()
  }
  await loader.sharing.enterCode(codeOf('Myself'))
  await loader.exchange.run()
  expect(shown).toEqual([{ way: 'giving', done: 0, all: 100 }, { way: 'giving', done: 40, all: 100 }])
  const half = await count('match_part')
  expect(half).toBeGreaterThanOrEqual(40)
  expect(half).toBeLessThan(100)
  neon.asking = undefined
  await loader.restart()
  await exchange(loader)
  const matches = Number((await neon.owner<{ n: string }>('select count(distinct match_id)::text as n from ltp.match_part'))[0]!.n)
  expect(matches).toBe(100)
  expect(Number((await neon.owner<{ n: string }>('select max(copy)::text as n from ltp.match_part'))[0]!.n)).toBe(1)
  expect(loader.shareMatches.progress()).toBe(null)
})

it('@spec TEAM-004.S4 TEAM-011.S4 without a connection the app works with its own copy, tries again more and more rarely, and gives later', async () => {
  const player = loader.riot.player('Rowan')
  play([player], 3)
  await setUp('Myself', 'Pico')
  await join(loader, 'Myself')
  neon.offline = true
  await loader.add('Rowan#EUW')
  expect((await loader.overview()).games).toBe(3)
  expect(loader.sharing.sharing()).toMatchObject({ problem: 'offline' })

  const tries: number[] = []
  for (let minute = 1; minute <= 40; minute++) {
    loader.pass(MINUTE)
    const before = neon.connections
    loader.exchange.tick()
    await loader.idle()
    if (neon.connections > before) tries.push(minute)
  }
  expect(tries).toEqual([2, 7, 17, 27, 37])
  neon.offline = false
  await exchange(loader)
  expect(await count('match_part')).toBe(6)
  expect(loader.sharing.sharing()).toMatchObject({ problem: null })
})

it('@spec TEAM-004.S6 the newest look counts for everybody, and the highest rank is never lost', async () => {
  const player = loader.riot.player('Rowan', 'EUW', 'euw1', { tier: 'GOLD', rank: 'II', leaguePoints: 45 })
  Object.assign(player, { level: 100, mastery: { 103: 1_000 } })
  play([player], 2)
  await setUp('Myself', 'Pico', 'Third')
  await join(loader, 'Myself')
  await loader.add('Rowan#EUW')
  await join(friend, 'Pico')
  await friend.service.addAccount('Rowan#EUW', 'euw1')
  await friend.idle()

  // Up, which only the one with the key sees, and then down again, and with another name.
  const look = async () => {
    await pass(3 * HOUR)
    // The level stands in the newest match.
    play([player], 1)
    await loader.update()
  }
  player.rank = { tier: 'PLATINUM', rank: 'IV', leaguePoints: 1 }
  await look()
  Object.assign(player, { rank: { tier: 'GOLD', rank: 'I', leaguePoints: 80 }, level: 101, mastery: { 103: 2_000 }, name: 'Rowan New' })
  await pass(DAY)
  await look()
  await exchange(friend)
  const [account] = (await friend.state()).accounts
  expect(account).toMatchObject({ name: 'Rowan New', level: 101, rank: { tier: 'GOLD', division: 'I', points: 80 } })
  const peaks = async (world: World) => {
    const [row] = await world.store.allAccounts()
    return world.store.exchange.peaks(row!.id)
  }
  expect(await peaks(friend)).toEqual(await peaks(loader))
  expect(JSON.stringify(await peaks(friend))).toContain('PLATINUM')
  const mastery = async (world: World) => world.store.mastery([(await world.store.allAccounts())[0]!.id])
  expect(await mastery(friend)).toEqual(new Map([[103, 2_000]]))

  // An older look does not win: this app was away while the others went on.
  await join(third, 'Third')
  await third.service.addAccount('Rowan New#EUW', 'euw1')
  await third.idle()
  expect((await third.state()).accounts[0]).toMatchObject({ level: 101, rank: { division: 'I', points: 80 } })
  await exchange(third)
  await exchange(friend)
  expect((await friend.state()).accounts[0]).toMatchObject({ level: 101, rank: { division: 'I', points: 80 } })
})

it('@spec ACC-019.S5 a shared rank keeps the time at which it was read, and does not take the place of a newer one', async () => {
  const counted = (points: number, games: number) => ({ tier: 'GOLD', rank: 'II', leaguePoints: points, wins: games, losses: 0 })
  const player = loader.riot.player('Rowan', 'EUW', 'euw1', counted(30, 100))
  play([player], 2)
  await setUp('Myself', 'Pico')
  await join(loader, 'Myself')
  const [id] = await loader.add('Rowan#EUW')
  await join(friend, 'Pico')
  await friend.service.addAccount('Rowan#EUW', 'euw1')
  await friend.idle()
  const there = (await friend.store.allAccounts())[0]!.id
  const looks = async (world: World, of: string) => (await world.store.rankLooks([of])).map(({ at, games }) => [Math.round((at - loader.now()) / MINUTE), games])

  // An update, and 40 minutes later only a look at the rank. Both go to the others together.
  await pass(3 * HOUR)
  neon.offline = true
  await loader.update()
  await pass(40 * MINUTE)
  player.rank = counted(52, 101)
  loader.rankLook.tick()
  await loader.idle()
  neon.offline = false
  await pass(10 * MINUTE)
  await exchange(loader)
  await exchange(friend)
  expect(await looks(loader, id!)).toEqual([[-230, 100], [-10, 101]])
  expect(await looks(friend, there)).toEqual([[-230, 100], [-10, 101]])

  // Here the rank was read after the look that comes from there.
  await pass(3 * HOUR)
  await loader.update()
  await pass(10 * MINUTE)
  const solo = { tier: 'GOLD', division: 'II', points: 75, games: 102 }
  await friend.store.saveRanks(there, { solo }, friend.now())
  await exchange(loader)
  await exchange(friend)
  expect((await friend.state()).accounts[0]).toMatchObject({ rank: { points: 75 } })
})

it('@spec TEAM-004.S7 a shared match names nobody', async () => {
  const [rowan, other] = [loader.riot.player('Rowan'), loader.riot.player('Somebody Else')]
  play([rowan, other], 3)
  await setUp('Myself')
  await join(loader, 'Myself')
  await loader.add('Rowan#EUW')
  const parts = await neon.owner<{ part: string; body: string }>(`select part, encode(body, 'base64') as body from ltp.match_part`)
  expect(parts).toHaveLength(6)
  for (const { body } of parts) {
    const text = gunzipSync(Buffer.from(body, 'base64')).toString()
    expect(text).not.toMatch(/Rowan|Somebody|#EUW/i)
    for (const { id } of [rowan, other]) expect(text).not.toContain(`${id}-for-`)
  }
  // Only the account that somebody of us knows is linked.
  expect(await neon.owner('select count(*)::int as n, count(distinct account_id)::int as who from ltp.match_account')).toEqual([{ n: 3, who: 1 }])
  expect((await neon.owner<{ name: string }>('select name from ltp.account')).map(({ name }) => name)).toEqual(['Rowan'])
  // Neither is the player ID, which only works with the key it came with.
  const columns = await neon.owner<{ column_name: string }>(`select column_name from information_schema.columns where table_schema = 'ltp'`)
  expect(columns.map(({ column_name }) => column_name)).not.toContain('puuid')
})

/** What somebody could put in with a code: like this match, with another ID and with something else in it. */
async function craft(from: string, id: string, change: (info: Record<string, unknown> & { participants: Record<string, unknown>[] }) => unknown): Promise<void> {
  const [row] = await neon.owner<{ body: string }>(`select encode(body, 'base64') as body from ltp.match_part where match_id = $1 and part = 'match'`, [from])
  const match = JSON.parse(gunzipSync(Buffer.from(row!.body, 'base64')).toString())
  match.metadata.matchId = id
  change(match.info)
  await neon.owner(`insert into ltp.match_part (match_id, part, copy, form, body) values ($1, 'match', 1, 1, decode($2, 'base64'))`, [id, gzipSync(JSON.stringify(match)).toString('base64')])
  await neon.owner('insert into ltp.match_account (match_id, account_id, player) select $1, account_id, player from ltp.match_account where match_id = $2', [id, from])
}

it('@spec TEAM-013.S4 a match that cannot be is left out, and stops neither the exchange nor a page', async () => {
  const player = loader.riot.player('Rowan')
  const [first] = play([player], 3)
  await setUp('Myself', 'Pico')
  await join(loader, 'Myself')
  await loader.add('Rowan#EUW')
  await craft(first!, 'EUW1_901', ({ participants }) => (participants[1]!.participantId = participants[0]!.participantId))
  await craft(first!, 'EUW1_902', (info) => (info.gameStartTimestamp = loader.now() + 400 * DAY))
  await craft(first!, 'EUW1_903', (info) => (info.gameStartTimestamp = 8.64e15 + 1))
  await craft(first!, 'EUW1_904', (info) => (info.gameVersion = '99.1.555'))
  await craft(first!, 'EUW1_905', () => {})
  await craft(first!, 'EUW1_906', () => {})
  // One that looks right and cannot be stored all the same.
  const save = friend.store.saveMatch
  friend.store.saveMatch = async (record, ...rest) => {
    if (record.id === 'EUW1_905') throw new TypeError('Invented')
    return save(record, ...rest)
  }
  await join(friend, 'Pico')
  await friend.service.addAccount('Rowan#EUW', 'euw1')
  await friend.idle()
  expect(friend.sharing.sharing()).toMatchObject({ problem: null })
  // The three that were played, and the one that only has another number.
  expect((await friend.overview()).games).toBe(4)
  expect((await pages(friend)).champions.length).toBeGreaterThan(0)
  play([player], 1)
  await loader.update()
  await exchange(friend)
  expect((await friend.overview()).games).toBe(5)
})

it('@spec TEAM-013.S2 nobody who is in a match gives up their place for what the others say', async () => {
  const [rowan, ash] = [loader.riot.player('Rowan'), loader.riot.player('Ash')]
  const [first] = play([rowan], 3)
  play([ash], 2)
  await setUp('Myself', 'Pico')
  await join(loader, 'Myself')
  await loader.add('Rowan#EUW')
  await loader.add('Ash#EUW')
  const gamesOf = async (world: World) => {
    const rows = await world.store.allAccounts()
    const games = await world.store.storedMatches(rows.map(({ id }) => id))
    return Object.fromEntries(rows.map(({ id, name }) => [name, games.get(id)]))
  }
  await join(friend, 'Pico')
  await friend.service.addAccount('Rowan#EUW', 'euw1')
  await friend.idle()
  // Ash in the place of Rowan, and once more in a match that Ash has played.
  await neon.owner(`insert into ltp.match_account (match_id, account_id, player) select match_id, (select id from ltp.account where name = 'Ash'), player from ltp.match_account where match_id = $1`, [first])
  await friend.service.addAccount('Ash#EUW', 'euw1')
  await friend.idle()
  await exchange(loader)
  for (const world of [loader, friend]) expect(await gamesOf(world)).toEqual({ Rowan: 3, Ash: 2 })
})

it('what is wrong in the app itself is not taken for a missing connection', async () => {
  await setUp('Myself')
  await join(loader, 'Myself')
  const begin = loader.store.exchange.begin
  loader.store.exchange.begin = async () => {
    throw new TypeError('Invented')
  }
  await exchange(loader)
  expect(loader.sharing.sharing()).toMatchObject({ problem: 'unexpected' })
  loader.store.exchange.begin = begin
  await exchange(loader)
  expect(loader.sharing.sharing()).toMatchObject({ problem: null })
})

it('@spec TEAM-013.S4 a part that cannot be read is left out, and the right one comes as a second copy', async () => {
  const player = loader.riot.player('Rowan')
  const ids = play([player], 3)
  await setUp('Myself', 'Pico', 'Third')
  // Somebody with a code was first, with something else.
  await neon.owner(`insert into ltp.match_part (match_id, part, copy, form, body) values ($1, 'match', 1, 1, '\\x00010203')`, [ids[0]])
  await neon.owner(`insert into ltp.match_part (match_id, part, copy, form, body) values ($1, 'course', 1, 1, '\\x00010203')`, [ids[1]])
  await loader.add('Rowan#EUW')
  await join(loader, 'Myself')
  await join(friend, 'Pico')
  await friend.service.addAccount('Rowan#EUW', 'euw1')
  await friend.idle()
  // What the friend can read is there, and nothing has broken.
  expect((await friend.overview()).games).toBe(2)
  // An app that lacks the part has noticed it, and loads it from Riot. Then it gives the right one.
  await friend.service.submitKey(KEY)
  await friend.update()
  expect((await friend.overview()).games).toBe(3)
  await exchange(friend)
  const copies = await neon.owner<{ match_id: string; part: string; copy: number }>('select match_id, part, copy from ltp.match_part where copy > 1 order by 2')
  expect(copies).toEqual([
    { match_id: ids[1], part: 'course', copy: 2 },
    { match_id: ids[0], part: 'match', copy: 2 },
  ])
  await join(third, 'Third')
  await third.service.addAccount('Rowan#EUW', 'euw1')
  await third.idle()
  expect((await third.overview()).games).toBe(3)
})

it('@spec TEAM-009.S2 the used-up hours of the month are named, and the own copy stays', async () => {
  play([loader.riot.player('Rowan')], 2)
  await setUp('Myself')
  await join(loader, 'Myself')
  neon.asking = () => {
    // As the driver hands it on.
    throw asSharedError(Object.assign(new Error('Your account or project has exceeded the compute time quota. Upgrade your plan to increase limits.'), { code: 'XX000' }))
  }
  await loader.add('Rowan#EUW')
  expect(loader.sharing.sharing()).toMatchObject({ problem: 'usedUp', checking: false })
  expect(loader.sharing.works()).toBe(false)
  expect((await loader.overview()).games).toBe(2)
  expect((await loader.state()).status.sources.find(({ source }) => source === 'shared')).toMatchObject({ state: 'failing' })
  neon.asking = undefined
  await exchange(loader)
  expect(loader.sharing.sharing()).toMatchObject({ problem: null })
  expect(await count('match_account')).toBe(2)
})

it('@spec TEAM-009.S1 a full database is named and can still be read', async () => {
  play([loader.riot.player('Rowan')], 2)
  await setUp('Myself', 'Pico')
  await join(loader, 'Myself')
  await loader.add('Rowan#EUW')
  await join(friend, 'Pico')
  expect(friend.sharing.sharing()!.storage).toBeGreaterThan(1_000_000)
  neon.asking = (_login, text) => {
    if (/^\s*(insert|update)/i.test(text)) throw new SharedError('53100')
  }
  // Somebody who is there already is added here.
  await friend.service.addAccount('Rowan#EUW', 'euw1')
  await friend.idle()
  expect((await friend.overview()).games).toBe(2)
  play([loader.riot.player('Other')], 1)
  await loader.add('Other#EUW')
  expect(loader.sharing.sharing()).toMatchObject({ problem: 'full' })
  expect((await loader.overview()).games).toBe(3)
})

it('@spec TEAM-009.S2 nothing of what the database says is handed on but what it means', () => {
  const of = (message: string, code?: string) => asSharedError(Object.assign(new Error(message), { code }))
  expect(of('Your project has exceeded the data transfer quota. Upgrade your plan to increase limits.', 'XX000').code).toBe(USED_UP)
  expect(of('could not extend file because project size limit (1024 MB) has been exceeded', '53100').code).toBe('53100')
  const other = of(`password authentication failed for user 'friend_abc'`, '28P01')
  expect(other.code).toBe('28P01')
  expect(other.message).not.toContain('friend_abc')
  expect(of('Connection terminated').code).toBe(null)
})

it('@spec TEAM-011.S1 it exchanges every ten minutes while somebody is there, and when they come back', async () => {
  await setUp('Myself')
  await join(loader, 'Myself')
  const tick = async () => {
    const before = neon.connections
    loader.exchange.tick()
    await loader.idle()
    return neon.connections - before
  }
  expect(await tick()).toBe(0)
  loader.pass(9 * MINUTE)
  expect(await tick()).toBe(0)
  loader.pass(MINUTE)
  expect(await tick()).toBe(1)
  loader.used = false
  loader.pass(HOUR)
  expect(await tick()).toBe(0)
  loader.used = true
  expect(await tick()).toBe(1)
  expect(await tick()).toBe(0)
})

it('@spec TEAM-011.S4 "Update" while one is running is followed by one more, because that one may have sent everything already', async () => {
  await setUp('Myself')
  await join(loader, 'Myself')
  const before = neon.connections
  const running = loader.exchange.run()
  const asked = [loader.exchange.run(true), loader.exchange.run(true)]
  await running
  expect(loader.exchange.isRunning()).toBe(true)
  await Promise.all(asked)
  expect(loader.exchange.isRunning()).toBe(false)
  expect(neon.connections - before).toBe(2)
})

it('@spec TEAM-004.S2 two matches that two of us played together are one, and both are in it', async () => {
  const [rowan, other] = [loader.riot.player('Rowan'), loader.riot.player('Other')]
  const ids = play([rowan, other], 2)
  await setUp('Myself', 'Pico')
  await join(loader, 'Myself')
  await loader.add('Rowan#EUW')
  await join(friend, 'Pico')
  await friend.service.submitKey(KEY)
  loader.riot.requests.length = 0
  await friend.add('Other#EUW')
  // Nobody had said that this account was in them, so Riot lists them, but the matches themselves are not loaded again.
  expect((await friend.overview()).games).toBe(2)
  expect(friend.riot.matchRequests().toSorted((a, b) => numberOf(a) - numberOf(b))).toEqual(ids)
  await exchange(loader)
  await loader.service.addAccount('Other#EUW', 'euw1')
  await loader.idle()
  // One game for each of the two own accounts in it.
  expect((await loader.overview()).games).toBe(4)
  expect(await count('match_account')).toBe(4)
})

it('@spec LOOK-003.S4 nothing about a guest reaches the others: no name, no list, no game and no wish', async () => {
  const [rowan, fern, ash] = ['Rowan', 'Fern', 'Ash'].map((name) => loader.riot.player(name, 'EUW', 'euw1', { tier: 'GOLD', rank: 'II', leaguePoints: 45 })) as [FakePlayer, FakePlayer, FakePlayer]
  play([rowan], 2)
  play([ash], 1)
  const [theirs] = play([fern], 3)
  const [both] = play([rowan, fern], 1)
  await setUp('Myself', 'Pico')
  await join(loader, 'Myself')
  await join(friend, 'Pico')
  await loader.add('Rowan#EUW')
  const player = { id: null, name: 'Ash', me: false, role: null, substitute: false, riotIds: ['Ash#EUW'] }
  await loader.store.teams.save({ id: null, kind: 'enemy', name: 'Owls', region: 'euw1', players: [player] }, loader.now())
  loader.teamLoad.start()
  await loader.idle()
  await exchange(loader)
  const everything = async () => {
    const tables = await neon.owner<{ name: string }>(`select table_name as name from information_schema.tables where table_schema = 'ltp' and table_type = 'BASE TABLE' order by 1`)
    const rows = []
    for (const { name } of tables) rows.push([name, await neon.owner(`select * from ltp."${name}" order by 1, 2`)])
    return rows as [string, Record<string, unknown>[]][]
  }
  const size = async () => Object.fromEntries((await everything()).map(([name, rows]) => [name, rows.length]))
  const before = await size()

  const looked = await loader.guests.lookUpGuest('Fern#EUW', 'euw1', true)
  if (!looked.ok) throw new Error(looked.reason)
  await loader.guests.loadGuestGold(looked.id, true)
  await loader.idle()
  expect(await loader.store.games((await loader.store.guests.list())[0]!.accounts.map(({ id }) => id))).toHaveLength(4)
  await pass(20 * MINUTE)
  await exchange(loader)
  await exchange(friend)
  expect(await size()).toEqual(before)
  const said = JSON.stringify(await everything())
  expect(said).not.toContain('Fern')
  expect(said).not.toContain(theirs)
  expect(said).toContain(both)

  // Without a key nobody else is asked for a guest.
  expect(await friend.guests.lookUpGuest('Fern#EUW', 'euw1', false)).toEqual({ ok: false, reason: 'rejected' })
  await friend.idle()
  await exchange(friend)
  expect(JSON.stringify(await everything())).not.toContain('Fern')
  expect(await count('account')).toBe(before.account)
})
