import { _electron, expect, type ElectronApplication, type Page } from '@playwright/test'
import Database from 'better-sqlite3'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createFakeRiot } from '../fakeRiot'
import { createFakeSources } from '../fakeSources'

export const GOOD_KEY = 'RGAPI-good-key-for-tests-1111'
export const SECOND_KEY = 'RGAPI-good-key-for-tests-2222'

export const newFolder = () => mkdtempSync(join(tmpdir(), 'ltp-app-'))
export const dataFile = (folder: string) => join(folder, 'planner.sqlite')

/** As if the app had looked for new games so many hours earlier than it did. The app must be closed. spec: ACC-008 */
export function hoursPass(folder: string, hours: number) {
  const ms = hours * 3_600_000
  const db = new Database(dataFile(folder))
  db.prepare('update account set checked_at = checked_at - ?, side_listed_at = side_listed_at - ?').run(ms, ms)
  db.prepare('update team set looked_at = looked_at - ?').run(ms)
  db.close()
}

export async function listen(handler: (request: IncomingMessage, response: ServerResponse) => void) {
  const server = createServer(handler)
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  return { server, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}` }
}

/** The stand-ins for all sources, reachable for the running app. */
export async function startFakeRiot() {
  const riot = createFakeRiot()
  riot.keys.add(GOOD_KEY).add(SECOND_KEY)
  const fake = Object.assign(riot, {
    ...{ down: false, offline: false, redirectTo: '', dragonRequests: [] as string[] },
    /** While set, the list of champions has to wait for it. */
    champions: undefined as Promise<void> | undefined,
    /** Milliseconds until an answer is sent. */
    slow: 0,
    sources: createFakeSources(),
  })
  const { server, url } = await listen((request, response) => {
    if (fake.offline) return request.socket.destroy()
    if (fake.redirectTo) return response.writeHead(302, { location: fake.redirectTo }).end()
    if (fake.down) return response.writeHead(503).end('{}')
    const path = request.url ?? ''
    let answer
    if (/^\/(mcp$|lol\/)/.test(path)) {
      const parts: Buffer[] = []
      request.on('data', (part: Buffer) => parts.push(part))
      request.on('end', () => {
        const { status, headers, body } = fake.sources.handle(path, request.method ?? '', request.headers as Record<string, string>, Buffer.concat(parts).toString())
        // As the stand-in says it: hung up.
        if (status === 0) return void request.socket.destroy()
        setTimeout(() => response.writeHead(status, headers).end(body), fake.slow)
      })
      return
    }
    if (path.startsWith('/latest/')) {
      const { status, headers, body } = fake.sources.kit(path, request.headers as Record<string, string>)
      return void response.writeHead(status, headers).end(body)
    }
    if (path.startsWith('/en/league/')) {
      const { status, headers, body } = fake.sources.lanePage(path, request.headers as Record<string, string>)
      return void setTimeout(() => response.writeHead(status, headers).end(body), fake.slow)
    }
    if (/^\/(robots\.txt$|team\/|tournament\/)/.test(path)) {
      const { status, headers, body } = fake.sources.alpinePage(path, request.headers as Record<string, string>)
      return void setTimeout(() => response.writeHead(status, headers).end(body), fake.slow)
    }
    if (/^\/(api|cdn)\//.test(path)) {
      fake.dragonRequests.push(path)
      answer = riot.dragon(path)
    } else {
      const [, host = '', rest = ''] = /^\/(\w+)(\/.*)$/.exec(path) ?? []
      answer = riot.handle(host, rest, request.headers['x-riot-token'] as string | undefined)
    }
    const { status, headers, body } = answer
    const wait = path.endsWith('/champion.json') ? fake.champions : undefined
    if (wait) return void wait.then(() => response.writeHead(status, headers).end(body))
    setTimeout(() => response.writeHead(status, headers).end(body), fake.slow)
  })
  return Object.assign(fake, { url, close: () => server.close() })
}

export interface Running {
  app: ElectronApplication
  page: Page
  output: string[]
  /** Every address outside this PC the app tried to reach. */
  contacted: Set<string>
  /** `asked`: other addresses that the test itself had the app ask, as that of an own AI. */
  stop(asked?: string[]): Promise<void>
}

const KNOWN = ['ddragon.leagueoflegends.com:443', 'raw.communitydragon.org:443', 'metabot.gg:443', 'www.alpineleague.gg:443', 'euw1.api.riotgames.com:443', 'europe.api.riotgames.com:443']

/** All traffic that leaves the PC goes through here. It is written down and refused. */
async function startGuard() {
  const contacted = new Set<string>()
  const { server, url } = await listen((request, response) => {
    contacted.add(request.url ?? '')
    response.writeHead(502).end()
  })
  server.on('connect', (request, socket) => {
    contacted.add(request.url ?? '')
    socket.end('HTTP/1.1 502 Bad Gateway\r\n\r\n')
  })
  return { contacted, url, close: () => server.close() }
}

/** What Chromium builds anew at the next start. Left until the end of the run, it filled a disk with 16 GB. */
const CACHES = ['Cache', 'Code Cache', 'GPUCache', 'GrShaderCache', 'ShaderCache', 'GraphiteDawnCache', 'DawnGraphiteCache', 'DawnWebGPUCache', 'GPUPersistentCache']
function emptyCaches(folder: string) {
  for (const name of CACHES) {
    try {
      rmSync(join(folder, name), { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
    } catch {
      // Still held by the app that has just ended: it goes with the whole folder at the end of the run.
    }
  }
}

/** Without `riotUrl` the app uses the real addresses, which the guard refuses. `switches`: for Chromium. */
export async function launch(folder: string, riotUrl?: string, more: Record<string, string> = {}, switches: string[] = []): Promise<Running> {
  const guard = await startGuard()
  const env: Record<string, string> = { ...(process.env as Record<string, string>) }
  delete env.ELECTRON_RUN_AS_NODE
  env.LTP_HIDDEN = '1'
  Object.assign(env, more)
  if (riotUrl) for (const name of ['RIOT', 'DATA_DRAGON', 'OPGG', 'LOLALYTICS', 'COMMUNITY_DRAGON', 'METABOT', 'ALPINE']) env[`LTP_${name}_URL`] = riotUrl
  const app = await _electron.launch({ args: ['.', `--user-data-dir=${folder}`, `--proxy-server=${guard.url}`, ...switches], env })
  // No test may open a page or a folder on the PC of whoever runs it. One that looks at it puts its own in place.
  await app.evaluate(({ shell }) => {
    shell.openExternal = async () => {}
    shell.openPath = async () => ''
    shell.showItemInFolder = () => {}
  })
  const output: string[] = []
  app.process().stdout?.on('data', (text) => output.push(String(text)))
  app.process().stderr?.on('data', (text) => output.push(String(text)))
  const page = await app.firstWindow()
  page.on('console', (message) => output.push(message.text()))
  page.on('pageerror', (error) => output.push(`PAGE ERROR ${error.message}`))
  await page.locator('#root > *').first().waitFor()
  /** spec: NFR-PRIV-001.S1, NFR-SEC-001.S1 — checked after every single test. */
  async function stop(asked: string[] = []) {
    await app.close().catch(() => {})
    guard.close()
    emptyCaches(folder)
    expect([...guard.contacted].filter((address) => ![...KNOWN, ...asked].includes(address))).toEqual([])
    expect(output.filter((line) => /PAGE ERROR|Refused to|Uncaught|Unhandled|RGAPI/.test(line))).toEqual([])
  }
  return { app, page, output, contacted: guard.contacted, stop }
}

export async function enterKey(page: Page, key: string) {
  await page.getByLabel('Riot key', { exact: true }).fill(key)
  // On the settings the own AI has a button of the same name. spec: ASK-007
  await page.locator('form').filter({ has: page.getByLabel('Riot key', { exact: true }) }).getByRole('button', { name: 'Check and save' }).click()
}

/** Enters the key at the first start. The question for the first account follows. */
export async function firstKey(page: Page) {
  await enterKey(page, GOOD_KEY)
  await expect(page.getByRole('dialog', { name: 'Add account' })).toBeVisible()
}

/** Enters the key at the first start and closes the question for the first account. */
export async function connect(page: Page) {
  await firstKey(page)
  await page.getByRole('dialog', { name: 'Add account' }).getByRole('button', { name: 'Cancel' }).click()
}

export function allFiles(folder: string): string[] {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
}

export async function addAccount(page: Page, riotId: string) {
  const dialog = page.getByRole('dialog', { name: 'Add account' })
  if (!(await dialog.isVisible())) {
    const sidebar = page.getByRole('navigation')
    const add = sidebar.getByRole('button', { name: 'Add account' })
    // The accounts are not beside the settings and the docs. spec: SCOUT-021
    if (!(await add.isVisible())) await sidebar.getByRole('button', { name: 'Profile', exact: true }).click()
    await add.click()
  }
  await dialog.getByLabel('Riot ID').fill(riotId)
  await dialog.getByRole('button', { name: 'Add', exact: true }).click()
}

/** Resolves when the running update has ended. */
export async function updated(page: Page) {
  await expect(page.getByRole('contentinfo')).toContainText('Updated just now', { timeout: 20_000 })
}
