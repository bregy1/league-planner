import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ALL_CHAMPIONS, type FakePlayer, type GameOptions } from '../fakeRiot'
import { addAccount, enterKey, firstKey, GOOD_KEY, launch, newFolder, startFakeRiot, updated, type Running } from './helpers'
import { seed, seedPublic } from './seed'
import { atTop, cutOff, resize, say, scrollDown, shoot, showGerman, TEXTS, choosePeriod, periodButton, queueTab } from './teamSeed'

const [AHRI, DARIUS, LEE, THRESH, JINX, YASUO, ZED, LUX, LEONA, SYNDRA, VIKTOR] = [103, 122, 64, 412, 222, 157, 238, 99, 89, 134, 112]
const HOUR = 3_600_000
const DAY = 24 * HOUR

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

/** `count` games of one champion, the first `wins` of them won. */
const many = (count: number, wins: number, game: GameOptions) =>
  Array.from({ length: count }, (_, i): GameOptions => ({ ...game, win: i < wins }))

type Own = GameOptions & { by?: FakePlayer }

/** An app that has these games stored already, on the champion pool. One start: the key is entered at the start. */
async function withStored(players: FakePlayer[], games: Own[]) {
  const ids = games.map(({ by = players[0]!, ...game }, i) =>
    riot.play([by], { startedAt: Date.now() - (i + 1) * HOUR, ...game }),
  )
  await seed(folder, riot, players, ids)
  const started = await start()
  await enterKey(started.page, GOOD_KEY)
  await updated(started.page)
  await openPool(started.page)
  return started
}

/** Two accounts with champions in every group. */
function mixed(ahriWins = 15) {
  const birke = riot.player('Birke')
  const smurf = riot.player('Smurf')
  birke.mastery = { [AHRI]: 300_000, [JINX]: 5_400 }
  smurf.mastery = { [AHRI]: 12_400 }
  const games: Own[] = [
    ...many(30, 12, { championId: JINX, role: 'BOTTOM' }),
    ...many(20, ahriWins, { championId: AHRI, role: 'MIDDLE' }),
    ...many(4, 3, { championId: AHRI, role: 'MIDDLE' }).map((game) => ({ ...game, by: smurf })),
    ...many(11, 6, { championId: DARIUS, role: 'TOP' }),
    { championId: DARIUS, role: 'JUNGLE', win: false, startedAt: Date.now() - 500 * DAY },
    ...many(8, 4, { championId: LEE, role: 'JUNGLE' }),
    ...many(6, 4, { championId: THRESH, role: 'UTILITY' }),
    ...many(3, 1, { championId: YASUO, role: 'TOP', queue: 440 }),
    ...many(2, 1, { championId: ZED, role: 'MIDDLE', startedAt: Date.now() - 200 * DAY }),
  ]
  return { players: [birke, smurf], games }
}

const openPool = async (page: Page) => {
  await page.getByRole('button', { name: 'Champion pool', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Champion pool' })).toBeVisible()
}
const region = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
const mine = (page: Page) => region(page, 'My champions')
const plan = (page: Page) => region(page, 'Learning plan')
const ideas = (page: Page) => region(page, 'Worth learning')
/** Group titles and champions, from top to bottom. */
const listed = (page: Page) => mine(page).locator('tbody th')
const rowIn = (box: ReturnType<typeof region>, name: string) =>
  box.locator('tbody tr').filter({ has: box.page().locator('th[scope="row"]').getByText(name, { exact: true }) })
const row = (page: Page, name: string) => rowIn(mine(page), name)
/** The cells after the name of the champion. */
const CELL = { role: 0, games: 1, winRate: 2, estimate: 3, difference: 4, lastPlayed: 6, mastery: 7, check: 9 }
const cell = (page: Page, name: string, column: keyof typeof CELL) => row(page, name).locator('td').nth(CELL[column])
const rating = (page: Page, name: string) => page.getByRole('radiogroup', { name: `My rating of ${name}`, exact: true })
const stars = (page: Page, name: string, n: number) => rating(page, name).getByRole('radio', { name: new RegExp(`^${n} of 5:`) })
const status = (page: Page, name: string) => page.getByLabel(`Status of ${name}`, { exact: true })
const showParked = (page: Page) => mine(page).getByRole('button', { name: 'Show', exact: true }).click()
const goalDialog = (page: Page, name: string) => page.getByRole('dialog', { name })
const planMenu = async (page: Page, champion: string, item: string) => {
  await plan(page).getByRole('button', { name: `Change or remove ${champion}` }).click()
  await page.getByRole('button', { name: item, exact: true }).click()
}

const START = ['Main, 3', 'Jinx', 'Ahri', 'Darius', 'Playing, 2', 'Lee Sin', 'Thresh', 'Parked, 2Show']

test('@spec POOL-001.S3 POOL-001.S4 POOL-001.S5 POOL-001.S6 POOL-002.S4 POOL-003.S1 POOL-003.S2 POOL-003.S3 POOL-003.S4 POOL-009.S1 POOL-009.S4 POOL-005.S1 the champions in their groups, with the numbers at the top', async () => {
  const { players, games } = mixed()
  const { app, page } = await withStored(players, games)
  const top = region(page, 'Key numbers')
  // Up to 1240 px "vs average" is left out (A-57).
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setContentSize(1440, 900))

  await expect(listed(page)).toHaveText(START)
  await expect(cell(page, 'Ahri', 'games')).toHaveText('24')
  await expect(cell(page, 'Ahri', 'winRate')).toHaveText(/^75[.,]0%$/)

  // Ahri has 20 games or more and is above the average. Jinx has more games and is below it.
  await expect(top.locator('.big .term')).toHaveText(/champion I can rely on\s*1$/)
  await expect(top.locator('.perRole > div')).toHaveText([
    /^Top\s*0\s*nobody yet$/,
    /^Jungle\s*0\s*nobody yet$/,
    /^Mid\s*1\s*Ahri$/,
    /^Bot\s*0\s*nobody yet$/,
    /^Support\s*0\s*nobody yet$/,
  ])
  await expect(page.locator('.artwork')).toHaveAttribute('src', `/artwork/${AHRI}`)

  await expect(cell(page, 'Ahri', 'mastery')).toBeVisible()
  await expect(cell(page, 'Ahri', 'mastery')).toHaveText('312k')
  await expect(cell(page, 'Lee Sin', 'mastery')).toHaveText('–')

  // The tooltip names the numbers of the row and the average of the page.
  const average = /average of (\S+%)/.exec((await top.textContent())!)![1]!
  const estimate = (await cell(page, 'Ahri', 'estimate').textContent())!
  await row(page, 'Ahri').getByRole('button', { name: 'Likely range' }).focus()
  const tip = page.getByRole('tooltip')
  await expect(tip).toContainText(`Estimate ${estimate}, likely between `)
  await expect(tip).toContainText(/likely between \d+[.,]\d% and \d+[.,]\d%\./)
  await expect(tip).toContainText(`My average is ${average}.`)
  await expect(row(page, 'Ahri').locator('.range .average')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(tip).toHaveCount(0)

  await mine(page).getByRole('button', { name: 'Win rate', exact: true }).click()
  await expect(listed(page)).toHaveText(['Main, 3', 'Ahri', 'Darius', 'Jinx', 'Playing, 2', 'Thresh', 'Lee Sin', 'Parked, 2Show'])
  await mine(page).getByRole('button', { name: 'Win rate', exact: true }).click()
  await expect(listed(page)).toHaveText(['Main, 3', 'Jinx', 'Darius', 'Ahri', 'Playing, 2', 'Lee Sin', 'Thresh', 'Parked, 2Show'])
  await mine(page).getByRole('button', { name: 'Win rate', exact: true }).click()
  await expect(listed(page)).toHaveText(START)

  await showParked(page)
  await expect(listed(page)).toHaveText([...START.slice(0, -1), 'Parked, 2Hide', 'Yasuo', 'Zed'])
  await mine(page).getByRole('button', { name: 'Hide', exact: true }).click()
  await expect(listed(page)).toHaveText(START)

  // What is chosen on another page does not count here.
  await page.getByRole('button', { name: 'Strengths', exact: true }).click()
  await choosePeriod(page, 'days30')
  await queueTab(page, 'Flex').click()
  await openPool(page)
  await expect(listed(page)).toHaveText(START)
  await expect(cell(page, 'Darius', 'games')).toHaveText('12')
  await expect(page.getByRole('main')).toContainText('all 85 games')

  // Storing is held back, so that the second rating is clicked while the first one is still on its way.
  await app.evaluate(({ ipcMain }) => {
    const store = (ipcMain as unknown as { _invokeHandlers: Map<string, (...input: unknown[]) => unknown> })._invokeHandlers.get('rateChampion')!
    const held = new Promise<void>((release) => Object.assign(globalThis, { release }))
    ipcMain.removeHandler('rateChampion')
    ipcMain.handle('rateChampion', async (...input) => {
      await held
      return store(...input)
    })
  })
  await stars(page, 'Ahri', 4).click()
  await stars(page, 'Jinx', 2).click()
  await expect(stars(page, 'Ahri', 4)).toBeChecked()
  await expect(stars(page, 'Jinx', 2)).toBeChecked()
  await app.evaluate(() => (globalThis as unknown as { release(): void }).release())
  // Worked out from what is stored.
  await expect(cell(page, 'Ahri', 'check')).toHaveText('like my results')
  await expect(cell(page, 'Jinx', 'check')).toHaveText('like my results')
  await page.getByRole('button', { name: 'Profile' }).click()
  await openPool(page)
  await expect(stars(page, 'Ahri', 4)).toBeChecked()
  await expect(stars(page, 'Jinx', 2)).toBeChecked()

  const numbers = await top.textContent()
  await page.getByLabel('Role').selectOption('JUNGLE')
  await expect(listed(page)).toHaveText(['Playing, 1', 'Lee Sin'])
  await expect(top).toHaveText(numbers!)

  await row(page, 'Lee Sin').getByRole('button', { name: 'Lee Sin' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Lee Sin' })).toBeVisible()
  await expect(page.getByRole('main').locator('header').first()).toContainText('8 games')
  await expect(page.getByRole('navigation').locator('[aria-current]')).toHaveText('Champion pool')
  // The way back leads to the pool as it was left.
  await page.getByRole('main').getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Champion pool' })).toBeVisible()
  await expect(listed(page)).toHaveText(['Playing, 1', 'Lee Sin'])
  await expect(row(page, 'Lee Sin').getByRole('button', { name: 'Lee Sin' })).toBeFocused()
  await page.getByLabel('Role').selectOption('')
  // With a game of 500 days ago in another role than the usual one.
  await row(page, 'Darius').getByRole('button', { name: 'Darius' }).click()
  await expect(page.getByRole('main').locator('header').first()).toContainText('12 games')
  // Without the hidden pool behind it.
  const filter = (name: string) => page.getByRole('combobox', { name, exact: true })
  await expect(periodButton(page).filter({ visible: true })).toHaveText(say('filter.period.all'))
  await expect(filter('Role')).toHaveValue('')
})

/** Stands in for the window of Windows. */
const willChoose = (app: ElectronApplication, path: string) =>
  app.evaluate(({ dialog }, path) => {
    dialog.showOpenDialog = (async () => ({ canceled: false, filePaths: [path] })) as typeof dialog.showOpenDialog
  }, path)

test('@spec POOL-004.S2 POOL-004.S3 POOL-004.S4 POOL-004.S7 POOL-005.S1 POOL-005.S2 POOL-005.S3 POOL-005.S4 POOL-006.S1 POOL-006.S2 POOL-006.S3 POOL-010.S2 own rating and status, by keyboard, after a move and a restart', async () => {
  // Ahri wins 21 of 24, about 3 points above the average, so that "about the same" is clearly below the results (POOL-006).
  const { players, games } = mixed(18)
  const { app, page } = await withStored(players, games)

  await expect(cell(page, 'Ahri', 'check')).toHaveText('not given')
  await expect(mine(page)).toContainText('1 = clearly worse, 3 = about the same, 5 = clearly better')
  await expect(stars(page, 'Ahri', 1)).toHaveAccessibleName('1 of 5: clearly worse, more than 2 points from my average')
  await expect(stars(page, 'Ahri', 3)).toHaveAccessibleName(/^3 of 5: about the same, up to 0[.,]7 points around my average$/)
  await expect(stars(page, 'Ahri', 4)).toHaveAttribute('title', /^4 of 5: a bit better, 0[.,]7 to 2 points from my average$/)
  // From the range bar, one press of Tab reaches the rating, and the next one leaves it.
  await row(page, 'Ahri').getByRole('button', { name: 'Likely range' }).focus()
  await page.keyboard.press('Tab')
  await expect(stars(page, 'Ahri', 1)).toBeFocused()
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight')
  await expect(stars(page, 'Ahri', 4)).toBeFocused()
  await page.keyboard.press('Space')
  await expect(stars(page, 'Ahri', 4)).toBeChecked()
  await expect(rating(page, 'Ahri').locator('.on')).toHaveCount(4)
  await expect(cell(page, 'Ahri', 'check')).toHaveText('like my results')
  await page.keyboard.press('Tab')
  await expect(status(page, 'Ahri')).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(stars(page, 'Ahri', 4)).toBeFocused()

  // The chosen one again takes the rating away.
  await page.keyboard.press('Space')
  await expect(rating(page, 'Ahri').getByRole('radio', { checked: true })).toHaveCount(0)
  await expect(rating(page, 'Ahri').locator('.on')).toHaveCount(0)
  await expect(cell(page, 'Ahri', 'check')).toHaveText('not given')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('Enter')
  await expect(stars(page, 'Ahri', 3)).toBeChecked()
  await expect(cell(page, 'Ahri', 'check')).toHaveText('below my results')

  await stars(page, 'Jinx', 5).click()
  await expect(cell(page, 'Jinx', 'check')).toHaveText('above my results')
  await expect(stars(page, 'Jinx', 5)).toBeFocused()
  await stars(page, 'Thresh', 2).click()
  await expect(cell(page, 'Thresh', 'check')).toHaveText('too few games')

  await showParked(page)
  // A parked champion becomes Main, and the three of the app stay Main.
  await status(page, 'Yasuo').focus()
  await status(page, 'Yasuo').selectOption('main')
  await expect(listed(page).first()).toHaveText('Main, 4')
  await expect(status(page, 'Yasuo')).toHaveValue('main')
  await expect(status(page, 'Yasuo')).toBeFocused()

  await status(page, 'Darius').focus()
  await status(page, 'Darius').selectOption('parked')
  await expect(listed(page)).toContainText(['Parked, 2'])
  await expect(status(page, 'Darius')).toBeFocused()
  await status(page, 'Darius').selectOption({ label: 'Automatic' })
  await expect(status(page, 'Darius')).toHaveValue('')
  await expect(listed(page)).toHaveText(['Main, 4', 'Jinx', 'Ahri', 'Darius', 'Yasuo', 'Playing, 2', 'Lee Sin', 'Thresh', 'Parked, 1Hide', 'Zed'])

  // A key only opens the list. A closed list would take the next value at once: Playing after Main.
  const away = async () => {
    await page.getByRole('button', { name: 'Profile' }).click()
    await openPool(page)
  }
  for (const key of ['ArrowDown', 'ArrowUp', 'p', 'End']) {
    await status(page, 'Yasuo').focus()
    await page.keyboard.press(key)
    await expect.poll(() => status(page, 'Yasuo').evaluate((select) => select.matches(':open')), { message: key }).toBe(true)
    await expect(status(page, 'Yasuo')).toHaveValue('main')
    await page.keyboard.press('Escape')
    await expect.poll(() => status(page, 'Yasuo').evaluate((select) => select.matches(':open')), { message: key }).toBe(false)
  }
  await away()
  await expect(status(page, 'Yasuo')).toHaveValue('main')

  // In the open list the arrow keys move without storing, and Enter chooses.
  await status(page, 'Lee Sin').focus()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowUp')
  await expect(status(page, 'Lee Sin')).toHaveValue('')
  await page.keyboard.press('Enter')
  await expect(status(page, 'Lee Sin')).toHaveValue('parked')
  await expect(listed(page)).toContainText(['Playing, 1', 'Parked, 2'])
  await away()
  await expect(status(page, 'Lee Sin')).toHaveValue('parked')

  await status(page, 'Lee Sin').selectOption('learning')
  await expect(row(page, 'Lee Sin')).toHaveCount(0)
  await expect(rowIn(plan(page), 'Lee Sin')).toContainText('0 of 20')

  const after = ['Main, 4', 'Jinx', 'Ahri', 'Darius', 'Yasuo', 'Playing, 1', 'Thresh', 'Parked, 1Hide', 'Zed']
  async function stillThere(current: Page) {
    await expect(listed(current)).toHaveText(after)
    await expect(stars(current, 'Ahri', 3)).toBeChecked()
    await expect(stars(current, 'Jinx', 5)).toBeChecked()
    await expect(stars(current, 'Thresh', 2)).toBeChecked()
    await expect(status(current, 'Yasuo')).toHaveValue('main')
    await expect(status(current, 'Darius')).toHaveValue('')
    await expect(rowIn(plan(current), 'Lee Sin')).toContainText('0 of 20')
  }

  const drive = mkdtempSync(join(tmpdir(), 'ltp-drive-'))
  await page.getByRole('contentinfo').getByRole('button', { name: 'Settings' }).click()
  await willChoose(app, drive)
  await page.getByRole('button', { name: 'Choose another folder' }).click()
  await page.getByRole('button', { name: 'Move my data' }).click()
  await expect(page.getByText('Your data is now in the new folder.')).toBeVisible()
  await openPool(page)
  await stillThere(page)
  await app.close()

  const again = await start()
  await updated(again.page)
  await openPool(again.page)
  await showParked(again.page)
  await stillThere(again.page)
})

test('@spec POOL-003.S2 POOL-003.S4 POOL-007.S6 POOL-008.S1 POOL-008.S2 POOL-008.S3 POOL-008.S5 suggestions with their reasons, until there is none left', async () => {
  const birke = riot.player('Birke')
  const mid = (opponent: number, count: number, wins: number) =>
    many(count, wins, { championId: AHRI, role: 'MIDDLE', against: { MIDDLE: opponent } })
  const { page } = await withStored(
    [birke],
    [
      ...mid(SYNDRA, 5, 1),
      ...mid(VIKTOR, 6, 2),
      ...mid(LUX, 10, 7),
      ...many(6, 5, { championId: LEONA, role: 'UTILITY', against: { UTILITY: LUX }, startedAt: Date.now() - 100 * DAY }),
      ...many(10, 9, { championId: ZED, role: 'MIDDLE', against: { MIDDLE: LUX }, startedAt: Date.now() - 120 * DAY }),
    ],
  )

  // Nobody to rely on: every role has none, and the most played one leads into the page.
  await expect(region(page, 'Key numbers').locator('.perRole > div')).toHaveText(
    ['Top', 'Jungle', 'Mid', 'Bot', 'Support'].map((role) => new RegExp(`^${role}\\s*0\\s*nobody yet$`)),
  )
  await expect(page.locator('.artwork')).toHaveAttribute('src', `/artwork/${AHRI}`)
  await expect(plan(page)).toContainText('Put a champion here that you want to learn.')

  const suggested = ideas(page).locator('tbody tr')
  await expect(suggested.locator('th')).toHaveText(['Syndra', 'Viktor', 'Leona', 'Zed'])
  await expect(suggested.locator('td.wide')).toHaveText([
    'Hard lane opponent, 1–4',
    'Hard lane opponent, 2–4',
    '5–1 so far, but only 6 games',
    /^9–1, not played since \d+\D\d+\D\d+$/,
  ])
  await expect(suggested.getByRole('button', { name: /^(Learn|Play again)$/ })).toHaveText(['Learn', 'Learn', 'Learn', 'Play again'])

  await rowIn(ideas(page), 'Syndra').getByRole('button', { name: 'Learn' }).click()
  await expect(suggested.locator('th')).toHaveText(['Viktor', 'Leona', 'Zed'])
  await expect(rowIn(plan(page), 'Syndra')).toContainText('0 of 20')
  // Never played, so there is no page about this champion.
  await expect(plan(page).getByRole('button', { name: 'Syndra', exact: true })).toHaveCount(0)
  // The button that was clicked is gone, and the keyboard goes on in the same box.
  await expect(ideas(page).locator(':focus')).toHaveCount(1)

  await rowIn(ideas(page), 'Zed').getByRole('button', { name: 'Play again' }).click()
  await expect(suggested.locator('th')).toHaveText(['Viktor', 'Leona'])
  await expect(status(page, 'Zed')).toHaveValue('playing')
  await rowIn(ideas(page), 'Viktor').getByRole('button', { name: 'Learn' }).click()
  await rowIn(ideas(page), 'Leona').getByRole('button', { name: 'Learn' }).click()
  await expect(ideas(page)).toContainText('Your games suggest nothing at the moment.')
  await expect(plan(page).locator('tbody th')).toHaveText(['Syndra', 'Viktor', 'Leona'])
})

test('@spec POOL-007.S1 POOL-011.S10 POOL-011.S11 the dialog of the pool lists the champions of a role, the most played first, and the plan only searches', async () => {
  const birke = riot.player('Birke')
  const games = many(8, 4, { championId: JINX, role: 'BOTTOM' })
  // Nothing was loaded yet, so there is nothing to choose from.
  riot.sources.fault = () => ({ status: 503 })
  const first = await withStored([birke], games)
  await mine(first.page).getByRole('button', { name: 'Add champion' }).click()
  await expect(goalDialog(first.page, 'Add champion').getByRole('combobox', { name: 'Champion' })).toBeFocused()
  await expect(first.page.getByRole('group', { name: 'Played as' })).toHaveCount(0)
  await running.pop()!.stop()

  await seedPublic(folder, [], { played: { TOP: [DARIUS, YASUO, JINX, AHRI], MIDDLE: ALL_CHAMPIONS.map(({ key }) => Number(key)) } })
  const { page } = await start()
  await openPool(page)
  await mine(page).getByRole('button', { name: 'Add champion' }).click()
  const dialog = goalDialog(page, 'Add champion')
  const roles = dialog.getByRole('group', { name: 'Played as' })
  const search = dialog.getByRole('combobox', { name: 'Champion' })
  // Not those of the role below.
  const offered = dialog.getByRole('listbox').getByRole('option')
  await expect(roles.getByRole('button')).toHaveText(['All roles', 'Top', 'Jungle', 'Mid', 'Bot', 'Support'])
  await expect(roles.getByRole('button', { name: 'All roles' })).toHaveAttribute('aria-pressed', 'true')
  await expect(offered).toHaveCount(0)

  await roles.getByRole('button', { name: 'Top' }).click()
  await expect(search).toBeFocused()
  await expect(offered).toHaveText(['Darius', 'Yasuo', 'Jinx', 'Ahri'])
  await expect(dialog).toContainText('4 champions, the most played by everybody first')
  await page.keyboard.type('a')
  await expect(offered).toHaveText(['Darius', 'Yasuo', 'Ahri'])
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(search).toHaveValue('Yasuo')
  await expect(offered).toHaveCount(0)
  // Opened again it shows all of them, so that another one can be chosen.
  await search.click()
  await expect(offered).toHaveCount(4)
  await offered.nth(2).click()
  await expect(search).toHaveValue('Jinx')

  // In a long list the marked one is always in sight, also after scrolling and typing.
  await roles.getByRole('button', { name: 'Mid' }).click()
  await expect(offered).toHaveCount(ALL_CHAMPIONS.length)
  await page.keyboard.press('ArrowUp')
  const scrolled = () => dialog.getByRole('listbox').evaluate((list) => list.scrollTop)
  await expect.poll(scrolled).toBeGreaterThan(100)
  await page.keyboard.type('a')
  await expect(offered.first()).toHaveAttribute('aria-selected', 'true')
  expect(await dialog.getByRole('listbox').evaluate((list) => list.scrollHeight - list.clientHeight)).toBeGreaterThan(0)
  expect(await scrolled()).toBe(0)

  // The open list ends within the dialog. Else closing it would move the button away from the mouse.
  expect(await dialog.evaluate((box) => box.scrollHeight - box.clientHeight)).toBe(0)
  await roles.getByRole('button', { name: 'All roles' }).click()
  await expect(search).toHaveValue('')
  await expect(offered).toHaveCount(0)
  await page.keyboard.type('thre')
  await expect(offered).toHaveText(['Thresh'])
  await page.keyboard.press('Enter')
  await dialog.getByRole('button', { name: 'Cancel' }).click()

  // The learning plan asks for the name only, also when the lanes are known.
  await plan(page).getByRole('button', { name: 'Add to plan' }).click()
  const learn = goalDialog(page, 'Add to plan')
  await expect(learn.getByRole('combobox', { name: 'Champion' })).toBeFocused()
  await expect(learn.getByRole('group')).toHaveCount(0)
  await expect(learn.getByRole('option')).toHaveCount(0)
  await page.keyboard.type('thre')
  await expect(learn.getByRole('option')).toHaveText(['Thresh'])
  await page.keyboard.press('Enter')
  if (process.env.LTP_SHOTS) await page.screenshot({ path: `${process.env.LTP_SHOTS}/plan-dialog.png` })
  await learn.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(rowIn(plan(page), 'Thresh')).toContainText('0 of 20')
})

test('@spec POOL-001.S7 POOL-004.S4 POOL-007.S1 POOL-007.S2 POOL-007.S3 POOL-007.S4 POOL-007.S5 POOL-007 the learning plan from the first champion to a reached goal', async () => {
  const birke = riot.player('Birke')
  const { page } = await withStored(
    [birke],
    [...many(8, 4, { championId: JINX, role: 'BOTTOM' }), ...many(6, 3, { championId: AHRI, role: 'MIDDLE' })],
  )
  const add = plan(page).getByRole('button', { name: 'Add to plan' })
  const dialog = goalDialog(page, 'Add to plan')
  const search = dialog.getByRole('combobox', { name: 'Champion' })
  const goal = dialog.getByLabel('Goal in games')
  const note = dialog.getByLabel('My note')
  const submit = dialog.getByRole('button', { name: 'Add', exact: true })

  await add.click()
  await expect(search).toBeFocused()
  await expect(goal).toHaveValue('20')
  await page.keyboard.type('dar')
  await expect(dialog.getByRole('option')).toHaveText(['Darius'])
  // Escape closes the list only, and the dialog with the next press.
  await page.keyboard.press('Escape')
  await expect(dialog.getByRole('listbox')).toHaveCount(0)
  await expect(dialog).toBeVisible()
  await expect(search).toHaveValue('dar')
  await page.keyboard.press('ArrowDown')
  await expect(dialog.getByRole('option')).toHaveText(['Darius'])
  await page.keyboard.press('Enter')
  await expect(search).toHaveValue('Darius')
  await expect(dialog).toBeVisible()

  for (const wrong of ['0', '201']) {
    await goal.fill(wrong)
    await submit.click()
    await expect(dialog.getByRole('alert').filter({ hasText: 'A whole number from 1 to 200.' })).toBeVisible()
    await expect(goal).toHaveAttribute('aria-invalid', 'true')
  }
  await goal.fill('2')
  await note.fill('x'.repeat(201))
  await submit.click()
  await expect(dialog.getByRole('alert').filter({ hasText: 'At most 200 characters. These are 201.' })).toBeVisible()
  await expect(dialog).toBeVisible()
  await expect(plan(page).locator('tbody tr')).toHaveCount(0)

  await note.fill('Stay back early\nWard the river')
  await submit.click()
  await expect(dialog).toHaveCount(0)
  const darius = rowIn(plan(page), 'Darius')
  await expect(darius).toContainText('0 of 2')
  await expect(darius).toContainText('Stay back early')
  await expect.poll(() => darius.locator('p.mine').evaluate((text: HTMLElement) => text.innerText)).toBe('Stay back early\nWard the river')
  await expect(darius.locator('td').nth(1)).toHaveText('–')

  // A champion of the plan cannot be added a second time.
  await add.click()
  await search.fill('Darius')
  await expect(dialog.getByRole('option', { name: 'Darius' })).toHaveAttribute('aria-disabled', 'true')
  await expect(dialog.getByRole('option')).toContainText(['in the plan'])
  await submit.click()
  await expect(dialog.getByRole('alert').filter({ hasText: 'Darius is already in the learning plan.' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(plan(page).locator('tbody tr')).toHaveCount(1)

  // A played champion goes into the plan and back, and keeps its games.
  await status(page, 'Ahri').selectOption('learning')
  await expect(row(page, 'Ahri')).toHaveCount(0)
  await expect(rowIn(plan(page), 'Ahri')).toContainText('0 of 20')
  await planMenu(page, 'Ahri', 'Change plan')
  const change = goalDialog(page, 'Change plan')
  await expect(change.getByLabel('Goal in games')).toHaveValue('20')
  await change.getByLabel('Goal in games').fill('30')
  await change.getByLabel('My note').fill('Roam after level 6')
  await change.getByRole('button', { name: 'Save' }).click()
  await expect(rowIn(plan(page), 'Ahri')).toContainText('0 of 30')
  await expect(rowIn(plan(page), 'Ahri')).toContainText('Roam after level 6')
  await planMenu(page, 'Ahri', 'Remove from plan')
  await expect(rowIn(plan(page), 'Ahri')).toHaveCount(0)
  await expect(cell(page, 'Ahri', 'games')).toHaveText('6')

  // Two games since it was added reach the goal of two.
  for (const win of [true, false]) riot.play([birke], { championId: DARIUS, role: 'TOP', win, startedAt: Date.now() })
  await page.getByRole('button', { name: 'Update', exact: true }).click()
  await expect(darius).toContainText('2 of 2', { timeout: 20_000 })
  await expect(darius.locator('td').nth(1)).toHaveText('1–1')
  await expect(darius).toContainText('Goal reached.')

  // Without a ticked account the plan stays.
  await page.getByRole('checkbox', { name: 'Count Birke' }).click()
  await expect(page.getByRole('heading', { name: 'No account ticked' })).toBeVisible()
  await expect(mine(page)).toHaveCount(0)
  await expect(darius).toContainText('Stay back early')
  await page.getByRole('button', { name: 'Tick all' }).click()

  await darius.getByRole('button', { name: 'Take into pool' }).click()
  await expect(plan(page)).toContainText('Put a champion here that you want to learn.')
  await expect(status(page, 'Darius')).toHaveValue('playing')
  await expect(cell(page, 'Darius', 'games')).toHaveText('2')
})

test('@spec POOL-001.S7 POOL-007.S1 POOL-007.S6 POOL-010.S4 without a game the page says so, and the plan can be used', async () => {
  riot.player('Empty')
  const busy = riot.player('Busy')
  const { app, page } = await start()
  await firstKey(page)
  await addAccount(page, 'Empty#EUW')
  await updated(page)
  await openPool(page)
  await expect(page.getByRole('heading', { name: 'No ranked games' })).toBeVisible()
  await expect(mine(page)).toHaveCount(0)
  await expect(plan(page)).toContainText('Put a champion here that you want to learn.')

  await plan(page).getByRole('button', { name: 'Add to plan' }).click()
  const dialog = goalDialog(page, 'Add to plan')
  await dialog.getByRole('combobox', { name: 'Champion' }).fill('lee')
  await dialog.getByRole('option', { name: 'Lee Sin' }).click()
  await dialog.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(rowIn(plan(page), 'Lee Sin')).toContainText('0 of 20')

  // The dialog is open while the first games of a second account are still on their way.
  for (let i = 1; i <= 5; i++) riot.play([busy], { championId: AHRI, startedAt: Date.now() - i * HOUR })
  riot.slow = 1_500
  await addAccount(page, 'Busy#EUW')
  await expect(page.getByRole('dialog', { name: 'Add account' })).toHaveCount(0)
  await plan(page).getByRole('button', { name: 'Add to plan' }).click()
  await dialog.getByRole('combobox', { name: 'Champion' }).fill('Darius')
  await page.keyboard.press('Enter')
  await dialog.getByLabel('My note').fill('Typed while loading')
  await expect(page.locator('.champs')).toHaveCount(0)
  riot.slow = 0
  await expect(page.locator('.champs')).toContainText('Ahri', { timeout: 15_000 })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('combobox', { name: 'Champion' })).toHaveValue('Darius')
  await expect(dialog.getByLabel('My note')).toHaveValue('Typed while loading')

  await app.evaluate(({ ipcMain }) => {
    ipcMain.removeHandler('savePlan')
    ipcMain.handle('savePlan', () => {
      throw new Error('A fault made by the test')
    })
  })
  await dialog.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(dialog.getByRole('alert').filter({ hasText: 'This could not be saved. Your text is still here.' })).toBeVisible()
  await expect(dialog.getByLabel('My note')).toHaveValue('Typed while loading')
  await expect(rowIn(plan(page), 'Darius')).toHaveCount(0)
})

test('@spec STAT-011.S5 STAT-011.S6 STAT-025.S1 STAT-025.S2 STAT-025.S3 STAT-026.S2 STAT-026.S3 STAT-026.S4 ACC-015.S1 ACC-015.S2 ACC-015.S4 ACC-015.S5 the overview says mastery, the score behind a KDA, win rates in colour and which account is a smurf', async () => {
  const { players, games } = mixed()
  const [birke, smurf] = players as [FakePlayer, FakePlayer]
  birke.rank = { tier: 'PLATINUM', rank: 'II', leaguePoints: 30 }
  smurf.rank = { tier: 'DIAMOND', rank: 'IV', leaguePoints: 12 }
  smurf.level = 140
  const { app, page } = await withStored(players, [
    ...games.map((game) => (game.championId === ZED ? { ...game, kills: 7, deaths: 2, assists: 4 } : game)),
    ...many(2, 2, { championId: LUX, role: 'MIDDLE' }),
    ...many(80, 48, { championId: VIKTOR, role: 'MIDDLE' }),
  ])
  await page.getByRole('navigation').getByRole('button', { name: 'Profile', exact: true }).click()
  const most = region(page, say('profile.champions'))
  const row = (name: string) => most.locator('tbody tr').filter({ has: page.getByRole('rowheader', { name, exact: true }) })
  await expect(row('Ahri').locator('td').last()).toHaveText('312k')
  await expect(row('Jinx').locator('td').last()).toHaveText('5k')
  await expect(row('Darius').locator('td').last()).toHaveText('–')
  const heading = most.getByRole('button', { name: say('pool.mastery'), exact: true })
  await heading.click()
  await expect(most.locator('tbody tr > th').first()).toHaveText('Ahri')
  await expect(most.locator('tbody tr > th').nth(1)).toHaveText('Jinx')
  await shoot(app, page, 'overview-mastery')

  const score = /\d+[.,]\d \/ \d+[.,]\d \/ \d+[.,]\d/
  await expect(row('Ahri')).toContainText(score)
  const recent = region(page, say('stat.recent'))
  await expect(recent.locator('tbody tr').first()).toContainText(/\d+ \/ \d+ \/ \d+/)

  await most.getByRole('button', { name: /^All \d+$/ }).click()
  const rate = (name: string) => row(name).locator('td').nth(1)
  await expect(rate('Lux')).toHaveText('100.0%')
  await expect(rate('Viktor')).toHaveText('60.0%')
  await expect(rate('Jinx')).toHaveText('40.0%')
  await expect(rate('Lee Sin')).toHaveText('50.0%')
  /** Red, green, blue and how much of it lies on the ground of the table. */
  const colour = (name: string) =>
    rate(name)
      .locator('.rate')
      .evaluate((box) => getComputedStyle(box).backgroundColor.match(/[\d.]+/g)!.map(Number) as [number, number, number, number])
  const [few, often, lost, even] = [await colour('Lux'), await colour('Viktor'), await colour('Jinx'), await colour('Lee Sin')]
  // 2 games won are paler than 48 of 80, and half of the games won has no colour.
  expect(few[3]).toBeCloseTo(0.17, 2)
  expect(often[3]).toBeCloseTo(0.59, 2)
  expect(even[3]).toBe(0)
  expect(often[1]).toBeGreaterThan(often[0])
  expect(lost[0]).toBeGreaterThan(lost[1])
  // No bar beside the number, and the number sorts.
  await expect(rate('Viktor').locator('*')).toHaveCount(1)
  await most.getByRole('button', { name: say('stat.winRate'), exact: true }).click()
  await expect(most.locator('tbody tr > th').first()).toHaveText('Lux')
  await expect(most.locator('tbody tr > th').last()).toHaveText('Yasuo')

  const list = region(page, say('account.list'))
  await expect(list.locator('.smurf')).toHaveText([say('smurf.likely')])
  await expect(list.locator('li').filter({ hasText: 'Smurf' }).locator('.smurf')).toHaveCount(1)
  const highest = region(page, say('profile.ranks'))
  await expect(highest).toContainText('Diamond IV')
  await highest.locator('.smurf').focus()
  await expect(page.getByRole('tooltip')).toHaveText(`${say('smurf.level.likely', { level: 140, rank: 'Diamond IV' })} ${say('smurf.likely.meaning')}`)
  await expect(row('Zed')).toContainText('7.0 / 2.0 / 4.0')
})

test('@spec POOL-011.S1 POOL-011.S2 POOL-011.S4 POOL-011.S5 POOL-011.S7 POOL-011.S8 POOL-011.S9 POOL-001.S6 POOL-009.S5 a champion is added by hand, and mastery shows in the smallest window', async () => {
  const { players, games } = mixed()
  Object.assign(players[0]!.mastery!, { [LUX]: 90_000, [LEONA]: 50_000, [YASUO]: 40_000 })
  // The stand-in for the public numbers stays quiet, so that the roles of everybody are the ones below.
  riot.sources.fault = () => ({ status: 503 })
  await withStored(players, games)
  await running.pop()!.stop()
  await seedPublic(folder, [], { played: { MIDDLE: [LUX], UTILITY: [LEONA] } })
  let { app, page } = await start()
  await updated(page)
  await openPool(page)
  await resize(app, 960, 600)
  await expect.poll(() => page.evaluate(() => innerWidth)).toBe(960)

  // Mastery stays, the difference to the average gives way.
  await expect(cell(page, 'Ahri', 'mastery')).toBeVisible()
  await expect(cell(page, 'Ahri', 'mastery')).toHaveText('312k')
  await expect(cell(page, 'Ahri', 'difference')).toBeHidden()

  const add = mine(page).getByRole('button', { name: 'Add champion' })
  const dialog = page.getByRole('dialog', { name: 'Add champion' })
  const search = dialog.getByRole('combobox', { name: 'Champion' })
  const role = dialog.getByLabel('Role', { exact: true })
  const submit = dialog.getByRole('button', { name: 'Add', exact: true })
  const offered = dialog.getByRole('group', { name: 'High mastery, not in your pool' }).getByRole('button')

  await add.click()
  await expect(search).toBeFocused()
  await expect(dialog.getByRole('radio', { name: 'Main' })).toBeChecked()
  // Ahri and Jinx have more points and are Main.
  await expect(offered).toHaveText([/^Lux\s*90k$/, /^Leona\s*50k$/, /^Yasuo\s*40k$/])
  await offered.filter({ hasText: 'Lux' }).click()
  await expect(search).toHaveValue('Lux')
  await expect(role).toHaveValue('MIDDLE')
  await offered.filter({ hasText: 'Leona' }).click()
  await expect(role).toHaveValue('UTILITY')
  await expect(offered.filter({ hasText: 'Leona' })).toHaveAttribute('aria-pressed', 'true')
  await role.selectOption('TOP')
  await shoot(app, page, 'pool-add-en')
  await resize(app, 960, 600)
  await submit.click()
  await expect(dialog).toHaveCount(0)
  await expect(add).toBeFocused()

  async function isAdded() {
    await expect(listed(page)).toHaveText(['Main, 4', 'Jinx', 'Ahri', 'Darius', 'Leona', 'Playing, 2', 'Lee Sin', 'Thresh', 'Parked, 2Show'])
    await expect(cell(page, 'Leona', 'role')).toHaveText('Top')
    await expect(cell(page, 'Leona', 'games')).toHaveText('no games')
    for (const column of ['winRate', 'estimate', 'difference', 'lastPlayed'] as const) await expect(cell(page, 'Leona', column)).toHaveText('–')
    await expect(row(page, 'Leona').locator('td.scale')).toHaveText('–')
    await expect(cell(page, 'Leona', 'mastery')).toHaveText('50k')
    // No page about a champion without a game.
    await expect(row(page, 'Leona').getByRole('button', { name: 'Leona' })).toHaveCount(0)
    await expect(status(page, 'Leona').locator('option')).toHaveText(['Main', 'Playing', 'Learning', 'Bad at it', 'Parked', 'Remove'])
    await expect(status(page, 'Jinx').locator('option').last()).toHaveText('Automatic')
  }
  await isAdded()
  await stars(page, 'Leona', 4).click()
  await expect(cell(page, 'Leona', 'check')).toHaveText('too few games')
  expect((await cutOff(page)).filter((each) => each.startsWith('table') || each.startsWith('page'))).toEqual([])
  await shoot(app, page, 'pool-added-en')
  await resize(app, 960, 600)

  // A parked champion, by keyboard: only status and role change.
  await showParked(page)
  await stars(page, 'Zed', 2).click()
  await add.focus()
  await page.keyboard.press('Enter')
  await expect(search).toBeFocused()
  await page.keyboard.type('zed')
  await page.keyboard.press('Enter')
  await expect(role).toHaveValue('MIDDLE')
  await dialog.getByRole('radio', { name: 'Main' }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(dialog.getByRole('radio', { name: 'Playing' })).toBeChecked()
  await page.keyboard.press('Enter')
  await expect(dialog).toHaveCount(0)
  await expect(status(page, 'Zed')).toHaveValue('playing')
  await expect(stars(page, 'Zed', 2)).toBeChecked()
  await expect(cell(page, 'Zed', 'games')).toHaveText('2')

  // A champion of the learning plan.
  await plan(page).getByRole('button', { name: 'Add to plan' }).click()
  const planning = goalDialog(page, 'Add to plan')
  await planning.getByRole('combobox', { name: 'Champion' }).fill('Syndra')
  await page.keyboard.press('Enter')
  await planning.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(rowIn(plan(page), 'Syndra')).toBeVisible()
  await add.click()
  await search.fill('Syndra')
  await page.keyboard.press('Enter')
  await expect(dialog.getByRole('status')).toHaveText('Syndra is in the learning plan. Goal and note go when you add it.')
  // Nobody has played it, so no role is known.
  await expect(role).toHaveValue('')
  await submit.click()
  await expect(dialog.getByRole('alert').filter({ hasText: 'Choose a role.' })).toBeVisible()
  await expect(role).toBeFocused()
  await role.selectOption('MIDDLE')
  await submit.click()
  await expect(dialog).toHaveCount(0)
  await expect(rowIn(plan(page), 'Syndra')).toHaveCount(0)
  await expect(status(page, 'Syndra')).toHaveValue('main')

  await app.evaluate(({ ipcMain }) => {
    ipcMain.removeHandler('addToPool')
    ipcMain.handle('addToPool', () => {
      throw new Error('A fault made by the test')
    })
  })
  await add.click()
  await search.fill('Lux')
  await page.keyboard.press('Enter')
  await submit.click()
  await expect(dialog.getByRole('alert').filter({ hasText: 'This could not be saved.' })).toBeVisible()
  await expect(search).toHaveValue('Lux')
  await expect(row(page, 'Lux')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)

  // After a restart all of it is there.
  await app.close()
  ;({ app, page } = await start())
  await updated(page)
  await openPool(page)
  await expect(cell(page, 'Leona', 'role')).toHaveText('Top')
  await expect(status(page, 'Leona')).toHaveValue('main')
  await expect(status(page, 'Syndra')).toHaveValue('main')

  await status(page, 'Leona').selectOption({ label: 'Remove' })
  await expect(row(page, 'Leona')).toHaveCount(0)
  await page.getByRole('button', { name: 'Profile', exact: true }).click()
  await openPool(page)
  await expect(row(page, 'Syndra')).toBeVisible()
  await expect(row(page, 'Leona')).toHaveCount(0)

  // The same in German.
  await showGerman(page)
  const german = TEXTS.de
  await page.getByRole('button', { name: german['nav.pool']!, exact: true }).click()
  const pool = page.getByRole('region', { name: german['pool.mine']!, exact: true })
  await resize(app, 960, 600)
  await expect.poll(() => page.evaluate(() => innerWidth)).toBe(960)
  await expect(pool.getByRole('button', { name: german['pool.mastery']!, exact: true })).toBeVisible()
  expect((await cutOff(page)).filter((each) => each.startsWith('table') || each.startsWith('page'))).toEqual([])
  await shoot(app, page, 'pool-added-de')
  // Just above the smallest widths the day of the last game is back, and above 1240 the difference too.
  for (const width of [1101, 1241]) {
    await resize(app, width, 700)
    await expect.poll(() => page.evaluate(() => innerWidth)).toBe(width)
    await expect(pool.getByRole('button', { name: german['pool.lastPlayedAt']!, exact: true })).toBeVisible()
    await expect(pool.getByRole('button', { name: german['pool.mastery']!, exact: true })).toBeVisible()
    expect((await cutOff(page)).filter((each) => each.startsWith('table') || each.startsWith('page')), String(width)).toEqual([])
  }
  await pool.getByRole('button', { name: german['pool.add']!, exact: true }).click()
  await page.getByRole('dialog').getByRole('combobox', { name: german['pool.dialog.champion']!, exact: true }).fill('Syndra')
  await page.keyboard.press('Enter')
  await shoot(app, page, 'pool-add-de')
})

test('@spec POOL-013.S1 POOL-013.S2 POOL-013.S3 POOL-013.S4 POOL-013.S5 POOL-013.S6 SET-033.S1 SET-033.S5 my champions are filtered by name, and can be changed meanwhile', async () => {
  const { players, games } = mixed()
  const { app, page } = await withStored(players, games)
  const names = mine(page).locator('tbody tr:not(.divider) th')
  const filter = mine(page).getByRole('searchbox', { name: 'Filter' })
  const all = await names.allInnerTexts()
  expect(all.length).toBeGreaterThan(2)
  await expect(mine(page).getByRole('button', { name: 'Show', exact: true })).toBeVisible()
  await filter.fill('A h')
  await expect(names).toHaveText(['Ahri'])
  await shoot(app, page, 'pool-filter')
  await status(page, 'Ahri').selectOption('parked')
  await expect(status(page, 'Ahri')).toHaveValue('parked')
  // Parked, and still in sight while the text stands there.
  await expect(names).toHaveText(['Ahri'])
  await expect(filter).toHaveValue('A h')
  await expect(mine(page).getByRole('button', { name: 'Show', exact: true })).toHaveCount(0)

  await mine(page).getByRole('button', { name: 'Ahri', exact: true }).click()
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(filter).toHaveValue('A h')
  await expect(names).toHaveText(['Ahri'])

  await filter.fill('zzz')
  await expect(mine(page)).toContainText('No champion here has this in its name.')
  await filter.press('Escape')
  await expect(filter).toHaveValue('')
  await expect(names).toHaveText(all.filter((name) => name !== 'Ahri'))
  await expect(mine(page).getByRole('button', { name: 'Show', exact: true })).toBeVisible()

  // spec: SET-033 — the head with the choice of the role stays. Over the picture it lets it through, further down nothing.
  await resize(app, 960, 620)
  const ground = () => page.locator('.bar.over').evaluate((head) => getComputedStyle(head).backgroundColor)
  await page.locator('.page').evaluate((frame) => frame.scrollTo({ top: 0 }))
  await expect.poll(ground).toMatch(/, 0\)$/)
  const picture = await page.evaluate(() => document.querySelector('.hero')!.getBoundingClientRect().top - document.querySelector('.bar.over')!.getBoundingClientRect().top)
  expect(Math.round(picture)).toBe(0)
  await scrollDown(page)
  await atTop(page, '.bar.over')
  await expect.poll(ground).toBe('rgb(11, 13, 24)')
  await expect(page.getByRole('combobox', { name: 'Role', exact: true })).toBeInViewport()
})

test('@spec POOL-012.S1 POOL-012.S4 POOL-012.S5 "Bad at it" is a choice like the others, with a group of its own after Playing', async () => {
  const { players, games } = mixed()
  const { app, page } = await withStored(players, games)
  const reliable = region(page, 'Key numbers').locator('.big .term')
  await expect(reliable).toHaveText(/\s1$/)
  const estimate = await cell(page, 'Ahri', 'estimate').innerText()
  await expect(status(page, 'Ahri').locator('option:not([value=""])')).toHaveText(['Main', 'Playing', 'Learning', 'Bad at it', 'Parked'])

  // By the keyboard as well.
  await status(page, 'Ahri').focus()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('b')
  await page.keyboard.press('Enter')
  await expect(status(page, 'Ahri')).toHaveValue('bad')
  await expect(status(page, 'Ahri')).toBeFocused()
  await expect(listed(page)).toHaveText(['Main, 2', 'Jinx', 'Darius', 'Playing, 2', 'Lee Sin', 'Thresh', 'Bad at it, 1', 'Ahri', 'Parked, 2Show'])
  await expect(cell(page, 'Ahri', 'estimate')).toHaveText(estimate)
  await expect(reliable).toHaveText(/\s0$/)
  await expect(region(page, 'Key numbers').locator('.perRole')).not.toContainText('Ahri')
  await shoot(app, page, 'pool-bad-en')

  await status(page, 'Ahri').selectOption({ label: 'Automatic' })
  await expect(listed(page)).toHaveText(START)
  await expect(reliable).toHaveText(/\s1$/)

  await status(page, 'Ahri').selectOption('bad')
  await showGerman(page)
  await page.getByRole('button', { name: TEXTS.de['nav.pool']!, exact: true }).click()
  const pool = page.getByRole('region', { name: TEXTS.de['pool.mine']!, exact: true })
  await expect(pool.locator('tbody th').filter({ hasText: 'Liegt mir nicht, 1' })).toBeVisible()
  await resize(app, 960, 700)
  await expect.poll(() => page.evaluate(() => innerWidth)).toBe(960)
  expect((await cutOff(page)).filter((each) => each.startsWith('table') || each.startsWith('page'))).toEqual([])
  await shoot(app, page, 'pool-bad-de')
})

const [LEBLANC, SYLAS] = [7, 517]
const MIDDLE = 'MIDDLE'
/** All that are played in mid, the most played first. */
const MID = [ZED, YASUO, VIKTOR, SYLAS, LEBLANC, AHRI, LUX, SYNDRA, LEE, LEONA]
/** In points, the same at both sources: what is given, and nothing against all others of the lane. */
const against = (points: Record<number, number>) => Object.fromEntries(MID.map((id) => [id, [points[id] ?? 0, points[id] ?? 0] as [number, number]]))
const gaps = (page: Page, name = 'Gaps in my pool') => region(page, name)
const open = (page: Page) => gaps(page).getByRole('list', { name: 'Opponents without an answer' }).getByRole('listitem')
const everyOpponent = (page: Page) => gaps(page).getByRole('table', { name: 'All opponents of the lane' }).locator('tbody tr')
const suggested = (page: Page) => gaps(page).locator('table').first().locator('tbody tr')

/** The pool with these public numbers, mostly played in mid: Ahri and Lux count there, and Syndra has three games. */
async function withGaps(pairs: Parameters<typeof seedPublic>[1]) {
  const player = riot.player('Birke')
  const games = [...many(14, 8, { championId: AHRI }), ...many(12, 7, { championId: LUX }), ...many(3, 2, { championId: SYNDRA })].map((game) => ({ ...game, role: MIDDLE }))
  const own = [...games, ...many(11, 6, { championId: JINX, role: 'BOTTOM' })]
  await seed(folder, riot, [player], own.map((game, i) => riot.play([player], { startedAt: Date.now() - (i + 1) * HOUR, ...game })))
  await seedPublic(folder, [...pairs, [JINX, 'BOTTOM', { [LUX]: [0, 0] }]], { games: 90_000, played: { MIDDLE: MID, BOTTOM: [LUX, JINX], JUNGLE: [LEE, DARIUS] } })
  const started = await start()
  await enterKey(started.page, GOOD_KEY)
  await updated(started.page)
  await openPool(started.page)
  return started
}
/** Besides the two small sizes the large one. The box is at the top of each. */
async function shootGaps(app: ElectronApplication, page: Page, name: string) {
  const shots = process.env.LTP_SHOTS
  if (!shots) return
  for (const [width, height] of [[960, 600], [1366, 768], [1920, 1080]] as const) {
    await resize(app, width, height)
    await page.waitForTimeout(200)
    await page.locator('.gaps').evaluate((box) => box.scrollIntoView({ block: 'center' }))
    await page.screenshot({ path: `${shots}/${name}-${width}.png` })
  }
}
const fitsIn = async (page: Page) => expect((await cutOff(page)).filter((each) => each.startsWith('table') || each.startsWith('page'))).toEqual([])

test('@spec POOL-014.S1 POOL-014.S3 POOL-014.S5 POOL-014.S6 POOL-015.S1 POOL-015.S4 POOL-015.S6 POOL-016.S1 the opponents without an answer, who closes the gap, and the way into the plan', async () => {
  // What the open opponents have against Leona and Viktor is only known once their pages are loaded.
  for (const [champion, enemy, points] of [[LEONA, YASUO, 3], [LEONA, SYLAS, 3], [LEONA, LEBLANC, 2], [LEONA, LUX, 2], [LEONA, SYNDRA, 2], [VIKTOR, LEE, 3]] as const) {
    for (const [own, other, value] of [[champion, enemy, points], [enemy, champion, -points]] as const) {
      riot.sources.pair('lolalytics', own, MIDDLE, other, value, 90_000)
      riot.sources.pair('opgg', own, MIDDLE, other, 50 + value, 90_000)
    }
  }
  const { app, page } = await withGaps([
    [AHRI, MIDDLE, against({ [ZED]: 3, [VIKTOR]: 2, [LEBLANC]: -2 })],
    [LUX, MIDDLE, against({ [AHRI]: 2 })],
    [SYNDRA, MIDDLE, against({ [YASUO]: 3 })],
  ])
  const lane = gaps(page).getByRole('combobox', { name: 'Lane', exact: true })
  await expect(lane).toHaveValue(MIDDLE)
  await expect(gaps(page)).toContainText(/Mid: an answer to 3 of 10 opponents\. None to 7, seen in \d\d\.\d% of the games\./)
  await expect(open(page)).toHaveText([/^(YA|)Yasuo \d+\.\d%$/, /Sylas/, /LeBlanc/, /Lux/, /Syndra/, /Lee Sin/, /Leona/])
  await expect(gaps(page).getByRole('status')).toHaveText(/^[2-6] of 7 loaded: the most played without an answer$/)
  // With what is known so far only the champion that was begun.
  await expect(suggested(page).first()).toContainText('Syndra')
  await shootGaps(app, page, 'gaps-loading-en')
  await expect(gaps(page).getByRole('status')).toHaveCount(0, { timeout: 40_000 })

  await expect(suggested(page).locator('th')).toHaveText([/Syndra/, /Leona/, /Viktor/])
  await expect(suggested(page).nth(0)).toContainText('play more: 3 of 10 games')
  // Yasuo is the one that Syndra answers.
  await expect(suggested(page).nth(1).locator('td').first()).toHaveText('Sylas, LeBlanc, Lux, Syndra')
  await shootGaps(app, page, 'gaps-en')
  await fitsIn(page)

  // Closed at first. Then those without an answer stand first, and every column sorts.
  await expect(everyOpponent(page)).toHaveCount(0)
  await gaps(page).getByRole('button', { name: 'Show all 10 opponents' }).click()
  await expect(everyOpponent(page).locator('th')).toHaveText([/Yasuo/, /Sylas/, /LeBlanc/, /Lux/, /Syndra/, /Lee Sin/, /Leona/, /Zed/, /Viktor/, /Ahri/])
  const yasuo = everyOpponent(page).filter({ has: page.locator('th').getByText('Yasuo', { exact: true }) })
  await expect(yasuo).toContainText('Syndra (3 of 10 games)')
  await expect(everyOpponent(page).nth(7)).toContainText(/Ahri\+3\.\d/)
  for (const [heading, first] of [['Opponent', /Ahri/], ['Played', /Zed/], ['Best answer', /Zed|Viktor/], ['Matchup', /Zed/], ['To expect', /Zed/], ['Nearly', /Yasuo/]] as const) {
    await gaps(page).getByRole('columnheader', { name: heading }).getByRole('button').click()
    await expect(everyOpponent(page).first()).toContainText(first)
  }
  await page.mouse.move(0, 0)
  await shootGaps(app, page, 'gaps-list-en')
  await fitsIn(page)

  // A lane without an own champion can be chosen, and it stays while the app is open.
  await lane.selectOption({ label: 'Jungle' })
  await expect(gaps(page)).toContainText('Jungle: no champion with 10 games or more here, so no answer to any of the 2 opponents.')
  await shootGaps(app, page, 'gaps-nobody-en')
  await page.getByRole('button', { name: 'Counter pick', exact: true }).click()
  await openPool(page)
  await expect(lane).toHaveValue('JUNGLE')
  await lane.selectOption({ label: 'Mid' })

  await gaps(page).getByRole('button', { name: 'Learn Leona' }).click()
  await expect(plan(page)).toContainText('Leona')
  // Now it is one to play more of, before all new ones.
  await expect(suggested(page).filter({ hasText: 'Leona' })).toContainText('in the plan: 0 of 10 games')
  await expect(suggested(page).first()).toContainText('Leona')

  await showGerman(page)
  await page.getByRole('button', { name: TEXTS.de['nav.pool']!, exact: true }).click()
  await expect(gaps(page, TEXTS.de['pool.gaps']!)).toContainText('Mid: eine Antwort auf 3 von 10 Gegnern.')
  await gaps(page, TEXTS.de['pool.gaps']!).getByRole('button', { name: 'Alle 10 Gegner zeigen' }).click()
  await shootGaps(app, page, 'gaps-list-de')
  await fitsIn(page)
})

test('@spec POOL-015.S7 POOL-016.S3 without a gap a sentence says so, and without a connection the box says that numbers are missing', async () => {
  riot.sources.fault = () => ({ status: 0 })
  const all = (points: number, but: number) => against(Object.fromEntries(MID.filter((id) => id !== but).map((id) => [id, points])))
  const { app, page } = await withGaps([
    [AHRI, MIDDLE, all(3, AHRI)],
    [LUX, MIDDLE, against({ [AHRI]: 2 })],
  ])
  await expect(gaps(page)).toContainText('Mid: an answer to all 10 opponents.')
  await expect(open(page)).toHaveCount(0)
  await expect(suggested(page)).toHaveCount(0)
  await shootGaps(app, page, 'gaps-closed-en')

  // Jinx is there, and Lux, the other one of the lane, is the gap.
  await gaps(page).getByRole('combobox', { name: 'Lane', exact: true }).selectOption({ label: 'Bot' })
  await expect(open(page)).toHaveText([/Lux/, /Jinx/])
  await expect(gaps(page)).toContainText('Nobody known so far would close a gap here.')
  await expect(gaps(page).getByRole('status')).toHaveText('No connection to OP.GG and Lolalytics. 1 of 2 loaded: the most played without an answer. Numbers are missing.', { timeout: 30_000 })
  await shootGaps(app, page, 'gaps-offline-en')
  await showGerman(page)
  await page.getByRole('button', { name: TEXTS.de['nav.pool']!, exact: true }).click()
  await expect(gaps(page, TEXTS.de['pool.gaps']!)).toContainText('Mid: eine Antwort auf alle 10 Gegner.')
  await shootGaps(app, page, 'gaps-closed-de')
  await fitsIn(page)
})
