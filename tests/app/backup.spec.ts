import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import Database from 'better-sqlite3'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { addAccount, connect, dataFile, firstKey, launch, listen, newFolder, startFakeRiot, updated, type Running } from './helpers'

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

async function start(at = folder) {
  const started = await launch(at, riot.url)
  running.push(started)
  return started
}

function play(name: string, games: number) {
  const player = riot.player(name)
  for (let i = 0; i < games; i++) riot.play([player], { startedAt: Date.now() - (i + 1) * 3_600_000, win: i % 3 > 0 })
}

/** Also the gold at 15 minutes, which comes last, so that no number changes any more. */
async function loaded(page: Page) {
  await updated(page)
  await expect(page.getByRole('contentinfo')).not.toContainText('Gold at 15 min')
}

/** An app with one account and its matches. */
async function startWithData(name = 'Rowan', games = 6, at = folder) {
  play(name, games)
  const started = await start(at)
  await firstKey(started.page)
  await addAccount(started.page, `${name}#EUW`)
  await loaded(started.page)
  return started
}

/** Stand in for the windows of Windows. Null means that the player cancels. */
const willSaveAs = (app: ElectronApplication, path: string | null) =>
  app.evaluate(({ dialog }, path) => {
    dialog.showSaveDialog = (async (_window: unknown, options: { defaultPath?: string }) => {
      ;(globalThis as { offered?: string }).offered = options.defaultPath
      return { canceled: path === null, filePath: path ?? '' }
    }) as typeof dialog.showSaveDialog
  }, path)
const willOpen = (app: ElectronApplication, path: string | null) =>
  app.evaluate(({ dialog }, path) => {
    dialog.showOpenDialog = (async () => ({ canceled: path === null, filePaths: path === null ? [] : [path] })) as typeof dialog.showOpenDialog
  }, path)

const settings = (page: Page) => page.getByRole('contentinfo').getByRole('button', { name: 'Settings' }).click()
const box = (page: Page) => page.locator('.panel', { has: page.getByRole('heading', { name: 'Storage folder' }) }).last()
const saveButton = (page: Page) => page.getByRole('button', { name: 'Save as a file' })
const backButton = (page: Page) => page.getByRole('button', { name: 'Bring a saved file back' })
const question = (page: Page) => page.getByRole('dialog', { name: 'Bring a saved file back' })
const confirm = (page: Page) => question(page).getByRole('button', { name: 'Bring back', exact: true }).click()
const side = (page: Page, name: string) => question(page).getByRole('region', { name })
const numbers = async (page: Page) => {
  await page.getByRole('button', { name: 'Profile' }).click()
  return page.locator('.profile').textContent()
}
/** Everything the app has put beside its data, whatever it is called. Not the log files of the open data, and not those of the app itself. */
const ownFiles = (path: string) => readdirSync(path).filter((name) => /^planner/.test(name) && !/\.(log|running)$|^planner\.sqlite-(wal|shm)$/.test(name)).sort()
const BEFORE = 'planner-before-restore.sqlite'
const HELD = `${BEFORE}.held`

/** The names of the accounts in a file that no app has open. */
function namesIn(file: string) {
  const db = new Database(file)
  try {
    return (db.prepare('select name from account where removed_at is null order by name').all() as { name: string }[]).map(({ name }) => name)
  } finally {
    db.close()
  }
}

/** Saves the data of an app as `drive/File.sqlite`. */
async function save({ app, page }: Running, file = join(drive, 'File.sqlite')) {
  await settings(page)
  await willSaveAs(app, file)
  await saveButton(page).click()
  await expect(box(page).getByRole('status').filter({ hasText: 'Saved' })).toBeVisible()
  return file
}

/** A file with the account Then and 4 matches, saved by an app of its own. */
async function savedElsewhere() {
  const other = await startWithData('Then', 4, newFolder())
  const file = await save(other)
  await other.app.close()
  return file
}

/** From now on, renaming is slow, or does not work for the copy of before; `breaks`: the switch leaves a broken data file. */
const renames = (app: ElectronApplication, how: { slow?: number; noNaming?: boolean; breaks?: boolean }) =>
  app.evaluate((_electron, { slow, noNaming, breaks }) => {
    const { promises, writeFileSync } = process.getBuiltinModule('node:fs')
    const real = ((globalThis as { realRename?: typeof promises.rename }).realRename ??= promises.rename)
    promises.rename = async (from, to) => {
      const [source, target] = [String(from), String(to)]
      // Putting the data of before back, and giving it its name.
      if (noNaming && (source.endsWith('.held') || target.endsWith('planner-before-restore.sqlite'))) {
        throw Object.assign(new Error('A fault made by the test'), { code: 'EPERM' })
      }
      if (slow) await new Promise((done) => setTimeout(done, slow))
      await real(from, to)
      if (breaks && source.endsWith('.part') && target.endsWith('planner.sqlite')) writeFileSync(target, 'broken '.repeat(1000))
    }
    process.getBuiltinModule('node:module').syncBuiltinESMExports()
  }, how)

/** Another program holds the copy of the previous data, or lets it go. */
const holdsPrevious = (app: ElectronApplication, holds: boolean) =>
  app.evaluate((_electron, holds) => {
    const fs = process.getBuiltinModule('node:fs')
    const real = ((globalThis as { realRenameSync?: typeof fs.renameSync }).realRenameSync ??= fs.renameSync)
    fs.renameSync = (from, to) => {
      if (holds && String(from).endsWith('.held')) throw Object.assign(new Error('A fault made by the test'), { code: 'EPERM' })
      real(from, to)
    }
    process.getBuiltinModule('node:module').syncBuiltinESMExports()
  }, holds)

/** From now on, copying a file does this instead. */
const copies = (app: ElectronApplication, how: { fails?: string; slow?: number }) =>
  app.evaluate((_electron, { fails, slow }) => {
    const { promises } = process.getBuiltinModule('node:fs')
    const real = ((globalThis as { realCopy?: typeof promises.copyFile }).realCopy ??= promises.copyFile)
    promises.copyFile = async (from, to, mode) => {
      if (fails) throw Object.assign(new Error('A fault made by the test'), { code: fails })
      await new Promise((done) => setTimeout(done, slow))
      return real(from, to, mode)
    }
    process.getBuiltinModule('node:module').syncBuiltinESMExports()
  }, how)

test('@spec SET-026.S1 SET-026.S2 SET-026.S5 all data is saved as one file, and the page says what is in it', async () => {
  const AI_KEY = 'invented-key-of-the-own-ai-9c1d'
  const ai = await listen((_request, response) => response.writeHead(200).end(JSON.stringify({ data: [{ id: 'small-model' }] })))
  const running = await startWithData()
  const { app, page } = running
  expect(await page.evaluate(([address, key]) => window.api.saveOwnAi({ address: address!, key: key!, model: null }), [`${ai.url}/v1`, AI_KEY])).toEqual({ ok: true })
  expect(existsSync(join(folder, 'own-ai.bin'))).toBe(true)
  await settings(page)
  await expect(box(page)).toContainText('the Riot IDs of other players')
  await expect(box(page)).toContainText('Neither the Riot key nor the key of your own AI is in it.')

  await willSaveAs(app, null)
  await saveButton(page).focus()
  await page.keyboard.press('Enter')
  await expect.poll(() => app.evaluate(() => (globalThis as { offered?: string }).offered !== undefined)).toBe(true)
  // The answer has arrived once another call that was made after it is answered.
  await page.evaluate(() => window.api.getState())
  await expect(saveButton(page)).toBeFocused()
  await expect(box(page)).not.toContainText('Saved')
  await expect(box(page)).not.toContainText('Saving')
  await expect(box(page).getByRole('alert')).toHaveCount(0)
  expect(readdirSync(drive)).toEqual([])
  const today = new Date()
  const day = [today.getFullYear(), today.getMonth() + 1, today.getDate()].map((part) => String(part).padStart(2, '0')).join('-')
  expect(await app.evaluate(() => (globalThis as { offered?: string }).offered)).toMatch(new RegExp(`League Team Planner ${day}\\.sqlite$`))

  const file = join(drive, 'File.sqlite')
  await willSaveAs(app, file)
  await page.keyboard.press('Enter')
  await expect(box(page)).toContainText(file)
  await expect(box(page)).toContainText(/Saved .*\d{2}:\d{2}, \d+[.,]\d MB/)
  await expect(saveButton(page)).toBeFocused()
  expect(readdirSync(drive)).toEqual(['File.sqlite'])
  const bytes = readFileSync(file)
  expect(bytes.includes('RGAPI')).toBe(false)
  expect(bytes.includes(AI_KEY)).toBe(false)
  expect(namesIn(file)).toEqual(['Rowan'])
  ai.server.close()
})

test('@spec SET-026.S1 only one file is saved at a time, and the page shows it also after it was left', async () => {
  const { app, page } = await startWithData('Rowan', 2)
  await settings(page)
  const file = join(drive, 'File.sqlite')
  await willSaveAs(app, file)
  await renames(app, { slow: 3_000 })
  await saveButton(page).click()
  await expect(box(page)).toContainText('Saving')
  await numbers(page)
  await settings(page)
  await expect(box(page)).toContainText('Saving')
  await willSaveAs(app, join(drive, 'Second.sqlite'))
  await saveButton(page).click()
  await numbers(page)
  await expect.poll(() => readdirSync(drive), { timeout: 10_000 }).toEqual(['File.sqlite'])
  await settings(page)
  await expect(box(page)).toContainText('Saved')
  await expect(box(page)).toContainText(file)
  await expect(box(page)).not.toContainText('Saving')
})

test('@spec SET-026.S1 closing the app while it saves ends it only once the file is complete', async () => {
  const { app, page } = await startWithData('Rowan', 2)
  await settings(page)
  await willSaveAs(app, join(drive, 'File.sqlite'))
  await renames(app, { slow: 2_000 })
  await saveButton(page).click()
  await expect(box(page)).toContainText('Saving')
  await app.close()
  expect(readdirSync(drive)).toEqual(['File.sqlite'])
  expect(namesIn(join(drive, 'File.sqlite'))).toEqual(['Rowan'])
})

test('@spec SET-026.S3 saving while matches are loaded gives a complete file, and loading goes on', async () => {
  play('Rowan', 40)
  const { app, page } = await start()
  await firstKey(page)
  await addAccount(page, 'Rowan#EUW')
  await expect(page.getByRole('contentinfo')).toContainText('of 40 loaded')
  riot.slow = 150
  await save({ app, page } as Running)
  await expect(page.getByRole('contentinfo')).toContainText('of 40 loaded')
  riot.slow = 0
  await expect(page.getByRole('contentinfo')).toContainText('40 matches stored', { timeout: 20_000 })
  const db = new Database(join(drive, 'File.sqlite'), { readonly: true })
  expect(db.pragma('integrity_check', { simple: true })).toBe('ok')
  db.close()
})

test('@spec SET-026.S4 SET-026.S6 a file that cannot be written, and the file in use, are explained', async () => {
  const { app, page } = await startWithData()
  await settings(page)
  const alert = box(page).getByRole('alert')
  writeFileSync(join(drive, 'File.sqlite'), 'saved last week')
  // Everyone (S-1-1-0) may not create files or folders here.
  execFileSync('icacls', [drive, '/deny', '*S-1-1-0:(WD,AD)'])
  await willSaveAs(app, join(drive, 'File.sqlite'))
  await saveButton(page).click()
  await expect(alert).toContainText('The file was not saved. The app may not write there.')
  execFileSync('icacls', [drive, '/remove:d', '*S-1-1-0'])
  expect(readdirSync(drive)).toEqual(['File.sqlite'])
  expect(readFileSync(join(drive, 'File.sqlite'), 'utf8')).toBe('saved last week')

  await willSaveAs(app, dataFile(folder).toUpperCase())
  await saveButton(page).click()
  await expect(alert).toContainText('The file was not saved. This file is in use.')
  await expect(page.getByRole('contentinfo')).toContainText('6 matches stored')
})

test('@spec SET-027.S1 SET-027.S2 SET-027.S3 SET-027.S8 a saved file is shown beside the present data, and takes its place', async () => {
  const file = await savedElsewhere()
  const saved = readFileSync(file)
  const { app, page } = await startWithData('Rowan', 6)
  play('Quinn', 2)
  await addAccount(page, 'Quinn#EUW')
  await loaded(page)
  await settings(page)
  const before = readFileSync(dataFile(folder))

  await willOpen(app, null)
  await backButton(page).click()
  await expect(question(page)).toHaveCount(0)
  await willOpen(app, file)
  await backButton(page).focus()
  await page.keyboard.press('Enter')
  await expect(question(page)).toBeVisible()
  await expect(question(page)).toContainText(file)
  await expect(side(page, 'In the file')).toContainText(/Last change.*Accounts\s*1.*Matches\s*4.*Teams\s*0/s)
  await expect(side(page, 'Now')).toContainText(/Last change\s*\d.*Accounts\s*2.*Matches\s*8.*Teams\s*0/s)
  await expect(question(page)).toContainText('Your previous data is kept in the same folder')
  await expect(question(page).getByRole('button', { name: 'Cancel' })).toBeFocused()
  expect(ownFiles(folder)).toEqual([expect.stringMatching(/^planner-restore-.*\.part$/), 'planner.sqlite'])
  // Enter takes the first choice.
  await page.keyboard.press('Enter')
  await expect(question(page)).toHaveCount(0)
  await expect(backButton(page)).toBeFocused()
  await expect.poll(() => ownFiles(folder)).toEqual(['planner.sqlite'])
  await page.keyboard.press('Enter')
  await expect(question(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(question(page)).toHaveCount(0)
  await expect(backButton(page)).toBeFocused()
  await expect.poll(() => ownFiles(folder)).toEqual(['planner.sqlite'])
  await expect(page.getByRole('contentinfo')).toContainText('8 matches stored')

  await page.keyboard.press('Enter')
  await expect(question(page)).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(question(page).getByRole('button', { name: 'Bring back', exact: true })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(box(page)).toContainText(`The saved file is back. Your previous data is in the same folder, as ${BEFORE}.`)
  await expect(backButton(page)).toBeFocused()
  await expect(page.getByRole('contentinfo')).toContainText('4 matches stored')
  await expect(page.getByRole('navigation')).toContainText('Then')
  await expect(page.getByRole('navigation')).not.toContainText('Rowan')
  expect(ownFiles(folder)).toEqual([BEFORE, 'planner.sqlite'])
  expect(namesIn(join(folder, BEFORE))).toEqual(['Quinn', 'Rowan'])
  expect(readFileSync(file).equals(saved)).toBe(true)
  expect(before.equals(readFileSync(dataFile(folder)))).toBe(false)
  // The message goes with the page, and the numbers are those of the file.
  await numbers(page)
  await settings(page)
  await expect(box(page)).not.toContainText('The saved file is back')
  await app.close()
  expect(namesIn(dataFile(folder))).toEqual(['Then'])
})

test('@spec SET-027.S4 a file that cannot be brought back is explained, and nothing can be confirmed', async () => {
  const good = await savedElsewhere()
  const damaged = join(drive, 'damaged.sqlite')
  writeFileSync(damaged, readFileSync(good).fill(0xff, 4096, 4096 + 3000))
  const foreign = join(drive, 'letter.sqlite')
  writeFileSync(foreign, 'Dear Rowan, '.repeat(500))
  const newer = join(drive, 'newer.sqlite')
  writeFileSync(newer, readFileSync(good))
  const db = new Database(newer)
  db.pragma('user_version = 999')
  db.close()
  const { app, page } = await startWithData('Rowan', 2)
  await settings(page)
  for (const [file, says] of [
    [damaged, 'This file is damaged or not complete.'],
    [foreign, 'This file was not saved by this app.'],
    [newer, 'This file comes from a newer version of this app.'],
    [dataFile(folder), 'The app is working with this file.'],
  ] as const) {
    await willOpen(app, file)
    await backButton(page).click()
    await expect(question(page).getByRole('alert')).toContainText(says)
    await expect(question(page).getByRole('button')).toHaveText(['Close'])
    await expect(question(page).getByRole('button')).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(question(page)).toHaveCount(0)
    await expect(backButton(page)).toBeFocused()
  }
  expect(ownFiles(folder)).toEqual(['planner.sqlite'])
  await expect(page.getByRole('contentinfo')).toContainText('2 matches stored')
})

test('@spec SET-027.S6 when copying fails, the app goes on with the data of before and says why', async () => {
  const file = await savedElsewhere()
  const { app, page } = await startWithData('Rowan', 2)
  await settings(page)
  await willOpen(app, file)
  await copies(app, { fails: 'ENOSPC' })
  await backButton(page).click()
  await expect(question(page).getByRole('alert')).toContainText('There is not enough space.')
  await expect(question(page)).toContainText('Your previous data is still in use.')
  await question(page).getByRole('button', { name: 'Close' }).click()

  await copies(app, {})
  await backButton(page).click()
  await expect(question(page).getByRole('button', { name: 'Bring back', exact: true })).toBeVisible()
  await copies(app, { fails: 'EIO' })
  await confirm(page)
  await expect(question(page).getByRole('alert')).toContainText('Reading or copying the file did not work.')
  await expect(question(page)).toContainText('Your previous data is still in use.')
  await question(page).getByRole('button', { name: 'Close' }).click()
  await expect(backButton(page)).toBeFocused()
  await expect(page.getByRole('contentinfo')).toContainText('2 matches stored')
  await expect(page.getByRole('navigation')).toContainText('Rowan')
  expect(ownFiles(folder)).toEqual(['planner.sqlite'])
})

test('@spec SET-027.S7 loading stops for it and goes on with the accounts of the file', async () => {
  play('Then', 30)
  const other = await start(newFolder())
  await firstKey(other.page)
  await addAccount(other.page, 'Then#EUW')
  await expect(other.page.getByRole('contentinfo')).toContainText('of 30 loaded')
  // Saved in the middle of loading, so the file has matches still to be fetched.
  riot.slow = 300
  const file = await save(other)
  await other.app.close()
  riot.slow = 0
  const inFile = new Database(file, { readonly: true })
  expect((inFile.prepare('select count(*) from "match"').pluck().get() as number)).toBeLessThan(30)
  inFile.close()

  play('Rowan', 40)
  const { app, page } = await start()
  await firstKey(page)
  await addAccount(page, 'Rowan#EUW')
  await expect(page.getByRole('contentinfo')).toContainText('of 40 loaded')
  riot.slow = 200
  await settings(page)
  await willOpen(app, file)
  await backButton(page).click()
  await confirm(page)
  await expect(box(page)).toContainText('The saved file is back.')
  riot.slow = 0
  await expect(page.getByRole('navigation')).toContainText('Then')
  await expect(page.getByRole('contentinfo')).toContainText('30 matches stored', { timeout: 20_000 })
})

test('@spec SET-027.S7 closing the app in the middle ends it only once the file is back', async () => {
  const file = await savedElsewhere()
  const { app, page } = await startWithData('Rowan', 2)
  await settings(page)
  await willOpen(app, file)
  await backButton(page).click()
  await expect(question(page).getByRole('button', { name: 'Bring back', exact: true })).toBeVisible()
  await copies(app, { slow: 2_000 })
  await confirm(page)
  await expect(question(page)).toContainText('Bringing the file back')
  await expect(question(page).getByRole('button', { name: 'Cancel' })).toBeDisabled()
  // Escape must not hide what is going on.
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await expect(question(page)).toBeVisible()
  await app.close()
  expect(ownFiles(folder)).toEqual([BEFORE, 'planner.sqlite'])
  expect(namesIn(dataFile(folder))).toEqual(['Then'])
  expect(namesIn(join(folder, BEFORE))).toEqual(['Rowan'])
  const again = await start()
  await expect(again.page.getByRole('contentinfo')).toContainText('4 matches stored')
})

test('@spec SET-027.S9 a new PC with a key and no data brings the file back from the empty profile', async () => {
  const file = await savedElsewhere()
  const { app, page } = await start()
  await connect(page)
  await expect(backButton(page)).toBeVisible()
  await willOpen(app, file)
  await backButton(page).focus()
  await page.keyboard.press('Enter')
  await expect(side(page, 'Now')).toContainText('No data yet')
  await page.keyboard.press('Escape')
  await expect(backButton(page)).toBeFocused()
  await page.keyboard.press('Enter')
  await confirm(page)
  const done = page.getByRole('status').filter({ hasText: 'The saved file is back.' })
  await expect(done).toContainText(BEFORE)
  await expect(done).toBeFocused()
  await expect(page.getByRole('contentinfo')).toContainText('4 matches stored')
  await expect(page.locator('.profile')).toBeVisible()
  expect(existsSync(join(folder, BEFORE))).toBe(true)
})

for (const [name, broken] of [
  ['the window to choose the place does not open', 'dialog'],
  ['Documents cannot be found', 'path'],
] as const) {
  test(`@spec SET-026.S4 says that saving failed when ${name}, and the app can still be closed`, async () => {
    const { app, page } = await startWithData('Rowan', 2)
    await settings(page)
    await app.evaluate(({ app, dialog }, broken) => {
      const fault = () => {
        throw new Error('A fault made by the test')
      }
      if (broken === 'path') app.getPath = fault
      else dialog.showSaveDialog = async () => fault()
    }, broken)
    await saveButton(page).click()
    await expect(box(page).getByRole('alert')).toBeVisible()
    await expect(box(page)).not.toContainText('Saving')
    // Playwright would wait for ever if the app still held on to a saving.
    await app.close()
  })
}

test('@spec SET-027.S8 a dialog that says late that it was closed does not throw away the next choice', async () => {
  const file = await savedElsewhere()
  const { app, page } = await startWithData('Rowan', 2)
  await settings(page)
  await willOpen(app, file)
  await backButton(page).click()
  await expect(question(page).getByRole('button', { name: 'Bring back', exact: true })).toBeVisible()
  // Closed and asked for again in one go: the dialog says only afterwards that it was closed.
  await page.evaluate(() => {
    document.querySelector('dialog')!.close()
    const buttons = [...document.querySelectorAll('button')]
    buttons.find((button) => button.textContent === 'Bring a saved file back')!.click()
  })
  await confirm(page)
  await expect(box(page)).toContainText('The saved file is back.')
})

test('@spec SET-027.S1 a file that was chosen before and is read late does not take the place of the one shown', async () => {
  const first = await savedElsewhere()
  const other = await startWithData('Quick', 2, newFolder())
  const second = await save(other, join(drive, 'Quick.sqlite'))
  await other.app.close()
  const { app, page } = await startWithData('Rowan', 2)
  await settings(page)
  await willOpen(app, first)
  await copies(app, { slow: 3_000 })
  await backButton(page).click()
  await expect(page.getByText('Reading the file')).toBeVisible()
  await numbers(page)
  await settings(page)
  await willOpen(app, second)
  await copies(app, {})
  await backButton(page).click()
  await expect(question(page)).toContainText(second)
  // The first one has been read by now.
  await page.waitForTimeout(4_000)
  await expect(question(page)).toContainText(second)
  expect(ownFiles(folder)).toEqual([expect.stringMatching(/^planner-restore-.*\.part$/), 'planner.sqlite'])
  await confirm(page)
  await expect(box(page)).toContainText('The saved file is back.')
  await expect(page.getByRole('navigation')).toContainText('Quick')
  expect(ownFiles(folder)).toEqual([BEFORE, 'planner.sqlite'])
})

test('@spec SET-027.S6 when the previous data cannot be given a name, the app uses the file and says which one it is', async () => {
  const file = await savedElsewhere()
  const { app, page } = await startWithData('Rowan', 2)
  await settings(page)
  await willOpen(app, file)
  await backButton(page).click()
  await expect(question(page).getByRole('button', { name: 'Bring back', exact: true })).toBeVisible()
  await renames(app, { noNaming: true })
  await confirm(page)
  await expect(box(page)).toContainText(`The saved file is back. Your previous data is in the same folder, as ${HELD}.`, { timeout: 10_000 })
  await expect(page.getByRole('navigation')).toContainText('Then')
  await expect(page.getByRole('contentinfo')).toContainText('4 matches stored')
  expect(ownFiles(folder)).toEqual([HELD, 'planner.sqlite'])
  await app.close()
  const again = await start()
  await expect(again.page.getByRole('contentinfo')).toContainText('4 matches stored')
  expect(ownFiles(folder)).toEqual([BEFORE, 'planner.sqlite'])
  expect(namesIn(join(folder, BEFORE))).toEqual(['Rowan'])
})

test('@spec SET-027.S6 when neither works, the page offers the previous data, and only that button puts it in use', async () => {
  const file = await savedElsewhere()
  const { app, page } = await startWithData('Rowan', 2)
  await settings(page)
  await willOpen(app, file)
  await backButton(page).click()
  await expect(question(page).getByRole('button', { name: 'Bring back', exact: true })).toBeVisible()
  await renames(app, { noNaming: true, breaks: true })
  await confirm(page)
  const alert = page.getByRole('main').getByRole('alert').first()
  await expect(alert).toContainText('Your data cannot be opened', { timeout: 10_000 })
  await expect(alert).toContainText('Your previous data is in this file, last changed')
  await expect(alert).toContainText(join(folder, HELD))
  await renames(app, {})
  await page.getByRole('button', { name: 'Try again' }).click()
  await page.evaluate(() => window.api.getState())
  await expect(alert).toContainText(join(folder, HELD))
  expect(ownFiles(folder)).toEqual([HELD, 'planner.sqlite'])
  // Another program holds the previous data just when it is to be used: the page names that file, and nothing is lost.
  await holdsPrevious(app, true)
  await page.getByRole('button', { name: 'Use the previous data' }).click()
  await expect(alert).toContainText('cannot be written', { timeout: 10_000 })
  await expect(alert).toContainText(join(folder, HELD))
  await holdsPrevious(app, false)
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('contentinfo')).toContainText('2 matches stored')
  await expect(page.getByRole('navigation')).toContainText('Rowan')
  expect(ownFiles(folder)).toEqual([expect.stringMatching(/^planner-not-opened-\d+\.sqlite$/), 'planner.sqlite'])
})

// For the pictures of the report; it proves nothing that the other tests do not.
test('@spec SET-027.S1 pictures', async () => {
  const shots = process.env.LTP_SHOTS
  test.skip(!shots, 'only with LTP_SHOTS')
  const file = await savedElsewhere()
  const { app, page } = await startWithData('Rowan', 6)
  const resize = (width: number, height: number) =>
    app.evaluate(({ BrowserWindow }, [width, height]) => BrowserWindow.getAllWindows()[0]!.setContentSize(width, height), [width, height] as const)
  const sizes = [[960, 700], [1366, 768], [1920, 1080]] as const
  const take = async (name: string, language: string) => {
    for (const [width, height] of sizes) {
      await resize(width, height)
      await page.waitForTimeout(200)
      await page.screenshot({ path: `${shots}/${name}-${language}-${width}.png` })
    }
  }
  const empty = await start(newFolder())
  await connect(empty.page)
  await empty.page.screenshot({ path: `${shots}/empty-en-default.png` })

  await settings(page)
  await willSaveAs(app, join(drive, 'League Team Planner 2027-01-01.sqlite'))
  await saveButton(page).click()
  await expect(box(page)).toContainText('Saved')
  await take('settings', 'en')
  await willOpen(app, file)
  await backButton(page).click()
  await expect(question(page)).toBeVisible()
  await take('dialog', 'en')
  await confirm(page)
  await expect(box(page)).toContainText('The saved file is back.')
  await take('done', 'en')
})
