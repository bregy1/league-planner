import type { RenderProcessGoneDetails } from 'electron'
import { appendFileSync, existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { constants } from 'node:os'
import type { DataProblem, FolderResult, Problem, SourceId } from '../core/types'
import type { Store } from '../data/store'
import { SourceError } from '../sources/http'

export const LOG_SIZE = 1_000_000
/** The same failure at the same place is no news for so long. */
const QUIET = 60 * 60_000

type Place = SourceId | 'app' | 'page' | 'data' | 'storage' | 'key' | 'pictures' | 'update' | 'teams' | 'counters' | 'results' | `call ${string}`
type Word = Problem | DataProblem | Extract<FolderResult, { ok: false }>['reason'] | RenderProcessGoneDetails['reason']

let file: string | undefined
const lastAt = new Map<string, number>()

/** Until this is called, as in most tests, nothing is written. spec: SET-014 */
export function openLog(path: string): void {
  file = path
  lastAt.clear()
}

/** What fails from now on fails because the app ends. */
export const closeLog = () => (file = undefined)

/** Half of a full file goes, the older one. spec: SET-014.S3 */
function makeRoom(path: string): void {
  if (!existsSync(path) || statSync(path).size < LOG_SIZE) return
  const text = readFileSync(path, 'utf8')
  const end = text.indexOf('\n', text.length / 2)
  writeFileSync(path, end < 0 ? '' : text.slice(end + 1))
}

function write(place: Place, kind: string): void {
  if (file === undefined) return
  const now = Date.now()
  const what = `${place}  ${kind}`
  if (now - (lastAt.get(what) ?? -Infinity) < QUIET) return
  lastAt.set(what, now)
  try {
    makeRoom(file)
    // This language writes the date as 2026-12-29 18:05:00.
    appendFileSync(file, `${new Date(now).toLocaleString('sv')}  ${what}\n`)
  } catch (error) {
    // A log that cannot be written stops nothing.
    console.error(error)
  }
}

const NAMES = ['TypeError', 'RangeError', 'ReferenceError', 'SyntaxError', 'TimeoutError', 'SqliteError', 'ZodError']
const isCode = (code: string) => Object.hasOwn(constants.errno, code) || /^(SQLITE|ERR)_[A-Z_]+$/.test(code)
/** The files of the app itself, and what the log calls them. */
const FRAME = /[\\/](main|preload|index)[\w-]*\.c?js:(\d{1,7}):(\d{1,7})/

/**
 * spec: SET-014.S1 — only words that stand in the code of the app, and the place in it. Never the message of an error:
 * it can hold the key, a Riot ID or an address with one.
 */
function kindOf(error: unknown): string {
  if (error instanceof SourceError) return error.problem
  const { name, code, stack, cause } = (error ?? {}) as { name?: unknown; code?: unknown; stack?: unknown; cause?: { code?: unknown } }
  const known = [code, cause?.code].find((each) => typeof each === 'string' && isCode(each))
  const [, script, line, column] = FRAME.exec(String(stack)) ?? []
  return [NAMES.find((each) => each === name) ?? 'Error', known, script && `${script}:${line}:${column}`].filter(Boolean).join(' ')
}

export const logWord = (place: Place, word: Word) => write(place, word)

export function logError(place: Place, error: unknown): void {
  console.error(error)
  write(place, kindOf(error))
}

/** An error of the pages, which arrives as text. */
export const logPageError = (name: string, stack: string) => write('page', kindOf({ name, stack }))

/** The store, but what happens to the sources gets into the log as well. */
export const withLog = (store: Store): Store => ({
  ...store,
  recordSuccess(source, ...rest) {
    // When it fails again after this, that is news.
    for (const what of lastAt.keys()) if (what.startsWith(`${source} `)) lastAt.delete(what)
    return store.recordSuccess(source, ...rest)
  },
  recordError(source, at, problem) {
    logWord(source, problem)
    return store.recordError(source, at, problem)
  },
})

/** So that there is something to show in the folder. spec: SET-014.S2 */
export function logFile(): string | undefined {
  try {
    if (file !== undefined) appendFileSync(file, '')
  } catch (error) {
    console.error(error)
  }
  return file
}
