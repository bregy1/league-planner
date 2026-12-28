import { mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { closeLog, LOG_SIZE, logError, logPageError, logWord, openLog, withLog } from '../../src/main/log'
import { SourceError } from '../../src/sources/http'
import { createWorld, HOUR, KEY, MINUTE } from './world'

const RIOT_ID = 'Rowan#EUW'
const ADDRESS = `https://europe.api.riotgames.com/riot/account/v1/accounts/by-riot-id/Rowan/EUW?api_key=${KEY}`

let file: string
beforeEach(() => {
  file = join(mkdtempSync(join(tmpdir(), 'ltp-log-')), 'planner.log')
  openLog(file)
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 29, 18, 5) })
})
afterEach(() => {
  closeLog()
  vi.useRealTimers()
  vi.restoreAllMocks()
})
const lines = () => readFileSync(file, 'utf8').split('\n').slice(0, -1)
const expectNothingSecret = () => expect(readFileSync(file, 'utf8')).not.toMatch(/RGAPI|1111|Rowan|EUW|http|riotgames|puuid/i)

it('@spec SET-014.S1 a line has the time, the place and the kind of the failure', () => {
  logWord('riot', 'server')
  logError('storage', Object.assign(new Error('no space left'), { code: 'ENOSPC', stack: '' }))
  const deep = 'TypeError: x\n    at read (C:\\Program Files\\Planner\\resources\\app.asar\\out\\main\\main.js:1234:56)\n    at main.js:1:1'
  logError('update', Object.assign(new TypeError('x'), { stack: deep }))
  logPageError('RangeError', 'RangeError: x\n    at app://planner/assets/index-Ab_1-c.js:12:3456')
  expect(lines()).toEqual([
    '2026-12-29 18:05:00  riot  server',
    '2026-12-29 18:05:00  storage  Error ENOSPC',
    '2026-12-29 18:05:00  update  TypeError main:1234:56',
    '2026-12-29 18:05:00  page  RangeError index:12:3456',
  ])
})

it('@spec SET-014.S1 NFR-SEC-001 no part of an error brings the key, a Riot ID or an address into the log', () => {
  const secret = `${KEY} ${RIOT_ID} ${ADDRESS}`
  logError('riot', new SourceError('rejected'))
  for (const text of [KEY, RIOT_ID, 'ROWAN', 'toString', ADDRESS, secret]) {
    vi.advanceTimersByTime(2 * HOUR)
    logError('update', Object.assign(new Error(text), { name: text, code: text, cause: { code: text, message: text }, stack: `${text}\n at ${text} (${text})` }))
    logError('teams', text)
    logError('teams', { message: text })
    logPageError(text, text)
  }
  logError('app', null)
  logError('app', undefined)
  expectNothingSecret()
  expect(new Set(lines().map((line) => line.slice(21)))).toEqual(new Set(['riot  rejected', 'update  Error', 'teams  Error', 'page  Error', 'app  Error']))
})

it('@spec SET-014 the same failure is written once an hour', () => {
  for (let minute = 0; minute < 90; minute++) {
    logWord('riot', 'offline')
    logWord('opgg', 'offline')
    vi.advanceTimersByTime(MINUTE)
  }
  expect(lines()).toHaveLength(4)
})

it('@spec SET-014.S1 what fails at a source is written, and again only after it answered', async () => {
  const world = createWorld()
  const store = withLog(world.store)
  await store.recordError('riot', 1, 'offline')
  await store.recordError('riot', 2, 'offline')
  await store.recordError('opgg', 2, 'offline')
  await store.recordSuccess('riot', 3)
  await store.recordError('riot', 4, 'offline')
  await store.recordError('opgg', 4, 'offline')
  expect(lines().map((line) => line.slice(21))).toEqual(['riot  offline', 'opgg  offline', 'riot  offline'])
  // The state of the source is kept as before.
  expect((await store.sources())[0]).toMatchObject({ lastSuccessAt: 3, lastErrorAt: 4, lastError: 'offline' })
  await world.close()
})

it('@spec SET-014.S3 at 1 MB the older half goes with the next line', () => {
  const line = (i: number) => `2026-12-29 10:00:00  riot  server ${String(i).padStart(15, '0')}\n`
  const count = LOG_SIZE / line(0).length
  const old = Array.from({ length: count }, (_, i) => line(i))
  writeFileSync(file, old.join(''))
  expect(statSync(file).size).toBe(LOG_SIZE)
  logWord('opgg', 'limit')
  const left = lines()
  expect(left.at(-1)).toBe('2026-12-29 18:05:00  opgg  limit')
  expect(left.at(-2)).toBe(old.at(-1)!.trimEnd())
  expect(Math.abs(left.length - count / 2)).toBeLessThan(3)
  // No line is cut into two.
  expect(left[0]).toBe(old[count - left.length + 1]!.trimEnd())
  vi.advanceTimersByTime(HOUR)
  logWord('opgg', 'limit')
  expect(lines()).toHaveLength(left.length + 1)
})

it('@spec SET-014 a log that cannot be written stops nothing', () => {
  openLog(join(file, 'nowhere', 'planner.log'))
  expect(() => logWord('riot', 'server')).not.toThrow()
})
