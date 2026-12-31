// spec: SET-024 — looks for a newer version, has it loaded in the background and installs it when the player says so.
import type { UpdateState } from '../core/types'

/** The first look waits, so that the start stays quick. */
const FIRST = 30_000
const EVERY = 6 * 60 * 60_000

/** What looks, loads and installs. The installed app has the releases on GitHub, tests have a stand-in. */
export interface Updater {
  /** Null when there is nothing newer. Otherwise its loading has begun, and `loaded` ends with it. */
  check(): Promise<{ version: string; loaded: Promise<unknown> } | null>
  /** Ends the app, installs the loaded version and starts it again. Throws when the installer cannot be started. */
  install(): void
}

interface Parts {
  version: string
  /** Null when the app was started from the source: then it never looks. spec: SET-024.S5 */
  load: (() => Promise<Updater>) | null
  /** Resolves when the match that is being loaded is stored and no further one is begun. Returns how to go on. */
  hold(): Promise<() => void>
  changed(): void
  failed(error: unknown): void
  /** A newer version has arrived. */
  loaded(): void
  now(): number
}

export function createUpdates({ version, load, hold, changed, failed, loaded, now }: Parts) {
  const state: UpdateState = { version, looks: load !== null, checkedAt: null, busy: null, loading: null, ready: null, newest: false, failed: false }
  let updater: Promise<Updater> | undefined
  /** The look that runs. */
  let running: Promise<void> | undefined
  /** Whether the player asked for it. Only then a fault is shown. */
  let asked = false

  function set(change: Partial<UpdateState>): void {
    Object.assign(state, change)
    changed()
  }

  async function look(): Promise<void> {
    set({ busy: 'checking', failed: false })
    try {
      updater ??= load!()
      const found = await (await updater).check()
      set({ checkedAt: now(), newest: found === null })
      if (found === null) return
      if (found.version !== state.ready) {
        // While a newer one is loaded, the one before it cannot be installed any more.
        set({ busy: 'loading', loading: found.version, ready: null })
      }
      await found.loaded
      if (state.loading !== null) loaded()
      set({ ready: found.version })
    } catch (error) {
      failed(error)
      set({ failed: asked })
    } finally {
      asked = false
      set({ busy: null, loading: null })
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
      set({ busy: 'restarting', failed: false })
      let release: (() => void) | undefined
      try {
        release = await hold()
        ;(await updater!).install()
      } catch (error) {
        release?.()
        failed(error)
        set({ busy: null, failed: true })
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
  // spec: SET-024.S3 — installed when the app is closed, if the player did not restart before.
  autoUpdater.autoInstallOnAppQuit = true
  // The library would send a number of its own for each installation. spec: NFR-PRIV-001
  autoUpdater.requestHeaders = { 'x-user-staging-id': '00000000-0000-0000-0000-000000000000' }
  /** The library tells its faults here as well. Without a listener one of them would end the app. */
  let fault: Error | undefined
  autoUpdater.on('error', (error) => (fault = error))
  return {
    async check() {
      try {
        const found = await autoUpdater.checkForUpdates()
        if (!found?.isUpdateAvailable) return null
        return { version: found.updateInfo.version, loaded: found.downloadPromise! }
      } catch (error) {
        // Nothing has been published yet.
        const { code } = error as { code?: string }
        if (code === 'ERR_UPDATER_NO_PUBLISHED_VERSIONS' || code === 'ERR_XML_MISSED_ELEMENT') return null
        throw error
      }
    },
    install() {
      fault = undefined
      // Without questions, and the app is started again.
      autoUpdater.quitAndInstall(true, true)
      if (fault) throw fault
    },
  }
}

/** Tests put a stand-in on this PC here, like for Riot. It installs nothing. */
export function testUpdater(ask: () => Promise<Response>): Updater {
  return {
    async check() {
      const { version, slow = 0 } = (await (await ask()).json()) as { version: string | null; slow?: number }
      return version === null ? null : { version, loaded: new Promise((resolve) => setTimeout(resolve, slow)) }
    },
    install() {
      const world = globalThis as { installed?: number }
      world.installed = (world.installed ?? 0) + 1
    },
  }
}
