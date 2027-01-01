import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { checkedFile, createUpdates, githubUpdater, UpdateGone, UpdateUnfinished, type Updater } from '../../src/main/update'

/** Stands in for the library itself, for what the app tells it and asks of it. */
const library = vi.hoisted(() => {
  const autoUpdater = {
    autoInstallOnAppQuit: true,
    logger: null as unknown,
    disableWebInstaller: false,
    requestHeaders: {},
    /** The published version, when it is newer than the installed one. */
    newer: null as string | null,
    /** Where the download puts it. */
    file: '',
    installs: 0,
    /** Ends the download that runs, as the library does: it tells, then the promise ends. */
    arrive: () => {},
    /** Whether the closing of the app was to be watched when the download ended: only then the library does it. */
    watched: false,
    /** What it was told about its window. */
    silent: undefined as boolean | undefined,
    listeners: {} as Record<string, (more?: unknown) => void>,
    on: (event: string, listener: () => void) => void (autoUpdater.listeners[event] = listener),
    async checkForUpdates() {
      const { newer, file } = autoUpdater
      if (newer === null) return { isUpdateAvailable: false }
      return { isUpdateAvailable: true, updateInfo: { version: newer }, downloadPromise: new Promise<string[]>((resolve) => {
        autoUpdater.arrive = () => {
          autoUpdater.listeners['update-downloaded']?.()
          autoUpdater.watched = autoUpdater.autoInstallOnAppQuit
          resolve([file])
        }
      }) }
    },
    quitAndInstall(silent = false) {
      autoUpdater.silent = silent
      autoUpdater.installs++
    },
  }
  return { autoUpdater }
})
vi.mock('electron-updater', () => ({ default: library }))

const SECOND = 1_000
const HOUR = 3_600_000

/** A stand-in for the library that looks at GitHub. */
function standIn() {
  const world = {
    /** The newer version that is published. */
    newer: null as string | null,
    offline: false,
    /** A version is published without its files. */
    unfinished: false,
    looks: 0,
    installed: 0,
    installFails: false,
    /** The loaded file is not there any more. */
    gone: false,
    /** The time of the last look, as it is kept between two runs. */
    checkedAt: null as number | null,
    /** Ends the download that runs. */
    arrive: () => {},
    /** So many percents of it are there. */
    percent: (() => {}) as (percent: number) => void,
    break: (() => {}) as (error: Error) => void,
  }
  const updater: Updater = {
    async check(arrived) {
      world.looks++
      world.percent = arrived
      if (world.offline) throw new Error('offline')
      if (world.unfinished) throw new UpdateUnfinished(null)
      if (world.newer === null) return null
      const loaded = new Promise<void>((resolve, reject) => {
        world.arrive = resolve
        world.break = reject
      })
      return { version: world.newer, loaded }
    },
    install() {
      if (world.gone) throw new UpdateGone()
      if (world.installFails) throw new Error('blocked')
      world.installed++
    },
  }
  return { world, updater }
}

let steps: string[]
let errors: unknown[]
let release: () => void

/** Matches that are being loaded when "Restart" is pressed. */
function loads(running: boolean) {
  let stored = () => {}
  const current = running ? new Promise<void>((resolve) => (stored = resolve)) : Promise.resolve()
  return {
    stored,
    hold: async () => {
      steps.push('hold')
      await current
      steps.push('stored')
      return release
    },
  }
}

function start({ running = false, installed = true, checkedAt = null as number | null } = {}) {
  const { world, updater } = standIn()
  world.checkedAt = checkedAt
  const { hold, stored } = loads(running)
  const load = vi.fn(async () => updater)
  const updates = createUpdates({
    version: '0.1.0',
    load: installed ? load : null,
    hold,
    changed: () => {},
    arrived: () => steps.push('arrived'),
    failed: (error) => errors.push(error),
    loaded: () => steps.push('loaded'),
    now: Date.now,
    checked: { read: () => world.checkedAt, write: (at) => void (world.checkedAt = at) },
  })
  updates.start()
  return { world, updates, load, stored }
}

const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms)

beforeEach(() => {
  vi.useFakeTimers({ now: 1_000_000 })
  steps = []
  errors = []
  release = vi.fn()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('when it looks', () => {
  it('@spec SET-024.S1 looks 30 seconds after the start and then every 6 hours', async () => {
    const { world } = start()
    await pass(29 * SECOND)
    expect(world.looks).toBe(0)
    await pass(SECOND)
    expect(world.looks).toBe(1)
    await pass(6 * HOUR)
    expect(world.looks).toBe(2)
    await pass(6 * HOUR)
    expect(world.looks).toBe(3)
  })

  it('@spec SET-024.S5 started from the source it never looks, also not when asked', async () => {
    const { world, updates, load } = start({ installed: false })
    await pass(24 * HOUR)
    await updates.check()
    expect(load).not.toHaveBeenCalled()
    expect(world.looks).toBe(0)
    expect(updates.state()).toMatchObject({ looks: false, version: '0.1.0', checkedAt: null })
  })
})

describe('a newer version', () => {
  it('@spec SET-024.S1 is loaded in the background, then offered, and nothing restarts by itself', async () => {
    const { world, updates } = start()
    world.newer = '1.2.0'
    await pass(30 * SECOND)
    expect(updates.state()).toMatchObject({ busy: 'loading', loading: '1.2.0', ready: null })
    world.arrive()
    await pass(0)
    expect(updates.state()).toMatchObject({ busy: null, ready: '1.2.0', newest: false })
    await pass(24 * HOUR)
    world.arrive()
    await pass(0)
    expect(world.installed).toBe(0)
    expect(steps).not.toContain('hold')
  })

  it('@spec SET-024.S9 says in whole percents how much has arrived, and only while it is on its way', async () => {
    const { world, updates } = start()
    world.newer = '1.2.0'
    await pass(30 * SECOND)
    // It may have been loaded before: then there is no download to show.
    expect(updates.state()).toMatchObject({ busy: 'loading', progress: null })
    for (const percent of [0, 0.4, 12.3, 12.9, 99.99]) world.percent(percent)
    expect(updates.state().progress).toBe(99)
    expect(steps).toEqual(['arrived', 'arrived', 'arrived'])
    world.arrive()
    await pass(0)
    expect(updates.state()).toMatchObject({ busy: null, progress: null, ready: '1.2.0' })
    world.percent(50)
    expect(updates.state().progress).toBeNull()
  })

  it('@spec SET-024.S9 a download that broke off leaves no bar', async () => {
    const { world, updates } = start()
    world.newer = '1.2.0'
    await pass(30 * SECOND)
    world.percent(40)
    world.break(new Error('offline'))
    await pass(0)
    expect(updates.state()).toMatchObject({ busy: null, progress: null, ready: null })
  })

  it('@spec SET-024.S1 the same version found again stays ready', async () => {
    const { world, updates } = start()
    world.newer = '1.2.0'
    await pass(30 * SECOND)
    world.arrive()
    await pass(0)
    await pass(6 * HOUR)
    // It is there already, so the library answers at once.
    world.arrive()
    await pass(0)
    expect(updates.state()).toMatchObject({ busy: null, ready: '1.2.0' })
    expect(steps).toEqual(['loaded'])
  })

  it('@spec SET-024.S2 the restart waits until the current match is stored', async () => {
    const { world, updates, stored } = start({ running: true })
    world.newer = '1.2.0'
    await pass(30 * SECOND)
    world.arrive()
    await pass(0)
    const restarting = updates.restart()
    await pass(0)
    expect(updates.state().busy).toBe('restarting')
    expect(world.installed).toBe(0)
    // A second click does nothing.
    await updates.restart()
    stored()
    await restarting
    expect(steps).toEqual(['loaded', 'hold', 'stored'])
    expect(world.installed).toBe(1)
    expect(release).not.toHaveBeenCalled()
  })

  it('@spec SET-024.S2 when the installer cannot be started, loading goes on', async () => {
    const { world, updates } = start()
    world.newer = '1.2.0'
    world.installFails = true
    await pass(30 * SECOND)
    world.arrive()
    await pass(0)
    await updates.restart()
    expect(release).toHaveBeenCalledOnce()
    expect(updates.state()).toMatchObject({ busy: null, ready: '1.2.0', failed: true })
    expect(errors).toHaveLength(1)
  })

  it('there is nothing to restart for before it has arrived', async () => {
    const { world, updates } = start()
    world.newer = '1.2.0'
    await pass(30 * SECOND)
    await updates.restart()
    expect(steps).toEqual([])
  })
})

describe('nothing to say', () => {
  it('@spec SET-024.S4 without a newer version only the time of the look is noted', async () => {
    const { updates } = start()
    expect(updates.state()).toEqual({ version: '0.1.0', looks: true, checkedAt: null, busy: null, loading: null, progress: null, ready: null, gone: false, newest: false, failed: false, unfinished: false })
    await pass(30 * SECOND)
    expect(updates.state()).toMatchObject({ checkedAt: Date.now(), newest: true, ready: null, failed: false })
  })

  it('@spec SET-024.S4 without a connection the look by itself says nothing and goes into the log', async () => {
    const { world, updates } = start()
    world.offline = true
    await pass(30 * SECOND)
    expect(updates.state()).toMatchObject({ failed: false, checkedAt: null, busy: null, ready: null })
    expect(errors).toHaveLength(1)
  })

  it('@spec SET-024.S4 "Check now" says when it did not work, until it works again', async () => {
    const { world, updates } = start()
    world.offline = true
    await updates.check()
    expect(updates.state()).toMatchObject({ failed: true, busy: null })
    world.offline = false
    await updates.check()
    expect(updates.state()).toMatchObject({ failed: false, newest: true, checkedAt: Date.now() })
  })

  it('@spec SET-024.S8 a version without its files is told only to who asked, until they are there', async () => {
    const { world, updates } = start()
    world.unfinished = true
    await pass(30 * SECOND)
    expect(updates.state()).toMatchObject({ failed: false, unfinished: false, busy: null })
    await updates.check()
    expect(updates.state()).toMatchObject({ failed: true, unfinished: true, checkedAt: null })
    Object.assign(world, { unfinished: false, offline: true })
    await updates.check()
    expect(updates.state()).toMatchObject({ failed: true, unfinished: false })
    world.offline = false
    await updates.check()
    expect(updates.state()).toMatchObject({ failed: false, unfinished: false, newest: true })
  })

  it('@spec SET-024.S4 a click while it looks by itself is one look, and its failure is told', async () => {
    const { world, updates } = start()
    world.offline = true
    vi.advanceTimersByTime(30 * SECOND)
    await updates.check()
    expect(world.looks).toBe(1)
    expect(updates.state().failed).toBe(true)
  })

  it('@spec SET-024.S4 a download that breaks off says nothing by itself', async () => {
    const { world, updates } = start()
    world.newer = '1.2.0'
    await pass(30 * SECOND)
    world.break(new Error('cut off'))
    await pass(0)
    expect(updates.state()).toMatchObject({ busy: null, loading: null, ready: null, failed: false })
    expect(errors).toHaveLength(1)
  })
})

/** A version that has arrived and waits. */
async function arrived() {
  const all = start()
  all.world.newer = '1.2.0'
  await pass(30 * SECOND)
  all.world.arrive()
  await pass(0)
  return all
}

describe('the loaded file is gone', () => {
  it('@spec SET-024.S6 "Restart" does not close the app: it says so, goes on loading and offers the download again', async () => {
    const { world, updates } = await arrived()
    world.gone = true
    await updates.restart()
    expect(world.installed).toBe(0)
    expect(release).toHaveBeenCalledOnce()
    expect(updates.state()).toMatchObject({ busy: null, ready: null, gone: true, failed: false })
    expect(errors).toHaveLength(1)

    // The offer stays while it does not work.
    world.offline = true
    await updates.check()
    expect(updates.state()).toMatchObject({ gone: true, failed: true })

    world.offline = false
    world.gone = false
    const looking = updates.check()
    await pass(0)
    world.arrive()
    await looking
    expect(updates.state()).toMatchObject({ ready: '1.2.0', gone: false })
    expect(steps.filter((step) => step === 'loaded')).toHaveLength(2)
  })
})

describe('a release that was taken back', () => {
  it('@spec SET-024.S7 is not offered any more', async () => {
    const { world, updates } = await arrived()
    world.newer = null
    await pass(6 * HOUR)
    expect(updates.state()).toMatchObject({ ready: null, newest: true, failed: false })
    await updates.restart()
    expect(world.installed).toBe(0)
  })

  it('@spec SET-024.S4 stays offered while nothing is known, such as without a connection', async () => {
    const { world, updates } = await arrived()
    world.offline = true
    await pass(6 * HOUR)
    expect(updates.state().ready).toBe('1.2.0')
  })
})

describe('the last look', () => {
  it('@spec SET-024.S4 is still known after the next start', async () => {
    const before = 1_000
    const { world, updates } = start({ checkedAt: before })
    expect(updates.state().checkedAt).toBe(before)
    await pass(30 * SECOND)
    expect(world.checkedAt).toBe(Date.now())
  })

  it('@spec SET-024.S4 is kept in a file of its own, and a file that cannot be read counts as never', () => {
    const folder = mkdtempSync(join(tmpdir(), 'ltp-update-'))
    const file = join(folder, 'update.json')
    const faults: unknown[] = []
    const checked = checkedFile(file, (error) => faults.push(error))
    expect(checked.read()).toBeNull()
    checked.write(12_345)
    expect(checkedFile(file, () => {}).read()).toBe(12_345)
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual({ checkedAt: 12_345 })
    for (const broken of ['{', '{"checkedAt":"yesterday"}']) {
      writeFileSync(file, broken)
      expect(checked.read()).toBeNull()
    }
    expect(faults).toEqual([])
    // A folder that is not there: told to the log, and nothing else happens.
    rmSync(folder, { recursive: true })
    checked.write(1)
    expect(faults).toHaveLength(1)
  })
})

describe('what the library is told', () => {
  const { autoUpdater } = library
  let folder: string

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'ltp-setup-'))
    Object.assign(autoUpdater, { autoInstallOnAppQuit: true, silent: undefined, newer: null, installs: 0, file: join(folder, 'setup.exe') })
    writeFileSync(autoUpdater.file, 'setup')
  })
  afterEach(() => rmSync(folder, { recursive: true, force: true }))

  const nobody = () => {}
  async function load(updater: Updater, version: string) {
    autoUpdater.newer = version
    const found = await updater.check(nobody)
    autoUpdater.arrive()
    await found!.loaded
    // spec: SET-024.S3 — the library does not look out for the closing of the app.
    expect(autoUpdater).toMatchObject({ watched: false, autoInstallOnAppQuit: false })
  }

  it('@spec SET-024.S6 the setup file is started only while it is there', async () => {
    const updater = await githubUpdater()
    expect(() => updater.install()).toThrow(UpdateGone)
    await load(updater, '1.2.0')
    rmSync(autoUpdater.file)
    expect(() => updater.install()).toThrow(UpdateGone)
    expect(autoUpdater.installs).toBe(0)
    writeFileSync(autoUpdater.file, 'setup')
    await load(updater, '1.2.0')
    updater.install()
    expect(autoUpdater.installs).toBe(1)
  })

  it('@spec SET-024.S10 the setup file shows its window', async () => {
    const updater = await githubUpdater()
    await load(updater, '1.2.0')
    updater.install()
    expect(autoUpdater.silent).toBe(false)
  })

  it('@spec SET-024.S9 the percents of the library go to the look that runs', async () => {
    const updater = await githubUpdater()
    const told: number[] = []
    autoUpdater.newer = '1.2.0'
    await updater.check((percent) => told.push(percent))
    autoUpdater.listeners['download-progress']!({ percent: 41.5 })
    expect(told).toEqual([41.5])
  })

  it('@spec SET-024.S8 a missing list of files, or a missing setup file, is a version that is not finished', async () => {
    const updater = await githubUpdater()
    const fault = (more: object) => Object.assign(new Error('404'), more)
    const look = vi.spyOn(autoUpdater, 'checkForUpdates')
    look.mockRejectedValueOnce(fault({ code: 'ERR_UPDATER_CHANNEL_FILE_NOT_FOUND' }))
    await expect(updater.check(nobody)).rejects.toThrow(UpdateUnfinished)
    const download = (error: Error) => ({ isUpdateAvailable: true, updateInfo: { version: '1.2.0' }, downloadPromise: Promise.reject(error) }) as never
    look.mockResolvedValueOnce(download(fault({ statusCode: 404 })))
    await expect((await updater.check(nobody))!.loaded).rejects.toThrow(UpdateUnfinished)
    look.mockResolvedValueOnce(download(fault({ statusCode: 503 })))
    await expect((await updater.check(nobody))!.loaded).rejects.not.toThrow(UpdateUnfinished)
    look.mockRestore()
  })

  it('@spec SET-024.S7 a release that was taken back is not installed any more', async () => {
    const updater = await githubUpdater()
    await load(updater, '1.2.0')
    autoUpdater.newer = null
    await updater.check(nobody)
    expect(() => updater.install()).toThrow(UpdateGone)
    await load(updater, '1.2.1')
    updater.install()
    expect(autoUpdater.installs).toBe(1)
  })

  it('@spec SET-024.S1 while another version is loaded, the one before it is not installed', async () => {
    const updater = await githubUpdater()
    await load(updater, '1.2.0')
    autoUpdater.newer = '1.3.0'
    const found = await updater.check(nobody)
    expect(() => updater.install()).toThrow(UpdateGone)
    autoUpdater.arrive()
    await found!.loaded
    updater.install()
    expect(autoUpdater.installs).toBe(1)
  })
})
