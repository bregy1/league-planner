import { createHash, randomUUID } from 'node:crypto'
import { createReadStream, existsSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { chmod, copyFile, mkdir, open, readdir, rename, rm, rmdir, writeFile } from 'node:fs/promises'
import { basename, dirname, isAbsolute, join, relative } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { z } from 'zod'
import type { DataProblem, FolderAction, FolderChoice, FolderResult } from '../core/types'
import { copyBeforeUpdate } from '../data/store'
import { logError, logWord } from './log'

/** spec: A-44 */
const OWN_FOLDER = 'League Team Planner'
const DATA = 'planner.sqlite'
const PICTURES = 'pictures'
/** Only files with such names are ever moved or deleted (SET-010.S5). */
const PICTURE = /^(\d+(\.png|-artwork\.jpg)|icon-\d+\.png)$/

export const dataFile = (folder: string) => join(folder, DATA)

export const SIDES = ['-wal', '-shm', '-journal']
/** spec: SET-027.S3 */
export const beforeRestore = (data: string) => join(dirname(data), 'planner-before-restore.sqlite')
/** The data of before while it is not under its name yet: `part` may be half written, `held` is complete. */
export const heldFiles = (data: string) => ({ part: `${beforeRestore(data)}.part`, held: `${beforeRestore(data)}.held` })
/** The chosen file while it is looked at and converted, in the folder of the data. */
export const STAGED = /^planner-restore-[0-9a-f-]{36}\.part(-wal|-shm|-journal)?$/
/** A log with content holds what is not in its file yet. */
export const hasLog = (file: string) => ['-wal', '-journal'].some((end) => (statSync(file + end, { throwIfNoEntry: false })?.size ?? 0) > 0)
export const picturesFolder = (folder: string) => join(folder, PICTURES)

/** On Windows this ignores upper and lower case. */
export const sameFolder = (a: string, b: string) => relative(a, b) === ''

/** Where a folder really is, because a junction or a drive letter can lead to the same place. */
export function whereIs(folder: string): string {
  try {
    return realpathSync.native(folder)
  } catch {
    return folder
  }
}

function isInside(folder: string, outer: string): boolean {
  const path = relative(outer, folder)
  return path !== '' && !path.startsWith('..') && !isAbsolute(path)
}

/** A log without its data file means that data was lost there, so it counts as well (SET-008). */
const holdsData = (folder: string) => existsSync(dataFile(folder)) || existsSync(`${dataFile(folder)}-wal`)

const note = z.object({ folder: z.string().refine(isAbsolute) })

/** Remembers in the Windows profile (`home`) which folder is in use. spec: SET-009.S4 */
export function createLocation(home: string) {
  const file = join(home, 'storage.json')
  return {
    home,
    file,
    /** Null when there is a note that cannot be read. Then it must not look like a first start (SET-011). */
    read(): string | null {
      if (!existsSync(file)) return home
      try {
        return note.parse(JSON.parse(readFileSync(file, 'utf8'))).folder
      } catch {
        return null
      }
    },
    /** Happens completely or not at all. */
    write(folder: string): void {
      if (sameFolder(folder, home)) return rmSync(file, { force: true })
      writeFileSync(`${file}.new`, JSON.stringify({ folder }), { flush: true })
      renameSync(`${file}.new`, file)
    },
  }
}
export type Location = ReturnType<typeof createLocation>

/** When the data was last changed: also what is still in the log counts. */
export const changedAtOf = (file: string) => Math.max(...['', '-wal'].map((end) => statSync(file + end, { throwIfNoEntry: false })?.mtimeMs ?? 0))

/** What the app would do with a folder the player chose. Changes nothing. spec: SET-009, SET-010.S4 */
export function lookAt(chosen: string, home: string, current: string | null, where = whereIs, program: string | null = null): FolderChoice {
  // spec: A-47 — asked first, because a network that does not answer would keep the player waiting.
  if (chosen.startsWith('\\\\') || where(chosen).startsWith('\\\\')) return { kind: 'network' }
  if (isInside(where(chosen), where(home))) return { kind: 'notAllowed' }
  // spec: SET-023.S3 — the installer empties this folder when it updates or uninstalls.
  const inProgram = (folder: string) => program !== null && (sameFolder(folder, where(program)) || isInside(folder, where(program)))
  if (inProgram(where(chosen))) return { kind: 'inProgram' }
  const isHome = sameFolder(where(chosen), where(home))
  let folder = isHome ? home : chosen
  try {
    const asItIs = isHome || basename(chosen) === OWN_FOLDER || holdsData(chosen) || readdirSync(chosen).length === 0
    if (!asItIs) folder = join(chosen, OWN_FOLDER)
    // A folder with the name of the program may be the one it is installed in.
    if (!asItIs && inProgram(join(where(chosen), OWN_FOLDER))) return { kind: 'inProgram' }
    if (current !== null && sameFolder(where(folder), where(current))) return { kind: 'same' }
    if (!holdsData(folder)) return { kind: 'free', folder, canMove: current !== null }
    return { kind: 'used', folder, changedAt: changedAtOf(dataFile(folder)) }
  } catch {
    return { kind: 'notWritable' }
  }
}

type Reason = Extract<FolderResult, { ok: false }>['reason']

class StorageError extends Error {
  constructor(readonly reason: Reason) {
    super(reason)
  }
}

export function reasonOf(error: unknown): Reason {
  if (error instanceof StorageError) {
    logWord('storage', error.reason)
    return error.reason
  }
  logError('storage', error)
  const { code = '' } = error as { code?: string }
  // The last ones are those of SQLite, when it writes a file.
  if (['ENOSPC', 'SQLITE_FULL'].includes(code)) return 'full'
  if (['EACCES', 'EPERM', 'EROFS', 'SQLITE_CANTOPEN', 'SQLITE_READONLY', 'SQLITE_PERM'].includes(code)) return 'notWritable'
  return 'failed'
}

export async function hashOf(file: string): Promise<string> {
  const hash = createHash('sha256')
  await pipeline(createReadStream(file), hash)
  return hash.digest('hex')
}

async function picturesIn(folder: string, name = PICTURE): Promise<string[]> {
  if (!existsSync(picturesFolder(folder))) return []
  return (await readdir(picturesFolder(folder))).filter((each) => name.test(each))
}

/** False when a step failed. The next ones are to be done all the same. */
export async function attempt(step: () => unknown): Promise<boolean> {
  try {
    await step()
    return true
  } catch (error) {
    logError('storage', error)
    return false
  }
}

/** Deletes a folder only when nothing is left in it. */
const removeEmpty = (folder: string) => rmdir(folder).catch(() => {})

async function deleteDataFile(folder: string): Promise<void> {
  // The data file last, because a log without it would look like lost data.
  for (const end of ['-wal', '-shm', '']) await rm(dataFile(folder) + end, { force: true })
}

/** Windows only tells by trying whether a folder can be written. spec: SET-009.S5 */
export async function tryToWrite(folder: string): Promise<void> {
  const file = join(folder, `write-test-${randomUUID()}.tmp`)
  await writeFile(file, '', { flag: 'wx' })
  await rm(file, { force: true })
}

/** Really on the disk, not only in the memory of Windows. */
export const flush = (file: string) => open(file, 'r+').then((handle) => handle.sync().finally(() => handle.close()))

type Copy = (from: string, to: string) => Promise<void>

/** Nothing lies under this name, and no log of a file that had it. */
const isFree = (file: string) => ['', ...SIDES].every((end) => !existsSync(file + end))

/** `file`, or the name with the time in it when that is taken or `timed` is set. So nothing is ever written over. */
export function freeName(file: string, timed = false, claimed = new Set<string>()): string {
  const free = (name: string) => !claimed.has(name) && isFree(name)
  if (!timed && free(file)) return file
  for (let time = Date.now(); ; time++) {
    const other = join(dirname(file), basename(file).replace('.sqlite', `-${time}.sqlite`))
    if (free(other)) return other
  }
}

/** The earlier states of the data that bringing a file back leaves beside it. spec: SET-027, A-334 */
const EARLIER = /^planner-(before-restore|not-opened-)[^.]*\.sqlite(\.held)?$/

/** Their files with the logs of each, and the names they get in the other folder. */
function earlier(from: string, to: string): [string, string][] {
  const claimed = new Set<string>()
  return readdirSync(from)
    .filter((name) => EARLIER.test(name))
    .flatMap((name) => {
      const usual = join(to, name)
      // A copy that still waits for its name becomes an ordinary one when that place is taken.
      const target = !claimed.has(usual) && isFree(usual) ? usual : freeName(usual.replace(/\.held$/, ''), false, claimed)
      claimed.add(target)
      return ['', ...SIDES].filter((end) => existsSync(join(from, name + end))).map((end): [string, string] => [name + end, basename(target) + end])
    })
}

/** Copies everything and compares it. When something fails, it takes its copies away again. */
async function copyData(from: string, to: string, copy: Copy) {
  // After closing, SQLite has put its log into the data file. If not, the copy would lack the newest matches.
  if (statSync(`${dataFile(from)}-wal`, { throwIfNoEntry: false })?.size) throw new StorageError('failed')
  const along = earlier(from, to)
  const pictures = (await picturesIn(from)).map((name) => join(PICTURES, name)).filter((file) => !existsSync(join(to, file)))
  // The data file last: without it, a folder does not count as holding data.
  const files: [string, string][] = [...pictures.map((file): [string, string] => [file, file]), ...along, [DATA, DATA]]
  // A name of its own, because a copy from a move that was cut off must not be overwritten.
  const suffix = `.${randomUUID()}.new`
  const copies: string[] = []
  async function undo() {
    for (const file of copies) await attempt(() => rm(file, { force: true }))
    await removeEmpty(picturesFolder(to))
  }
  try {
    if (pictures.length > 0) await mkdir(picturesFolder(to), { recursive: true })
    for (const [source, name] of files) {
      const target = join(to, name) + suffix
      copies.push(target)
      await copy(join(from, source), target)
      // The copy of a protected file is protected as well, and could not be put on the disk.
      await chmod(target, 0o666)
      if ((await hashOf(join(from, source))) !== (await hashOf(target))) throw new StorageError('different')
    }
    if (holdsData(to)) throw new StorageError('failed')
    for (const [, name] of files) {
      copies.push(join(to, name))
      await rename(join(to, name) + suffix, join(to, name))
    }
    // Opening the data creates these.
    copies.push(`${dataFile(to)}-wal`, `${dataFile(to)}-shm`)
    // Really on the disk under their names, not only in the memory of Windows, before the originals are deleted.
    for (const [, name] of [...along, [DATA, DATA]]) await flush(join(to, name!))
    return { along: along.map(([source]) => source), undo }
  } catch (error) {
    await undo()
    throw error
  }
}

/**
 * Deletes the data of the app in a folder and nothing else; of the earlier states only what went `along`. False when
 * something could not be deleted.
 */
async function removeData(folder: string, home: string, along: string[]): Promise<boolean> {
  let complete = await attempt(() => deleteDataFile(folder))
  // spec: A-85 — the data is safe in the new folder.
  if (!(await attempt(() => rm(copyBeforeUpdate(dataFile(folder)), { force: true })))) complete = false
  // Unfinished copies that a run left behind, with the data of others in them.
  const part = basename(heldFiles(dataFile(folder)).part)
  const unfinished = (await readdir(folder).catch(() => [])).filter((name) => name === part || STAGED.test(name))
  for (const name of [...unfinished, ...along]) {
    if (!(await attempt(() => rm(join(folder, name), { force: true })))) complete = false
  }
  const pictures = await picturesIn(folder, /^(\d+(\.png|-artwork\.jpg)|icon-\d+\.png)(\.new)?$/).catch(() => [])
  for (const name of pictures) {
    if (!(await attempt(() => rm(join(picturesFolder(folder), name), { force: true })))) complete = false
  }
  await removeEmpty(picturesFolder(folder))
  if (!sameFolder(folder, home) && basename(folder) === OWN_FOLDER) await removeEmpty(folder)
  return complete
}

interface Change {
  location: Location
  /** The folder in use. Null when its data could not be opened. */
  from: string | null
  to: string
  action: FolderAction
  /** Finishes everything that uses the data that is open, and closes it. */
  close(): Promise<void>
  /** Opens the data in a folder and uses it from now on. Says so when that is not possible. */
  open(folder: string, mayCreate: boolean): DataProblem | null
  /** Goes back to the data in `from`. */
  reopen(): void
  /** Tests put a fault here. */
  copy?: Copy
}

/**
 * spec: SET-009, SET-010 — nothing in the old folder is touched before the new one is in use and noted. The note comes
 * last, so whenever this is cut off, the next start finds complete data, and nothing noted ever has to be taken back.
 */
export async function changeFolder({ location, from, to, action, close, open, reopen, copy = copyFile }: Change): Promise<FolderResult> {
  /** What takes the new files away when a later step fails, the last one first. */
  const undo: (() => Promise<void>)[] = []
  let closed = false
  /** The files of earlier states that went along with a move. */
  let along: string[] = []
  try {
    if (action !== 'use' && holdsData(to)) throw new StorageError('failed')
    if (action === 'move' && from === null) throw new StorageError('failed')
    const created = await mkdir(to, { recursive: true })
    if (created !== undefined) undo.push(() => removeEmpty(to))
    await tryToWrite(to)
    closed = true
    await close()
    if (action === 'move') {
      const copied = await copyData(from!, to, copy)
      undo.push(copied.undo)
      along = copied.along
    }
    if (action === 'empty') undo.push(() => deleteDataFile(to))
    const problem = open(to, action === 'empty')
    if (problem !== null) throw new StorageError(problem)
    location.write(to)
  } catch (error) {
    if (closed) await attempt(close)
    for (const step of undo.reverse()) await attempt(step)
    if (closed && from !== null) await attempt(reopen)
    return { ok: false, reason: reasonOf(error) }
  }
  const complete = action !== 'move' || (await removeData(from!, location.home, along))
  return { ok: true, leftOver: complete ? null : from }
}
