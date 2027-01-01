// All data of the player as one file: saving it, and bringing such a file back. spec: SET-026, SET-027
import { randomUUID } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, renameSync, rmSync, statSync } from 'node:fs'
import { chmod, copyFile, rename, rm } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import type { BackupNumbers, BackupSide, DataProblem, RestoreProblem, RestoreResult, SaveResult } from '../core/types'
import { examine, openStore, type Store } from '../data/store'
import { logError, logWord } from './log'
import { attempt, flush, hashOf, reasonOf, sameFolder, tryToWrite, whereIs } from './storage'

const SIDES = ['-wal', '-shm', '-journal']
/** The chosen file while it is looked at and converted, in the folder of the data. */
const STAGED = /^planner-restore-[0-9a-f-]{36}\.part(-wal|-shm|-journal)?$/

/** spec: SET-027.S3 */
export const beforeRestore = (data: string) => join(dirname(data), 'planner-before-restore.sqlite')
/** The data of before while it is not under its name yet: `part` may be half written, `held` is complete. */
const heldFiles = (data: string) => ({ part: `${beforeRestore(data)}.part`, held: `${beforeRestore(data)}.held` })

/** A log with content holds what is not in its file yet. */
const hasLog = (file: string) => ['-wal', '-journal'].some((end) => (statSync(file + end, { throwIfNoEntry: false })?.size ?? 0) > 0)

const removeSides = async (file: string) => {
  for (const end of SIDES) await rm(file + end, { force: true })
}
const remove = async (file: string) => {
  await rm(file, { force: true })
  await removeSides(file)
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

/** Gives a complete copy of the data of before its name, or removes it when the data was never replaced. */
function keepHeld(data: string): void {
  const { held } = heldFiles(data)
  if (!existsSync(held) || !existsSync(data)) return
  if (readFileSync(held).equals(readFileSync(data))) return rmSync(held)
  for (const end of SIDES) rmSync(beforeRestore(data) + end, { force: true })
  renameSync(held, beforeRestore(data))
}

/** At the start, before the data is opened: clears up after a run that was cut off while it brought a file back. */
export function tidyRestore(data: string): void {
  try {
    const folder = dirname(data)
    if (!existsSync(folder)) return
    const part = basename(heldFiles(data).part)
    for (const name of readdirSync(folder)) {
      if (STAGED.test(name) || name === part) rmSync(join(folder, name), { force: true })
    }
    keepHeld(data)
  } catch (error) {
    logError('storage', error)
  }
}

interface Restoring {
  data: string
  /** The checked and converted copy of the chosen file. */
  staged: string
  /** Finishes everything that uses the data that is open, and closes it. */
  close(): Promise<void>
  /** Opens the data and uses it from now on. Says so when that is not possible. */
  open(): DataProblem | null
  /** Goes back to the data as it is in the folder. */
  reopen(): void
  /** Tests put a fault here. */
  copy?: (from: string, to: string) => Promise<void>
  move?: (from: string, to: string) => Promise<void>
}

/**
 * spec: SET-027 — safe in this order: the data file is only ever replaced by one rename of a complete, checked file, and
 * only after a complete copy of it is beside it; that copy takes the place of an earlier one last, when the new data is
 * open. So after a failure or a power cut the old or the new data is in use, and the other one is still there.
 */
export async function restoreData({ data, staged, close, open, reopen, copy = copyFile, move = rename }: Restoring): Promise<RestoreResult> {
  const { part, held } = heldFiles(data)
  let closed = false
  let holding = false
  let switched = false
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
    await move(part, held)
    holding = true
    // A log of the old data must never be applied to the new one.
    await removeSides(data)
    await move(staged, data)
    switched = true
    const problem = open()
    if (problem !== null) {
      logWord('storage', problem)
      await undo()
      return { ok: false, reason: switched ? 'stuck' : problem }
    }
    await removeSides(beforeRestore(data))
    await move(held, beforeRestore(data))
    return { ok: true }
  } catch (error) {
    await undo()
    return { ok: false, reason: switched ? 'stuck' : why(error) }
  }

  /** Puts the data of before back in use. `switched` stays set when that did not work. */
  async function undo(): Promise<void> {
    if (switched) {
      await attempt(close)
      switched = !(await attempt(async () => {
        await removeSides(data)
        await move(held, data)
      }))
    }
    await attempt(() => rm(part, { force: true }))
    // Before the switch it only repeats the data file.
    if (holding && !switched) await attempt(() => rm(held, { force: true }))
    await attempt(() => remove(staged))
    if (closed) await attempt(reopen)
    closed = false
  }
}
