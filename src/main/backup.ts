// All data of the player as one file: saving it, and bringing such a file back. spec: SET-026, SET-027
import { randomUUID } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, renameSync, rmSync, statSync } from 'node:fs'
import { chmod, copyFile, open as openFile, rename, rm } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import type { BackupNumbers, BackupSide, DataProblem, RestoreProblem, RestoreResult, SaveResult } from '../core/types'
import { examine, openStore, type Store } from '../data/store'
import { logError, logWord } from './log'
import { attempt, beforeRestore, flush, freeName, hashOf, hasLog, heldFiles, reasonOf, sameFolder, SIDES, STAGED, tryToWrite, whereIs } from './storage'

const removeSides = async (file: string) => {
  for (const end of SIDES) await rm(file + end, { force: true })
}
const remove = async (file: string) => {
  await rm(file, { force: true })
  await removeSides(file)
}

/** What Windows says while a virus scanner or another program holds a file for a moment. */
const HELD_UP = ['EPERM', 'EACCES', 'EBUSY']
/** Between the tries, together just under two seconds. */
const PAUSES = [100, 200, 300, 500, 800]
const isHeldUp = (error: unknown) => HELD_UP.includes((error as { code?: string }).code ?? '')

/** Renaming and deleting are tried again for a short while when a file is held up. spec: SET-027 */
async function persist<T>(step: () => Promise<T>, pause: (ms: number) => Promise<unknown>): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await step()
    } catch (error) {
      if (i === PAUSES.length || !isHeldUp(error)) throw error
      await pause(PAUSES[i]!)
    }
  }
}

/** The same at the start, where nothing else runs yet. */
function persistNow(step: () => void): void {
  for (let i = 0; ; i++) {
    try {
      return step()
    } catch (error) {
      if (i === PAUSES.length || !isHeldUp(error)) throw error
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, PAUSES[i])
    }
  }
}

/** Also behind a junction, another spelling or a hard link. */
function isSameFile(a: string, b: string): boolean {
  const where = (file: string) => (existsSync(file) ? whereIs(file) : join(whereIs(dirname(file)), basename(file)))
  if (sameFolder(where(a), where(b))) return true
  const [one, other] = [a, b].map((file) => statSync(file, { bigint: true, throwIfNoEntry: false }))
  return one !== undefined && other !== undefined && one.dev === other.dev && one.ino === other.ino
}
const isInUse = (file: string, data: string) => ['', ...SIDES].some((end) => isSameFile(file, data + end))

/** What kind of failure it was, in the words of saving and bringing back. */
function why(error: unknown): 'full' | 'notWritable' | 'failed' {
  const reason = reasonOf(error)
  return reason === 'full' || reason === 'notWritable' ? reason : 'failed'
}

/** spec: SET-026.S1 — "League Team Planner 2027-01-01.sqlite", with the day of this PC. */
export function savedName(at: number): string {
  const day = new Date(at)
  const two = (value: number) => String(value).padStart(2, '0')
  return `League Team Planner ${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())}.sqlite`
}

interface Saving {
  /** The place the player chose. */
  target: string
  /** The data file in use. */
  data: string
  /** Writes the data of one moment into a new file. */
  write(file: string): Promise<void>
}

/** spec: SET-026 — written under a name of its own beside the place, and renamed only when it is complete. */
export async function saveData({ target, data, write }: Saving): Promise<SaveResult> {
  const part = `${target}.${randomUUID()}.part`
  try {
    // A file with a log beside it is in use by a program, or was not closed by it.
    if (isInUse(target, data) || hasLog(target)) {
      logWord('storage', 'inUse')
      return { ok: false, reason: 'inUse' }
    }
    await tryToWrite(dirname(target))
    await write(part)
    await flush(part)
    await rename(part, target)
    return { ok: true, file: target, size: statSync(target).size, savedAt: Date.now() }
  } catch (error) {
    await attempt(() => remove(part))
    return { ok: false, reason: why(error) }
  }
}

/** spec: SET-027.S1 */
export async function numbersOf(store: Store): Promise<BackupNumbers> {
  return {
    matches: await store.countMatches(),
    accounts: (await store.accounts()).filter(({ removedAt }) => removedAt === null).length,
    teams: (await store.teams.list()).length,
  }
}

interface Looking {
  /** The file the player chose. It is read, never opened as data and never written. */
  file: string
  data: string
  migrations: string
  /** Tests put a fault here. */
  copy?: (from: string, to: string) => Promise<void>
}

export type Looked = { ok: true; staged: string; saved: BackupSide } | { ok: false; reason: RestoreProblem }

/**
 * spec: SET-027.S1, S4, S5 — copies the file beside the data, then checks and converts the copy. So the chosen file stays
 * as it is, what is shown is what will be brought back, and everything that can be wrong with it shows before the present
 * data is touched.
 */
export async function lookAtSaved({ file, data, migrations, copy = copyFile }: Looking): Promise<Looked> {
  const staged = join(dirname(data), `planner-restore-${randomUUID()}.part`)
  const refuse = async (reason: RestoreProblem): Promise<Looked> => {
    logWord('storage', reason)
    await attempt(() => remove(staged))
    return { ok: false, reason }
  }
  try {
    if (isInUse(file, data)) return await refuse('inUse')
    // The file alone would lack what is in its log.
    if (hasLog(file)) return await refuse('damaged')
    const changedAt = statSync(file).mtimeMs
    // Asked first, so that a file that may not be read is not told as a place that may not be written.
    try {
      const handle = await openFile(file, 'r')
      await handle.read(Buffer.alloc(1), 0, 1, 0).finally(() => handle.close())
    } catch (error) {
      reasonOf(error)
      return await refuse('failed')
    }
    await copy(file, staged)
    // A protected file, as on a disc, would give a protected copy.
    await chmod(staged, 0o666)
    if ((await hashOf(file)) !== (await hashOf(staged))) return await refuse('failed')
    const problem = examine(staged, migrations)
    if (problem !== null) return await refuse(problem)
    let cause: unknown
    const opened = openStore(staged, migrations, false, false, (error) => (cause = error))
    if (!opened.ok) return await refuse(opened.problem === 'unreadable' ? 'damaged' : why(cause))
    let saved: BackupNumbers
    try {
      saved = await numbersOf(opened.store)
    } finally {
      opened.store.close()
    }
    if (hasLog(staged)) return await refuse('failed')
    await removeSides(staged)
    await flush(staged)
    return { ok: true, staged, saved: { ...saved, changedAt } }
  } catch (error) {
    await attempt(() => remove(staged))
    return { ok: false, reason: why(error) }
  }
}

/**
 * The saved file that was looked at, as a copy beside the data. Only the newest look counts: what an earlier one finds, after
 * another one was begun or it was discarded, is thrown away. spec: SET-027.S1, S8
 */
export function createLooks() {
  let newest = 0
  let kept: { token: number; staged: string; folder: string } | null = null
  function drop(staged: string): void {
    try {
      rmSync(staged, { force: true })
    } catch (error) {
      // The next start takes it away.
      logError('storage', error)
    }
  }
  function end(): void {
    newest++
    const old = kept
    kept = null
    if (old) drop(old.staged)
  }
  /** The number of a new look. */
  function begin(): number {
    end()
    return newest
  }
  return {
    end,
    begin,
    /** The dialog with this number was closed. It may say so late, when a newer look has begun: then this does nothing. */
    discard(token: number): void {
      if (token === newest) end()
    },
    async look(input: Looking, token = begin()): Promise<(Looked & { token: number }) | null> {
      if (token !== newest) return null
      const result = await lookAtSaved(input)
      if (token !== newest) {
        if (result.ok) drop(result.staged)
        return null
      }
      if (result.ok) kept = { token, staged: result.staged, folder: dirname(input.data) }
      return { ...result, token }
    },
    /** The copy that the dialog with this number showed, once. Null for any other. */
    take(token: number, folder: string): string | null {
      if (kept?.token !== token || !sameFolder(kept.folder, folder)) return null
      const { staged } = kept
      kept = null
      return staged
    },
  }
}

/** Gives a complete copy of the previous data that waits for its name one, never over a file that is there. */
function keepHeld(data: string): void {
  const { held } = heldFiles(data)
  if (!existsSync(held) || !existsSync(data)) return
  const place = beforeRestore(data)
  try {
    persistNow(() => renameSync(held, freeName(place)))
  } catch {
    persistNow(() => renameSync(held, freeName(place, true)))
  }
}

/** Out of the way under a name of its own with its logs, or not at all. Never written over or deleted. spec: SET-008 */
function setAside(data: string): void {
  const aside = freeName(join(dirname(data), 'planner-not-opened.sqlite'), true)
  const moved: string[] = []
  try {
    for (const end of ['', ...SIDES]) {
      if (!existsSync(data + end)) continue
      persistNow(() => renameSync(data + end, aside + end))
      moved.push(end)
    }
  } catch (error) {
    for (const end of moved.reverse()) persistNow(() => renameSync(aside + end, data + end))
    throw error
  }
}

/** spec: SET-027.S6 — only on the player's click, or when there is no data file at all. */
export function usePrevious(data: string): void {
  const { held } = heldFiles(data)
  if (!existsSync(held)) return
  setAside(data)
  persistNow(() => renameSync(held, data))
}

/** At the start, before the data is opened: clears up after a run that was cut off while it brought a file back. */
export function tidyRestore(data: string): void {
  try {
    const folder = dirname(data)
    if (!existsSync(folder)) return
    const { part, held } = heldFiles(data)
    for (const name of readdirSync(folder)) {
      if (STAGED.test(name) || name === basename(part)) rmSync(join(folder, name), { force: true })
    }
    if (!existsSync(held)) return
    // A drive that does not rename in one step can be cut off with no data file at all.
    if (!existsSync(data)) usePrevious(data)
    // The data was never replaced.
    else if (readFileSync(held).equals(readFileSync(data))) persistNow(() => rmSync(held))
  } catch (error) {
    logError('storage', error)
  }
}

/** spec: SET-027.S6 — opens the data at the start and after "Try again". Data that does not open is left as it is. */
export function openTidied(data: string, open: () => DataProblem | null): DataProblem | null {
  tidyRestore(data)
  // It could not be put back just now: opening would start with empty data where a missing file may be a first start.
  if (!existsSync(data) && existsSync(heldFiles(data).held)) return 'blocked'
  const problem = open()
  if (problem === null) {
    try {
      keepHeld(data)
    } catch (error) {
      logError('storage', error)
    }
  }
  return problem
}

interface Restoring {
  data: string
  /** The checked and converted copy of the chosen file. */
  staged: string
  /** Finishes everything that uses the data that is open, and closes it. */
  close(): Promise<void>
  /** Opens the data and uses it from now on. Says so when that is not possible. */
  open(): DataProblem | null
  /** Goes back to the data as it is in the folder. Says so when that is not possible. */
  reopen(): DataProblem | null
  /** Tests put a fault here. */
  copy?: (from: string, to: string) => Promise<void>
  move?: (from: string, to: string) => Promise<void>
  pause?: (ms: number) => Promise<unknown>
}

/**
 * spec: SET-027 — safe in this order: the data file is only ever replaced by one rename of a complete, checked file, and
 * only after a complete copy of it is beside it; that copy gets its name last, when the new data is open. So after a failure or a power cut the old or the new data is in use, and the other one is still there.
 */
export async function restoreData({ data, staged, close, open, reopen, copy = copyFile, move = rename, pause = wait }: Restoring): Promise<RestoreResult> {
  const { part, held } = heldFiles(data)
  let closed = false
  let holding = false
  let switched = false
  const renamed = (from: string, to: string) => persist(() => move(from, to), pause)
  const cleared = (step: () => Promise<unknown>) => persist(step, pause)
  try {
    if (!existsSync(staged)) throw new Error('The file that was looked at is gone')
    closed = true
    await close()
    // After closing, SQLite has put its log into the data file. If not, the file alone is not the data.
    if (hasLog(data)) throw new Error('The log of the data is still there')
    // One that a cut left behind must not be written over.
    keepHeld(data)
    await copy(data, part)
    if ((await hashOf(data)) !== (await hashOf(part))) throw new Error('The copy differs')
    await flush(part)
    await renamed(part, held)
    holding = true
    // A log of the old data must never be applied to the new one.
    await cleared(() => removeSides(data))
    await renamed(staged, data)
    switched = true
    const problem = open()
    if (problem !== null) {
      logWord('storage', problem)
      return await giveUp(problem)
    }
    return { ok: true, kept: await nameHeld(true) }
  } catch (error) {
    return await giveUp(why(error))
  }

  /**
   * Returns the name the copy of the previous data has then. Only after a restore that worked does it take the place of an
   * earlier one (SET-027.S3), and not when that one has a log that holds something.
   */
  async function nameHeld(replace: boolean): Promise<string> {
    const place = beforeRestore(data)
    const taken = async () => {
      await cleared(() => removeSides(place))
      await renamed(held, place)
    }
    if (replace && !hasLog(place) && (await attempt(taken))) return basename(place)
    for (const timed of [false, true]) {
      const other = freeName(place, timed)
      if (await attempt(() => renamed(held, other))) return basename(other)
    }
    return basename(held)
  }

  /** Puts the data of before back in use, and says what came of it. */
  async function giveUp(reason: Extract<RestoreResult, { ok: false }>['reason']): Promise<RestoreResult> {
    if (switched) {
      await attempt(close)
      switched = !(await attempt(async () => {
        await cleared(() => removeSides(data))
        await renamed(held, data)
      }))
    }
    await attempt(() => cleared(() => rm(part, { force: true })))
    // Before the switch it only repeats the data file.
    if (holding && !switched) await attempt(() => cleared(() => rm(held, { force: true })))
    await attempt(() => cleared(() => remove(staged)))
    let problem: DataProblem | null = 'blocked'
    if (closed) await attempt(() => (problem = reopen()))
    if (!switched) return { ok: false, reason }
    // The old data could not be put back. With the new data open, the app goes on with it.
    return problem === null ? { ok: true, kept: await nameHeld(false) } : { ok: false, reason: 'stuck' }
  }
}
