import { app, BrowserWindow, dialog, ipcMain, Menu, net, protocol, safeStorage, session, shell } from 'electron'
import { join, resolve, sep } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'
import { z } from 'zod'
import { QUEUES, ROLES } from '../core/match'
import { REGION_IDS } from '../core/regions'
import { FOLDER_ACTIONS, GROUPINGS, OPPONENTS, PERIODS, type AppState, type DataProblem, type FolderChoice, type FolderResult } from '../core/types'
import { openStore } from '../data/store'
import { createDataDragon, DATA_DRAGON_URL } from '../sources/dataDragon'
import { onlyKnownSources } from '../sources/http'
import type { Clock } from '../sources/limiter'
import { createRiot, riotAddress, RIOT_ORIGINS } from '../sources/riot'
import { poolInputs } from './inputs'
import { createKeyStore } from './keyStore'
import { createPictures, type PictureKind } from './pictures'
import { createService, type Service } from './service'
import { changeFolder, createLocation, dataFile, lookAt, picturesFolder, sameFolder } from './storage'
import { createSync } from './sync'

const RIOT_PAGE = 'https://developer.riotgames.com/'
const APP_ORIGIN = 'app://planner'
const UI_FOLDER = join(app.getAppPath(), 'out', 'ui')

// Tests put a stand-in for Riot here. Only this PC is allowed, so the key can never be led elsewhere.
function testUrl(name: string): string | undefined {
  const url = process.env[name]
  return !app.isPackaged && url && /^http:\/\/127\.0\.0\.1:\d+$/.test(url) ? url : undefined
}

// Tests run while the player uses the PC, so their windows stay invisible.
const hidden = !app.isPackaged && process.env.LTP_HIDDEN === '1'

let window: BrowserWindow | undefined

const clock: Clock = {
  now: Date.now,
  wait: (ms, signal) => wait(ms, undefined, { signal }),
}
const changed = () => window?.webContents.send('changed')

/** While matches are loading, the screens are renewed at most twice a second. */
let renewal: NodeJS.Timeout | undefined
const changedOften = () => {
  renewal ??= setTimeout(() => {
    renewal = undefined
    changed()
  }, 500)
}

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true } }])

function createWindow() {
  window = new BrowserWindow({
    width: 1280,
    height: 800,
    // Half of a 1920 pixel wide screen; the table of games does not fit into less.
    minWidth: 960,
    minHeight: 600,
    show: !hidden,
    backgroundColor: '#08090d',
    webPreferences: {
      preload: join(app.getAppPath(), 'out', 'preload', 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      // The spell checker may load dictionaries from the internet (NFR-PRIV-001).
      spellcheck: false,
      backgroundThrottling: !hidden,
      // Without this, an invisible window draws only about once a second.
      offscreen: hidden,
    },
  })
  window.on('closed', () => (window = undefined))
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-navigate', (event) => event.preventDefault())
  void window.loadURL(`${APP_ORIGIN}/index.html`)
}

/** Everything that works with the data in one folder. */
interface OpenData {
  folder: string
  service: Service
  pictures: ReturnType<typeof createPictures>
  /** Finishes what is running and closes the file. */
  close(): Promise<void>
  /** Closes at once, because the app ends. */
  quit(): void
}

function start() {
  Menu.setApplicationMenu(null)
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, decide) => decide(false))
  protocol.handle('app', async (request) => {
    const path = decodeURIComponent(new URL(request.url).pathname)
    const [, kind, id] = /^\/(portrait|artwork)\/(\d{1,6})$/.exec(path) ?? []
    if (kind) {
      await ready
      const picture = await data?.pictures.get(kind as PictureKind, Number(id))
      if (!picture) return new Response(null, { status: 404 })
      return new Response(Buffer.from(picture), { headers: { 'content-type': kind === 'portrait' ? 'image/png' : 'image/jpeg' } })
    }
    const file = resolve(UI_FOLDER, `.${path}`)
    if (!file.startsWith(UI_FOLDER + sep)) return new Response(null, { status: 404 })
    return net.fetch(pathToFileURL(file).href)
  })

  const home = app.getPath('userData')
  const location = createLocation(home)
  const riotUrl = testUrl('LTP_RIOT_URL')
  const dataDragonUrl = testUrl('LTP_DATA_DRAGON_URL') ?? DATA_DRAGON_URL
  const fetch = onlyKnownSources(net.fetch, [...(riotUrl ? [riotUrl] : RIOT_ORIGINS), dataDragonUrl])
  const dataDragon = createDataDragon(fetch, dataDragonUrl)
  // Stays the same when the folder changes, because it counts the requests for Riot's limits.
  const riot = createRiot({
    fetch,
    clock,
    paused: changed,
    address: riotUrl ? (host) => `${riotUrl}/${host}` : riotAddress,
  })
  // spec: A-45
  const keys = createKeyStore(join(home, 'riot-key.bin'), {
    isAvailable: () => safeStorage.isEncryptionAvailable(),
    encrypt: (text) => safeStorage.encryptString(text),
    decrypt: (data) => safeStorage.decryptString(data),
  })

  let data: OpenData | undefined
  /** Why the data could not be opened at the start, and where it was looked for. */
  let failure: { problem: DataProblem; file: string } = { problem: 'missing', file: home }
  /** Calls wait for this while the folder changes. */
  let ready: Promise<unknown> = Promise.resolve()
  let changing = false
  // spec: SET-010.S7
  app.on('before-quit', (event) => {
    if (!changing) return
    event.preventDefault()
    void ready.then(() => app.quit())
  })
  /** Calls that use the data at the moment. */
  const running = new Set<Promise<unknown>>()
  function track<T>(call: Promise<T>): Promise<T> {
    running.add(call)
    const forget = () => void running.delete(call)
    call.then(forget, forget)
    return call
  }

  function open(folder: string, mayCreate: boolean): DataProblem | null {
    const opened = openStore(dataFile(folder), join(app.getAppPath(), 'drizzle'), mayCreate)
    if (!opened.ok) return opened.problem
    const { store } = opened
    const sync = createSync({ store, riot, clock, changed: changedOften })
    const pictures = createPictures({ folder: picturesFolder(folder), store, dataDragon, clock, changed: changedOften })
    const service = createService({ store, keys, riot, sync, dataDragon, clock, locale: () => app.getSystemLocale(), changed })
    data = {
      folder,
      service,
      pictures,
      async close() {
        data = undefined
        await Promise.all([sync.stop(), pictures.stop()])
        await Promise.allSettled(running)
        // One of those calls may have started an update.
        await sync.stop()
        store.close()
      },
      quit() {
        void sync.stop()
        store.close()
      },
    }
    track(service.open()).catch((error: unknown) => console.error(error))
    return null
  }
  /** Remembers the problem, if there is one, for the message about it. */
  function openOrTell(folder: string, mayCreate: boolean): void {
    const problem = open(folder, mayCreate)
    if (problem !== null) failure = { problem, file: problem === 'missing' ? folder : dataFile(folder) }
  }
  /** spec: SET-011 — only in the Windows profile may missing data be a first start. */
  function openKnown() {
    const folder = location.read()
    if (folder === null) failure = { problem: 'missing', file: location.file }
    else openOrTell(folder, sameFolder(folder, home))
  }
  app.on('will-quit', () => data?.quit())

  /** Accepts a call only from the own screens and only with the expected values. */
  function handle<T extends unknown[]>(name: string, input: z.ZodType<T>, action: (...input: T) => unknown) {
    ipcMain.handle(name, (event, ...values) => {
      if (!event.senderFrame?.url.startsWith(`${APP_ORIGIN}/`)) throw new Error('Unknown caller')
      return action(...input.parse(values))
    })
  }
  const nothing = z.tuple([])
  const id = z.string().max(100)
  const text = z.string().max(1_000)
  handle('getState', nothing, async (): Promise<AppState> => {
    await ready
    if (!data) return { kind: 'dataProblem', ...failure, standard: location.read() === home, locale: app.getSystemLocale() }
    const { folder, service } = data
    return { ...(await track(service.getState())), storage: { folder, standard: sameFolder(folder, home) } }
  })
  handle('openRiotPage', nothing, () => shell.openExternal(RIOT_PAGE))

  /** The folder the player chose last. The screens cannot name one themselves. */
  let chosen: string | null = null
  handle('chooseFolder', z.tuple([z.boolean()]), async (standard): Promise<FolderChoice | null> => {
    await ready
    chosen = null
    let folder = home
    if (!standard) {
      const { canceled, filePaths } = await dialog.showOpenDialog(window!, {
        ...(data && { defaultPath: data.folder }),
        properties: ['openDirectory', 'dontAddToRecent'],
      })
      if (canceled || filePaths[0] === undefined) return null
      folder = filePaths[0]
    }
    const choice = lookAt(folder, home, data?.folder ?? null)
    if ('folder' in choice) chosen = choice.folder
    return choice
  })
  handle('changeFolder', z.tuple([z.enum(FOLDER_ACTIONS)]), async (action): Promise<FolderResult> => {
    if (chosen === null) throw new Error('No folder was chosen')
    const to = chosen
    chosen = null
    const from = data?.folder ?? null
    const reopen = () => openOrTell(from!, false)
    const change = changeFolder({ location, from, to, action, close: async () => data?.close(), open, reopen })
    changing = true
    ready = change.catch(() => {}).then(() => (changing = false))
    return change.finally(changed)
  })
  handle('tryAgain', nothing, async () => {
    await ready
    if (!data) openKnown()
    changed()
  })

  function handleData<T extends unknown[]>(name: string, input: z.ZodType<T>, action: (service: Service, ...input: T) => Promise<unknown>) {
    handle(name, input, async (...values) => {
      await ready
      if (!data) throw new Error('No data')
      return track(action(data.service, ...values))
    })
  }
  const filters = z.object({ period: z.enum(PERIODS), queue: z.enum(QUEUES).nullable(), role: z.enum(ROLES).nullable() })
  const positive = z.number().int().positive()
  const opponents = z.enum(OPPONENTS)
  handleData('submitKey', z.tuple([text]), (service, ...input) => service.submitKey(...input))
  handleData('getOverview', z.tuple([filters, positive]), (service, ...input) => service.getOverview(...input))
  handleData('getStatistics', z.tuple([filters, z.enum(GROUPINGS), opponents, positive.nullable()]), (service, ...input) => service.getStatistics(...input))
  handleData('getChampion', z.tuple([filters, positive, opponents, positive]), (service, ...input) => service.getChampion(...input))
  handleData('getPool', nothing, (service) => service.getPool())
  handleData('getChampions', nothing, (service) => service.getChampions())
  handleData('rateChampion', poolInputs.rateChampion, (service, ...input) => service.rateChampion(...input))
  handleData('setPoolStatus', poolInputs.setPoolStatus, (service, ...input) => service.setPoolStatus(...input))
  handleData('savePlan', poolInputs.savePlan, (service, ...input) => service.savePlan(...input))
  handleData('addAccount', z.tuple([text, z.enum(REGION_IDS)]), (service, ...input) => service.addAccount(...input))
  handleData('reconnectAccount', z.tuple([id, text]), (service, ...input) => service.reconnectAccount(...input))
  handleData('removeAccount', z.tuple([id]), (service, ...input) => service.removeAccount(...input))
  handleData('moveAccount', z.tuple([id, z.number().int().nonnegative()]), (service, ...input) => service.moveAccount(...input))
  handleData('selectAccounts', z.tuple([z.array(id)]), (service, ...input) => service.selectAccounts(...input))
  handleData('update', nothing, (service) => service.update())

  openKnown()
  createWindow()
}

// spec: SET-007
if (app.requestSingleInstanceLock()) {
  app.on('second-instance', () => {
    if (!window) return
    if (window.isMinimized()) window.restore()
    window.show()
    window.focus()
  })
  app.on('window-all-closed', () => app.quit())
  app
    .whenReady()
    .then(start)
    .catch((error: unknown) => {
      dialog.showErrorBox(app.getName(), String(error))
      app.exit(1)
    })
} else {
  app.quit()
}
