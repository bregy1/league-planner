import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { addAccount, connect, firstKey, GOOD_KEY, launch, newFolder, showStatistics, startFakeRiot, updated, type Running } from './helpers'
import { cutOff, resize, say, shoot, showGerman, TEXTS } from './teamSeed'

let riot: Awaited<ReturnType<typeof startFakeRiot>>
let folder: string
let running: Running[]

test.beforeEach(async () => {
  riot = await startFakeRiot()
  folder = newFolder()
  running = []
})
test.afterEach(async () => {
  for (const { stop } of running) await stop()
  riot.close()
  expect(riot.overLimit).toBe(0)
})

async function start() {
  const started = await launch(folder, riot.url)
  running.push(started)
  return started
}

const logFile = () => join(folder, 'planner.log')
const lines = () => (existsSync(logFile()) ? readFileSync(logFile(), 'utf8').split('\n').slice(0, -1) : [])
/** Without date and time. */
const texts = () => lines().map((line) => line.slice(21))
const crashes = () => readdirSync(folder).filter((name) => name.startsWith('crash-'))
const crashFile = () => readFileSync(join(folder, crashes()[0]!), 'utf8')
const notice = (page: Page, title = say('crash.title')) => page.getByRole('region', { name: title })
const settings = (page: Page) => page.getByRole('contentinfo').getByRole('button', { name: 'Settings' }).click()

/** The clipboard of this PC is not touched: what would go there is kept in the app. */
const catchClipboard = (app: ElectronApplication) =>
  app.evaluate(({ clipboard }) => {
    clipboard.writeText = async (text) => void ((globalThis as { copied?: string }).copied = text)
  })
const clipboard = (app: ElectronApplication) => app.evaluate(() => (globalThis as { copied?: string }).copied ?? '')

/** Reached with the Tab key alone, then pressed. */
async function pressByKeyboard(page: Page, name: string) {
  const target = page.getByRole('button', { name, exact: true })
  await expect(target).toBeVisible()
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press('Tab')
    if (await target.evaluate((element) => element === document.activeElement)) return page.keyboard.press('Enter')
  }
  throw new Error(`${name} was not reached with the Tab key`)
}

/** The app with a crash of the page behind it, started again. */
async function afterCrash() {
  const first = await start()
  await connect(first.page)
  await first.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.webContents.forcefullyCrashRenderer())
  await expect.poll(crashes).toHaveLength(1)
  await first.app.close()
  return start()
}

test('@spec SET-015.S1 SET-015.S3 the steps of the app are in the log: start, pages, loading, a slow call and the end', async () => {
  const player = riot.player('Rowan')
  for (let i = 3; i > 0; i--) riot.play([player], { startedAt: Date.now() - i * 3_600_000, minutes: 14 })
  const { app, page } = await start()
  await firstKey(page)
  riot.slow = 1_100
  await addAccount(page, 'Rowan#EUW')
  await expect.poll(() => texts().join('\n'), { timeout: 20_000 }).toMatch(/call addAccount {2}slow ms=\d{4}/)
  riot.slow = 0
  await updated(page)
  await showStatistics(page)
  await page.getByRole('button', { name: 'Statistics', exact: true }).click()
  await settings(page)
  await expect.poll(texts).toContain('page  opened settings')
  await app.close()

  for (const line of lines()) expect(line).toMatch(/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d  /)
  const all = texts()
  const place = (pattern: RegExp) => all.findIndex((line) => pattern.test(line))
  expect(all[0]).toMatch(/^app {2}start version=\d+\.\d+\.\d+ system=win32 [\d.]+ \w+$/)
  const order = [
    /^app {2}start /,
    /^page {2}opened setup$/,
    /^page {2}opened overview$/,
    /^update {2}begin accounts=1$/,
    /^update {2}done matches=3 seconds=\d+$/,
    /^page {2}opened statistics$/,
    /^app {2}end$/,
  ].map(place)
  expect(order, all.join('\n')).toEqual([...order].sort((a, b) => a - b))
  expect(order).not.toContain(-1)
  expect(all).toContain('riot  answering')
  expect(all.join('\n')).not.toMatch(/Rowan|EUW|RGAPI|http/i)
  expect(crashes()).toEqual([])
})

test('@spec SET-016.S2 after a crash of the page the next start says so until it is copied, with the keyboard and in both languages', async () => {
  test.setTimeout(90_000)
  const second = await afterCrash()
  expect(crashFile()).toContain('Fault: page  crash ')
  await expect(notice(second.page)).toBeVisible()
  await resize(second.app, 960, 600)
  expect(await cutOff(second.page)).toEqual([])
  await shoot(second.app, second.page, 'crash-notice')
  // Neither dismissed nor copied: still there at the start after that.
  await second.app.close()

  const third = await start()
  await catchClipboard(third.app)
  await resize(third.app, 960, 600)
  await showGerman(third.app, third.page)
  await expect(notice(third.page, TEXTS.de['crash.title'])).toBeVisible()
  expect(await cutOff(third.page)).toEqual([])
  await shoot(third.app, third.page, 'crash-notice-de')
  await resize(third.app, 960, 600)
  await pressByKeyboard(third.page, TEXTS.de['settings.log.copy']!)
  await expect(notice(third.page, TEXTS.de['crash.title'])).toContainText(TEXTS.de['settings.log.copied']!)
  const copied = await clipboard(third.app)
  expect(copied).toContain('The last crash:')
  expect(copied).toContain('Fault: page  crash ')
  await expect(notice(third.page, TEXTS.de['crash.title'])).toHaveCount(0, { timeout: 8_000 })
  await third.app.close()

  const fourth = await start()
  await expect(fourth.page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(notice(fourth.page)).toHaveCount(0)
})

test('@spec SET-020.S1 a page that crashes comes back by itself, says so, and nothing that was entered is lost', async () => {
  const { app, page } = await start()
  await connect(page)
  await showStatistics(page)
  await page.getByRole('button', { name: 'Statistics', exact: true }).click()
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.webContents.forcefullyCrashRenderer())
  await expect.poll(crashes).toHaveLength(1)
  // The page object of the test died with the page, so the app itself is asked what it shows.
  const shown = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.webContents.executeJavaScript('document.body.innerText') as Promise<string>).catch(() => '')
  await expect.poll(shown, { timeout: 15_000 }).toContain(say('crash.title'))
  expect(await shown()).toContain('Statistics')
  expect(texts().filter((line) => line.startsWith('app  start'))).toHaveLength(1)
})

test('@spec SET-016.S2 a dismissed message about a crash does not come back', async () => {
  const second = await afterCrash()
  await pressByKeyboard(second.page, say('crash.dismiss'))
  await expect(notice(second.page)).toHaveCount(0)
  await second.app.close()
  const third = await start()
  await expect(third.page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(notice(third.page)).toHaveCount(0)
})

test('@spec SET-020.S2 SET-016 an error that takes the whole page away is a crash', async () => {
  const { app, page, output } = await start()
  await connect(page)
  await app.evaluate(({ ipcMain, BrowserWindow }) => {
    ;(globalThis as { starts?: number }).starts = 0
    BrowserWindow.getAllWindows()[0]!.webContents.on('did-finish-load', () => void ((globalThis as { starts?: number }).starts! += 1))
    ipcMain.removeHandler('getState')
    // No page can show this.
    ipcMain.handle('getState', () => ({ kind: 'ready', keyEnd: '1111', accounts: null }))
    BrowserWindow.getAllWindows()[0]!.webContents.send('changed')
  })
  await expect.poll(crashes).toHaveLength(1)
  expect(crashFile()).toMatch(/Fault: page {2}crash TypeError index:\d+:\d+/)
  // It was brought back, met the same answer and crashed again. After that it stays away.
  const starts = () => app.evaluate(() => (globalThis as { starts?: number }).starts)
  await expect.poll(starts).toBe(1)
  await page.waitForTimeout(1_500)
  expect(await starts()).toBe(1)
  // The error was meant to happen.
  output.length = 0
})

test('@spec SET-016.S1 SET-016.S4 a fault that ends the app is in its file before it ends', async () => {
  const first = await start()
  await connect(first.page)
  const gone = new Promise((done) => first.app.process().once('exit', done))
  await first.app
    .evaluate((_electron, secret) => {
      process.once('uncaughtException', () => process.exit(1))
      setTimeout(() => {
        throw new RangeError(secret)
      }, 100)
    }, `${GOOD_KEY} Rowan#EUW`)
    .catch(() => {})
  await gone
  // Electron prints the error that was meant to happen.
  first.output.length = 0
  expect(crashes()).toHaveLength(1)
  expect(crashFile()).toContain('Fault: app  crash RangeError')
  expect(crashFile()).toContain('page  opened overview')
  expect(crashFile()).not.toMatch(/RGAPI|Rowan/)

  const second = await start()
  await expect(notice(second.page)).toBeVisible()
  expect(texts()).toContain('app  notEnded')
})

test('@spec SET-016.S4 when the app is cut off, the next start notes that it did not end by itself', async () => {
  const first = await start()
  await connect(first.page)
  const gone = new Promise((done) => first.app.process().once('exit', done))
  // As with a loss of power: nothing of the app runs any more, none of its processes.
  execFileSync('taskkill', ['/pid', String(first.app.process().pid), '/t', '/f'])
  await gone
  expect(texts()).not.toContain('app  end')
  const second = await start()
  await expect(second.page.getByRole('heading', { level: 1 })).toBeVisible()
  expect(texts().filter((line) => line === 'app  notEnded')).toHaveLength(1)
  await expect(notice(second.page)).toHaveCount(0)
})

test('@spec SET-017.S1 SET-017.S2 SET-017.S3 "Copy for an AI" puts one text into the clipboard, without a name or the key', async () => {
  test.setTimeout(60_000)
  const player = riot.player('Rowan')
  riot.play([player], { startedAt: Date.now() - 3_600_000, minutes: 14 })
  riot.player('Birch')
  const { app, page } = await start()
  await firstKey(page)
  await addAccount(page, 'Rowan#EUW')
  await updated(page)
  const member = (name: string) => ({ id: null, name: `Player ${name}`, me: false, role: null, substitute: false, riotIds: [`${name}#EUW`] })
  await page.evaluate((players) => window.api.saveTeam({ id: null, kind: 'enemy', name: 'Alpine Owls', region: 'euw1', players }), ['Birch', 'Nobody'].map(member))
  await expect.poll(() => texts().join('\n'), { timeout: 20_000 }).toMatch(/teams {2}done /)
  riot.down = true
  await addAccount(page, 'Secret Name#EUW')
  await expect(page.getByRole('dialog', { name: 'Add account' }).getByRole('alert')).toBeVisible()
  riot.down = false
  await page.keyboard.press('Escape')

  await catchClipboard(app)
  await settings(page)
  await resize(app, 960, 600)
  await pressByKeyboard(page, say('settings.log.copy'))
  await expect(page.getByRole('main')).toContainText(say('settings.log.copied'))
  const copied = await clipboard(app)
  expect(copied).toMatch(/^Something went wrong in this app: please find the cause/)
  expect(copied).toContain('Stored: matches 1, accounts 1, teams 1')
  expect(copied).toContain('riot  server')
  expect(copied.endsWith(lines().at(-1)!)).toBe(true)
  expect(copied).not.toMatch(/RGAPI|1111|Rowan|Birch|Nobody|Secret|Owls|EUW|http/i)
  expect(await cutOff(page)).toEqual([])
  await shoot(app, page, 'settings-log')

  writeFileSync(logFile(), '')
  await page.getByRole('button', { name: say('settings.log.copy'), exact: true }).click()
  await expect.poll(() => clipboard(app)).toContain('The log is empty.')

  // With a source that fails: its reason is the longest text in the table of sources.
  await resize(app, 960, 600)
  await showGerman(app, page)
  await page.getByRole('contentinfo').getByRole('button', { name: TEXTS.de['nav.settings']!, exact: true }).click()
  await expect(page.getByRole('button', { name: TEXTS.de['settings.log.copy']!, exact: true })).toBeVisible()
  await shoot(app, page, 'settings-log-de')
  await resize(app, 960, 600)
  expect(await cutOff(page)).toEqual([])
})
