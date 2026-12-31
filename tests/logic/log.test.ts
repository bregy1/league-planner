import { existsSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import {
  closeLog, crashToTell, createLoadLog, dismissCrash, forgetCrash, LOG_SIZE, logCall, logCrash, logError, logGone, logPageError,
  logScreen, logStep, logWord, openLog, reportText, withLog,
} from '../../src/main/log'
import { SourceError } from '../../src/sources/http'
import { createWorld, HOUR, KEY, MINUTE } from './world'

const RIOT_ID = 'Rowan#EUW'
const ADDRESS = `https://europe.api.riotgames.com/riot/account/v1/accounts/by-riot-id/Rowan/EUW?api_key=${KEY}`
/** Shaped like a key, and put together here, so that nothing in the repository looks like one. */
const FAKE_KEY = ['RGAPI', '0a1b2c3d', '4e5f', '6789', 'abcd', '0123456789ab'].join('-')
const USER_FOLDER = ['C:', 'Users', 'Rowan Birch', 'AppData', 'Roaming', 'League Team Planner'].join('\\')
const STORED = { matches: 123, accounts: 4, teams: 2 }

let folder: string
let file: string
const open = () => openLog(file, '1.2.3', 'win32 10.0.26300 x64')
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'ltp-log-'))
  file = join(folder, 'planner.log')
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 29, 18, 5) })
  open()
})
afterEach(() => {
  closeLog()
  vi.useRealTimers()
  vi.restoreAllMocks()
})
const linesOf = (path: string) => readFileSync(path, 'utf8').split('\n').slice(0, -1)
/** Without the line of the start, which every test has. */
const lines = () => linesOf(file).filter((line) => !line.includes('  app  start '))
const texts = () => lines().map((line) => line.slice(21))
const crashFiles = () => readdirSync(folder).filter((name) => name.startsWith('crash-')).sort()
const newestCrash = () => readFileSync(join(folder, crashFiles().at(-1)!), 'utf8')
const faultAt = (row: number) => Object.assign(new TypeError('x'), { stack: `TypeError: x\n    at f (file:///app/out/main/main.js:${row}:5)` })

it('@spec SET-014.S1 a line has the time, the place and the kind of the failure', () => {
  logWord('riot', 'server')
  logError('storage', Object.assign(new Error('no space left'), { code: 'ENOSPC', stack: '' }))
  const deep = 'TypeError: x\n    at read (C:\\Program Files\\Planner\\resources\\app.asar\\out\\main\\main.js:1234:56)\n    at main.js:1:1'
  logError('data', Object.assign(new TypeError('x'), { stack: deep }))
  logPageError('RangeError', 'RangeError: x\n    at app://planner/assets/index-Ab_1-c.js:12:3456')
  expect(lines()).toEqual([
    '2026-12-29 18:05:00  riot  server',
    '2026-12-29 18:05:00  storage  Error ENOSPC',
    '2026-12-29 18:05:00  data  TypeError main:1234:56',
    '2026-12-29 18:05:00  page  RangeError index:12:3456',
  ])
})

it('@spec SET-014.S1 NFR-SEC-001 no part of an error brings the key, a Riot ID or an address into the log', () => {
  const secret = `${KEY} ${RIOT_ID} ${ADDRESS}`
  logError('riot', new SourceError('rejected'))
  for (const text of [KEY, RIOT_ID, 'ROWAN', 'toString', ADDRESS, secret]) {
    vi.advanceTimersByTime(2 * HOUR)
    logError('data', Object.assign(new Error(text), { name: text, code: text, cause: { code: text, message: text }, stack: `${text}\n at ${text} (${text})` }))
    logError('teams', text)
    logError('teams', { message: text })
    logPageError(text, text)
  }
  logError('app', null)
  logError('app', undefined)
  expect(readFileSync(file, 'utf8')).not.toMatch(/RGAPI|1111|Rowan|EUW|http|riotgames|puuid/i)
  expect(new Set(texts().map((line) => line.replace(/ times=\d+$/, '')))).toEqual(
    new Set(['riot  rejected', 'data  Error', 'teams  Error', 'page  Error', 'app  Error']),
  )
})

it('@spec SET-017.S2 SET-015.S3 SET-014.S1 nothing that comes with a fault brings a name, a key or a folder of the player into the log, a crash file or the copied text', () => {
  const poison = [FAKE_KEY, RIOT_ID, 'Rowan', 'Alpine Owls', USER_FOLDER, ADDRESS, `${USER_FOLDER}\\main.js`]
  let row = 0
  for (const text of poison) {
    vi.advanceTimersByTime(2 * HOUR)
    const stack = `Error: ${text}\n    at ${text} (${USER_FOLDER}\\out\\main\\main.js:${++row}:2)\n    at ${text} (${text}:3:4)`
    const error = Object.assign(new Error(text), { name: text, code: text, stack, cause: { code: text } })
    logError('app', error)
    logError('call getState', error)
    logCrash('app', error)
    logCrash('page', Object.assign(new Error(text), { name: text, stack: `${text}\n at (${USER_FOLDER}\\assets\\index-a.js:${row}:9)` }))
    logPageError(text, `${text}\n    at app://planner/assets/index-a.js:1:${row}`)
    logPageError(text, text, true)
    logGone('crashed', 5)
    // What does not fit the types must not get through either.
    logStep('update', 'listed', { account: text as unknown as number, new: 3 })
  }
  const copied = reportText(STORED)
  const everything = [copied, ...readdirSync(folder).map((name) => readFileSync(join(folder, name), 'utf8'))].join('\n')
  expect(crashFiles().length).toBeGreaterThan(1)
  expect(copied).toContain('The last crash:')
  for (const secret of [FAKE_KEY, '0123456789ab', 'Alpine Owls', USER_FOLDER, 'riotgames', 'https', 'AppData', '\\']) {
    expect(everything, secret).not.toContain(secret)
  }
  expect(everything).not.toMatch(/Rowan|#|RGAPI/)
})

it('@spec SET-014.S4 a log of 2 MB becomes the older one, and the one before that is gone', () => {
  const older = join(folder, 'planner.1.log')
  const full = (word: string) => `${word}\n`.padStart(LOG_SIZE, 'x')
  writeFileSync(older, 'the one before\n')
  writeFileSync(file, full('the full one'))
  logWord('opgg', 'limit')
  expect(readFileSync(older, 'utf8')).toBe(full('the full one'))
  expect(linesOf(file)).toEqual(['2026-12-29 18:05:00  opgg  limit'])
  // Line after line, across several changes of the file: neither of the two ever grows beyond its size.
  writeFileSync(file, full('again').slice(200))
  for (let i = 0; i < 20; i++) logStep('update', 'progress', { matches: i })
  expect(statSync(older).size).toBeLessThanOrEqual(LOG_SIZE)
  expect(statSync(older).size).toBeGreaterThan(LOG_SIZE - 100)
  expect(readFileSync(older, 'utf8')).not.toContain('the full one')
  expect(linesOf(file).at(-1)).toContain('matches=19')
  expect(readdirSync(folder).filter((name) => name.endsWith('.log')).sort()).toEqual(['planner.1.log', 'planner.log'])
})

it('@spec SET-014.S5 the same failure is written once an hour, with the number of times since', () => {
  for (let minute = 0; minute <= 120; minute++) {
    logWord('riot', 'offline')
    logWord('opgg', 'offline')
    vi.advanceTimersByTime(MINUTE)
  }
  expect(lines()).toEqual([
    '2026-12-29 18:05:00  riot  offline',
    '2026-12-29 18:05:00  opgg  offline',
    '2026-12-29 19:05:00  riot  offline times=60',
    '2026-12-29 19:05:00  opgg  offline times=60',
    '2026-12-29 20:05:00  riot  offline times=60',
    '2026-12-29 20:05:00  opgg  offline times=60',
  ])
})

it('@spec SET-015 SET-014.S5 when a source stops and starts answering is written, also when it changes with every request', async () => {
  const world = createWorld()
  const store = withLog(world.store)
  await store.recordSuccess('riot', 1)
  await store.recordSuccess('riot', 2)
  await store.recordError('riot', 3, 'offline')
  await store.recordError('riot', 4, 'offline')
  await store.recordError('opgg', 4, 'offline')
  await store.recordSuccess('riot', 5)
  // Again after a moment: not news yet, but counted.
  await store.recordError('riot', 6, 'offline')
  await store.recordSuccess('riot', 7)
  vi.advanceTimersByTime(MINUTE)
  await store.recordError('riot', 8, 'offline')
  await store.recordError('opgg', 8, 'offline')
  expect(texts()).toEqual(['riot  answering', 'riot  offline', 'opgg  offline', 'riot  answering', 'riot  offline times=3'])
  // The state of the source is kept as before.
  expect((await store.sources())[0]).toMatchObject({ lastSuccessAt: 7, lastErrorAt: 8, lastError: 'offline' })
  await world.close()
})

it('@spec SET-015.S1 start, page, load and end are each a line, in this order, to the second', () => {
  logScreen('overview')
  const load = createLoadLog('update', 'matches')
  load.end()
  load.begin({ accounts: 1 })
  load.begin({ accounts: 1 })
  vi.advanceTimersByTime(4_000)
  load.count(3)
  load.fail()
  load.end()
  load.end()
  closeLog()
  expect(linesOf(file)).toEqual([
    '2026-12-29 18:05:00  app  start version=1.2.3 system=win32 10.0.26300 x64',
    '2026-12-29 18:05:00  page  opened overview',
    '2026-12-29 18:05:00  update  begin accounts=1',
    '2026-12-29 18:05:04  update  done matches=3 failed=1 seconds=4',
    '2026-12-29 18:05:04  app  end',
  ])
})

it('@spec SET-015 only a call that takes longer than one second is written', () => {
  logCall('getOverview', 1_000)
  logCall('getAnalysis', 1_001)
  expect(texts()).toEqual(['call getAnalysis  slow ms=1001'])
})

it('@spec SET-015.S2 SET-015.S3 a load of 1,000 matches writes its beginning, every hundredth match and its end, and names the account by a number', async () => {
  const world = createWorld()
  await world.service.submitKey(KEY)
  const player = world.riot.player('Rowan')
  for (let i = 1_000; i > 0; i--) world.riot.play([player], { startedAt: world.now() - i * HOUR, minutes: 14 })
  await world.add('Rowan#EUW')
  const load = texts().filter((line) => line.startsWith('update  '))
  expect(load).toEqual([
    'update  begin accounts=1',
    expect.stringMatching(/^update {2}listed account=\d+ new=1000$/),
    ...Array.from({ length: 10 }, (_, i) => `update  progress matches=${(i + 1) * 100}`),
    expect.stringMatching(/^update {2}done matches=1000 seconds=\d+$/),
  ])
  expect(lines().length).toBeLessThan(25)
  expect(readFileSync(file, 'utf8')).not.toMatch(/Rowan|EUW|puuid|RGAPI/i)
  await world.close()
}, 120_000)

it('@spec SET-015.S3 a load of a team names team, players and accounts by their numbers only', async () => {
  const world = createWorld()
  await world.service.submitKey(KEY)
  for (const name of ['Rowan', 'Birch']) world.riot.play([world.riot.player(name)], { startedAt: world.now() - HOUR, minutes: 14 })
  const member = (name: string) => ({ id: null, name, me: false, role: null, substitute: false, riotIds: [`${name}#EUW`] })
  await world.store.teams.save(
    { id: null, kind: 'enemy', name: 'Alpine Owls', region: 'euw1', players: ['Rowan', 'Birch', 'Nobody'].map(member) },
    world.now(),
  )
  world.teamLoad.start()
  await world.idle()
  const all = texts().join('\n')
  expect(all).toMatch(/teams {2}begin teams=1 players=3 accounts=3/)
  expect(all).toMatch(/teams {2}notFound account=[1-9]/)
  expect(all.match(/teams {2}listed team=[1-9]\d* player=[1-9]\d* account=[1-9]\d* new=1/g)).toHaveLength(2)
  expect(all).toMatch(/teams {2}done matches=2( failed=\d+)? seconds=\d+/)
  expect(readFileSync(file, 'utf8')).not.toMatch(/Rowan|Birch|Nobody|Owls|EUW|RGAPI/i)
  await world.close()
})

it('@spec SET-016.S1 a crash is in a file of its own at once, with the fault, its places and the last 200 lines', () => {
  for (let i = 0; i < 300; i++) logStep('update', 'progress', { matches: i })
  const stack = 'TypeError: x\n    at a (file:///C:/x/out/main/main.js:10:5)\n    at b (file:///C:/x/out/main/main.js:20:7)'
  logCrash('app', Object.assign(new TypeError('x'), { stack }))
  expect(crashFiles()).toEqual(['crash-2026-12-29_18-05-00-000.log'])
  const text = newestCrash().split('\n').slice(0, -1)
  expect(text.slice(0, 7)).toEqual([
    'Crash of League Team Planner 1.2.3 on win32 10.0.26300 x64',
    'Time: 2026-12-29 18:05:00',
    'Fault: app  crash TypeError main:10:5',
    'Places in the code:',
    '  main:10:5',
    '  main:20:7',
    'Last lines of the log:',
  ])
  expect(text.slice(7)).toHaveLength(200)
  expect(text.at(-1)).toBe('2026-12-29 18:05:00  app  crash TypeError main:10:5')
  expect(text[7]).toContain('matches=101')
})

it('@spec SET-016 a process of the page that is gone is a crash, and so is an error that leaves nothing of the page', () => {
  logGone('oom', -536870904)
  expect(newestCrash()).toContain('Fault: page  crash oom code=-536870904')
  vi.advanceTimersByTime(1)
  logPageError('TypeError', 'TypeError: x\n    at app://planner/assets/index-a.js:1:200', true)
  expect(newestCrash()).toContain('Fault: page  crash TypeError index:1:200')
  expect(crashFiles()).toHaveLength(2)
})

it('@spec SET-016.S3 the newest five crash files stay, and no other file is deleted', () => {
  const other = ['crash-mine.log', 'crash-2020-01-01.log', 'crash-2020-01-01_00-00-00-000.log.txt']
  for (const name of other) writeFileSync(join(folder, name), 'mine')
  for (let i = 1; i <= 6; i++) {
    vi.advanceTimersByTime(MINUTE)
    logCrash('app', faultAt(i))
  }
  const own = crashFiles().filter((name) => !other.includes(name))
  expect(own.map((name) => name.slice(17, 22))).toEqual(['18-07', '18-08', '18-09', '18-10', '18-11'])
  for (const name of other) expect(existsSync(join(folder, name)), name).toBe(true)
})

it('@spec SET-016.S3 SET-014.S5 a fault that comes back again and again does not push the other crashes out', () => {
  logCrash('app', faultAt(1))
  for (let i = 0; i < 50; i++) {
    vi.advanceTimersByTime(1_000)
    logCrash('app', faultAt(2))
  }
  expect(crashFiles()).toHaveLength(2)
})

it('@spec SET-016.S2 after a crash the app has something to tell, at once and at the next start, until it is dismissed or copied', () => {
  expect(crashToTell()).toBe(false)
  logCrash('app', faultAt(1))
  expect(crashToTell()).toBe(true)
  closeLog()
  open()
  expect(crashToTell()).toBe(true)
  forgetCrash()
  closeLog()
  open()
  expect(crashToTell()).toBe(false)
  logCrash('app', faultAt(2))
  dismissCrash()
  expect(crashToTell()).toBe(false)
  // The same fault again: no second file within the hour, but it is told again.
  logCrash('app', faultAt(2))
  expect(crashToTell()).toBe(true)
  dismissCrash()
  closeLog()
  open()
  expect(crashToTell()).toBe(false)
})

it('@spec SET-016.S4 the next start notes that the app did not end by itself', () => {
  // As after a loss of power: nothing closes the log.
  open()
  expect(texts()).toEqual(['app  notEnded'])
  closeLog()
  open()
  expect(texts()).toEqual(['app  notEnded', 'app  end'])
})

it('@spec SET-017.S1 the copied text says what is wanted and ends with the newest line', () => {
  for (let i = 0; i < 400; i++) logStep('update', 'progress', { matches: i })
  logWord('riot', 'server')
  const text = reportText(STORED).split('\n')
  expect(text[0]).toBe('Something went wrong in this app: please find the cause in what follows and say how to fix it.')
  expect(text).toContain('App: League Team Planner 1.2.3 on win32 10.0.26300 x64, a desktop app made with Electron and TypeScript')
  expect(text).toContain('Stored: matches 123, accounts 4, teams 2')
  expect(text).toContain('The last 300 lines of the log, the newest at the end:')
  expect(text.at(-1)).toBe('2026-12-29 18:05:00  riot  server')
  expect(text.length - text.indexOf('The last 300 lines of the log, the newest at the end:') - 1).toBe(300)
  expect(text).not.toContain('The last crash:')
  expect(reportText(null)).toContain('Stored: the data could not be read')
})

it('@spec SET-017 the last crash is in the text for a day, with its lines only when they are no longer among the last ones', () => {
  logStep('update', 'begin', { accounts: 7 })
  logCrash('app', faultAt(1))
  const near = reportText(STORED)
  expect(near).toContain('The last crash:\nCrash of League Team Planner 1.2.3')
  expect(near.match(/update {2}begin accounts=7/g)).toHaveLength(1)
  for (let i = 0; i < 400; i++) logStep('update', 'progress', { matches: i })
  expect(reportText(STORED).match(/update {2}begin accounts=7/g)).toHaveLength(1)
  expect(reportText(STORED)).toContain('Last lines of the log:')
  vi.advanceTimersByTime(25 * HOUR)
  expect(reportText(STORED)).not.toContain('The last crash:')
})

it('@spec SET-017.S3 with an empty log the text says so', () => {
  writeFileSync(file, '')
  expect(reportText(STORED).split('\n').at(-1)).toBe('The log is empty.')
})

it('@spec SET-014 a log that cannot be written stops nothing', () => {
  openLog(join(file, 'nowhere', 'planner.log'))
  expect(() => {
    logWord('riot', 'server')
    logCrash('app', faultAt(1))
    logGone('crashed', 1)
    logScreen('pool')
    forgetCrash()
    reportText(STORED)
  }).not.toThrow()
  expect(dirname(file)).toBe(folder)
})
