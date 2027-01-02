import Database from 'better-sqlite3'
import { chmodSync, copyFileSync, cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { beforeEach, expect, it } from 'vitest'
import { openStore } from '../../src/data/store'
import { readCourse, readMatch } from '../../src/sources/riot'
import { createFakeRiot } from '../fakeRiot'

let folder: string
let file: string
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'ltp-store-'))
  file = join(folder, 'planner.sqlite')
})

function open(path = file) {
  const result = openStore(path, 'drizzle')
  if (!result.ok) throw new Error(result.problem)
  return result.store
}

it('creates a new file and keeps what was recorded', async () => {
  const store = open()
  await store.recordSuccess('dataDragon', 100, '16.24.1')
  await store.recordError('dataDragon', 200, 'offline')
  store.close()

  const again = open()
  expect(await again.countMatches()).toBe(0)
  expect(await again.sources()).toEqual([
    { source: 'riot', lastSuccessAt: null, lastErrorAt: null, lastError: null, version: null, versionAt: null },
    { source: 'dataDragon', lastSuccessAt: 100, lastErrorAt: 200, lastError: 'offline', version: '16.24.1', versionAt: 100 },
    { source: 'opgg', lastSuccessAt: null, lastErrorAt: null, lastError: null, version: null, versionAt: null },
    { source: 'lolalytics', lastSuccessAt: null, lastErrorAt: null, lastError: null, version: null, versionAt: null },
    { source: 'communityDragon', lastSuccessAt: null, lastErrorAt: null, lastError: null, version: null, versionAt: null },
    { source: 'metabot', lastSuccessAt: null, lastErrorAt: null, lastError: null, version: null, versionAt: null },
    { source: 'alpineLeague', lastSuccessAt: null, lastErrorAt: null, lastError: null, version: null, versionAt: null },
    { source: 'shared', lastSuccessAt: null, lastErrorAt: null, lastError: null, version: null, versionAt: null },
  ])
  again.close()
})

it('@spec SET-005.S4 forgets the error of a source that answers again, and of no other one', async () => {
  const store = open()
  await store.recordError('riot', 100, 'server')
  await store.recordError('opgg', 100, 'limit')
  await store.recordSuccess('riot', 200)
  expect(await store.sources()).toMatchObject([
    { source: 'riot', lastSuccessAt: 200, lastErrorAt: null, lastError: null },
    {},
    { source: 'opgg', lastSuccessAt: null, lastErrorAt: 100, lastError: 'limit' },
    {},
    {},
    {},
    {},
    {},
  ])
  store.close()
})

it('@spec SET-008.S1 leaves a damaged file unchanged', async () => {
  const store = open()
  for (let i = 0; i < 200; i++) await store.recordSuccess('riot', i)
  store.close()
  const bytes = readFileSync(file)
  const damaged = {
    'not a data file': Buffer.from('this is not a data file, but it is long enough to look at'.repeat(20)),
    'broken in the middle': Buffer.from(bytes).fill(0xff, 4096, 4096 + 2000),
    'cut off': bytes.subarray(0, 6000),
    empty: Buffer.alloc(0),
  }
  for (const [name, content] of Object.entries(damaged)) {
    writeFileSync(file, content)
    expect(openStore(file, 'drizzle'), name).toEqual({ ok: false, problem: 'unreadable' })
    expect(readFileSync(file).equals(content), name).toBe(true)
  }
})

it('@spec SET-008.S2 leaves a file from a newer version unchanged', () => {
  open().close()
  const db = new Database(file)
  db.pragma('user_version = 999')
  db.close()
  const before = readFileSync(file)
  expect(openStore(file, 'drizzle')).toEqual({ ok: false, problem: 'newer' })
  expect(readFileSync(file).equals(before)).toBe(true)
})

it('@spec SET-008 says when the file cannot be written, and leaves it unchanged', () => {
  open().close()
  const before = readFileSync(file)
  chmodSync(file, 0o444)
  expect(openStore(file, 'drizzle')).toEqual({ ok: false, problem: 'blocked' })
  expect(readFileSync(file).equals(before)).toBe(true)
  chmodSync(file, 0o666)
  open().close()
})

it('@spec SET-008 does not start empty when only the data file is gone', async () => {
  const store = open()
  await store.recordSuccess('riot', 77)
  const crashed = join(folder, 'crashed.sqlite')
  copyFileSync(`${file}-wal`, `${crashed}-wal`)
  store.close()
  const log = readFileSync(`${crashed}-wal`)
  expect(openStore(crashed, 'drizzle')).toEqual({ ok: false, problem: 'unreadable' })
  expect(existsSync(crashed)).toBe(false)
  expect(readFileSync(`${crashed}-wal`).equals(log)).toBe(true)
  rmSync(`${crashed}-wal`)
  open(crashed).close()
})

it('opens after a crash, with everything that was recorded', async () => {
  const store = open()
  await store.recordSuccess('riot', 77)
  // The state on disk of a program that was killed: data file plus write-ahead log, never closed.
  const crashed = join(folder, 'crashed.sqlite')
  copyFileSync(file, crashed)
  expect(existsSync(`${file}-wal`)).toBe(true)
  copyFileSync(`${file}-wal`, `${crashed}-wal`)
  store.close()

  const after = open(crashed)
  expect((await after.sources())[0]?.lastSuccessAt).toBe(77)
  after.close()
})

it('takes over the data file of the first version', async () => {
  const older = join(folder, 'older')
  cpSync('drizzle', older, { recursive: true })
  const journal = join(older, 'meta', '_journal.json')
  const steps = JSON.parse(readFileSync(journal, 'utf8')) as { entries: unknown[] }
  writeFileSync(journal, JSON.stringify({ ...steps, entries: steps.entries.slice(0, 1) }))
  const first = openStore(file, older)
  if (!first.ok) throw new Error(first.problem)
  first.store.close()
  const db = new Database(file)
  db.exec("insert into source_state (id, updated_at, source, last_success_at, version) values ('x', 1, 'dataDragon', 1, '16.24.1')")
  db.close()
  const store = open()
  expect((await store.sources())[1]).toMatchObject({ version: '16.24.1', lastSuccessAt: 1, versionAt: null })
  expect(await store.accounts()).toEqual([])
  store.close()
})

it('@spec ACC-010.S2 stores a match completely or not at all', async () => {
  const riot = createFakeRiot()
  const player = riot.player('Rowan')
  const text = riot.matchText(riot.play([player]), 'KEY')
  const match = readMatch(text)
  const store = open()
  const accountId = await store.addAccount({ name: 'Rowan', tag: 'EUW', region: 'euw1', puuid: 'x' }, 1)
  await store.addJobs(accountId, [match.id], 1)
  // The last player cannot be stored, after everything else was.
  const broken = { ...match, players: [...match.players, match.players[0]!] }
  await expect(store.saveMatch(broken, text, [{ accountId, number: 1 }], 1)).rejects.toThrow()
  expect(await store.countMatches()).toBe(0)
  expect(await store.rawMatch(match.id)).toBeNull()
  expect(await store.openMatches([accountId])).toEqual([{ matchId: match.id, accountId, tries: 0, tournament: false }])

  await store.saveMatch(match, text, [{ accountId, number: 1 }], 1)
  expect(await store.countMatches()).toBe(1)
  expect(await store.rawMatch(match.id)).toBe(text)
  expect(await store.openMatches([accountId])).toEqual([])
  store.close()
})

it('@spec ACC-013.S1 a data file of the version before keeps every account and match', async () => {
  const migrations = join(folder, 'drizzle')
  cpSync('drizzle', migrations, { recursive: true })
  const journalFile = join(migrations, 'meta/_journal.json')
  const journal = JSON.parse(readFileSync(journalFile, 'utf8')) as { entries: unknown[] }
  writeFileSync(journalFile, JSON.stringify({ ...journal, entries: journal.entries.slice(0, 2) }))
  const before = openStore(file, migrations)
  if (!before.ok) throw new Error(before.problem)
  before.store.close()

  // Filled by hand, because the app of today cannot write into yesterday's tables.
  const db = new Database(file)
  expect(db.pragma('user_version', { simple: true })).toBe(2)
  db.exec(`insert into account (id, updated_at, name, tag, region, position, selected, not_found) values ('acc', 1, 'Rowan', 'EUW', 'euw1', 0, 1, 0)`)
  const player = db.prepare(`insert into match_player (id, updated_at, match_id, account_id, number, side, role, champion_id, champion_name, win, kills, deaths, assists, cs, vision)
    values (?, 1, ?, ?, ?, ?, 'TOP', ?, 'Ahri', ?, 1, 2, 3, 200, 20)`)
  const newest = JSON.stringify({ info: { participants: [{ participantId: 1, summonerLevel: 87 }] } })
  for (let i = 1; i <= 300; i++) {
    db.prepare(`insert into match (id, updated_at, riot_id, queue_id, started_at, seconds, patch, outcome) values (?, 1, ?, 420, ?, 1800, '16.24', 'finished')`).run(`m${i}`, `EUW1_${i}`, i)
    db.prepare('insert into match_raw (id, updated_at, match_id, body) values (?, 1, ?, ?)').run(`r${i}`, `m${i}`, gzipSync(i === 300 ? newest : `answer ${i}`))
    player.run(`p${i}`, `m${i}`, 'acc', 1, 100, 103, i % 3 === 0 ? 1 : 0)
    player.run(`q${i}`, `m${i}`, null, 6, 200, 122, i % 3 === 0 ? 0 : 1)
  }
  db.prepare(`insert into sync_job (id, updated_at, riot_match_id, account_id, tries) values ('job', 1, 'EUW1_301', 'acc', 2)`).run()
  db.close()

  const store = open()
  const games = await store.games(['acc'])
  expect(games).toHaveLength(300)
  expect(games.filter(({ win }) => win)).toHaveLength(100)
  expect(games[0]).toMatchObject({ startedAt: 300, champion: { id: 103 }, opponent: { id: 122 }, cs: 200, gold: null })
  expect(await store.rawMatch('EUW1_123')).toBe('answer 123')
  expect(await store.openMatches(['acc'])).toEqual([{ matchId: 'EUW1_301', accountId: 'acc', tries: 2, tournament: false }])
  // The level is in the newest of them. spec: ACC-015.S6
  expect(await store.fillLevels(2)).toBe(true)
  expect((await store.accounts())[0]).toMatchObject({ level: 87, levelAt: 300 })
  expect(await store.fillLevels(3)).toBe(false)
  // Their gold can be loaded now.
  expect((await store.courses(['acc'])).filter(({ state }) => state === 'open')).toHaveLength(300)
  store.close()
  const after = new Database(file, { readonly: true })
  const all = JSON.parse(readFileSync('drizzle/meta/_journal.json', 'utf8')) as { entries: unknown[] }
  expect(after.pragma('user_version', { simple: true })).toBe(all.entries.length)
  after.close()
})

it('@spec ACC-013.S1 SCOUT-051.S3 a data file from before the days of opening keeps every account, and none is followed', async () => {
  const migrations = join(folder, 'drizzle')
  cpSync('drizzle', migrations, { recursive: true })
  const journalFile = join(migrations, 'meta/_journal.json')
  const journal = JSON.parse(readFileSync(journalFile, 'utf8')) as { entries: unknown[] }
  writeFileSync(journalFile, JSON.stringify({ ...journal, entries: journal.entries.slice(0, 25) }))
  const before = openStore(file, migrations)
  if (!before.ok) throw new Error(before.problem)
  before.store.close()

  const db = new Database(file)
  expect(db.pragma('user_version', { simple: true })).toBe(25)
  db.exec(`insert into account (id, updated_at, name, tag, region, position, selected, not_found, puuid, checked_at, level)
    values ('acc', 1, 'Rowan', 'EUW', 'euw1', 0, 1, 0, 'p', 5, 87), ('other', 2, 'Birke', 'EUW', 'euw1', 1, 0, 1, null, null, null)`)
  const all = () => db.prepare('select * from account order by id').all() as object[]
  const old = all()

  const store = open()
  // Not a single value has changed, there are only two more, and both are empty.
  expect(all()).toEqual(old.map((row) => ({ ...row, opened_on: null, followed_until: null })))
  db.close()
  store.close()
})

it('@spec ACC-013.S1 MATCH-005.S1 a data file from before the results of Riot keeps every match with its games', async () => {
  const migrations = join(folder, 'drizzle')
  cpSync('drizzle', migrations, { recursive: true })
  const journalFile = join(migrations, 'meta/_journal.json')
  const journal = JSON.parse(readFileSync(journalFile, 'utf8')) as { entries: unknown[] }
  writeFileSync(journalFile, JSON.stringify({ ...journal, entries: journal.entries.slice(0, 8) }))
  const before = openStore(file, migrations)
  if (!before.ok) throw new Error(before.problem)
  before.store.close()

  const log = [{ kind: 'pick', side: 'us', champion: 103 }]
  const db = new Database(file)
  expect(db.pragma('user_version', { simple: true })).toBe(8)
  db.prepare(`insert into fixture (id, updated_at, team_id, team_name, date, league, with_draft, fearless, lineup) values ('f', 1, null, 'Owls', '2026-12-20', 'prime', 1, 0, '["p"]')`).run()
  const game = db.prepare('insert into fixture_game (id, updated_at, fixture_id, number, first, result, log, roles, notes) values (?, 1, ?, ?, ?, ?, ?, ?, ?)')
  game.run('g1', 'f', 1, 'them', 'won', JSON.stringify(log), '{"103":"MIDDLE"}', '{"ban":"Zed"}')
  game.run('g2', 'f', 2, 'us', null, '[]', '{}', '{}')
  db.close()

  const store = open()
  expect(await store.fixtures.list()).toEqual([
    {
      ...{ id: 'f', team: { id: null, name: 'Owls' }, date: '2026-12-20', league: 'prime', withDraft: true, fearless: false, lineup: ['p'] },
      games: [
        { number: 1, first: 'them', result: 'won', log, roles: { 103: 'MIDDLE' } },
        { number: 2, first: 'us', result: null, log: [], roles: {} },
      ],
    },
  ])
  expect(await store.fixtures.looks()).toEqual(new Map([['f', { taken: [], at: null }]]))
  store.close()
})

it('@spec ACC-013.S1 SCOUT-024 a data file from before the captain keeps every team, and nobody is the captain', async () => {
  const migrations = join(folder, 'drizzle')
  cpSync('drizzle', migrations, { recursive: true })
  const journalFile = join(migrations, 'meta/_journal.json')
  const journal = JSON.parse(readFileSync(journalFile, 'utf8')) as { entries: unknown[] }
  writeFileSync(journalFile, JSON.stringify({ ...journal, entries: journal.entries.slice(0, 9) }))
  const before = openStore(file, migrations)
  if (!before.ok) throw new Error(before.problem)
  before.store.close()

  const db = new Database(file)
  expect(db.pragma('user_version', { simple: true })).toBe(9)
  db.exec(`insert into team (id, updated_at, kind, name, kept, created_at, whole_season) values ('own', 1, 'own', '', 0, 1, 1), ('them', 1, 'enemy', 'Owls', 0, 2, 0)`)
  const player = db.prepare('insert into team_player (id, updated_at, team_id, name, role, substitute, position, me) values (?, 1, ?, ?, ?, ?, ?, ?)')
  player.run('p1', 'own', 'Me', 'TOP', 0, 0, 1)
  player.run('p2', 'own', 'Kai', null, 1, 1, 0)
  player.run('p3', 'them', 'Owl', 'MIDDLE', 0, 0, 0)
  const all = () => ['team', 'team_player'].map((name) => db.prepare(`select * from ${name} order by id`).all() as object[])
  const old = all()

  const store = open()
  const who = async () => (await store.teams.list()).map(({ id, players }) => [id, players.map(({ name, captain }) => [name, captain])])
  expect(await who()).toEqual([['own', [['Me', false], ['Kai', false]]], ['them', [['Owl', false]]]])
  // Not a single value has changed, there are only two more.
  expect(all()).toEqual([old[0]!.map((row) => ({ ...row, captain: null, pages: null })), old[1]])
  db.close()
  store.close()
})

it('@spec ACC-013.S1 STAT-002.S4 a data file from before the other queues keeps every rank, and its games of them count', async () => {
  const migrations = join(folder, 'drizzle')
  cpSync('drizzle', migrations, { recursive: true })
  const journalFile = join(migrations, 'meta/_journal.json')
  const journal = JSON.parse(readFileSync(journalFile, 'utf8')) as { entries: unknown[] }
  writeFileSync(journalFile, JSON.stringify({ ...journal, entries: journal.entries.slice(0, 15) }))
  const before = openStore(file, migrations)
  if (!before.ok) throw new Error(before.problem)
  before.store.close()

  const db = new Database(file)
  expect(db.pragma('user_version', { simple: true })).toBe(15)
  // The day the rank was fetched: the year of it is what it counts for (STAT-033.S7).
  const seen = Date.UTC(2026, 11, 1)
  db.exec(`insert into account (id, updated_at, name, tag, region, position, selected, not_found, tier, division, points)
    values ('acc', ${seen}, 'Rowan', 'EUW', 'euw1', 0, 1, 0, 'GOLD', 'II', 45), ('new', ${seen}, 'Birke', 'EUW', 'euw1', 1, 1, 0, null, null, null)`)
  // A ranked game, Ranked 5s, a tournament game, a game of Clash, a normal one and one that cannot be read.
  const stored = [[420, ''], [710, ''], [3130, 'CODE'], [700, 'CODE'], [400, ''], [0, null]] as const
  stored.forEach(([queue, code], i) => {
    db.prepare(`insert into match (id, updated_at, riot_id, queue_id, started_at, seconds, patch, outcome) values (?, 1, ?, ?, ?, 1800, '16.24', 'finished')`).run(`m${i}`, `EUW1_${i}`, queue, i)
    const body = code === null ? Buffer.from('broken') : gzipSync(JSON.stringify({ info: { tournamentCode: code } }))
    db.prepare('insert into match_raw (id, updated_at, match_id, body) values (?, 1, ?, ?)').run(`r${i}`, `m${i}`, body)
    db.prepare(`insert into match_player (id, updated_at, match_id, account_id, number, side, champion_id, champion_name, win, kills, deaths, assists, cs, vision)
      values (?, 1, ?, 'acc', 1, 100, 103, 'Ahri', 1, 1, 2, 3, 200, 20)`).run(`p${i}`, `m${i}`)
  })
  db.close()

  const store = open()
  expect((await store.accounts()).map(({ ranks }) => ranks)).toEqual([{ solo: { tier: 'GOLD', division: 'II', points: 45 } }, {}])
  expect((await store.games(['acc'])).map(({ queue }) => queue)).toEqual(['tournament', 'fives', 'solo'])
  expect((await store.records(['acc'])).get('acc')).toEqual({ solo: { games: 1, wins: 1 }, queues: expect.arrayContaining(['solo', 'fives', 'tournament']) })
  store.close()
})

it('@spec ACC-013.S4 keeps one copy of the data file before a new version changes it', () => {
  const copy = join(folder, 'planner-before-update.sqlite')
  open().close()
  open().close()
  // Neither a new file nor one of this version needs a copy.
  expect(existsSync(copy)).toBe(false)

  const change = (sql: string, version: number) => {
    const db = new Database(file)
    db.pragma('journal_mode = WAL')
    db.exec(sql)
    db.pragma(`user_version = ${version}`)
    return db
  }
  // The newest account is only in the log, because this connection is still open while the app opens the file.
  const older = change(`insert into account (id, updated_at, name, tag, region, position, selected, not_found) values ('acc', 1, 'Rowan', 'EUW', 'euw1', 0, 1, 0)`, 5)
  open().close()
  older.close()
  const read = () => {
    const db = new Database(copy, { readonly: true })
    const names = db.prepare('select name from account').pluck().all()
    const version = db.pragma('user_version', { simple: true })
    db.close()
    return { names, version }
  }
  expect(read()).toEqual({ names: ['Rowan'], version: 5 })

  // The next one takes its place, also when one was cut off before.
  writeFileSync(`${copy}.new`, 'cut off')
  change("update account set name = 'Later'", 4).close()
  open().close()
  expect(read()).toEqual({ names: ['Later'], version: 4 })
  expect(readdirSync(folder).sort()).toEqual(['planner-before-update.sqlite', 'planner.sqlite'])
})

it('knows at any time which games still need gold, without reading all of them again', async () => {
  const riot = createFakeRiot()
  const [a, b] = [riot.player('A'), riot.player('B')]
  const store = open()
  const add = (player: typeof a) => store.addAccount({ name: player.name, tag: player.tag, region: 'euw1', puuid: player.name }, 1)
  const [idA, idB] = [await add(a), await add(b)]
  const save = async (matchId: string, links = [{ accountId: idA, number: 1 }]) => {
    const text = riot.matchText(matchId, 'key')
    await store.saveMatch(readMatch(text), text, links, 1)
  }
  const accounts = [[idA], [idA, idB], [idB]]
  /** A store opened just now has nothing in memory. */
  const check = async (ids: string[]) => {
    const fresh = open()
    const expected = await fresh.courses(ids)
    fresh.close()
    expect(await store.courses(ids)).toEqual(expected)
    return expected.map(({ state }) => state).join(' ')
  }
  const first = riot.play([a, b], { startedAt: 1_000 })
  await save(first)
  expect(await check([idA])).toBe('open')
  const second = riot.play([a], { startedAt: 2_000 })
  await save(second)
  expect(await check([idA])).toBe('open open')
  await store.saveCourse(second, readCourse(riot.courseText(second, 'key')), 1)
  expect(await check([idA])).toBe('stored open')
  for (const state of ['open', 'open', 'unavailable']) {
    await store.countCourseTry(first, 1)
    expect(await check([idA])).toBe(`stored ${state}`)
  }
  await store.linkMatch(first, [{ accountId: idB, number: 6 }], 1)
  for (const ids of accounts) await check(ids)
  expect(await check([idA, idB])).toBe('stored unavailable unavailable')
  await store.saveCourse(first, readCourse(riot.courseText(first, 'key')), 1)
  expect(await check([idA, idB])).toBe('stored stored stored')
  // A new season: none of these games belongs to it.
  await store.recordSuccess('dataDragon', 1, '17.1.1')
  expect(await check([idA, idB])).toBe('')
  store.close()
})

it('@spec NFR-PERF-001 what is kept between two questions is never out of date', async () => {
  const riot = createFakeRiot()
  const key = [...riot.keys][0] ?? 'key'
  const names = ['Rowan', 'Foe', 'Mate']
  const people = names.map((name) => riot.player(name))
  const store = open()
  const ids: string[] = []
  for (const [i, name] of names.entries()) ids.push(await store.addAccount({ name, tag: 'EUW', region: 'euw1', puuid: riot.puuid(people[i]!, key) }, 1))
  const [rowan, foe, mate] = ids as [string, string, string]
  const sets = [[rowan], [foe], [mate], [rowan, mate]]
  /** The same questions to this store and to one that has just been opened. */
  async function check(step: string) {
    const answers = async (asked: typeof store) => ({ season: await asked.currentSeason(), count: await asked.countMatches(), games: await Promise.all(sets.map((set) => asked.games(set))), met: await Promise.all(sets.map((set) => asked.gamesAgainst(set, [103, 122, 266]))) })
    const fresh = open()
    expect(await answers(store), step).toEqual(await answers(fresh))
    fresh.close()
  }
  const matches = [[0], [1], [0, 1], [2, 0]].map((who, i) =>
    riot.play(who.map((n) => people[n]!), { startedAt: Date.UTC(2026, 5, 1 + i), role: 'TOP', patch: i === 3 ? '17.1' : '16.24' }),
  )
  await check('nothing')
  for (const [i, id] of matches.entries()) {
    const match = readMatch(riot.matchText(id, key))
    const linked = (n: number) => ({ accountId: ids[n]!, number: match.players.find(({ puuid }) => puuid === riot.puuid(people[n]!, key))!.number })
    // The first player only: the other one is linked afterwards.
    const who = [[0], [1], [0, 1], [2, 0]][i]!
    await store.saveMatch(match, riot.matchText(id, key), [linked(who[0]!)], 2)
    await check(`match ${i}`)
    await store.setRating(103, i + 1, 3)
    await store.setMatchupNote(103, 122, `note ${i}`, 3)
    await check(`entered ${i}`)
    if (who[1] !== undefined) await store.linkMatch(id, [linked(who[1])], 4)
    await check(`linked ${i}`)
    await store.saveCourse(id, readCourse(riot.courseText(id, key)), 5)
    await check(`gold ${i}`)
  }
  expect((await store.games([rowan])).map(({ gold }) => gold !== null)).toEqual([true, true, true])
  // Else the comparison of the results against champions would compare nothing.
  const enemies = [...(await store.enemies([rowan])).values()].flat()
  expect(enemies.length).toBeGreaterThan(0)
  expect(await store.gamesAgainst([rowan], enemies.map(({ champion }) => champion.id))).not.toEqual([])
  await store.recordSuccess('dataDragon', 9, '18.1.1')
  await check('a new patch')
  await store.saveChampions('18.1.1', [{ id: 103, key: 'Ahri', name: 'Another name' }], 9)
  await check('new names')
  await store.changeAccount(foe, { own: false }, 9)
  await check('no own account any more')
  await store.changeAccount(rowan, { removedAt: 9 }, 9)
  await check('removed')
  store.close()
})

it('@spec NFR-PERF-001 games are not read again after a request that changed none of them', async () => {
  const riot = createFakeRiot()
  const person = riot.player('Rowan')
  const store = open()
  const [rowan, other] = [
    await store.addAccount({ name: 'Rowan', tag: 'EUW', region: 'euw1', puuid: riot.puuid(person, 'key') }, 1),
    await store.addAccount({ name: 'Other', tag: 'EUW', region: 'euw1', puuid: 'other' }, 1),
  ]
  const save = async (accountId: string) => {
    const text = riot.matchText(riot.play([person]), 'key')
    const match = readMatch(text)
    await store.saveMatch(match, text, [{ accountId, number: match.players.find(({ puuid }) => puuid === riot.puuid(person, 'key'))!.number }], 2)
    return match.id
  }
  const id = await save(rowan)
  const games = await store.games([rowan])
  expect(games).toHaveLength(1)
  // What the loaders write for each request, for this and for another player.
  await store.recordSuccess('riot', 3)
  await store.recordError('opgg', 3, 'offline')
  await store.addJobs(rowan, ['EUW1_9'], 3)
  await store.countTry('EUW1_9', [rowan], 3)
  await store.countCourseTry(id, 3)
  await store.changeAccount(rowan, { checkedAt: 3, masteryAt: null }, 3)
  await store.saveMastery(rowan, [{ championId: 103, points: 5 }], 3)
  await save(other)
  expect(await store.games([rowan])).toBe(games)
  // Another tick chooses among the accounts, and changes the games of none.
  await store.selectAccounts([other], 3)
  expect((await store.accounts()).map(({ selected }) => selected)).toEqual([false, true])
  expect(await store.games([rowan])).toBe(games)
  // Gold changes its own game and no other one.
  await store.saveCourse(id, readCourse(riot.courseText(id, 'key')), 3)
  expect((await store.games([rowan])).map(({ gold }) => gold)).toEqual([expect.any(Number)])
  await save(rowan)
  expect(await store.games([rowan])).toHaveLength(2)
  store.close()
})

it('@spec POOL-011.S1 POOL-011.S4 POOL-011.S7 keeps an added champion with its role until it is sorted by itself', async () => {
  const first = open()
  await first.savePlan(86, 30, 'mine', 1)
  await first.setRating(86, 4, 1)
  await first.addToPool(86, 'main', 'TOP', 2)
  first.close()
  const store = open()
  const only = async () => (await store.poolEntries())[0]
  // Only status and role change, and the learning plan is left.
  expect(await only()).toMatchObject({ status: 'main', role: 'TOP', rating: 4, plan: null })
  await store.addToPool(86, 'playing', 'MIDDLE', 3)
  expect(await only()).toMatchObject({ status: 'playing', role: 'MIDDLE', rating: 4 })
  await store.setPoolStatus(86, 'parked', 4)
  await store.savePlan(86, 20, '', 5)
  expect(await only()).toMatchObject({ status: 'parked', role: 'MIDDLE' })
  await store.setPoolStatus(86, null, 6)
  expect(await only()).toMatchObject({ status: null, role: null, rating: 4 })
  store.close()
})
