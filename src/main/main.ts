import { app, BrowserWindow, dialog, ipcMain, Menu, net, protocol, safeStorage, session, shell } from 'electron'
import { join, resolve, sep } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'
import { z } from 'zod'
import { QUEUES, ROLES } from '../core/match'
import { REGION_IDS } from '../core/regions'
import { GROUPINGS, OPPONENTS, PERIODS, type AppState } from '../core/types'
import { openStore } from '../data/store'
import { createDataDragon, DATA_DRAGON_URL } from '../sources/dataDragon'
import { onlyKnownSources } from '../sources/http'
import type { Clock } from '../sources/limiter'
import { createRiot, riotAddress, RIOT_ORIGINS } from '../sources/riot'
import { createKeyStore } from './keyStore'
import { createPictures, type PictureKind } from './pictures'
import { createService, type Service } from './service'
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

function start() {
  Menu.setApplicationMenu(null)
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, decide) => decide(false))
  protocol.handle('app', async (request) => {
    const path = decodeURIComponent(new URL(request.url).pathname)
    const [, kind, id] = /^\/(portrait|artwork)\/(\d{1,6})$/.exec(path) ?? []
    if (kind) {
      const picture = await pictures?.get(kind as PictureKind, Number(id))
      if (!picture) return new Response(null, { status: 404 })
      return new Response(Buffer.from(picture), { headers: { 'content-type': kind === 'portrait' ? 'image/png' : 'image/jpeg' } })
    }
    const file = resolve(UI_FOLDER, `.${path}`)
    if (!file.startsWith(UI_FOLDER + sep)) return new Response(null, { status: 404 })
    return net.fetch(pathToFileURL(file).href)
  })

  const file = join(app.getPath('userData'), 'planner.sqlite')
  const opened = openStore(file, join(app.getAppPath(), 'drizzle'))
  let service: Service | undefined
  let pictures: ReturnType<typeof createPictures> | undefined
  if (opened.ok) {
    const { store } = opened
    const riotUrl = testUrl('LTP_RIOT_URL')
    const dataDragonUrl = testUrl('LTP_DATA_DRAGON_URL') ?? DATA_DRAGON_URL
    const fetch = onlyKnownSources(net.fetch, [...(riotUrl ? [riotUrl] : RIOT_ORIGINS), dataDragonUrl])
    const dataDragon = createDataDragon(fetch, dataDragonUrl)
    const riot = createRiot({
      fetch,
      clock,
      paused: changed,
      address: riotUrl ? (host) => `${riotUrl}/${host}` : riotAddress,
    })
    const sync = createSync({ store, riot, clock, changed: changedOften })
    pictures = createPictures({
      folder: join(app.getPath('userData'), 'pictures'),
      store,
      dataDragon,
      clock,
      changed: changedOften,
    })
    service = createService({
      store,
      keys: createKeyStore(join(app.getPath('userData'), 'riot-key.bin'), {
        isAvailable: () => safeStorage.isEncryptionAvailable(),
        encrypt: (text) => safeStorage.encryptString(text),
        decrypt: (data) => safeStorage.decryptString(data),
      }),
      riot,
      sync,
      dataDragon,
      clock,
      locale: () => app.getSystemLocale(),
      changed,
    })
    app.on('will-quit', () => {
      void sync.stop()
      store.close()
    })
  }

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
    if (service) return service.getState()
    return { kind: 'dataProblem', problem: opened.ok ? 'unreadable' : opened.problem, file }
  })
  handle('openRiotPage', nothing, () => shell.openExternal(RIOT_PAGE))
  if (service) {
    const { submitKey, getOverview, getStatistics, getChampion, addAccount, reconnectAccount, removeAccount, moveAccount, selectAccounts, update } = service
    const filters = z.object({ period: z.enum(PERIODS), queue: z.enum(QUEUES).nullable(), role: z.enum(ROLES).nullable() })
    handle('submitKey', z.tuple([text]), submitKey)
    const positive = z.number().int().positive()
    const opponents = z.enum(OPPONENTS)
    handle('getOverview', z.tuple([filters, positive]), getOverview)
    handle('getStatistics', z.tuple([filters, z.enum(GROUPINGS), opponents]), getStatistics)
    handle('getChampion', z.tuple([filters, positive, opponents, positive]), getChampion)
    handle('addAccount', z.tuple([text, z.enum(REGION_IDS)]), addAccount)
    handle('reconnectAccount', z.tuple([id, text]), reconnectAccount)
    handle('removeAccount', z.tuple([id]), removeAccount)
    handle('moveAccount', z.tuple([id, z.number().int().nonnegative()]), moveAccount)
    handle('selectAccounts', z.tuple([z.array(id)]), selectAccounts)
    handle('update', nothing, update)
  }

  createWindow()
  service?.open().catch((error: unknown) => console.error(error))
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
