// The status bar: one entry for all sources, and a quiet sign for what is being fetched. spec: SET-005, SET-028
import { expect, test, type Page } from '@playwright/test'
import type { SourceId } from '../../src/core/types'
import { openStore } from '../../src/data/store'
import { addAccount, connect, dataFile, enterKey, GOOD_KEY, launch, newFolder, startFakeRiot, updated, type Running } from './helpers'
import { enterEnemy, openTeamPage, resize } from './teamSeed'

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

async function start() {
  const started = await launch(folder, riot.url)
  running.push(started)
  return started
}

const bar = (page: Page) => page.getByRole('contentinfo')
const entry = (page: Page) => bar(page).locator('.sources')
const sign = (page: Page) => bar(page).locator('.fetching')
const heading = (page: Page) => page.getByRole('heading', { name: 'Sources' })
const row = (page: Page, name: string) => page.getByRole('row', { name: new RegExp(`^${name.replace('.', '\\.')} `) })
const height = async (page: Page) => (await bar(page).boundingBox())!.height
const buttons = (page: Page) => Promise.all(['Update', 'Settings'].map((name) => bar(page).getByRole('button', { name }).boundingBox()))

/** A started app with a key, no account, and nothing on the way. */
async function ready() {
  const started = await start()
  await connect(started.page)
  await expect(bar(started.page)).toContainText('Patch 16.24')
  return started
}

/** The app again, with these sources failing since a moment ago. They worked an hour before. */
async function withFailing(sources: SourceId[]) {
  const first = await ready()
  await first.app.close()
  const opened = openStore(dataFile(folder), 'drizzle')
  if (!opened.ok) throw new Error(opened.problem)
  for (const source of sources) {
    await opened.store.recordSuccess(source, Date.now() - 3_600_000)
    await opened.store.recordError(source, Date.now() - 60_000, 'server')
  }
  opened.store.close()
  return start()
}

test('@spec SET-005.S1 SET-005.S2 SET-005.S6 one quiet entry while all is well, and in red who does not work', async () => {
  riot.player('Birke')
  const { page } = await ready()
  // So that an update has something to ask Riot for.
  await addAccount(page, 'Birke#EUW')
  await updated(page)
  await expect(entry(page)).toHaveText('Sources okay')
  await expect(bar(page)).not.toContainText(/Riot|Data Dragon/)
  const colour = () => entry(page).evaluate((element) => getComputedStyle(element).color)
  const quiet = await colour()
  expect(quiet).toBe(await bar(page).evaluate((element) => getComputedStyle(element).color))

  riot.down = true
  await bar(page).getByRole('button', { name: 'Update' }).click()
  await expect(entry(page)).toHaveText('Riot not working, all others okay')
  await expect(entry(page)).toHaveAttribute('data-state', 'failing')
  expect(await colour()).not.toBe(quiet)

  riot.down = false
  await expect(bar(page).getByRole('button', { name: 'Update' })).toBeEnabled()
  await bar(page).getByRole('button', { name: 'Update' }).click()
  await expect(entry(page)).toHaveText('Sources okay')
})

test('@spec SET-005.S4 two sources that do not work fit into one line, and from three on it says how many', async () => {
  const two = await withFailing(['opgg', 'lolalytics'])
  await resize(two.app, 1366, 768)
  await expect(entry(two.page)).toHaveText('OP.GG and Lolalytics not working, all others okay')
  await expect.poll(() => height(two.page)).toBeLessThan(34)
  await two.app.close()

  const opened = openStore(dataFile(folder), 'drizzle')
  if (!opened.ok) throw new Error(opened.problem)
  await opened.store.recordError('metabot', Date.now(), 'timeout')
  opened.store.close()
  const { app, page } = await start()
  await expect(entry(page)).toContainText('3 sources not working, all others okay')
  await expect(entry(page)).toHaveAttribute('title', 'OP.GG, Lolalytics, metabot.gg')
  await expect(entry(page)).toHaveAccessibleName(/3 sources not working.*OP\.GG, Lolalytics, metabot\.gg/)
  for (const [width, lines] of [[1366, 34], [960, 52]] as const) {
    await resize(app, width, 768)
    await expect.poll(() => page.evaluate(() => innerWidth)).toBe(width)
    expect(await height(page), String(width)).toBeLessThan(lines)
  }
})

test('@spec SET-005.S5 a click on the entry opens the settings with the list of the sources in view', async () => {
  const { app, page } = await withFailing(['opgg'])
  await resize(app, 960, 600)
  await bar(page).getByRole('button', { name: 'Settings' }).click()
  await expect(heading(page)).not.toBeInViewport()
  // From the settings themselves as well, and from another page.
  for (const from of ['settings', 'another page']) {
    if (from === 'another page') await page.getByRole('navigation').getByRole('button', { name: 'Profile' }).click()
    else await page.getByRole('main').evaluate((main) => main.scrollTo(0, 0))
    await entry(page).click()
    await expect(heading(page), from).toBeFocused()
    await expect(heading(page), from).toBeInViewport({ ratio: 1 })
  }
  // State, last success, last error and the reason.
  await expect(row(page, 'OP.GG').getByRole('cell')).toHaveText(['failing', /\d:\d\d/, /\d:\d\d/, 'fault at the source'])
  // Only the entry leads to the list: the button of the settings opens them at the top.
  await page.getByRole('navigation').getByRole('button', { name: 'Profile' }).click()
  await bar(page).getByRole('button', { name: 'Settings' }).click()
  await expect(heading(page)).not.toBeFocused()
})

test('@spec SET-028.S1 SET-028.S5 SET-028.S6 own matches: a sign beside the progress, and nothing else moves', async () => {
  const player = riot.player('Birke')
  for (let i = 0; i < 30; i++) riot.play([player], { startedAt: Date.now() - (i + 1) * 3_600_000 })
  const { app, page } = await ready()
  await expect(sign(page)).toHaveCount(0)
  await resize(app, 1280, 720)
  await expect.poll(() => page.evaluate(() => innerWidth)).toBe(1280)
  const before = await buttons(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })

  riot.slow = 150
  await addAccount(page, 'Birke#EUW')
  await expect(sign(page)).toContainText('Fetching own matches')
  await expect(bar(page)).toContainText(/\d+ of 30 loaded, less than 1 min left/)
  const beside = (await sign(page).boundingBox())!
  const progress = (await bar(page).getByText(/of 30 loaded/).boundingBox())!
  expect(progress.x - (beside.x + beside.width)).toBeGreaterThanOrEqual(0)
  expect(progress.x - (beside.x + beside.width)).toBeLessThan(24)
  // Also where the bar takes two lines.
  await resize(app, 960, 600)
  await expect.poll(() => page.evaluate(() => innerWidth)).toBe(960)
  const [left, right] = [(await sign(page).boundingBox())!, (await bar(page).getByText(/of 30 loaded/).boundingBox())!]
  expect(Math.abs(left.y - right.y)).toBeLessThan(4)
  await resize(app, 1280, 720)
  await expect.poll(() => page.evaluate(() => innerWidth)).toBe(1280)
  // Neither a screen reader is interrupted nor does anything move.
  expect(await sign(page).evaluate((element) => element.closest('[aria-live], [role=status], [role=alert]'))).toBeNull()
  expect(await sign(page).evaluate((element) => element.getAnimations({ subtree: true }).length)).toBe(0)
  expect(await buttons(page)).toEqual(before)

  riot.slow = 0
  await updated(page)
  // Their gold at 15 minutes is still theirs, and is named as that.
  await expect(bar(page)).toContainText('Gold at 15 min')
  await expect(sign(page)).toContainText('Fetching own matches')
  await expect(bar(page)).not.toContainText('Gold at 15 min', { timeout: 45_000 })
  // The public numbers about these games may still be on their way.
  await expect(bar(page)).not.toContainText('Fetching own matches', { timeout: 15_000 })
  expect(await buttons(page)).toEqual(before)
})

test('@spec SET-028.S5 a load that lasts a moment shows no sign', async () => {
  riot.player('Birke')
  const { page } = await ready()
  await addAccount(page, 'Birke#EUW')
  await updated(page)
  await expect(sign(page)).toHaveCount(0, { timeout: 15_000 })
  // Also one that is there for an instant counts.
  await bar(page).evaluate((footer) => {
    new MutationObserver(() => {
      if (footer.querySelector('.fetching')) footer.dataset.blinked = 'yes'
    }).observe(footer, { childList: true, subtree: true })
  })
  const asked = riot.requests.length
  await bar(page).getByRole('button', { name: 'Update' }).click()
  await expect.poll(() => riot.requests.length).toBeGreaterThan(asked)
  await page.waitForTimeout(2_000)
  await expect(bar(page)).not.toHaveAttribute('data-blinked', 'yes')
})

test('@spec SET-028.S2 players of a team: the sign names the team, and the progress on hover', async () => {
  const names = ['Espe', 'Erle']
  const players = names.map((name) => riot.player(name))
  for (const player of players) for (let i = 0; i < 12; i++) riot.play([player], { startedAt: Date.now() - (i + 1) * 3_600_000 })
  const { page } = await ready()
  await openTeamPage(page, 'Teams')
  riot.slow = 250
  await enterEnemy(page, 'Nordlicht', names.map((name) => `${name}#EUW`))
  await expect(sign(page)).toContainText('Fetching team Nordlicht')
  await expect(sign(page)).toHaveAttribute('title', /^\d+ of 24 loaded$/, { timeout: 20_000 })
  // The same for a screen reader.
  await expect(sign(page)).toContainText(/\(\d+ of 24 loaded\)/)
  riot.slow = 0
  await expect(sign(page)).toHaveCount(0, { timeout: 30_000 })
})

test('@spec SET-028.S3 only public numbers: one sign, and the sources on hover', async () => {
  let release = () => {}
  riot.champions = new Promise((done) => (release = done))
  const { page } = await start()
  await enterKey(page, GOOD_KEY)
  await page.getByRole('dialog', { name: 'Add account' }).getByRole('button', { name: 'Cancel' }).click()
  await expect(sign(page)).toContainText('Fetching public numbers')
  await expect(sign(page)).toHaveAttribute('title', 'Data Dragon')
  await expect(sign(page).locator('.what')).toHaveText('Fetching public numbers')
  release()
  await expect(sign(page)).toHaveCount(0, { timeout: 15_000 })
})
