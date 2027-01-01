import { expect, test, type Page } from '@playwright/test'
import Database from 'better-sqlite3'
import { spawn } from 'node:child_process'
import { chmodSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { openStore } from '../../src/data/store'
import { addAccount, allFiles, connect, dataFile, enterKey, GOOD_KEY, launch, listen, newFolder, SECOND_KEY, startFakeRiot, updated, type Running } from './helpers'
import { shoot } from './teamSeed'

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
})

async function start(url: string | undefined = riot.url) {
  const started = await launch(folder, url)
  running.push(started)
  return started
}

test('@spec SET-001.S1 a fresh installation asks for the key', async () => {
  const { page } = await start()
  await expect(page).toHaveTitle('League Team Planner')
  await expect(page.getByRole('heading', { name: 'Connect to Riot' })).toBeVisible()
  await expect(page.getByLabel('Riot key')).toBeFocused()
  await expect(page.getByRole('button', { name: "Open Riot's developer page" })).toBeVisible()
})

test('@spec SET-001.S2 the link opens in the normal browser', async () => {
  const { app, page } = await start()
  await app.evaluate(({ shell }) => {
    shell.openExternal = async (url) => void ((globalThis as { opened?: string }).opened = url)
  })
  await page.getByRole('button', { name: "Open Riot's developer page" }).click()
  await expect
    .poll(() => app.evaluate(() => (globalThis as { opened?: string }).opened))
    .toBe('https://developer.riotgames.com/')
  await expect(page.getByRole('heading', { name: 'Connect to Riot' })).toBeVisible()
})

test('@spec SET-022.S1 SET-022.S4 an empty app says that the data is on this PC, and where', async () => {
  const { app, page } = await start()
  await app.evaluate(({ shell }) => {
    shell.showItemInFolder = (path) => void ((globalThis as { shown?: string[] }).shown ??= []).push(path)
  })
  const shown = () => app.evaluate(() => (globalThis as { shown?: string[] }).shown ?? [])
  const main = page.getByRole('main')
  const says = async () => {
    await expect(main.getByRole('heading', { name: 'Your data is on this PC' })).toBeVisible()
    const text = await main.getByText(/stored on this PC\. Only with an activation code/).innerText()
    expect(text.match(/\./g)!.length).toBeLessThanOrEqual(3)
    expect(text).toContain('For a backup, use "Save as a file" in the settings: ')
    await expect(main.locator('code')).toHaveText(folder)
    const before = (await shown()).length
    await main.getByRole('button', { name: 'Open folder' }).click()
    await expect.poll(shown).toHaveLength(before + 1)
    expect((await shown()).at(-1)).toBe(dataFile(folder))
  }
  await says()
  await shoot(app, page, 'setup-place')
  await expect(page.getByLabel('Riot key')).toBeVisible()
  await connect(page)
  await expect(main.getByRole('heading', { name: 'Whose games?' })).toBeVisible()
  await says()
  await shoot(app, page, 'profile-place')

  riot.player('Birke')
  await addAccount(page, 'Birke#EUW')
  await updated(page)
  await expect(main).not.toContainText('Your data is on this PC')
  await page.getByRole('contentinfo').getByRole('button', { name: 'Settings' }).click()
  await expect(main).toContainText('stored on this PC. Only with an activation code')
})

/** A source in the list of the settings, and its cell "Last success". */
const source = (page: Page, name: string) => page.getByRole('row', { name: new RegExp(`^${name} `) })
const lastSuccess = (page: Page, name: string) => source(page, name).getByRole('cell').nth(1)
const settings = (page: Page) => page.getByRole('contentinfo').getByRole('button', { name: 'Settings' }).click()

test('@spec SET-002.S1 SET-001.S3 SET-005.S1 a good key leads to the overview, also after a restart', async () => {
  const first = await start()
  await enterKey(first.page, GOOD_KEY)
  await expect(first.page.getByRole('heading', { name: 'Profile' })).toBeVisible()
  const status = first.page.getByRole('contentinfo')
  await expect(status).toContainText('Patch 16.24')
  await expect(status).toContainText('0 matches stored')
  await expect(status).toContainText('Sources okay')
  // Past the question for the first account.
  await first.page.keyboard.press('Escape')
  await settings(first.page)
  await expect(source(first.page, 'Riot')).toContainText(/working.*\d:\d\d/)
  await expect(source(first.page, 'Data Dragon')).toContainText(/working.*\d:\d\d/)
  await first.app.close()

  const opened = openStore(dataFile(folder), 'drizzle')
  if (!opened.ok) throw new Error(opened.problem)
  const before = Date.now() - 5 * 60_000 - 5_000
  await opened.store.recordSuccess('riot', before)
  opened.store.close()

  const second = await start()
  await expect(second.page.getByRole('heading', { name: 'Profile' })).toBeVisible()
  await expect(second.page.getByRole('contentinfo')).toContainText('Sources okay')
  await expect(second.page.getByRole('dialog')).toHaveCount(0)
  await second.page.getByRole('button', { name: 'Settings' }).click()
  // The stored time, not one of this start: the app had nothing to ask Riot for.
  await expect(lastSuccess(second.page, 'Riot')).toContainText(`:${String(new Date(before).getMinutes()).padStart(2, '0')}`)
})

test('@spec SET-002.S2 a rejected key is explained and the input stays', async () => {
  const { page } = await start()
  await enterKey(page, 'RGAPI-wrong')
  await expect(page.getByRole('alert')).toContainText('Riot does not accept this key')
  await expect(page.getByLabel('Riot key')).toHaveValue('RGAPI-wrong')
  await enterKey(page, `  ${GOOD_KEY}  `)
  await expect(page.getByRole('heading', { name: 'Profile' })).toBeVisible()
})

test('@spec SET-002.S3 SET-005.S2 SET-005.S3 a fault at Riot stores nothing and shows in the sources', async () => {
  const { page } = await start()
  riot.down = true
  await enterKey(page, GOOD_KEY)
  await expect(page.getByRole('alert')).toContainText('could not be checked')
  await expect(page.getByLabel('Riot key')).toHaveValue(GOOD_KEY)
  riot.down = false
  await page.getByRole('button', { name: 'Check and save' }).click()
  await expect(page.getByRole('contentinfo')).toContainText('Sources okay')
  await expect(page.getByRole('dialog', { name: 'Add account' })).toBeVisible()
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: 'Settings' }).click()
  riot.down = true
  await page.getByRole('button', { name: 'Replace' }).click()
  await enterKey(page, SECOND_KEY)
  await expect(page.getByRole('contentinfo')).toContainText('Riot not working, all others okay')
  await expect(page.getByRole('row', { name: /^Riot/ })).toContainText(/failing.*\d:\d\d.*\d:\d\d.*fault at the source/)
  await expect(page.getByText('ends with 1111')).toBeVisible()
})

test('@spec SET-005.S3 a source that was never asked says so', async () => {
  const first = await start()
  await enterKey(first.page, GOOD_KEY)
  await expect(first.page.getByRole('heading', { name: 'Profile' })).toBeVisible()
  await first.app.close()
  // The key survives, but the data file is new: nothing is known about Riot any more.
  for (const file of allFiles(folder)) if (file.includes('planner.sqlite')) rmSync(file)
  const second = await start()
  // Riot is not mentioned in the bar, and the settings say why there is nothing about it.
  await expect(second.page.getByRole('contentinfo')).toContainText('Sources okay')
  await expect(second.page.getByRole('contentinfo')).not.toContainText('Riot')
  await second.page.getByRole('button', { name: 'Settings' }).click()
  await expect(source(second.page, 'Riot')).toContainText('not asked yet')
})

test('@spec SET-002.S1 NFR-SEC-001.S2 SET-006.S1 the key can be replaced in the settings', async () => {
  const { page } = await start()
  await connect(page)
  await page.getByRole('button', { name: 'Settings' }).click()
  await expect(page.getByText('ends with 1111')).toBeVisible()
  await page.getByRole('button', { name: 'Replace' }).click()
  await enterKey(page, SECOND_KEY)
  await expect(page.getByRole('status').filter({ hasText: 'The new key works and is saved.' })).toBeVisible()
  await expect(page.getByText('ends with 2222')).toBeVisible()
  expect(await page.content()).not.toContain('good-key')
  await expect(page.getByText("isn't endorsed by Riot Games")).toBeVisible()
})

test('@spec NFR-SEC-001.S1 the key is nowhere in files or logs', async () => {
  const { app, page, output } = await start()
  await enterKey(page, 'RGAPI-wrong-but-secret')
  await expect(page.getByRole('alert')).toContainText('does not accept')
  await enterKey(page, GOOD_KEY)
  await expect(page.getByRole('heading', { name: 'Profile' })).toBeVisible()
  await app.close()
  const files = allFiles(folder)
  expect(files.some((file) => file.endsWith('riot-key.bin'))).toBe(true)
  for (const file of files) {
    const content = readFileSync(file)
    for (const secret of ['good-key-for-tests', 'wrong-but-secret']) {
      expect(content.includes(secret), file).toBe(false)
      expect(content.includes(Buffer.from(secret, 'utf16le')), file).toBe(false)
    }
  }
  expect(output.join()).not.toContain('RGAPI')
})

test('@spec NFR-SEC-001.S3 a redirect does not carry the key to another address', async () => {
  const seen: string[] = []
  const other = await listen((request, response) => {
    seen.push(JSON.stringify(request.headers))
    response.end('{"id":"EUW1"}')
  })
  const { page } = await start()
  riot.redirectTo = other.url
  await enterKey(page, GOOD_KEY)
  await expect(page.getByRole('alert')).toContainText('could not be checked')
  expect(seen).toEqual([])
  other.server.close()
})

// GitHub is asked for a newer version only by the installed app (tests/logic/update.test.ts, SET-024.S5).
test('@spec NFR-PRIV-001.S1 SET-002.S3 the app contacts only Riot and Data Dragon', async () => {
  const started = await launch(folder)
  running.push(started)
  await enterKey(started.page, GOOD_KEY)
  await expect(started.page.getByRole('alert')).toContainText('could not be checked')
  await started.page.waitForTimeout(4_000)
  expect([...started.contacted].sort()).toEqual(['ddragon.leagueoflegends.com:443', 'euw1.api.riotgames.com:443'])
})

test('@spec NFR-PRIV-001.S1 NFR-PRIV-001.S2 ASK-007.S1 ASK-007.S2 the address of an own AI is asked only on a click, and only that one', async () => {
  const started = await launch(folder, riot.url)
  await connect(started.page)
  await started.page.getByRole('button', { name: 'Settings' }).click()
  const own = started.page.getByRole('region', { name: 'Own AI' })
  await own.getByRole('button', { name: 'Claude', exact: true }).click()
  await own.getByLabel('API key').fill('invented-for-this-test')
  await started.page.waitForTimeout(1_000)
  expect([...started.contacted]).toEqual([])
  // The guard refuses it, so that nothing ever leaves this PC.
  await own.getByRole('button', { name: 'Check and save' }).click()
  await expect(own.getByRole('alert')).toHaveText('Your AI cannot be reached. Nothing was stored.')
  expect([...started.contacted]).toEqual(['api.anthropic.com:443'])
  expect(allFiles(folder).some((file) => file.includes('own-ai'))).toBe(false)
  await started.stop(['api.anthropic.com:443'])
})

test('@spec NFR-SEC-001.S3 a stand-in for Riot outside this PC is ignored', async () => {
  const started = await launch(folder, 'http://192.0.2.1:8080')
  running.push(started)
  await enterKey(started.page, GOOD_KEY)
  await expect(started.page.getByRole('alert')).toContainText('could not be checked')
  expect([...started.contacted]).toContain('euw1.api.riotgames.com:443')
})

test('@spec SET-007.S1 a second start brings the open window to the front', async () => {
  const { app } = await start()
  // The window is invisible in tests, so the calls that would bring it to the front are only written down.
  await app.evaluate(({ BrowserWindow }) => {
    const window = BrowserWindow.getAllWindows()[0]!
    const calls: string[] = ((globalThis as { calls?: string[] }).calls = [])
    window.isMinimized = () => true
    for (const name of ['restore', 'show', 'focus'] as const) window[name] = () => void calls.push(name)
  })
  const electron = createRequire(import.meta.url)('electron') as unknown as string
  const env = { ...process.env }
  delete env.ELECTRON_RUN_AS_NODE
  const second = spawn(electron, ['.', `--user-data-dir=${folder}`], { env })
  const ended = await new Promise<number | null>((done) => second.on('exit', done))
  expect(ended).toBe(0)
  const state = () =>
    app.evaluate(({ BrowserWindow }) => {
      const { calls } = globalThis as { calls?: string[] }
      return { windows: BrowserWindow.getAllWindows().length, calls }
    })
  await expect.poll(state).toEqual({ windows: 1, calls: ['restore', 'show', 'focus'] })
})

test('@spec SET-008.S1 damaged data is named and stays unchanged', async () => {
  const damaged = Buffer.from('damaged '.repeat(1000))
  writeFileSync(dataFile(folder), damaged)
  const { app, page } = await start()
  await expect(page.getByRole('alert')).toContainText('The file with your matches is damaged')
  await expect(page.getByRole('alert')).toContainText(dataFile(folder))
  await app.close()
  expect(readFileSync(dataFile(folder)).equals(damaged)).toBe(true)
  expect(riot.requests).toEqual([])
})

test('@spec SET-008.S2 data from a newer version is named and stays unchanged', async () => {
  const opened = openStore(dataFile(folder), 'drizzle')
  if (!opened.ok) throw new Error(opened.problem)
  opened.store.close()
  const db = new Database(dataFile(folder))
  db.pragma('user_version = 999')
  db.close()
  const before = readFileSync(dataFile(folder))
  const { app, page } = await start()
  await expect(page.getByRole('alert')).toContainText('comes from a newer version')
  await expect(page.getByRole('alert')).toContainText(dataFile(folder))
  await app.close()
  expect(readFileSync(dataFile(folder)).equals(before)).toBe(true)
})

test('@spec SET-008 a write-protected file is explained instead of a silent end', async () => {
  const opened = openStore(dataFile(folder), 'drizzle')
  if (!opened.ok) throw new Error(opened.problem)
  opened.store.close()
  chmodSync(dataFile(folder), 0o444)
  const { page } = await start()
  await expect(page.getByRole('alert')).toContainText('cannot be written')
})
