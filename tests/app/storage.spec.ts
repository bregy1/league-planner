import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { addAccount, connect, dataFile, firstKey, launch, newFolder, startFakeRiot, updated, type Running } from './helpers'

const OWN = 'League Team Planner'

let riot: Awaited<ReturnType<typeof startFakeRiot>>
let folder: string
let drive: string
let running: Running[]

test.beforeEach(async () => {
  riot = await startFakeRiot()
  folder = newFolder()
  drive = mkdtempSync(join(tmpdir(), 'ltp-drive-'))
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

/** An app with one account and its matches, on the settings page. */
async function startWithData(games = 6) {
  const player = riot.player('Player')
  for (let i = 0; i < games; i++) riot.play([player], { startedAt: Date.now() - (i + 1) * 3_600_000, win: i % 3 > 0 })
  const started = await start()
  await firstKey(started.page)
  await addAccount(started.page, 'Player#EUW')
  await loaded(started.page)
  await expect(started.page.locator('.recent img.portrait').first()).toBeVisible()
  return started
}

/** Also the gold at 15 minutes, which comes last, so that no number changes any more. */
async function loaded(page: Page) {
  await updated(page)
  await expect(page.getByRole('contentinfo')).not.toContainText('Gold at 15 min')
}

/** Stands in for the window of Windows. Null means that the player cancels it. */
const willChoose = (app: ElectronApplication, path: string | null) =>
  app.evaluate(({ dialog }, path) => {
    dialog.showOpenDialog = (async () => ({ canceled: path === null, filePaths: path === null ? [] : [path] })) as typeof dialog.showOpenDialog
  }, path)

const settings = (page: Page) => page.getByRole('contentinfo').getByRole('button', { name: 'Settings' }).click()
const box = (page: Page) => page.locator('.panel', { has: page.getByRole('heading', { name: 'Storage folder' }) }).last()
const question = (page: Page) => page.getByRole('dialog', { name: 'Storage folder' })
const press = (page: Page, name: string) => page.getByRole('button', { name }).click()
const numbers = async (page: Page) => {
  await page.getByRole('button', { name: 'Profile' }).click()
  return page.getByRole('region', { name: 'Key numbers' }).textContent()
}
const data = (path: string) => (existsSync(path) ? readdirSync(path).filter((name) => /^(planner\.sqlite|pictures)$/.test(name)).sort() : [])

test('@spec SET-009.S1 SET-009.S2 SET-009.S3 SET-009.S4 SET-010.S1 SET-010.S5 SET-022.S2 SET-022.S3 the data moves to another folder and stays in use there', async () => {
  const { app, page } = await startWithData()
  const before = await numbers(page)
  await settings(page)
  await expect(box(page)).toContainText(folder)
  await expect(box(page)).toContainText('stored only on this PC, not online')
  await expect(box(page)).toContainText('teams, drafts, notes, ratings, labels and the ranks of past seasons cannot')
  await expect(page.getByRole('button', { name: 'Use standard folder' })).toHaveCount(0)

  // Cancelled in the window of Windows, and then in the own one.
  await willChoose(app, null)
  await press(page, 'Choose another folder')
  await expect(question(page)).toHaveCount(0)
  writeFileSync(join(drive, 'holiday.jpg'), 'mine')
  writeFileSync(join(folder, 'mine.txt'), 'mine')
  await willChoose(app, drive)
  await press(page, 'Choose another folder')
  await expect(question(page)).toContainText(join(drive, OWN))
  await press(page, 'Cancel')
  await expect(question(page)).toHaveCount(0)
  expect(readdirSync(drive)).toEqual(['holiday.jpg'])
  expect(existsSync(join(folder, 'storage.json'))).toBe(false)

  await press(page, 'Choose another folder')
  await press(page, 'Move my data')
  await expect(page.getByText('Your data is now in the new folder.')).toBeVisible()
  await expect(question(page)).toHaveCount(0)
  await expect(box(page)).toContainText(join(drive, OWN))
  expect(await numbers(page)).toBe(before)
  await expect(page.locator('.recent img.portrait').first()).toBeVisible()
  expect(data(join(drive, OWN))).toEqual(['pictures', 'planner.sqlite'])
  expect(data(folder)).toEqual([])
  expect(existsSync(join(folder, 'riot-key.bin'))).toBe(true)
  expect(readFileSync(join(folder, 'mine.txt'), 'utf8')).toBe('mine')
  await app.close()

  const again = await start()
  await updated(again.page)
  expect(await numbers(again.page)).toBe(before)
  await settings(again.page)
  await expect(box(again.page)).toContainText(join(drive, OWN))
  await press(again.page, 'Use standard folder')
  await expect(question(again.page)).toContainText(folder)
  await press(again.page, 'Move my data')
  await expect(again.page.getByText('Your data is now in the new folder.')).toBeVisible()
  await expect(again.page.getByRole('button', { name: 'Use standard folder' })).toHaveCount(0)
  expect(await numbers(again.page)).toBe(before)
  expect(data(folder)).toEqual(['pictures', 'planner.sqlite'])
  expect(readdirSync(drive)).toEqual(['holiday.jpg'])
})

test('@spec SET-010.S3 SET-010.S4 starting empty leaves the old data, which can be used again', async () => {
  const { app, page } = await startWithData()
  const before = await numbers(page)
  await settings(page)
  await willChoose(app, drive)
  await press(page, 'Choose another folder')
  await press(page, 'Start empty there')
  await expect(page.getByText('The app starts empty in the new folder.')).toBeVisible()
  await expect(page.getByRole('navigation').getByRole('listitem')).toHaveCount(0)
  await expect(page.getByRole('contentinfo')).toContainText('0 matches stored')
  expect(data(folder)).toEqual(['pictures', 'planner.sqlite'])

  await press(page, 'Use standard folder')
  await expect(question(page)).toContainText('already holds data of this app, last changed')
  await expect(question(page).getByRole('button')).toHaveText(['Use this data', 'Cancel'])
  await press(page, 'Use this data')
  await expect(page.getByText('The app now uses the data in this folder.')).toBeVisible()
  expect(await numbers(page)).toBe(before)
})

test('@spec SET-010.S6 loading goes on after a move and asks for no match twice', async () => {
  const player = riot.player('Player')
  for (let i = 0; i < 40; i++) riot.play([player], { startedAt: Date.now() - (i + 1) * 3_600_000 })
  const { app, page } = await start()
  await firstKey(page)
  await addAccount(page, 'Player#EUW')
  await expect(page.getByRole('contentinfo')).toContainText('of 40 loaded')
  riot.slow = 200
  await settings(page)
  await willChoose(app, drive)
  await press(page, 'Choose another folder')
  await press(page, 'Move my data')
  await expect(page.getByText('Your data is now in the new folder.')).toBeVisible()
  const stored = Number(/(\d+) of 40 loaded/.exec((await page.getByRole('contentinfo').textContent())!)?.[1] ?? 40)
  expect(stored).toBeLessThan(40)
  riot.slow = 0
  await expect(page.getByRole('contentinfo')).toContainText('40 matches stored', { timeout: 20_000 })
  await updated(page)
  const matches = riot.matchRequests()
  expect(new Set(matches).size).toBe(40)
  // Only the one that was under way during the change may have been asked for again.
  expect(matches.length - new Set(matches).size).toBeLessThanOrEqual(1)
})

test('@spec SET-009.S5 SET-009.S6 SET-009.S7 SET-009.S8 a folder that cannot be used is explained, and nothing changes', async () => {
  const { app, page } = await startWithData(2)
  await settings(page)
  mkdirSync(join(folder, 'inside'))
  await willChoose(app, join(folder, 'inside'))
  await press(page, 'Choose another folder')
  await expect(page.getByRole('main').getByRole('alert')).toContainText('This folder belongs to the app itself.')

  await willChoose(app, folder)
  await press(page, 'Choose another folder')
  await expect(page.getByRole('main').getByRole('alert')).toContainText('The app already uses this folder.')
  await willChoose(app, '\\\\server\\share')
  await press(page, 'Choose another folder')
  await expect(page.getByRole('main').getByRole('alert')).toContainText('On a network drive your data would not be safe.')

  // Everyone (S-1-1-0) may not create files or folders here.
  execFileSync('icacls', [drive, '/deny', '*S-1-1-0:(WD,AD)'])
  await willChoose(app, drive)
  await press(page, 'Choose another folder')
  await press(page, 'Move my data')
  await expect(page.getByRole('main').getByRole('alert')).toContainText('The app may not write in this folder. Choose another one. Nothing has changed.')
  await expect(box(page)).toContainText(folder)
  await expect(page.getByRole('contentinfo')).toContainText('2 matches stored')
  expect(data(folder)).toEqual(['pictures', 'planner.sqlite'])
})

test('@spec SET-011.S1 SET-011.S2 SET-011.S3 a missing folder is named, and nothing starts empty by itself', async () => {
  const { app, page } = await startWithData()
  const before = await numbers(page)
  await settings(page)
  await willChoose(app, drive)
  await press(page, 'Choose another folder')
  await press(page, 'Move my data')
  await expect(page.getByText('Your data is now in the new folder.')).toBeVisible()
  await app.close()

  const away = `${drive}-away`
  renameSync(drive, away)
  const requests = riot.requests.length
  const again = await start()
  const alert = again.page.getByRole('main').getByRole('alert').first()
  await expect(alert).toContainText('Your data is not where the app last kept it.')
  await expect(alert).toContainText(drive)
  await press(again.page, 'Try again')
  await expect(alert).toContainText(drive)
  expect(existsSync(drive)).toBe(false)
  expect(data(folder)).toEqual([])
  expect(riot.requests.length).toBe(requests)

  renameSync(away, drive)
  await press(again.page, 'Try again')
  await updated(again.page)
  expect(await numbers(again.page)).toBe(before)
  await again.app.close()

  // Gone for good: the player may start empty elsewhere, but there is nothing to move.
  renameSync(drive, away)
  const last = await start()
  await press(last.page, 'Use standard folder')
  await expect(question(last.page).getByRole('button')).toHaveText(['Start empty there', 'Cancel'])
  await press(last.page, 'Cancel')
  await willChoose(last.app, away)
  await press(last.page, 'Choose another folder')
  await press(last.page, 'Use this data')
  await updated(last.page)
  expect(await numbers(last.page)).toBe(before)
})

/** From now on, copying the data file does this instead. */
const copyFails = (app: ElectronApplication, code: string, away: [from: string, to: string] | null) =>
  app.evaluate((_electron, { code, away }) => {
    const { promises, renameSync } = process.getBuiltinModule('node:fs')
    promises.copyFile = async () => {
      if (away) renameSync(...away)
      throw Object.assign(new Error('A fault made by the test'), { code })
    }
    process.getBuiltinModule('node:module').syncBuiltinESMExports()
  }, { code, away })

test('@spec SET-010.S2 a move that fails is explained, and the app goes on with the old folder', async () => {
  const { app, page } = await startWithData()
  const before = await numbers(page)
  await settings(page)
  await willChoose(app, drive)
  await copyFails(app, 'ENOSPC', null)
  await press(page, 'Choose another folder')
  await press(page, 'Move my data')
  await expect(page.getByRole('main').getByRole('alert')).toContainText('There is not enough space for your data. Nothing has changed.')
  await expect(box(page)).toContainText(folder)
  expect(await numbers(page)).toBe(before)
  expect(readdirSync(drive)).toEqual([])
  expect(data(folder)).toEqual(['pictures', 'planner.sqlite'])
})

test('@spec SET-010.S2 SET-011.S1 when the old drive is gone during a move, the message names it', async () => {
  const { app, page } = await startWithData(2)
  await settings(page)
  await willChoose(app, drive)
  await press(page, 'Choose another folder')
  await press(page, 'Move my data')
  await expect(page.getByText('Your data is now in the new folder.')).toBeVisible()
  await copyFails(app, 'EIO', [drive, `${drive}-away`])
  await press(page, 'Use standard folder')
  await press(page, 'Move my data')
  const alert = page.getByRole('main').getByRole('alert').first()
  await expect(alert).toContainText('Your data is not where the app last kept it.')
  await expect(alert).toContainText(drive)
  expect(data(folder)).toEqual([])
  renameSync(`${drive}-away`, drive)
  await press(page, 'Try again')
  await expect(page.getByRole('contentinfo')).toContainText('2 matches stored')
})

test('@spec SET-010.S7 closing the app during a move finishes the move first', async () => {
  const { app, page } = await startWithData(2)
  // Enough to be busy for a moment. The app creates this folder only with its first picture.
  mkdirSync(join(folder, 'pictures'), { recursive: true })
  for (let i = 0; i < 400; i++) writeFileSync(join(folder, 'pictures', `${5000 + i}.png`), 'picture')
  await settings(page)
  await willChoose(app, drive)
  await press(page, 'Choose another folder')
  await press(page, 'Move my data')
  await expect(page.getByRole('button', { name: 'Moving' })).toBeVisible()
  // Escape must not hide what is going on.
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Moving' })).toBeVisible()
  expect(data(folder)).toContain('planner.sqlite')
  await app.close()
  expect(data(folder)).toEqual([])
  expect(readdirSync(join(drive, 'pictures')).length).toBeGreaterThan(400)
  const again = await start()
  await expect(again.page.getByRole('contentinfo')).toContainText('2 matches stored')
})

test('@spec SET-011.S4 a file that was locked can be tried again', async () => {
  const { app } = await startWithData(2)
  await app.close()
  chmodSync(dataFile(folder), 0o444)
  const { page } = await start()
  await expect(page.getByRole('main').getByRole('alert').first()).toContainText('cannot be written')
  chmodSync(dataFile(folder), 0o666)
  await press(page, 'Try again')
  await expect(page.getByRole('contentinfo')).toContainText('2 matches stored')
})

test('@spec SET-011.S4 with damaged data the player can go on in another folder', async () => {
  const damaged = Buffer.from('damaged '.repeat(1000))
  writeFileSync(dataFile(folder), damaged)
  const { app, page } = await start()
  await expect(page.getByRole('main').getByRole('alert').first()).toContainText('The file with your matches is damaged')
  await willChoose(app, drive)
  await press(page, 'Choose another folder')
  await press(page, 'Start empty there')
  await connect(page)
  await expect(page.getByRole('contentinfo')).toContainText('0 matches stored')
  expect(readFileSync(dataFile(folder)).equals(damaged)).toBe(true)
})
