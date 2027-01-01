// spec: SET-024 — looks for a newer version, has it loaded in the background and installs it only when the player says so.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import type { UpdateState } from '../core/types'

/** The first look waits, so that the start stays quick. */
const FIRST = 30_000
const EVERY = 6 * 60 * 60_000

/** What looks, loads and installs. The installed app has the releases on GitHub, tests have a stand-in. */
export interface Updater {
  /** Null when there is nothing newer. Otherwise its loading has begun, `arrived` is told the percents, and `loaded` ends with it. */
  check(arrived: (percent: number) => void): Promise<{ version: string; loaded: Promise<unknown> } | null>
  /**
   * Ends the app, installs the loaded version and starts it again. Throws when the installer cannot be started, and
   * `UpdateGone` when the loaded file is not there any more: then the app stays open.
   */
  install(): void
}

/** The loaded setup file is not there any more, for example because a virus scanner took it. */
export class UpdateGone extends Error {
  constructor() {
    super('The loaded setup file is not there any more')
  }
}

/** A newer version is published, but its files are not there yet. spec: SET-024.S8 */
export class UpdateUnfinished extends Error {
  constructor(cause: unknown) {
    super('The files of the published version are not there yet', { cause })
  }
}

/** When the last look was, kept from one run to the next. spec: SET-024.S4 */
interface Checked {
  read(): number | null
  write(at: number): void
}

/** A small file of its own beside the settings of the program: it belongs to this installation, not to the data. */
export function checkedFile(file: string, failed: (error: unknown) => void): Checked {
  return {
    read() {
      try {
        const { checkedAt } = JSON.parse(readFileSync(file, 'utf8')) as { checkedAt?: unknown }
        return typeof checkedAt === 'number' ? checkedAt : null
      } catch {
        // Never written yet, or not readable: the same as never looked.
        return null
      }
    },
    write(checkedAt) {
      try {
        writeFileSync(file, JSON.stringify({ checkedAt }))
      } catch (error) {
        failed(error)
      }
    },
  }
}

interface Parts {
  version: string
  /** Null when the app was started from the source: then it never looks. spec: SET-024.S5 */
  load: (() => Promise<Updater>) | null
  /** Resolves when the match that is being loaded is stored and no further one is begun. Returns how to go on. */
  hold(): Promise<() => void>
  changed(): void
  /** More of the download is there. Comes often. */
  arrived(): void
  failed(error: unknown): void
  /** A newer version has arrived. */
  loaded(): void
  now(): number
  checked: Checked
}

export function createUpdates({ version, load, hold, changed, arrived, failed, loaded, now, checked }: Parts) {
  const state: UpdateState = { version, looks: load !== null, checkedAt: load === null ? null : checked.read(), busy: null, loading: null, progress: null, ready: null, gone: false, newest: false, failed: false, unfinished: false }
  let updater: Promise<Updater> | undefined
  /** The look that runs. */
  let running: Promise<void> | undefined
  /** Whether the player asked for it. Only then a fault is shown. */
  let asked = false

  function set(change: Partial<UpdateState>): void {
    Object.assign(state, change)
    changed()
  }

  /** spec: SET-024.S9 */
  function progress(percent: number): void {
    const whole = Math.min(100, Math.floor(percent))
    if (state.busy !== 'loading' || whole === state.progress) return
    state.progress = whole
    arrived()
  }

  async function look(): Promise<void> {
    set({ busy: 'checking', failed: false, unfinished: false })
    try {
      updater ??= load!()
      const found = await (await updater).check(progress)
      const at = now()
      checked.write(at)
      set({ checkedAt: at, newest: found === null })
      // A release that was taken back is not offered any more.
      if (found === null) return set({ ready: null, gone: false })
      if (found.version !== state.ready) {
        // While a newer one is loaded, the one before it cannot be installed any more.
        set({ busy: 'loading', loading: found.version, ready: null })
      }
      await found.loaded
      if (state.loading !== null) loaded()
      set({ ready: found.version, gone: false })
    } catch (error) {
      failed(error)
      set({ failed: asked, unfinished: asked && error instanceof UpdateUnfinished })
    } finally {
      asked = false
      set({ busy: null, loading: null, progress: null })
    }
  }

  function check(byPlayer: boolean): Promise<void> {
    if (load === null || state.busy === 'restarting') return Promise.resolve()
    asked ||= byPlayer
    running ??= look().finally(() => (running = undefined))
    return running
  }

  return {
    state: (): UpdateState => ({ ...state }),

    start(): void {
      if (load === null) return
      setTimeout(() => void check(false), FIRST)
      setInterval(() => void check(false), EVERY)
    },

    /** "Check now". */
    check: () => check(true),

    /** spec: SET-024.S1, SET-024.S2 — only ever called by a click. */
    async restart(): Promise<void> {
      if (state.ready === null || state.busy !== null) return
      set({ busy: 'restarting', failed: false, unfinished: false })
      let release: (() => void) | undefined
      try {
        release = await hold()
        ;(await updater!).install()
      } catch (error) {
        release?.()
        failed(error)
        // With the file gone the version is not ready any more, and it can be loaded again.
        set(error instanceof UpdateGone ? { busy: null, ready: null, gone: true } : { busy: null, failed: true })
      }
    },
  }
}

/**
 * The releases of the public repository. The library is loaded only in the installed app, so that `npm start` also works
 * where it is not installed. spec: SET-024, NFR-PRIV-001
 */
export async function githubUpdater(): Promise<Updater> {
  const { default: library } = await import('electron-updater')
  const { autoUpdater } = library
  autoUpdater.logger = null
  autoUpdater.disableWebInstaller = true
  // spec: SET-024.S3 — only "Install" installs. At the closing it would happen without a window, and end an app that was
  // opened again in the meantime.
  autoUpdater.autoInstallOnAppQuit = false
  // The library would send a number of its own for each installation. spec: NFR-PRIV-001
  autoUpdater.requestHeaders = { 'x-user-staging-id': '00000000-0000-0000-0000-000000000000' }
  /** The library tells its faults here as well. Without a listener one of them would end the app. */
  let fault: Error | undefined
  autoUpdater.on('error', (error) => (fault = error))
  let told = (_percent: number) => {}
  autoUpdater.on('download-progress', ({ percent }) => told(percent))
  /** The version that was loaded last, and where its setup file is. */
  let loaded: { version: string; file: string } | undefined
  function none(): null {
    loaded = undefined
    return null
  }
  return {
    async check(arrived) {
      told = arrived
      try {
        const found = await autoUpdater.checkForUpdates()
        if (!found?.isUpdateAvailable) return none()
        const { version } = found.updateInfo
        if (version !== loaded?.version) loaded = undefined
        return {
          version,
          loaded: found.downloadPromise!.then(
            (files) => (loaded = { version, file: files[0]! }),
            (error: unknown) => {
              // `latest.yml` was there before the setup file.
              throw (error as { statusCode?: number }).statusCode === 404 ? new UpdateUnfinished(error) : error
            },
          ),
        }
      } catch (error) {
        // Nothing has been published yet.
        const { code } = error as { code?: string }
        if (code === 'ERR_UPDATER_NO_PUBLISHED_VERSIONS' || code === 'ERR_XML_MISSED_ELEMENT') return none()
        throw code === 'ERR_UPDATER_CHANNEL_FILE_NOT_FOUND' ? new UpdateUnfinished(error) : error
      }
    },
    install() {
      // The library starts the setup file only after it has decided to close the app: a missing one would be noticed too late.
      if (!loaded || !existsSync(loaded.file)) {
        loaded = undefined
        throw new UpdateGone()
      }
      fault = undefined
      // With the small window of the setup file, which asks nothing and starts the app again. spec: SET-024.S10
      autoUpdater.quitAndInstall(false)
      if (fault) throw fault
    },
  }
}

/** Tests put a stand-in on this PC here, like for Riot. It installs nothing. */
export function testUpdater(ask: () => Promise<Response>): Updater {
  let gone = false
  const look = async () => (await (await ask()).json()) as { version: string | null; loading?: number | null; gone?: boolean; unfinished?: boolean }
  return {
    async check(arrived) {
      const answer = await look()
      gone = answer.gone === true
      if (answer.unfinished) throw new UpdateUnfinished(null)
      /** As long as the stand-in names percents, the version is still on its way. */
      const load = async () => {
        for (let { loading } = answer; typeof loading === 'number'; { loading } = await look()) {
          arrived(loading)
          await new Promise((resolve) => setTimeout(resolve, 100))
        }
      }
      return answer.version === null ? null : { version: answer.version, loaded: load() }
    },
    install() {
      if (gone) throw new UpdateGone()
      const world = globalThis as { installed?: number }
      world.installed = (world.installed ?? 0) + 1
    },
  }
}
