// spec: SET-014 to SET-017 — a line has only words that stand in the code of the app, numbers and places in the code.
import type { RenderProcessGoneDetails } from 'electron'
import { appendFileSync, existsSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { constants } from 'node:os'
import { dirname, join } from 'node:path'
import type { AiProblem } from '../core/ownAi'
import type { Api, DataProblem, FolderResult, RestoreProblem, Problem, Screen, SourceId } from '../core/types'
import type { Store } from '../data/store'
import { SourceError } from '../sources/http'

/** One of the two files of the log. spec: SET-014.S4 */
export const LOG_SIZE = 2_000_000
const MINUTE = 60_000
/** The same failure at the same place is no news for so long. spec: SET-014.S5 */
const QUIET = 60 * MINUTE
/** A call that takes longer is written down. spec: SET-015 */
const SLOW = 1_000
const CRASH_FILES = 5
const CRASH_LINES = 200
const REPORT_LINES = 300
const DAY = 24 * 60 * MINUTE
const CRASH_NAME = /^crash-\d{4}-\d\d-\d\d_\d\d-\d\d-\d\d-\d{3}\.log$/

/** What is loaded. */
type Loading = 'update' | 'gold' | 'teams' | 'normals' | 'kills' | 'minutes' | 'counters' | 'kits' | 'lanes' | 'results' | 'reality' | 'leagues'
type Place = SourceId | Loading | 'pastRanks' | 'live' | 'liveGame' | 'ask' | 'app' | 'page' | 'data' | 'storage' | 'key' | 'pictures' | 'updater' | `call ${keyof Api}`
type Word = Problem | AiProblem | DataProblem | Extract<FolderResult, { ok: false }>['reason'] | RestoreProblem
type Step = 'start' | 'end' | 'notEnded' | 'begin' | 'progress' | 'done' | 'stopped' | 'gaveUp' | 'listed' | 'notFound' | 'answering' | 'slow' | 'set' | 'closed' | 'opened' | 'copied' | 'sent' | 'read' | 'given' | 'taken' | 'asked' | 'lookedUp' | 'published'
/** Accounts, players and teams are named by their number only. spec: SET-015.S3 */
type Field =
  | 'account' | 'player' | 'team' | 'guest' | 'accounts' | 'players' | 'teams' | 'guests'
  | 'matches' | 'courses' | 'games' | 'champions' | 'requests' | 'new' | 'found' | 'failed' | 'seconds' | 'ms' | 'length'
export type Numbers = Partial<Record<Field, number>>

let file: string | undefined
let about = ''
/** By line: when it was written, how often it happened since, and for how long that is no news. */
const said = new Map<string, { at: number; missed: number; quiet: number }>()
/** The sources of which the last line said that they fail. False: they answer. None: not heard of yet. */
const failing = new Map<SourceId, boolean>()
/** A crash that the player has not been told of: of an earlier run, or of the page in this one. */
let toTell = false

const beside = (name: string) => join(dirname(file!), name)
const older = (path: string) => path.replace(/\.log$/, '.1.log')
// This language writes the date as 2026-12-29 18:05:00.
const timeOf = (at: number) => new Date(at).toLocaleString('sv')

/** A log that cannot be written stops nothing. */
function safely(action: () => void): void {
  try {
    action()
  } catch (error) {
    console.error(error)
  }
}

function line(text: string): void {
  if (file === undefined) return
  const path = file
  safely(() => {
    const next = `${timeOf(Date.now())}  ${text}\n`
    // A full file becomes the older one, and the one before that goes. spec: SET-014.S4
    if (existsSync(path) && statSync(path).size + next.length > LOG_SIZE) renameSync(path, older(path))
    appendFileSync(path, next)
  })
}

/** False when the same was written not long ago. It is counted then. spec: SET-014.S5 */
function fail(what: string): boolean {
  const now = Date.now()
  const last = said.get(what)
  if (last && now - last.at < last.quiet) {
    last.missed++
    return false
  }
  said.set(what, { at: now, missed: 0, quiet: QUIET })
  line(last?.missed ? `${what} times=${last.missed + 1}` : what)
  return true
}

const numbersOf = (numbers: Numbers) =>
  Object.entries(numbers)
    .filter(([, value]) => Number.isFinite(value))
    .map(([name, value]) => ` ${name}=${value}`)
    .join('')

export const logStep = (place: Place, step: Step, numbers: Numbers = {}) => line(`${place}  ${step}${numbersOf(numbers)}`)

/** spec: SET-015 */
export const logScreen = (screen: Screen) => line(`page  opened ${screen}`)

export function logCall(name: keyof Api, ms: number): void {
  if (ms > SLOW) logStep(`call ${name}`, 'slow', { ms })
}

/**
 * One load: its beginning, every hundredth piece and its end. Nothing is written for a load that never begins.
 * spec: SET-015.S2
 */
export function createLoadLog(place: Loading, counted: 'matches' | 'courses' | 'games' | 'champions' | 'requests') {
  let since: number | undefined
  let done = 0
  let failed = 0
  return {
    /** True when this call began it. */
    begin(numbers?: Numbers): boolean {
      if (since !== undefined) return false
      since = Date.now()
      done = failed = 0
      logStep(place, 'begin', numbers)
      return true
    },
    /** Something was begun to be asked for, and it has not ended. spec: SET-028 */
    isOpen: () => since !== undefined,
    count(pieces = 1): void {
      const before = done
      done += pieces
      if (Math.floor(done / 100) > Math.floor(before / 100)) logStep(place, 'progress', { [counted]: done })
    },
    fail: () => void failed++,
    end(how: 'done' | 'stopped' | 'gaveUp' = 'done', numbers: Numbers = {}): void {
      if (since === undefined) return
      const seconds = Math.round((Date.now() - since) / 1000)
      logStep(place, how, { ...numbers, [counted]: done, ...(failed > 0 && { failed }), seconds })
      since = undefined
    },
  }
}

/**
 * Until this is called, as in most tests, nothing is written. `version` and `system` say what runs.
 * spec: SET-014, SET-015, SET-016.S4
 */
export function openLog(path: string, version = '', system = ''): void {
  file = path
  // Only what a version number or the name of a system is made of.
  const plain = (text: string) => text.replace(/[^\w. -]/g, '')
  about = `${plain(version)} on ${plain(system)}`
  said.clear()
  failing.clear()
  safely(() => {
    toTell = existsSync(beside('planner.crashed'))
    // Still there: the last run could not take it away, so it did not end by itself.
    if (existsSync(beside('planner.running'))) logStep('app', 'notEnded')
    writeFileSync(beside('planner.running'), '')
  })
  line(`app  start version=${plain(version)} system=${plain(system)}`)
}

/** The app ends by itself. What fails from now on fails because of that. */
export function closeLog(): void {
  if (file === undefined) return
  logStep('app', 'end')
  safely(() => rmSync(beside('planner.running'), { force: true }))
  file = undefined
}

const NAMES = ['TypeError', 'RangeError', 'ReferenceError', 'SyntaxError', 'TimeoutError', 'SqliteError', 'ZodError']
const isCode = (code: string) => Object.hasOwn(constants.errno, code) || /^(SQLITE|ERR)_[A-Z_]+$/.test(code)
/** The files of the app itself, and what the log calls them. */
const FRAMES = /[\\/](main|preload|index)[\w-]*\.c?js:(\d{1,7}):(\d{1,7})/g

const placesOf = (stack: unknown) => [...String(stack).matchAll(FRAMES)].map(([, script, row, column]) => `${script}:${row}:${column}`)

/**
 * spec: SET-014.S1 — only words that stand in the code of the app, and the place in it. Never the message of an error:
 * it can hold the key, a Riot ID or an address with one.
 */
function kindOf(error: unknown): string {
  if (error instanceof SourceError) return error.problem
  const { name, code, stack, cause } = (error ?? {}) as { name?: unknown; code?: unknown; stack?: unknown; cause?: { code?: unknown } }
  const known = [code, cause?.code].find((each) => typeof each === 'string' && isCode(each))
  return [NAMES.find((each) => each === name) ?? 'Error', known, placesOf(stack)[0]].filter(Boolean).join(' ')
}

export const logWord = (place: Place, word: Word) => void fail(`${place}  ${word}`)

export function logError(place: Place, error: unknown): void {
  console.error(error)
  safely(() => fail(`${place}  ${kindOf(error)}`))
}

const crashFiles = () => readdirSync(dirname(file!)).filter((name) => CRASH_NAME.test(name)).sort()

const linesOf = (path: string) => (existsSync(path) ? readFileSync(path, 'utf8').split('\n').filter(Boolean) : [])
/** The newest lines of both files. */
function lastLines(most: number): string[] {
  const now = linesOf(file!)
  return (now.length < most ? [...linesOf(older(file!)), ...now] : now).slice(-most)
}

/**
 * spec: SET-016 — the line in the log and a file of its own, at once, because the app may end right after. A fault that
 * happens again and again gets one file an hour, so that it does not push out the others.
 */
function crash(what: () => { fault: string; places: string[] }): void {
  if (file === undefined) return
  safely(() => {
    const { fault, places } = what()
    const isNews = fail(fault)
    writeFileSync(beside('planner.crashed'), '')
    toTell = true
    if (!isNews) return
    const now = Date.now()
    const stamp = `${timeOf(now).replace(' ', '_').replaceAll(':', '-')}-${String(now % 1000).padStart(3, '0')}`
    const text = [
      `Crash of League Team Planner ${about}`,
      `Time: ${timeOf(now)}`,
      `Fault: ${fault}`,
      'Places in the code:',
      ...(places.length > 0 ? places.map((place) => `  ${place}`) : ['  none known']),
      'Last lines of the log:',
      ...lastLines(CRASH_LINES),
    ]
    writeFileSync(beside(`crash-${stamp}.log`), `${text.join('\n')}\n`)
    // spec: SET-016.S3
    for (const name of crashFiles().slice(0, -CRASH_FILES)) rmSync(beside(name), { force: true })
  })
}

export function logCrash(place: 'app' | 'page', error: unknown): void {
  console.error(error)
  crash(() => ({ fault: `${place}  crash ${kindOf(error)}`, places: placesOf((error as { stack?: unknown } | null)?.stack) }))
}

/** The process of the page is gone. */
export const logGone = (reason: RenderProcessGoneDetails['reason'], exitCode: number) =>
  crash(() => ({ fault: `page  crash ${reason} code=${Number(exitCode)}`, places: [] }))

/** An error of the pages, which arrives as text. `fatal`: nothing of the page is left. */
export function logPageError(name: string, stack: string, fatal = false): void {
  if (fatal) logCrash('page', { name, stack })
  else safely(() => fail(`page  ${kindOf({ name, stack })}`))
}

/** spec: SET-016.S2 */
export const crashToTell = () => toTell

/** The player has been told, or has copied it. */
export function forgetCrash(): void {
  if (file !== undefined) safely(() => rmSync(beside('planner.crashed'), { force: true }))
}

export function dismissCrash(): void {
  forgetCrash()
  toTell = false
}

export interface Stored {
  matches: number
  accounts: number
  teams: number
}

/** The newest crash, if it is from the last day: without its lines of the log when those follow anyway. */
function recentCrash(log: string[]): string[] {
  const name = crashFiles().at(-1)
  if (name === undefined) return []
  const [, day, hour, minute, second] = /^crash-(.{10})_(\d\d)-(\d\d)-(\d\d)/.exec(name)!
  if (Date.now() - Date.parse(`${day}T${hour}:${minute}:${second}`) > DAY) return []
  const text = linesOf(beside(name))
  const at = text.indexOf('Last lines of the log:')
  return ['', 'The last crash:', ...(log.includes(text.at(-1)!) ? text.slice(0, at) : text)]
}

/**
 * The one text to hand to somebody who is to find the fault. It is for a developer or an AI, so it is English in every
 * language of the app. spec: SET-017
 */
export function reportText(stored: Stored | null): string {
  let log: string[] = []
  let crashed: string[] = []
  safely(() => {
    if (file === undefined) return
    log = lastLines(REPORT_LINES)
    crashed = recentCrash(log)
  })
  return [
    'Something went wrong in this app: please find the cause in what follows and say how to fix it.',
    '',
    `App: League Team Planner ${about}, a desktop app made with Electron and TypeScript`,
    stored ? `Stored: matches ${stored.matches}, accounts ${stored.accounts}, teams ${stored.teams}` : 'Stored: the data could not be read',
    'A line of the log: local time, place, what happened. Accounts, players and teams are numbers. Places such as main:12:3 are line and column in the built main.js; index is the script of the page.',
    ...crashed,
    '',
    ...(log.length > 0 ? [`The last ${log.length} lines of the log, the newest at the end:`, ...log] : ['The log is empty.']),
  ].join('\n')
}

/** The store, but what happens to the sources gets into the log as well. */
export const withLog = (store: Store): Store => ({
  ...store,
  recordSuccess(source, ...rest) {
    // spec: SET-015 — it starts to answer.
    if (failing.get(source) !== false) {
      failing.set(source, false)
      logStep(source, 'answering')
    }
    // When it fails again after this, that is news. Not at once, because a source can change between both with every request.
    for (const [what, last] of said) if (what.startsWith(`${source} `)) last.quiet = MINUTE
    return store.recordSuccess(source, ...rest)
  },
  recordError(source, at, problem) {
    if (fail(`${source}  ${problem}`)) failing.set(source, true)
    return store.recordError(source, at, problem)
  },
})

/** So that there is something to show in the folder. spec: SET-014.S2 */
export function logFile(): string | undefined {
  safely(() => file !== undefined && appendFileSync(file, ''))
  return file
}
