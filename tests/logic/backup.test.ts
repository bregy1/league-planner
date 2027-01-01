import Database from 'better-sqlite3'
import { execFileSync } from 'node:child_process'
import {
  chmodSync, copyFileSync, cpSync, existsSync, linkSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync,
  statSync, symlinkSync, writeFileSync,
} from 'node:fs'
import { copyFile, rename } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { DataProblem } from '../../src/core/types'
import { openStore, type Store } from '../../src/data/store'
import { createLooks, lookAtSaved, openTidied, restoreData, saveData, savedName, tidyRestore, usePrevious } from '../../src/main/backup'
import { readMatch } from '../../src/sources/riot'
import { createFakeRiot } from '../fakeRiot'

let base: string
let folder: string
let drive: string
let data: string
let store: Store | undefined

beforeEach(() => {
  base = mkdtempSync(join(tmpdir(), 'ltp-backup-'))
  folder = join(base, 'data')
  drive = join(base, 'drive')
  mkdirSync(folder)
  mkdirSync(drive)
  data = join(folder, 'planner.sqlite')
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(async () => {
  await close()
  vi.restoreAllMocks()
})

const beforeFile = () => join(folder, 'planner-before-restore.sqlite')
const files = (of: string) => readdirSync(of).sort()
/** Without the log files that an open data file has. */
const kept = (of = folder) => files(of).filter((name) => !/\.sqlite-(wal|shm)$/.test(name))

function open(file = data, migrations = 'drizzle'): DataProblem | null {
  const opened = openStore(file, migrations)
  if (!opened.ok) return opened.problem
  store = opened.store
  return null
}
async function close() {
  store?.close()
  store = undefined
}
const reopen = () => open()

/** The names of the accounts in a data file, read from a copy so that the file itself is not touched. */
async function namesIn(file: string): Promise<string[]> {
  const copy = join(mkdtempSync(join(base, 'read-')), 'copy.sqlite')
  copyFileSync(file, copy)
  const db = new Database(copy)
  try {
    expect(db.pragma('integrity_check', { simple: true })).toBe('ok')
    return (db.prepare('select name from account order by name').all() as { name: string }[]).map(({ name }) => name)
  } finally {
    db.close()
  }
}
const names = async () => (await store!.accounts()).map(({ name }) => name)
const account = (name: string) => ({ name, tag: 'EUW', region: 'euw1' as const, puuid: `id of ${name}` })

/** A data file with one account of this name and one team, at `file`. */
async function make(file: string, name: string, migrations = 'drizzle') {
  expect(open(file, migrations)).toBe(null)
  if (migrations === 'drizzle') await store!.addAccount(account(name), 1)
  await close()
  if (migrations === 'drizzle') return
  // By hand, because the app of today cannot write into the tables of an earlier version.
  const db = new Database(file)
  db.prepare(`insert into account (id, updated_at, name, tag, region, puuid, position, selected, not_found) values (?, 1, ?, 'EUW', 'euw1', ?, 0, 1, 0)`).run(name, name, `id of ${name}`)
  db.close()
}

/** Saves the data that is open, or that of another file, as `File.sqlite` on the drive. */
async function savedAs(name: string, file = join(drive, `${name}.sqlite`)) {
  const source = join(mkdtempSync(join(base, 'source-')), 'planner.sqlite')
  const previous = store
  expect(open(source)).toBe(null)
  await store!.addAccount(account(name), 1)
  await store!.teams.save({ id: null, kind: 'own', name: 'Team of ' + name, region: 'euw1', players: [] }, 2)
  expect(await saveData({ target: file, data: source, write: (to) => store!.saveCopy(to) })).toMatchObject({ ok: true })
  await close()
  store = previous
  return file
}

/** An app that works with the account "Now", and the staged file of the saved "Then". */
async function ready(saved?: string) {
  await make(data, 'Now')
  const chosen = saved ?? (await savedAs('Then'))
  const looked = await lookAtSaved({ file: chosen, data, migrations: 'drizzle' })
  if (!looked.ok) throw new Error(looked.reason)
  expect(open()).toBe(null)
  return { chosen, staged: looked.staged }
}

const restore = (staged: string, more: Partial<Parameters<typeof restoreData>[0]> = {}) =>
  restoreData({ data, staged, close, open: () => open(), reopen, pause: async () => {}, ...more })
const OK = { ok: true, kept: 'planner-before-restore.sqlite' }
const HELD = 'planner-before-restore.sqlite.held'

const coded = (code: string) => Object.assign(new Error('A fault made by the test'), { code })

describe('saving', () => {
  /** Every row of every table. */
  function dump(file: string) {
    const db = new Database(file)
    try {
      const tables = db.prepare("select name from sqlite_master where type = 'table' order by name").all() as { name: string }[]
      return Object.fromEntries(tables.map(({ name }) => [name, db.prepare(`select * from "${name}"`).all()]))
    } finally {
      db.close()
    }
  }

  it('@spec SET-026.S1 one file with the day in its name holds all of it', async () => {
    expect(savedName(new Date(2027, 0, 1, 23, 59).getTime())).toBe('League Team Planner 2027-01-01.sqlite')
    expect(savedName(new Date(2027, 8, 5, 0, 1).getTime())).toBe('League Team Planner 2027-09-05.sqlite')
    await make(data, 'Rowan')
    expect(open()).toBe(null)
    const riot = createFakeRiot()
    const who = [riot.player('Rowan')]
    const id = riot.play(who)
    const accountId = (await store!.accounts())[0]!.id
    const text = riot.matchText(id, 'key')
    await store!.saveMatch(readMatch(text), text, [{ accountId, number: 1 }], 1)
    await store!.teams.save({ id: null, kind: 'own', name: 'Our team', region: 'euw1', players: [] }, 2)
    await store!.setMatchupNote(64, 103, 'Ward the river', 3)
    const target = join(drive, savedName(Date.now()))
    const since = Date.now()
    const result = await saveData({ target, data, write: (to) => store!.saveCopy(to) })
    expect(result).toEqual({ ok: true, file: target, size: statSync(target).size, savedAt: expect.any(Number) })
    expect(result).toMatchObject({ savedAt: expect.any(Number) })
    expect((result as { savedAt: number }).savedAt).toBeGreaterThanOrEqual(since)
    expect(files(drive)).toEqual([basename(target)])
    // Not in the mode that puts a log beside a file that is only looked at.
    expect([...readFileSync(target).subarray(18, 20)]).toEqual([1, 1])
    await close()
    const copy = join(base, 'copy.sqlite')
    copyFileSync(target, copy)
    expect(dump(copy)).toEqual(dump(data))
  })

  it('@spec SET-026.S2 holds neither key', async () => {
    await make(data, 'Rowan')
    writeFileSync(join(folder, 'riot-key.bin'), 'RGAPI-secret-riot-key')
    writeFileSync(join(folder, 'own-ai.bin'), 'sk-secret-ai-key')
    expect(open()).toBe(null)
    const target = join(drive, 'File.sqlite')
    await saveData({ target, data, write: (to) => store!.saveCopy(to) })
    expect(files(drive)).toEqual(['File.sqlite'])
    const bytes = readFileSync(target)
    expect(bytes.includes('secret')).toBe(false)
  })

  it('@spec SET-026.S3 holds one complete state while matches are stored, which goes on', async () => {
    expect(open()).toBe(null)
    const riot = createFakeRiot()
    const who = [riot.player('Rowan')]
    const accountId = await store!.addAccount(account('Rowan'), 1)
    const ids = Array.from({ length: 300 }, () => riot.play(who))
    const put = async (id: string) => {
      const text = riot.matchText(id, 'key')
      await store!.saveMatch(readMatch(text), text, [{ accountId, number: 1 }], 1)
    }
    for (const id of ids.slice(0, 250)) await put(id)
    let ended = false
    let during = 0
    const saving = saveData({ target: join(drive, 'File.sqlite'), data, write: (to) => store!.saveCopy(to) }).finally(() => (ended = true))
    for (const id of ids.slice(250)) {
      await new Promise((done) => setImmediate(done))
      if (!ended) during++
      await put(id)
    }
    expect(await saving).toMatchObject({ ok: true })
    expect(during).toBeGreaterThan(0)
    expect(await store!.countMatches()).toBe(300)
    const db = new Database(join(drive, 'File.sqlite'), { readonly: true })
    const count = (table: string) => (db.prepare(`select count(*) as n from "${table}"`).get() as { n: number }).n
    expect(db.pragma('integrity_check', { simple: true })).toBe('ok')
    expect(count('match')).toBeGreaterThanOrEqual(250)
    expect(count('match_raw')).toBe(count('match'))
    expect(count('match_player')).toBe(count('match') * 10)
    db.close()
  })

  const faults: [string, string, (to: string) => Promise<void>][] = [
    ['the disk is full', 'full', async (to) => {
      writeFileSync(to, 'half')
      throw coded('SQLITE_FULL')
    }],
    ['the file system is full', 'full', async (to) => {
      writeFileSync(to, 'half')
      throw coded('ENOSPC')
    }],
    ['the file may not be created', 'notWritable', async () => {
      throw coded('SQLITE_CANTOPEN')
    }],
    ['the drive is removed', 'failed', async (to) => {
      writeFileSync(to, 'half')
      throw coded('EIO')
    }],
  ]
  it.each(faults)('@spec SET-026.S4 leaves no half file and an older one as it was when %s', async (_name, reason, write) => {
    await make(data, 'Rowan')
    const target = join(drive, 'File.sqlite')
    writeFileSync(target, 'saved last week')
    expect(await saveData({ target, data, write })).toEqual({ ok: false, reason })
    expect(files(drive)).toEqual(['File.sqlite'])
    expect(readFileSync(target, 'utf8')).toBe('saved last week')
  })

  it('@spec SET-026.S4 says that it may not write in a folder, and fails cleanly on what cannot be replaced', async () => {
    await make(data, 'Rowan')
    expect(open()).toBe(null)
    const write = (to: string) => store!.saveCopy(to)
    execFileSync('icacls', [drive, '/deny', '*S-1-1-0:(WD,AD)'])
    expect(await saveData({ target: join(drive, 'File.sqlite'), data, write })).toEqual({ ok: false, reason: 'notWritable' })
    execFileSync('icacls', [drive, '/remove:d', '*S-1-1-0'])
    expect(files(drive)).toEqual([])
    expect(await saveData({ target: join(base, 'gone', 'File.sqlite'), data, write })).toEqual({ ok: false, reason: 'failed' })
    mkdirSync(join(drive, 'File.sqlite'))
    expect(await saveData({ target: join(drive, 'File.sqlite'), data, write })).toMatchObject({ ok: false })
    expect(files(drive)).toEqual(['File.sqlite'])
    // A file that is protected.
    const locked = join(drive, 'Locked.sqlite')
    writeFileSync(locked, 'older')
    chmodSync(locked, 0o444)
    expect(await saveData({ target: locked, data, write })).toMatchObject({ ok: false })
    expect(readFileSync(locked, 'utf8')).toBe('older')
    expect(files(drive)).toEqual(['File.sqlite', 'Locked.sqlite'])
    chmodSync(locked, 0o666)
  })

  it('@spec SET-026.S6 refuses the data file in use and its log files, also by another path', async () => {
    await make(data, 'Rowan')
    expect(open()).toBe(null)
    await store!.addAccount(account('Second'), 2)
    symlinkSync(folder, join(base, 'link'), 'junction')
    linkSync(data, join(drive, 'same file.sqlite'))
    const targets = [
      data, data.toUpperCase(), `${data}-wal`, `${data}-shm`, `${data}-journal`, join(base, 'link', 'planner.sqlite'),
      join(base, 'link', 'Planner.sqlite-WAL'), join(drive, 'same file.sqlite'),
    ]
    const write = vi.fn()
    for (const target of targets) expect(await saveData({ target, data, write }), target).toEqual({ ok: false, reason: 'inUse' })
    expect(write).not.toHaveBeenCalled()
    expect(await names()).toEqual(['Rowan', 'Second'])
  })

  it('@spec SET-026.S6 does not replace a file with a log beside it, which another program may be using', async () => {
    await make(data, 'Rowan')
    const target = join(drive, 'File.sqlite')
    writeFileSync(target, 'other')
    writeFileSync(`${target}-wal`, 'not yet in the file')
    expect(await saveData({ target, data, write: vi.fn() })).toEqual({ ok: false, reason: 'inUse' })
    expect(readFileSync(target, 'utf8')).toBe('other')
  })
})

describe('looking at a saved file', () => {
  /** Nothing of the chosen file and of the data folder changes by looking. */
  async function look(file: string, more: Partial<Parameters<typeof lookAtSaved>[0]> = {}) {
    const content = () => (existsSync(file) ? readFileSync(file).toString('base64') : null)
    const beside = () => (existsSync(dirname(file)) ? files(dirname(file)) : null)
    const before = [content(), beside(), readFileSync(data).toString('base64')]
    const result = await lookAtSaved({ file, data, migrations: 'drizzle', ...more })
    if (result.ok) {
      expect(kept()).toContain(basename(result.staged))
      expect(content()).toBe(before[0])
    } else {
      expect([content(), beside(), readFileSync(data).toString('base64')]).toEqual(before)
      expect(kept()).toEqual(['planner.sqlite'])
    }
    return result
  }

  it('@spec SET-027.S1 shows what it holds and changes nothing', async () => {
    await make(data, 'Now')
    const chosen = await savedAs('Then')
    const result = await look(chosen)
    expect(result).toMatchObject({ ok: true, saved: { changedAt: statSync(chosen).mtimeMs, accounts: 1, matches: 0, teams: 1 } })
    expect(files(drive)).toEqual(['Then.sqlite'])
    expect(await namesIn(data)).toEqual(['Now'])
  })

  it('@spec SET-027.S4 says that a file is damaged', async () => {
    await make(data, 'Now')
    const chosen = await savedAs('Then')
    const bytes = readFileSync(chosen)
    const damaged = {
      'broken in the middle': Buffer.from(bytes).fill(0xff, 4096, 4096 + 3000),
      'cut off': bytes.subarray(0, 6000),
      'cut off at a page': bytes.subarray(0, 4096 * 5),
      'only its beginning': bytes.subarray(0, 60),
      empty: Buffer.alloc(0),
    }
    for (const [name, content] of Object.entries(damaged)) {
      writeFileSync(chosen, content)
      expect(await look(chosen), name).toEqual({ ok: false, reason: 'damaged' })
    }
  })

  it('@spec SET-027.S4 says that a file with a log beside it is not complete', async () => {
    await make(data, 'Now')
    const chosen = await savedAs('Then')
    writeFileSync(`${chosen}-wal`, 'matches that are not in the file')
    expect(await look(chosen)).toEqual({ ok: false, reason: 'damaged' })
    writeFileSync(`${chosen}-wal`, '')
    expect(await look(chosen)).toMatchObject({ ok: true })
  })

  it('@spec SET-027.S4 says that a file comes from another program', async () => {
    await make(data, 'Now')
    const text = join(drive, 'letter.sqlite')
    writeFileSync(text, 'Dear Rowan, '.repeat(500))
    expect(await look(text)).toEqual({ ok: false, reason: 'foreign' })
    const other = join(drive, 'other.sqlite')
    const db = new Database(other)
    db.exec('create table match (id text); create table account (name text)')
    db.close()
    expect(await look(other)).toEqual({ ok: false, reason: 'foreign' })
    // Another program that uses the same tools, and counts higher than this app.
    const drizzled = new Database(other)
    drizzled.exec('create table __drizzle_migrations (id integer primary key, hash text, created_at numeric); insert into __drizzle_migrations (hash, created_at) values (\'x\', 5)')
    drizzled.pragma('user_version = 999')
    drizzled.close()
    expect(await look(other)).toEqual({ ok: false, reason: 'foreign' })
  })

  it('@spec SET-027.S4 says that a file comes from a newer version', async () => {
    await make(data, 'Now')
    const chosen = await savedAs('Then')
    const db = new Database(chosen)
    db.pragma('user_version = 999')
    db.close()
    expect(await look(chosen)).toEqual({ ok: false, reason: 'newer' })
  })

  it('@spec SET-027.S4 refuses the file the app is working with, also by another path', async () => {
    await make(data, 'Now')
    symlinkSync(folder, join(base, 'link'), 'junction')
    for (const file of [data, join(base, 'link', 'PLANNER.sqlite')]) expect(await look(file)).toEqual({ ok: false, reason: 'inUse' })
  })

  /** The migrations as an earlier version had them: without the last ones. */
  function olderMigrations(without: number) {
    const migrations = join(mkdtempSync(join(base, 'old-')), 'drizzle')
    cpSync('drizzle', migrations, { recursive: true })
    const journal = join(migrations, 'meta/_journal.json')
    const all = JSON.parse(readFileSync(journal, 'utf8'))
    writeFileSync(journal, JSON.stringify({ ...all, entries: all.entries.slice(0, -without) }))
    return { migrations, all: all.entries.length as number }
  }
  const version = (file: string) => {
    const copy = join(mkdtempSync(join(base, 'version-')), 'copy.sqlite')
    copyFileSync(file, copy)
    const db = new Database(copy)
    try {
      return Number(db.pragma('user_version', { simple: true }))
    } finally {
      db.close()
    }
  }

  it('@spec SET-027.S5 converts a file of an older version and leaves the saved one as it is, also a protected one', async () => {
    await make(data, 'Now')
    const { migrations, all } = olderMigrations(1)
    const chosen = join(drive, 'Old.sqlite')
    await make(chosen, 'Long ago', migrations)
    expect(version(chosen)).toBe(all - 1)
    chmodSync(chosen, 0o444)
    const result = await look(chosen)
    expect(result).toMatchObject({ ok: true, saved: { accounts: 1 } })
    if (!result.ok) return
    expect(version(result.staged)).toBe(all)
    expect(version(chosen)).toBe(all - 1)
    // No copy of the older file is kept beside the converted one, and no log.
    expect(kept()).toEqual([basename(result.staged), 'planner.sqlite'].sort())
    expect(files(folder).filter((name) => name.startsWith(basename(result.staged)))).toEqual([basename(result.staged)])
    expect(open()).toBe(null)
    expect(await restore(result.staged)).toEqual(OK)
    expect(await names()).toEqual(['Long ago'])
    chmodSync(chosen, 0o666)
  })

  it('@spec SET-027.S6 goes on with the data of before when converting fails', async () => {
    await make(data, 'Now')
    const { migrations } = olderMigrations(1)
    const chosen = join(drive, 'Old.sqlite')
    await make(chosen, 'Long ago', migrations)
    const broken = join(mkdtempSync(join(base, 'broken-')), 'drizzle')
    cpSync('drizzle', broken, { recursive: true })
    const journal = JSON.parse(readFileSync(join(broken, 'meta/_journal.json'), 'utf8'))
    writeFileSync(join(broken, `${journal.entries.at(-1).tag}.sql`), 'this is not SQL')
    expect(await look(chosen, { migrations: broken })).toEqual({ ok: false, reason: 'failed' })
  })

  const faults: [string, string, (from: string, to: string) => Promise<void>][] = [
    ['the disk is full', 'full', async (_from, to) => {
      writeFileSync(to, 'half')
      throw coded('ENOSPC')
    }],
    ['the drive is removed', 'failed', async () => {
      throw coded('EIO')
    }],
    ['the app may not write', 'notWritable', async () => {
      throw coded('EPERM')
    }],
    ['the copy differs', 'failed', async (from, to) => {
      copyFileSync(from, to)
      writeFileSync(to, readFileSync(to).fill(7, 5_000, 5_001))
    }],
  ]
  it.each(faults)('@spec SET-027.S6 changes nothing when copying the chosen file fails because %s', async (_name, reason, copy) => {
    await make(data, 'Now')
    expect(await look(await savedAs('Then'), { copy })).toEqual({ ok: false, reason })
  })

  it('@spec SET-027.S6 does not say that it may not write when it may not read the chosen file', async () => {
    await make(data, 'Now')
    const chosen = await savedAs('Then')
    // Everyone (S-1-1-0) may not read what is in it.
    execFileSync('icacls', [chosen, '/deny', '*S-1-1-0:(RD)'])
    try {
      expect(await lookAtSaved({ file: chosen, data, migrations: 'drizzle' })).toEqual({ ok: false, reason: 'failed' })
    } finally {
      execFileSync('icacls', [chosen, '/remove:d', '*S-1-1-0'])
    }
    expect(kept()).toEqual(['planner.sqlite'])
  })

  it('@spec SET-027.S6 says why a chosen file cannot be read', async () => {
    await make(data, 'Now')
    expect(await look(join(drive, 'gone.sqlite'))).toEqual({ ok: false, reason: 'failed' })
  })
})

describe('the file that was looked at', () => {
  const staged = () => files(folder).filter((name) => name.startsWith('planner-restore-'))
  const looking = (file: string) => ({ file, data, migrations: 'drizzle' })
  /** A copy that waits until it is let go. */
  function held() {
    let go!: () => void
    const wait = new Promise<void>((done) => (go = done))
    return { go, copy: async (from: string, to: string) => wait.then(() => copyFile(from, to)) }
  }

  it('@spec SET-027.S1 only the newest look counts: a slow one that ends later sets nothing and leaves nothing', async () => {
    await make(data, 'Now')
    const [a, b] = [await savedAs('Slow'), await savedAs('Quick')]
    const looks = createLooks()
    const slow = held()
    const first = looks.look({ ...looking(a), copy: slow.copy })
    const second = (await looks.look(looking(b)))!
    expect(second).toMatchObject({ ok: true })
    slow.go()
    expect(await first).toBe(null)
    expect(staged()).toHaveLength(1)
    const taken = looks.take(second.token, folder)!
    expect(await namesIn(taken)).toEqual(['Quick'])
  })

  it('@spec SET-027.S1 refuses to bring back what another dialog showed', async () => {
    await make(data, 'Now')
    const looks = createLooks()
    const one = (await looks.look(looking(await savedAs('One'))))!
    const two = (await looks.look(looking(await savedAs('Two'))))!
    expect(looks.take(one.token, folder)).toBe(null)
    expect(looks.take(two.token, join(base, 'another folder'))).toBe(null)
    expect(looks.take(two.token, folder)).not.toBe(null)
    // Taken once.
    expect(looks.take(two.token, folder)).toBe(null)
  })

  it('@spec SET-027.S8 a discard counts as newer, and leaves nothing', async () => {
    await make(data, 'Now')
    const looks = createLooks()
    const slow = held()
    const first = looks.look({ ...looking(await savedAs('Slow')), copy: slow.copy })
    looks.end()
    slow.go()
    expect(await first).toBe(null)
    const found = (await looks.look(looking(await savedAs('Then'))))!
    looks.discard(found.token)
    expect(looks.take(found.token, folder)).toBe(null)
    expect(staged()).toEqual([])
  })

  it('@spec SET-027.S9 a discard that arrives late, for an earlier dialog, does nothing', async () => {
    await make(data, 'Now')
    const looks = createLooks()
    const one = (await looks.look(looking(await savedAs('One'))))!
    // The next look has begun when the dialog of the first says that it was closed.
    const slow = held()
    const second = looks.look({ ...looking(await savedAs('Two')), copy: slow.copy })
    looks.discard(one.token)
    slow.go()
    const two = (await second)!
    expect(two).toMatchObject({ ok: true })
    looks.discard(one.token)
    expect(looks.take(two.token, folder)).not.toBe(null)
  })
})

describe('bringing a saved file back', () => {
  it('@spec SET-027.S2 @spec SET-027.S3 puts its data in the place of the present data, which stays beside it once', async () => {
    const { chosen, staged } = await ready()
    const saved = readFileSync(chosen)
    // Typed in after the file was looked at: it is part of the data of before.
    await store!.addAccount(account('Typed in'), 5)
    writeFileSync(beforeFile(), 'an older one')
    expect(await restore(staged)).toEqual(OK)
    expect(await names()).toEqual(['Then'])
    expect((await store!.teams.list()).map(({ name }) => name)).toEqual(['Team of Then'])
    expect(kept()).toEqual(['planner-before-restore.sqlite', 'planner.sqlite'])
    expect(await namesIn(beforeFile())).toEqual(['Now', 'Typed in'])
    expect(readFileSync(chosen).equals(saved)).toBe(true)

    // The file of before can be brought back as well, which is the way back.
    await close()
    const again = await lookAtSaved({ file: beforeFile(), data, migrations: 'drizzle' })
    expect(again).toMatchObject({ ok: true, saved: { accounts: 2, teams: 0 } })
    if (!again.ok) return
    expect(open()).toBe(null)
    expect(await restore(again.staged)).toEqual(OK)
    expect(await names()).toEqual(['Now', 'Typed in'])
    expect(await namesIn(beforeFile())).toEqual(['Then'])
  })

  /** What the data of before looks like when bringing back failed at a step. */
  async function unchanged(chosen: string) {
    expect(await names()).toEqual(['Now'])
    expect(kept()).toEqual(['planner-before-restore.sqlite', 'planner.sqlite'])
    expect(readFileSync(beforeFile(), 'utf8')).toBe('an older one')
    expect(await namesIn(chosen)).toEqual(['Then'])
  }
  /** Renaming fails for as long as it is tried, when `which` says so. */
  const fails = (which: (from: string, to: string) => boolean, code = 'EPERM') => async (from: string, to: string) => {
    if (which(from, to)) throw coded(code)
    return rename(from, to)
  }
  const intoHeld = (_from: string, to: string) => to.endsWith('.held')
  const switching = (from: string, to: string) => to === data && from.endsWith('.part')
  const naming = (_from: string, to: string) => to === beforeFile()
  const backAgain = (from: string, to: string) => to === data && from.endsWith('.held')
  const faults: [string, string, Partial<Parameters<typeof restoreData>[0]>][] = [
    ['the log of the data cannot be put into it', 'failed', { close: async () => {
      await close()
      writeFileSync(`${data}-wal`, '')
      writeFileSync(`${data}-wal`, 'still open somewhere')
    } }],
    ['closing fails', 'failed', { close: async () => {
      await close()
      throw coded('EIO')
    } }],
    ['the disk is full while the data of before is copied', 'full', { copy: async (_from, to) => {
      writeFileSync(to, 'half')
      throw coded('ENOSPC')
    } }],
    ['the copy of the data of before differs', 'failed', { copy: async (from, to) => {
      copyFileSync(from, to)
      writeFileSync(to, readFileSync(to).fill(7, 5_000, 5_001))
    } }],
    ['the copy of before cannot be named', 'notWritable', { move: fails(intoHeld) }],
    ['the data file cannot be replaced', 'notWritable', { move: fails(switching) }],
    ['the new data does not open', 'unreadable', { open: () => 'unreadable' }],
    ['opening the new data throws', 'failed', { open: () => {
      throw new Error('A fault made by the test')
    } }],
  ]
  it.each(faults)('@spec SET-027.S6 goes on with the data of before when %s', async (name, reason, fault) => {
    const { chosen, staged } = await ready()
    writeFileSync(beforeFile(), 'an older one')
    // The stand-in for the other program that still has the data open: its log goes away again before the app reopens.
    const back = () => {
      if (name.startsWith('the log')) writeFileSync(`${data}-wal`, '')
      return reopen()
    }
    expect(await restore(staged, { reopen: back, ...fault })).toEqual({ ok: false, reason })
    await unchanged(chosen)
  })

  it('@spec SET-027.S6 does not lose the file that was chosen when it is the one of before and a step fails', async () => {
    await make(data, 'Now')
    await make(beforeFile(), 'Earlier')
    const looked = await lookAtSaved({ file: beforeFile(), data, migrations: 'drizzle' })
    if (!looked.ok) throw new Error(looked.reason)
    expect(open()).toBe(null)
    expect(await restore(looked.staged, { move: fails(switching) })).toEqual({ ok: false, reason: 'notWritable' })
    expect(await names()).toEqual(['Now'])
    expect(await namesIn(beforeFile())).toEqual(['Earlier'])
  })

  it.each(['EPERM', 'EACCES', 'EBUSY'])('@spec SET-027.S3 tries again for a moment when a step is held up by %s', async (code) => {
    const { staged } = await ready()
    const tries = new Map<string, number>()
    const waits: number[] = []
    const move = async (from: string, to: string) => {
      const n = (tries.get(to) ?? 0) + 1
      tries.set(to, n)
      if (n < 3) throw coded(code)
      return rename(from, to)
    }
    expect(await restore(staged, { move, pause: async (ms) => void waits.push(ms) })).toEqual(OK)
    expect(await names()).toEqual(['Then'])
    expect(waits.length).toBe(6)
  })

  it('@spec SET-027.S3 gives up after about two seconds, and not at all on another fault', async () => {
    const { staged } = await ready()
    const waits: number[] = []
    let tries = 0
    const move = async () => {
      tries++
      throw coded('EPERM')
    }
    expect(await restore(staged, { move, pause: async (ms) => void waits.push(ms) })).toEqual({ ok: false, reason: 'notWritable' })
    expect(tries).toBeGreaterThan(3)
    const all = waits.reduce((sum, ms) => sum + ms, 0)
    expect(all).toBeGreaterThanOrEqual(1_500)
    expect(all).toBeLessThanOrEqual(2_500)
  })

  /** The name the copy got when the usual one could not be taken. */
  const timed = () => kept().filter((name) => /^planner-before-restore-\d+\.sqlite$/.test(name))

  it.each([
    ['is protected', () => chmodSync(beforeFile(), 0o444), {}],
    ['cannot be renamed onto', () => {}, { move: fails(naming) }],
  ] as const)('@spec SET-027.S3 brings the file back also when the earlier copy %s, and names the data of before otherwise', async (_name, make_, more) => {
    const { staged } = await ready()
    writeFileSync(beforeFile(), 'an older one')
    make_()
    const result = await restore(staged, more)
    chmodSync(beforeFile(), 0o666)
    expect(result).toEqual({ ok: true, kept: timed()[0] })
    expect(await names()).toEqual(['Then'])
    expect(readFileSync(beforeFile(), 'utf8')).toBe('an older one')
    expect(await namesIn(join(folder, timed()[0]!))).toEqual(['Now'])
    expect(kept()).toHaveLength(3)
  })

  it('@spec SET-027.S3 does not take the place of an earlier copy whose log holds something', async () => {
    const { staged } = await ready()
    writeFileSync(beforeFile(), 'an older one')
    writeFileSync(`${beforeFile()}-wal`, 'not yet in the file')
    expect(await restore(staged)).toEqual({ ok: true, kept: expect.stringMatching(/^planner-before-restore-\d+\.sqlite$/) })
    expect(readFileSync(`${beforeFile()}-wal`, 'utf8')).toBe('not yet in the file')
  })

  it('@spec SET-027.S6 goes on with the data of the file when the old one cannot be put back, and names the old one', async () => {
    const { staged } = await ready()
    writeFileSync(beforeFile(), 'an older one')
    let calls = 0
    const result = await restore(staged, { move: fails(backAgain), open: () => (++calls === 1 ? 'blocked' : open()) })
    expect(result).toEqual({ ok: true, kept: timed()[0] })
    expect(await names()).toEqual(['Then'])
    expect(await namesIn(join(folder, timed()[0]!))).toEqual(['Now'])
    // Not a restore that worked: the earlier copy stays.
    expect(readFileSync(beforeFile(), 'utf8')).toBe('an older one')
  })

  it('@spec SET-027.S6 tells the name the data of before has when it cannot be given another', async () => {
    const { staged } = await ready()
    let calls = 0
    const move = fails((from) => from.endsWith('.held'))
    expect(await restore(staged, { move, open: () => (++calls === 1 ? 'blocked' : open()) })).toEqual({ ok: true, kept: HELD })
    expect(await names()).toEqual(['Then'])
    expect(await namesIn(join(folder, HELD))).toEqual(['Now'])
  })

  /** A copy of before that still waits for its name, beside data and an earlier copy. */
  async function waiting() {
    await make(join(base, 'old.sqlite'), 'Months ago')
    await make(data, 'Now')
    copyFileSync(join(base, 'old.sqlite'), join(folder, HELD))
  }

  it.each(['blocked', 'unreadable', 'newer'] as const)('@spec SET-027.S6 moves nothing when the data does not open: %s', async (problem) => {
    await waiting()
    writeFileSync(beforeFile(), 'an older one')
    const now = readFileSync(data)
    expect(openTidied(data, () => problem)).toBe(problem)
    expect(kept()).toEqual(['planner-before-restore.sqlite', HELD, 'planner.sqlite'])
    expect(readFileSync(data).equals(now)).toBe(true)
    expect(await namesIn(join(folder, HELD))).toEqual(['Months ago'])
  })

  it('@spec SET-027.S3 gives a waiting copy its name when the data opens', async () => {
    await waiting()
    expect(openTidied(data, () => open())).toBe(null)
    expect(await names()).toEqual(['Now'])
    expect(kept()).toEqual(['planner-before-restore.sqlite', 'planner.sqlite'])
    expect(await namesIn(beforeFile())).toEqual(['Months ago'])
  })

  it('@spec SET-027.S3 never writes over an earlier copy at the start', async () => {
    await waiting()
    writeFileSync(beforeFile(), 'an older one')
    expect(openTidied(data, () => open())).toBe(null)
    expect(await names()).toEqual(['Now'])
    expect(timed()).toHaveLength(1)
    expect(await namesIn(join(folder, timed()[0]!))).toEqual(['Months ago'])
    expect(readFileSync(beforeFile(), 'utf8')).toBe('an older one')
  })

  /** Windows does not let these be renamed. */
  async function notRenamed(names_: string[], run: () => unknown) {
    for (const name of names_) execFileSync('icacls', [join(folder, name), '/deny', '*S-1-1-0:(D)'])
    execFileSync('icacls', [folder, '/deny', '*S-1-1-0:(DC)'])
    try {
      await run()
    } finally {
      execFileSync('icacls', [folder, '/remove:d', '*S-1-1-0'])
      for (const name of names_) if (existsSync(join(folder, name))) execFileSync('icacls', [join(folder, name), '/remove:d', '*S-1-1-0'])
    }
  }

  it('@spec SET-027.S6 leaves a waiting copy where it is when it can be given no name', async () => {
    await waiting()
    await notRenamed([HELD], () => expect(openTidied(data, () => open())).toBe(null))
    expect(await names()).toEqual(['Now'])
    expect(kept()).toEqual([HELD, 'planner.sqlite'])
  })

  it('@spec SET-027.S6 uses the previous data when asked to, and keeps the damaged file', async () => {
    await waiting()
    writeFileSync(data, 'broken '.repeat(1_000))
    writeFileSync(`${data}-wal`, 'its log')
    writeFileSync(beforeFile(), 'an older one')
    usePrevious(data)
    const aside = files(folder).find((name) => /^planner-not-opened-\d+\.sqlite$/.test(name))!
    expect(files(folder)).toEqual(['planner-before-restore.sqlite', aside, `${aside}-wal`, 'planner.sqlite'].sort())
    expect(readFileSync(join(folder, aside), 'utf8').startsWith('broken')).toBe(true)
    expect(openTidied(data, () => open())).toBe(null)
    expect(await names()).toEqual(['Months ago'])
    expect(readFileSync(beforeFile(), 'utf8')).toBe('an older one')
  })

  it('@spec SET-027.S6 does not part the damaged file from a log that cannot follow', async () => {
    await waiting()
    writeFileSync(data, 'broken')
    writeFileSync(`${data}-wal`, 'its log')
    await notRenamed(['planner.sqlite-wal'], () => expect(() => usePrevious(data)).toThrow())
    expect(readdirSync(folder).sort()).toEqual([HELD, 'planner.sqlite', 'planner.sqlite-wal'].sort())
    expect(readFileSync(data, 'utf8')).toBe('broken')
  })

  it('@spec SET-027.S6 does nothing when there is no copy to use', async () => {
    await make(data, 'Now')
    usePrevious(data)
    expect(kept()).toEqual(['planner.sqlite'])
  })

  it('@spec SET-027.S6 puts the copy of before back when the data file itself is missing', async () => {
    await make(data, 'Now')
    renameSync(data, join(folder, HELD))
    writeFileSync(`${data}-wal`, 'of a file that is gone')
    // Also where a missing file may be a first start.
    expect(openTidied(data, () => open())).toBe(null)
    expect(await names()).toEqual(['Now'])
    expect(kept().filter((name) => !name.startsWith('planner-not-opened-'))).toEqual(['planner.sqlite'])
  })

  it('@spec SET-027.S6 never starts empty while the copy of before cannot be put back', async () => {
    await make(data, 'Now')
    renameSync(data, join(folder, HELD))
    let opened = 0
    await notRenamed([HELD], () => expect(openTidied(data, () => (opened++, null))).toBe('blocked'))
    expect(opened).toBe(0)
    expect(openTidied(data, () => open())).toBe(null)
    expect(await names()).toEqual(['Now'])
  })

  it('@spec SET-008.S1 leaves damaged data alone when there is no copy of before', async () => {
    writeFileSync(data, 'broken '.repeat(1_000))
    expect(openTidied(data, () => open())).toBe('unreadable')
    expect(kept()).toEqual(['planner.sqlite'])
  })

  it('@spec SET-027.S6 does not write over or delete a copy of before that an earlier cut left behind', async () => {
    const { staged } = await ready()
    writeFileSync(beforeFile(), 'an older one')
    await close()
    await make(join(base, 'left.sqlite'), 'From before the cut')
    expect(open()).toBe(null)
    copyFileSync(join(base, 'left.sqlite'), `${beforeFile()}.held`)
    const held = `${beforeFile()}.held`
    expect(await restore(staged, { move: fails(switching) })).toEqual({ ok: false, reason: 'notWritable' })
    expect(await names()).toEqual(['Now'])
    expect(existsSync(held)).toBe(false)
    expect(await namesIn(join(folder, timed()[0]!))).toEqual(['From before the cut'])
    expect(readFileSync(beforeFile(), 'utf8')).toBe('an older one')
  })

  it('@spec SET-027.S6 leaves a file that was looked at and is gone', async () => {
    const { chosen, staged } = await ready()
    writeFileSync(beforeFile(), 'an older one')
    renameSync(staged, join(base, 'away'))
    expect(await restore(staged)).toEqual({ ok: false, reason: 'failed' })
    await unchanged(chosen)
  })

  /**
   * A power cut leaves what is on the disk at that moment. It is copied before and after every step, and each copy is
   * started as the app would start: the data is the old or the new one, complete, and the other one is beside it.
   */
  it('@spec SET-027.S6 leaves complete data behind when the power fails at any step', async () => {
    const { staged } = await ready()
    await close()
    await make(beforeFile(), 'Earlier')
    expect(open()).toBe(null)
    const cuts: [string, string][] = []
    const cut = (step: string) => {
      const to = join(base, `cut ${cuts.length}`)
      cpSync(folder, to, { recursive: true, filter: (from) => !from.endsWith('-shm') })
      cuts.push([step, to])
    }
    const result = await restore(staged, {
      async close() {
        cut('before closing')
        await close()
        cut('closed')
      },
      async copy(from, to) {
        writeFileSync(to, readFileSync(from).subarray(0, 5_000))
        cut('half copied')
        await copyFile(from, to)
        cut('copied')
      },
      async move(from, to) {
        cut(`before naming ${basename(to)}`)
        await rename(from, to)
        cut(`named ${basename(to)}`)
      },
      open() {
        cut('before opening')
        const problem = open()
        cut('opened')
        return problem
      },
    })
    expect(result).toEqual(OK)
    cut('done')
    await close()
    expect(cuts.length).toBeGreaterThanOrEqual(13)
    for (const [step, at] of cuts) {
      const file = join(at, 'planner.sqlite')
      const earlier = join(at, 'planner-before-restore.sqlite')
      expect(openTidied(file, () => open(file)), step).toBe(null)
      const found = await names()
      await close()
      expect(['Now', 'Then'], step).toContain(found.join())
      const other = kept(at).find((name) => /^planner-before-restore-\d+\.sqlite$/.test(name))
      expect(kept(at), step).toEqual([...(other ? [other] : []), 'planner-before-restore.sqlite', 'planner.sqlite'])
      // Until the copy has its name, the earlier file is untouched: a cut restore does not count as one that worked.
      expect((await namesIn(earlier)).join(), step).toBe(other ? 'Earlier' : found.join() === 'Now' ? 'Earlier' : 'Now')
      if (other) expect((await namesIn(join(at, other))).join(), step).toBe('Now')
    }
  })

  it('removes at the start what a cut left behind, and nothing else', async () => {
    await make(data, 'Now')
    const own = [
      'planner-restore-1b4e28ba-2fa1-11d2-883f-0016d3cca427.part',
      'planner-restore-1b4e28ba-2fa1-11d2-883f-0016d3cca427.part-wal',
      'planner-before-restore.sqlite.part',
    ]
    const others = ['planner-before-restore.sqlite', 'planner-restore-mine.part', 'holiday.jpg']
    for (const name of [...own, ...others]) writeFileSync(join(folder, name), 'x')
    tidyRestore(data)
    expect(kept()).toEqual([...others, 'planner.sqlite'].sort())
  })

  it('does not throw at the start when the folder is not there', () => {
    expect(() => tidyRestore(join(base, 'gone', 'planner.sqlite'))).not.toThrow()
  })
})
