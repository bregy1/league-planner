import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, chmodSync, mkdtempSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { copyFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { FolderAction } from '../../src/core/types'
import { openStore, type Store } from '../../src/data/store'
import { openTidied } from '../../src/main/backup'
import { changeFolder, createLocation, dataFile, lookAt } from '../../src/main/storage'

let home: string
let drive: string
let store: Store | undefined
let opened: string[]

const files = (folder: string) =>
  existsSync(folder) ? readdirSync(folder, { recursive: true, encoding: 'utf8' }).map((name) => name.replaceAll('\\', '/')).sort() : null

function open(folder: string, mayCreate: boolean) {
  const result = openStore(dataFile(folder), 'drizzle', mayCreate)
  if (!result.ok) return result.problem
  store = result.store
  opened.push(folder)
  return null
}
async function close() {
  store?.close()
  store = undefined
}
const reopen = (folder: string) => expect(open(folder, false)).toBe(null)
const names = async () => (await store!.accounts()).map(({ name }) => name)

/** An app with one account and two pictures in `folder`. */
async function fill(folder: string, name = 'Player') {
  expect(open(folder, true)).toBe(null)
  await store!.addAccount({ name, tag: 'EUW', region: 'euw1', puuid: `id of ${name}` }, 1)
  mkdirSync(join(folder, 'pictures'), { recursive: true })
  writeFileSync(join(folder, 'pictures', '64.png'), 'small picture')
  writeFileSync(join(folder, 'pictures', '64-artwork.jpg'), 'large picture')
  writeFileSync(join(folder, 'pictures', 'icon-29.png'), 'icon of a player')
}

const change = (to: string, action: FolderAction, more: { from?: string | null; copy?: (from: string, to: string) => Promise<void> } = {}) =>
  changeFolder({ location: createLocation(home), from: home, to, action, close, open, reopen: () => reopen(more.from ?? home), ...more })

beforeEach(() => {
  store?.close()
  store = undefined
  opened = []
  const base = mkdtempSync(join(tmpdir(), 'ltp-storage-'))
  home = join(base, 'home')
  drive = join(base, 'drive')
  mkdirSync(home)
  mkdirSync(drive)
  writeFileSync(join(home, 'riot-key.bin'), 'key')
})

describe('the note about the folder', () => {
  it('@spec SET-009.S4 is kept, and is not needed for the standard folder', () => {
    const location = createLocation(home)
    expect(location.read()).toBe(home)
    location.write(drive)
    expect(createLocation(home).read()).toBe(drive)
    location.write(home)
    expect(location.read()).toBe(home)
    expect(files(home)).toEqual(['riot-key.bin'])
  })

  it.each(['', '{', '{"folder":3}', '{"folder":"relative"}'])('@spec SET-011 one that cannot be read is not a first start: %s', (content) => {
    writeFileSync(join(home, 'storage.json'), content)
    expect(createLocation(home).read()).toBe(null)
  })
})

describe('looking at a chosen folder', () => {
  it('@spec SET-009.S2 keeps the own files apart from others and creates nothing', () => {
    expect(lookAt(drive, home, home)).toEqual({ kind: 'free', folder: drive, canMove: true })
    writeFileSync(join(drive, 'holiday.jpg'), '')
    const own = join(drive, 'League Team Planner')
    expect(lookAt(drive, home, home)).toEqual({ kind: 'free', folder: own, canMove: true })
    expect(files(drive)).toEqual(['holiday.jpg'])
    mkdirSync(own)
    writeFileSync(join(own, 'other.txt'), '')
    expect(lookAt(own, home, home)).toMatchObject({ kind: 'free', folder: own })
    expect(lookAt(drive, home, own)).toEqual({ kind: 'same' })
    expect(lookAt(drive.toUpperCase(), home, own)).toEqual({ kind: 'same' })
  })

  it('@spec SET-009.S6 refuses a folder inside the own one, but not the own one', () => {
    mkdirSync(join(home, 'Cache'))
    expect(lookAt(join(home, 'Cache'), home, home)).toEqual({ kind: 'notAllowed' })
    expect(lookAt(home, home, home)).toEqual({ kind: 'same' })
    expect(lookAt(home, home, drive)).toEqual({ kind: 'free', folder: home, canMove: true })
  })

  it('@spec SET-023.S3 refuses a folder inside the folder of the program, which uninstalling deletes', () => {
    const program = join(drive, 'League Team Planner')
    mkdirSync(join(program, 'resources'), { recursive: true })
    writeFileSync(join(program, 'app.exe'), 'the program')
    const look = (chosen: string) => lookAt(chosen, home, home, undefined, program)
    expect(look(program)).toEqual({ kind: 'inProgram' })
    expect(look(program.toUpperCase())).toEqual({ kind: 'inProgram' })
    expect(look(join(program, 'resources'))).toEqual({ kind: 'inProgram' })
    // The folder above it, where the data would get a folder with the name of the program.
    expect(look(drive)).toEqual({ kind: 'inProgram' })
    expect(look(home)).toEqual({ kind: 'same' })
    const beside = join(drive, 'beside')
    mkdirSync(beside)
    expect(look(beside)).toEqual({ kind: 'free', folder: beside, canMove: true })
    // Started from the source there is no such folder.
    expect(lookAt(program, home, home)).toMatchObject({ kind: 'free' })
  })

  it('@spec SET-009.S7 refuses network drives', () => {
    expect(lookAt('\\\\server\\share\\folder', home, home)).toEqual({ kind: 'network' })
    // A drive letter that leads to the network.
    const mapped = (folder: string) => (folder === drive ? '\\\\server\\share' : folder)
    expect(lookAt(drive, home, home, mapped)).toEqual({ kind: 'network' })
  })

  it('@spec SET-009.S8 recognises the same place behind another path', async () => {
    await fill(drive)
    await close()
    const link = join(home, '..', 'link')
    symlinkSync(drive, link, 'junction')
    expect(lookAt(link, home, drive)).toEqual({ kind: 'same' })
    expect(lookAt(drive, home, link)).toEqual({ kind: 'same' })
    const linkHome = join(home, '..', 'link home')
    symlinkSync(home, linkHome, 'junction')
    expect(lookAt(linkHome, home, home)).toEqual({ kind: 'same' })
    expect(lookAt(linkHome, home, drive)).toEqual({ kind: 'free', folder: home, canMove: true })
    mkdirSync(join(home, 'Cache'))
    expect(lookAt(join(linkHome, 'Cache'), home, home)).toEqual({ kind: 'notAllowed' })
  })

  it('@spec SET-010.S4 recognises data of this app, also when only its log is left', async () => {
    await fill(drive)
    await close()
    expect(lookAt(drive, home, home)).toEqual({ kind: 'used', folder: drive, changedAt: expect.any(Number) })
    const lost = join(home, '..', 'lost')
    mkdirSync(lost)
    writeFileSync(`${dataFile(lost)}-wal`, 'log')
    expect(lookAt(lost, home, home)).toMatchObject({ kind: 'used', folder: lost })
  })

  it('@spec SET-009.S5 says so when it cannot be read', () => {
    expect(lookAt(join(drive, 'gone'), home, home)).toEqual({ kind: 'notWritable' })
  })
})

describe('changing the folder', () => {
  it('@spec SET-010.S1 @spec SET-010.S5 moves the data with the icons (STAT-031.S3), and only that', async () => {
    await fill(home)
    writeFileSync(join(home, 'pictures', 'mine.png'), 'not from the app')
    // It is not needed any more once the data is in the new folder (A-85).
    writeFileSync(join(home, 'planner-before-update.sqlite'), 'older data')
    const to = join(drive, 'League Team Planner')
    expect(await change(to, 'move')).toEqual({ ok: true, leftOver: null })
    expect(await names()).toEqual(['Player'])
    expect(files(to)!.filter((name) => !/-(wal|shm)$/.test(name))).toEqual(['pictures', 'pictures/64-artwork.jpg', 'pictures/64.png', 'pictures/icon-29.png', 'planner.sqlite'])
    expect(files(home)).toEqual(['pictures', 'pictures/mine.png', 'riot-key.bin', 'storage.json'])
    expect(createLocation(home).read()).toBe(to)

    // And back again, without leaving an empty folder behind.
    expect(await change(home, 'move', { from: to })).toEqual({ ok: true, leftOver: null })
    expect(await names()).toEqual(['Player'])
    expect(files(drive)).toEqual([])
    expect(createLocation(home).read()).toBe(home)
  })

  const faults: [string, string, (from: string, to: string) => Promise<void>][] = [
    ['the disk is full', 'full', async (from, to) => {
      if (!from.endsWith('.sqlite')) return copyFile(from, to)
      writeFileSync(to, 'half')
      throw Object.assign(new Error(), { code: 'ENOSPC' })
    }],
    ['the drive is removed', 'failed', async (from, to) => {
      if (from.endsWith('.png')) return copyFile(from, to)
      throw Object.assign(new Error(), { code: 'EIO' })
    }],
    ['a copy differs', 'different', async (from, to) => {
      copyFileSync(from, to)
      if (from.endsWith('.sqlite')) writeFileSync(to, readFileSync(from).fill(7, 5_000, 5_001))
    }],
  ]
  it.each(faults)('@spec SET-010.S2 changes nothing when %s', async (_name, reason, copy) => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await fill(home)
    const content = () => files(home)!.filter((name) => name !== 'pictures').map((name) => [name, readFileSync(join(home, name)).toString('base64')])
    let before, after
    const to = join(drive, 'League Team Planner')
    const result = await changeFolder({
      ...{ location: createLocation(home), from: home, to, action: 'move', copy },
      close: () => close().then(() => void (before = content())),
      open,
      reopen() {
        after = content()
        reopen(home)
      },
    })
    expect(result).toEqual({ ok: false, reason })
    expect(after).toEqual(before)
    expect(before).toHaveLength(5)
    expect(files(drive)).toEqual([])
    expect(await names()).toEqual(['Player'])
    expect(createLocation(home).read()).toBe(home)
  })

  it('@spec SET-010.S2 goes on with the old folder when the new one cannot be noted or opened', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await fill(home)
    const location = createLocation(home)
    const base = { location, from: home, to: drive, action: 'move', close, reopen: () => reopen(home) } as const
    const noNote = { ...location, write: () => { throw new Error('not written') } }
    expect(await changeFolder({ ...base, location: noNote, open })).toEqual({ ok: false, reason: 'failed' })
    expect(files(drive)).toEqual([])
    expect(await names()).toEqual(['Player'])
    const notThere = (folder: string, mayCreate: boolean) => (folder === drive ? 'blocked' : open(folder, mayCreate))
    expect(await changeFolder({ ...base, open: notThere })).toEqual({ ok: false, reason: 'blocked' })
    expect(files(drive)).toEqual([])
    expect(await names()).toEqual(['Player'])
    expect(location.read()).toBe(home)
  })

  it('@spec SET-010.S2 opens the old data again even when a copy cannot be taken away', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await fill(home)
    const stuck = async (_from: string, to: string) => {
      // A folder in the place of the copy cannot be deleted like a file.
      mkdirSync(to)
      throw Object.assign(new Error(), { code: 'EIO' })
    }
    expect(await change(drive, 'move', { copy: stuck })).toEqual({ ok: false, reason: 'failed' })
    expect(await names()).toEqual(['Player'])
    expect(files(home)).toContain('planner.sqlite')
  })

  it('@spec SET-010.S2 whenever a move is cut off, the next start finds all data', async () => {
    await fill(home)
    const to = join(drive, 'League Team Planner')
    const location = createLocation(home)
    const steps: string[] = []
    /** What the next start would find if the power failed now. */
    function check(step: string) {
      const noted = createLocation(home).read()!
      const twin = mkdtempSync(join(tmpdir(), 'ltp-cut-'))
      for (const end of ['', '-wal']) if (existsSync(dataFile(noted) + end)) copyFileSync(dataFile(noted) + end, dataFile(twin) + end)
      const found = openStore(dataFile(twin), 'drizzle', false)
      if (!found.ok) throw new Error(`${step}: ${found.problem}`)
      steps.push(`${step}: ${noted === home ? 'old' : 'new'}`)
      return found.store.accounts().then((accounts) => {
        found.store.close()
        expect(accounts.map(({ name }) => name), step).toEqual(['Player'])
      })
    }
    const checks: Promise<void>[] = []
    const result = await changeFolder({
      location: {
        ...location,
        write(folder) {
          checks.push(check('before the note'))
          location.write(folder)
          checks.push(check('after the note'))
        },
      },
      ...{ from: home, to, action: 'move' as const, reopen: () => reopen(home) },
      close: () => close().then(() => check('closed')),
      async copy(from, target) {
        await check('before a copy')
        await copyFile(from, target)
        await check('after a copy')
      },
      open(folder, mayCreate) {
        checks.push(check('before opening'))
        return open(folder, mayCreate)
      },
    })
    await Promise.all(checks)
    expect(result).toEqual({ ok: true, leftOver: null })
    expect(new Set(steps)).toEqual(new Set(['closed: old', 'before a copy: old', 'after a copy: old', 'before opening: old', 'before the note: old', 'after the note: new']))
    await check('at the end')
  })

  it('@spec SET-010.S5 leaves files alone that were in the new folder before', async () => {
    await fill(home)
    const to = join(drive, 'League Team Planner')
    mkdirSync(join(to, 'pictures'), { recursive: true })
    writeFileSync(join(to, 'pictures', '64.png'), 'theirs')
    // Left behind by a move that was cut off. It could be the only copy.
    writeFileSync(join(to, 'planner.sqlite.new'), 'earlier copy')
    const theirs = () => [join('pictures', '64.png'), 'planner.sqlite.new'].map((name) => readFileSync(join(to, name), 'utf8'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const full = async (from: string, target: string) => {
      if (from.endsWith('.sqlite')) throw Object.assign(new Error(), { code: 'ENOSPC' })
      await copyFile(from, target)
    }
    expect(await change(to, 'move', { copy: full })).toEqual({ ok: false, reason: 'full' })
    expect(files(to)).toEqual(['pictures', 'pictures/64.png', 'planner.sqlite.new'])
    expect(theirs()).toEqual(['theirs', 'earlier copy'])
    expect(await change(to, 'move')).toEqual({ ok: true, leftOver: null })
    expect(theirs()).toEqual(['theirs', 'earlier copy'])
    expect(await names()).toEqual(['Player'])
  })

  it('@spec SET-010.S3 starts empty and leaves the old data, which comes back', async () => {
    await fill(home)
    const before = files(home)!.filter((name) => !/-(wal|shm)$/.test(name))
    expect(await change(drive, 'empty')).toEqual({ ok: true, leftOver: null })
    expect(await names()).toEqual([])
    expect(files(home)).toEqual([...before, 'storage.json'].sort())
    expect(lookAt(home, home, drive)).toMatchObject({ kind: 'used', folder: home })
    expect(await change(home, 'use', { from: drive })).toEqual({ ok: true, leftOver: null })
    expect(await names()).toEqual(['Player'])
    expect(files(drive)).toContain('planner.sqlite')
  })

  it('@spec SET-010.S4 never overwrites data of this app', async () => {
    await fill(drive, 'Other')
    await close()
    const before = readFileSync(dataFile(drive))
    await fill(home)
    for (const action of ['move', 'empty'] as const) {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      expect(await change(drive, action)).toEqual({ ok: false, reason: 'failed' })
      expect(readFileSync(dataFile(drive)).equals(before)).toBe(true)
      expect(await names()).toEqual(['Player'])
    }
    expect(await change(drive, 'use')).toEqual({ ok: true, leftOver: null })
    expect(await names()).toEqual(['Other'])
    expect(files(home)).toContain('planner.sqlite')
  })

  it('@spec SET-009.S5 notices that it may not write before it closes the data', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await fill(home)
    // Everyone (S-1-1-0) may not create files or folders here.
    execFileSync('icacls', [drive, '/deny', '*S-1-1-0:(WD,AD)'])
    opened = []
    for (const to of [drive, join(drive, 'League Team Planner')]) expect(await change(to, 'move')).toEqual({ ok: false, reason: 'notWritable' })
    expect(opened).toEqual([])
    expect(await names()).toEqual(['Player'])
    expect(files(drive)).toEqual([])
  })

  it('@spec SET-010.S1 names the old folder when something in it cannot be deleted', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await fill(home)
    // A folder with the name of a picture cannot be deleted like a file.
    const copy = async (from: string, to: string) => {
      mkdirSync(join(home, 'pictures', '1.png'), { recursive: true })
      await copyFile(from, to)
    }
    expect(await change(drive, 'move', { copy })).toEqual({ ok: true, leftOver: home })
    expect(await names()).toEqual(['Player'])
    expect(files(home)).toEqual(['pictures', 'pictures/1.png', 'riot-key.bin', 'storage.json'])
  })

  it('@spec SET-011.S3 works without data to come from', async () => {
    expect(await change(drive, 'move', { from: null })).toMatchObject({ ok: false })
    expect(files(drive)).toEqual([])
    expect(await change(drive, 'empty', { from: null })).toEqual({ ok: true, leftOver: null })
    expect(await names()).toEqual([])
  })
})

it('@spec SET-011.S1 a missing file is only a first start where that is allowed', () => {
  expect(open(drive, false)).toBe('missing')
  expect(files(drive)).toEqual([])
  expect(open(join(drive, 'not', 'connected'), false)).toBe('missing')
  expect(files(drive)).toEqual([])
})

describe('moving the data of before a file was brought back (A-334)', () => {
  const BEFORE = 'planner-before-restore.sqlite'
  const HELD = `${BEFORE}.held`
  const to = () => join(drive, 'League Team Planner')
  const put = (folder: string, name: string, content = name) => writeFileSync(join(folder, name), content)
  const read = (folder: string, name: string) => readFileSync(join(folder, name), 'utf8')
  /** What is beside the data, without the key, the note and the pictures. */
  const others = (folder: string) => files(folder)!.filter((name) => name.startsWith('planner') && !/^planner\.sqlite(-wal|-shm)?$/.test(name))

  it('@spec SET-010.S1 takes it along', async () => {
    await fill(home)
    put(home, BEFORE)
    expect(await change(to(), 'move')).toEqual({ ok: true, leftOver: null })
    expect(others(to())).toEqual([BEFORE])
    expect(read(to(), BEFORE)).toBe(BEFORE)
    expect(files(home)).toEqual(['riot-key.bin', 'storage.json'])
  })

  it('@spec SET-010.S1 takes a copy along that a power cut left under another name, and the next start names it', async () => {
    await fill(home)
    put(home, HELD, 'the only copy of before')
    expect(await change(to(), 'move')).toEqual({ ok: true, leftOver: null })
    expect(others(to())).toEqual([HELD])
    expect(others(home)).toEqual([])
    await close()
    expect(openTidied(dataFile(to()), () => open(to(), false))).toBe(null)
    expect(others(to())).toEqual([BEFORE])
    expect(read(to(), BEFORE)).toBe('the only copy of before')
  })

  it('@spec SET-010.S1 removes unfinished copies from the old folder and takes none of them along', async () => {
    await fill(home)
    const unfinished = [
      `${BEFORE}.part`,
      'planner-restore-1b4e28ba-2fa1-11d2-883f-0016d3cca427.part',
      'planner-restore-1b4e28ba-2fa1-11d2-883f-0016d3cca427.part-wal',
    ]
    for (const name of unfinished) put(home, name)
    put(home, 'planner-restore-mine.part')
    expect(await change(to(), 'move')).toEqual({ ok: true, leftOver: null })
    expect(others(to())).toEqual([])
    expect(others(home)).toEqual(['planner-restore-mine.part'])
  })

  it('@spec SET-010.S1 moves nothing of the kind when there is none', async () => {
    await fill(home)
    expect(await change(to(), 'move')).toEqual({ ok: true, leftOver: null })
    expect(others(to())).toEqual([])
    expect(files(home)).toEqual(['riot-key.bin', 'storage.json'])
  })

  const faults: [string, string, (from: string, to: string) => Promise<void>][] = [
    ['fails', 'full', async () => {
      throw Object.assign(new Error(), { code: 'ENOSPC' })
    }],
    ['is not the same as the original', 'different', async (_from, to) => writeFileSync(to, 'other')],
  ]
  it.each(faults)('@spec SET-010.S2 changes nothing when its copy %s', async (_name, reason, fault) => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await fill(home)
    put(home, BEFORE)
    put(home, HELD)
    put(home, `${BEFORE}.part`)
    const copy = (from: string, target: string) => (from.endsWith(BEFORE) ? fault(from, target) : copyFile(from, target))
    expect(await change(to(), 'move', { copy })).toEqual({ ok: false, reason })
    expect(files(to())).toBe(null)
    expect(others(home)).toEqual([BEFORE, HELD, `${BEFORE}.part`].sort())
    expect(read(home, BEFORE)).toBe(BEFORE)
    expect(await names()).toEqual(['Player'])
  })

  /** The names beside the data in a folder, with the time in them taken out. */
  const kinds = (folder: string) => others(folder).map((name) => name.replace(/-\d{6,}/g, '-TIME'))
  const contents = (folder: string) => others(folder).map((name) => read(folder, name)).sort()
  const ASIDE = 'planner-not-opened-1700000000000.sqlite'

  it('@spec SET-010.S1 takes every earlier state along, each with its logs', async () => {
    await fill(home)
    const own = [BEFORE, `${BEFORE}-wal`, HELD, 'planner-before-restore-1700000000000.sqlite', ASIDE, `${ASIDE}-wal`, `${ASIDE}-journal`]
    for (const name of own) put(home, name)
    expect(await change(to(), 'move')).toEqual({ ok: true, leftOver: null })
    expect(others(to())).toEqual([...own].sort())
    for (const name of own) expect(read(to(), name)).toBe(name)
    expect(others(home)).toEqual([])
  })

  it.each([
    ['the usual copy', BEFORE, 'planner-before-restore-TIME.sqlite'],
    ['the copy of a power cut', HELD, BEFORE],
    ['a file that did not open', ASIDE, 'planner-not-opened-TIME-TIME.sqlite'],
  ])('@spec SET-010.S4 gives %s a free name when the new folder has one of its name, and writes over nothing', async (_name, name, free) => {
    await fill(home)
    mkdirSync(to())
    put(to(), name, 'of the new folder')
    put(home, name, 'of the old folder')
    put(home, `${name}-wal`, 'its log')
    expect(await change(to(), 'move')).toEqual({ ok: true, leftOver: null })
    expect(read(to(), name)).toBe('of the new folder')
    expect(kinds(to()).sort()).toEqual([name.replace(/-\d{6,}/g, '-TIME'), free, `${free}-wal`].sort())
    expect(contents(to())).toEqual(['its log', 'of the new folder', 'of the old folder'])
    expect(others(home)).toEqual([])
  })

  it('@spec SET-010.S4 does not give two files the same free name', async () => {
    await fill(home)
    mkdirSync(to())
    put(to(), HELD, 'of the new folder')
    put(home, BEFORE, 'the usual copy')
    put(home, HELD, 'the waiting copy')
    expect(await change(to(), 'move')).toEqual({ ok: true, leftOver: null })
    expect(contents(to())).toEqual(['of the new folder', 'the usual copy', 'the waiting copy'])
  })

  it('@spec SET-010.S4 does not give a copy the name beside which a log of another lies', async () => {
    await fill(home)
    mkdirSync(to())
    put(to(), `${BEFORE}-wal`, 'of the new folder')
    put(home, BEFORE, 'of the old folder')
    expect(await change(to(), 'move')).toEqual({ ok: true, leftOver: null })
    expect(kinds(to()).sort()).toEqual(['planner-before-restore-TIME.sqlite', `${BEFORE}-wal`])
    expect(read(to(), `${BEFORE}-wal`)).toBe('of the new folder')
  })

  it('@spec SET-010.S1 moves files that are protected against writing', async () => {
    await fill(home)
    await close()
    put(home, BEFORE)
    put(home, ASIDE)
    for (const name of [BEFORE, ASIDE, 'pictures/64.png']) chmodSync(join(home, name), 0o444)
    expect(await change(to(), 'move')).toEqual({ ok: true, leftOver: null })
    expect(others(to())).toEqual([BEFORE, ASIDE].sort())
    expect(others(home)).toEqual([])
    expect(await names()).toEqual(['Player'])
  })

  it('@spec SET-010.S3 leaves it with the old data when the player starts empty', async () => {
    await fill(home)
    put(home, BEFORE)
    expect(await change(to(), 'empty')).toEqual({ ok: true, leftOver: null })
    expect(others(to())).toEqual([])
    expect(others(home)).toEqual([BEFORE])
  })
})
