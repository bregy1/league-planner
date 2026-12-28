import { expect, test, type Locator, type Page } from '@playwright/test'
import type { FakePlayer, GameOptions } from '../fakeRiot'
import { enterKey, GOOD_KEY, launch, newFolder, startFakeRiot, updated, type Running } from './helpers'
import { seed, seedPublic, type PublicPairs } from './seed'

const [AHRI, DARIUS, LEBLANC, YASUO, ZED, SYLAS, VIKTOR, SYNDRA, LUX, LEONA] = [103, 122, 7, 157, 238, 517, 112, 134, 99, 89]
const HOUR = 3_600_000
const DAY = 24 * HOUR
const MIDDLE = 'MIDDLE'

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

/** `count` games of a champion in mid, the first `wins` of them won. */
const many = (count: number, wins: number, championId: number, against: number, more: GameOptions = {}) =>
  Array.from({ length: count }, (_, i): GameOptions => ({ championId, role: MIDDLE, win: i < wins, against: { MIDDLE: against }, gold: 200, ...more }))
/** Zed is met most, then Yasuo. */
const GAMES = [...many(8, 6, AHRI, ZED), ...many(5, 3, AHRI, YASUO), ...many(7, 3, LEBLANC, ZED), ...many(6, 3, SYNDRA, SYLAS)]
/** With 9,000 games, 9 tenths of a value count. */
const PUBLIC: PublicPairs = [
  [AHRI, MIDDLE, { [ZED]: [-4, -2], [YASUO]: [3, 3], [VIKTOR]: [0, 0] }],
  [LEBLANC, MIDDLE, { [ZED]: [2, 2], [YASUO]: [-2, -2] }],
  [SYNDRA, MIDDLE, { [ZED]: [-6, -6], [YASUO]: [1, 1] }],
]

async function start() {
  const started = await launch(folder, riot.url)
  running.push(started)
  return started
}
/** The app with these games stored already, on one of the pages. */
async function open(name: string, { games = GAMES, pairs = PUBLIC, more = {} }: { games?: GameOptions[]; pairs?: PublicPairs | null; more?: Parameters<typeof seedPublic>[2] } = {}) {
  const player: FakePlayer = riot.player('Rowan')
  const ids = games.map((game, i) => riot.play([player], { startedAt: Date.now() - (i + 1) * HOUR, ...game }))
  await seed(folder, riot, [player], ids)
  if (pairs) await seedPublic(folder, pairs, more)
  const started = await start()
  await enterKey(started.page, GOOD_KEY)
  await updated(started.page)
  await go(started.page, name)
  return started
}
/** Closes the app and opens it again. */
async function reopen(name: string) {
  await running.pop()!.stop()
  const started = await start()
  await updated(started.page)
  await go(started.page, name)
  return started
}

async function go(page: Page, name: string) {
  await page.getByRole('navigation').getByRole('button', { name, exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
}
const region = (page: Page, name: string | RegExp) => page.getByRole('region', { name, exact: true })
const list = (page: Page) => page.locator('table.matchups')
const row = (page: Page, name: string) => list(page).locator('tbody tr').filter({ has: page.getByRole('button', { name, exact: true }) })
const cell = (page: Page, name: string, column: 'total' | 'matchup' | 'record' | 'last' | 'mark' | 'note') =>
  row(page, name).locator('td').nth({ total: 0, matchup: 2, record: 3, last: 4, mark: 5, note: 6 }[column])
const names = (page: Page) => list(page).locator('tbody button.champion')
const note = (page: Page) => page.getByLabel('My note', { exact: true })
const mark = (page: Page, name: 'Hard' | 'Easy') => page.getByRole('group', { name: 'My mark' }).getByRole('button', { name })
const detail = (page: Page) => page.locator('.detail')
const numberIn = async (text: Locator) => Number((await text.innerText()).replace(',', '.').replace('−', '-').replace(/[^\d.-]/g, ''))

async function sumOfParts(page: Page) {
  const parts = await detail(page).locator('dd.part').all()
  return (await Promise.all(parts.map(numberIn))).reduce((sum, value) => sum + value, 0)
}

test('@spec CNTR-005.S1 CNTR-005.S2 CNTR-005.S4 CNTR-006.S1 CNTR-008.S1 CNTR-008.S5 what to play into a pick, with all parts', async () => {
  const { page } = await open('Counter pick')
  // The usual role and the opponent met most.
  await expect(page.getByLabel('Role', { exact: true })).toHaveValue(MIDDLE)
  await expect(page.getByRole('heading', { name: 'What I can play into Zed' })).toBeVisible()
  await expect(names(page)).toHaveText(['Ahri', 'LeBlanc', 'Syndra'])
  await expect(cell(page, 'Ahri', 'matchup')).toHaveText(/^-2[.,]7$/)
  await expect(cell(page, 'Ahri', 'record')).toHaveText('75% of 8')
  const best = region(page, 'They picked')
  await expect(best.locator('.numbers > div')).toHaveCount(3)
  await expect(best).toContainText(/a tie with Ahri/)
  await expect(best).toContainText(/\d[.,]\d points less/)

  // The parts of the chosen row add up to its total.
  await row(page, 'LeBlanc').click()
  await expect(detail(page)).toContainText('LeBlanc into Zed')
  await expect(detail(page).locator('dd.part')).toHaveCount(5)
  expect(await sumOfParts(page)).toBeCloseTo(await numberIn(cell(page, 'LeBlanc', 'total')), 6)
  expect(await numberIn(detail(page).locator('dd.sum'))).toBe(await numberIn(cell(page, 'LeBlanc', 'total')))
  await expect(detail(page).getByRole('heading', { level: 3 })).toHaveText(['My results', 'Public numbers'])
  await expect(detail(page)).toContainText(/OP.GG, 9.000 games/)

  // Here all champions of the game can be found, so an empty search lists none.
  const search = page.getByRole('combobox', { name: 'Enemy champion' })
  const offered = page.getByRole('listbox', { name: 'Champion' }).getByRole('option')
  await search.click()
  await expect(search).toHaveAttribute('aria-expanded', 'false')
  await expect(offered).toHaveCount(0)
  await page.keyboard.type('ya')
  await expect(offered).toHaveText(['Yasuo'])
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'What I can play into Yasuo' })).toBeVisible()
  await expect(names(page)).toHaveText(['Ahri', 'Syndra', 'LeBlanc'])

  // Role and enemy stay while the app is open.
  await go(page, 'Overview')
  await go(page, 'Counter pick')
  await expect(page.getByRole('heading', { name: 'What I can play into Yasuo' })).toBeVisible()
})

test('@spec CNTR-006.S2 everything works by keyboard', async () => {
  const { page } = await open('Counter pick')
  const often = page.getByRole('group', { name: /^Met most often/ })
  await expect(often.getByRole('button')).toHaveCount(3)
  await often.getByRole('button', { name: 'Yasuo', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(often.getByRole('button', { name: 'Yasuo', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('heading', { name: 'What I can play into Yasuo' })).toBeVisible()
  await names(page).first().focus()
  await page.keyboard.press('ArrowDown')
  await expect(names(page).nth(1)).toBeFocused()
  await expect(names(page).nth(1)).toHaveAttribute('aria-current', 'true')
  await expect(detail(page)).toContainText('Syndra into Yasuo')
  await mark(page, 'Easy').focus()
  await page.keyboard.press('Space')
  await expect(cell(page, 'Syndra', 'mark')).toHaveText('Easy')
})

test('@spec CNTR-005.S3 a role without a champion leads to the champion pool', async () => {
  const { page } = await open('Counter pick')
  await page.getByLabel('Role', { exact: true }).selectOption('JUNGLE')
  await expect(page.getByRole('heading', { name: 'Nobody for this role: Jungle' })).toBeVisible()
  // Nothing about public numbers, which are there for the other roles.
  await expect(page.getByRole('main')).not.toContainText('no public numbers yet')
  await page.getByRole('button', { name: 'Open champion pool' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Champion pool' })).toBeVisible()
})

test('@spec CNTR-005 the only champion of the role is the enemy pick', async () => {
  const { page } = await open('Counter pick', { games: many(6, 4, AHRI, ZED), pairs: [PUBLIC[0]!] })
  await page.getByRole('combobox', { name: 'Enemy champion' }).fill('ahri')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('main')).toContainText('Ahri is your only champion for this role, and they picked it.')
  await expect(page.getByRole('main')).not.toContainText('You have not met')
})

test('@spec CNTR-004.S3 a pair without public numbers says so, although the general strength is known', async () => {
  const { page } = await open('Matchups')
  await expect(cell(page, 'Zed', 'matchup')).toHaveText(/^-2[.,]7$/)
  await expect(cell(page, 'Sylas', 'matchup')).toHaveText('no public numbers')
  await expect(cell(page, 'Sylas', 'total')).toHaveText(/^\d\d[.,]\d%$/)
})

test('@spec CNTR-006 the search knows the champions as soon as they are loaded', async () => {
  let arrive = () => {}
  riot.champions = new Promise((done) => (arrive = done))
  const player = riot.player('Rowan')
  await seed(folder, riot, [player], GAMES.map((game, i) => riot.play([player], { startedAt: Date.now() - (i + 1) * HOUR, ...game })))
  const { page } = await start()
  await enterKey(page, GOOD_KEY)
  await expect(page.getByRole('contentinfo')).toContainText('Patch 16.24')
  await go(page, 'Counter pick')
  const search = page.getByRole('combobox', { name: 'Enemy champion' })
  await search.fill('vik')
  await expect(page.getByRole('option', { name: 'Viktor' })).toHaveCount(0)
  arrive()
  await expect(page.getByRole('option', { name: 'Viktor' })).toBeVisible()
})

test('@spec CNTR-007.S1 CNTR-007.S2 CNTR-007.S3 CNTR-007.S4 CNTR-007.S5 all opponents of one champion', async () => {
  const { page } = await open('Matchups', { games: [...GAMES, ...many(1, 0, AHRI, 9_999)] })
  const own = page.getByRole('combobox', { name: 'My champion' })
  const offered = page.getByRole('option')
  await expect(offered).toHaveCount(0)
  await own.click()
  await expect(offered).toHaveText(['AhriMid, 14', 'LeBlancMid, 7', 'SyndraMid, 6'])
  // Every letter narrows the list, and the order stays.
  await page.keyboard.type('a')
  await expect(offered).toHaveText(['AhriMid, 14', 'LeBlancMid, 7', 'SyndraMid, 6'])
  await page.keyboard.type('n')
  await expect(offered).toHaveText(['LeBlancMid, 7'])
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.press('Delete')
  await expect(offered).toHaveCount(3)
  await page.keyboard.press('Escape')
  await expect(offered).toHaveCount(0)
  await expect(names(page).first()).toHaveText('Zed')
  await expect(list(page).locator('.divider')).toHaveText([/^Hard, 1$/, /^Even, \d+$/, /^Easy, 1$/])
  const top = region(page, 'Key numbers')
  await expect(top.locator('.numbers > div').nth(0)).toContainText(/Hardest.*Zed/)
  await expect(top.locator('.numbers > div').nth(1)).toContainText(/Easiest.*Yasuo/)
  await expect(top.locator('.numbers > div').nth(2)).toContainText(/Met most.*Zed.*6–2/)
  await expect(cell(page, 'Zed', 'last')).toHaveText('+200')
  // Met once, but no source knows this champion.
  await expect(list(page).locator('tbody tr').filter({ hasText: '0% of 1' })).toHaveCount(1)

  await expect(top).toContainText('Ahri')
  await own.click()
  await page.keyboard.type('leb')
  await page.keyboard.press('Enter')
  await expect(names(page).first()).toHaveText('Yasuo')
  await expect(top).toContainText('LeBlanc')
  await expect(own).toHaveValue('')
  // The same with the arrow keys, and with the mouse.
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(top).toContainText('Syndra')
  // Leaving the open list without a text chooses nothing.
  for (const keys of [[], ['a', 'Backspace']]) {
    await own.click()
    for (const key of keys) await page.keyboard.press(key)
    await expect(offered).toHaveCount(3)
    await page.keyboard.press('Tab')
    await expect(offered).toHaveCount(0)
    await expect(top).toContainText('Syndra')
  }
  // Marked with an arrow key it is chosen.
  await own.click()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Tab')
  await expect(top).toContainText('LeBlanc')
  await own.click()
  await offered.first().click()
  await expect(top).toContainText('Ahri')
})

test('@spec CNTR-007.S5 the search lists the whole pool, always the most played first', async () => {
  const pool = [SYLAS, LUX, AHRI, LEBLANC, YASUO, ZED, LEONA]
  const { page } = await open('Matchups', { games: pool.flatMap((id, i) => many(11 - i, 5, id, DARIUS)) })
  const offered = page.getByRole('option')
  await page.getByRole('combobox', { name: 'My champion' }).click()
  await expect(offered).toHaveText(['SylasMid, 11', 'LuxMid, 10', 'AhriMid, 9', 'LeBlancMid, 8', 'YasuoMid, 7', 'ZedMid, 6', 'LeonaMid, 5'])
  // Not those first that begin with the letter.
  await page.keyboard.type('l')
  await expect(offered).toHaveText(['SylasMid, 11', 'LuxMid, 10', 'LeBlancMid, 8', 'LeonaMid, 5'])
})

test('@spec CNTR-013.S1 CNTR-013.S2 CNTR-013.S3 CNTR-013.S4 CNTR-008.S4 with and without my own results', async () => {
  const { page } = await open('Counter pick', { games: [...GAMES, ...many(5, 5, AHRI, ZED)] })
  const mine = page.getByRole('checkbox', { name: 'Include my results' })
  await expect(mine).toBeChecked()
  await expect(names(page)).toHaveText(['Ahri', 'LeBlanc', 'Syndra'])
  await expect(detail(page)).toContainText(/13 games count for 1[12]% of the result\./)
  await expect(detail(page)).not.toContainText('say little')
  await row(page, 'LeBlanc').click()
  await expect(detail(page)).toContainText('7 games count for 7% of the result. Fewer than 10 games say little.')
  await mark(page, 'Hard').click()

  await mine.uncheck()
  await expect(names(page)).toHaveText(['LeBlanc', 'Ahri', 'Syndra'])
  // Every champion wins 50% in general here, so only the matchup is left.
  await expect(cell(page, 'LeBlanc', 'total')).toHaveText(/^51[.,]8%$/)
  await expect(cell(page, 'Ahri', 'total')).toHaveText(/^47[.,]3%$/)
  await expect(page.getByRole('main').locator('header').first()).toContainText('public numbers only, my results do not count')
  await expect(region(page, 'They picked').locator('.numbers > div').first()).toContainText('LeBlanc')
  await expect(detail(page).getByRole('heading', { level: 3 })).toHaveText(['Public numbers', 'My results, not counted'])
  await expect(detail(page)).not.toContainText('count for')
  await expect(detail(page)).toContainText('Fewer than 10 games say little.')
  expect(await sumOfParts(page)).toBeCloseTo(51.8, 6)
  // What I have played and entered stays to be seen.
  await expect(cell(page, 'Ahri', 'record')).toHaveText('85% of 13')
  await expect(cell(page, 'LeBlanc', 'mark')).toHaveText('Hard')

  // The other page follows, also after a visit somewhere else.
  await go(page, 'Overview')
  await go(page, 'Matchups')
  await expect(mine).not.toBeChecked()
  const top = region(page, 'Key numbers')
  await expect(top).toContainText(/50[.,]0% for everybody in this role/)
  await expect(cell(page, 'Zed', 'total')).toHaveText(/^47[.,]3%$/)
  await expect(list(page).locator('.divider')).toHaveText([/^Hard, 1$/, /^Even, \d+$/, /^Easy, 1$/])
  await mine.check()
  await expect(top).toContainText('to expect against an average opponent')
  await expect(cell(page, 'Zed', 'total')).not.toHaveText(/^47[.,]3%$/)
})

test('@spec CNTR-009.S1 CNTR-009.S2 CNTR-010.S1 CNTR-010.S3 CNTR-010.S4 a mark and a note stay on every page and after a restart', async () => {
  const { page } = await open('Counter pick')
  const total = await cell(page, 'Ahri', 'total').innerText()
  await note(page).click()
  await page.keyboard.type('Barrier. ' + 'Dodge the shuriken, then trade. '.repeat(6))
  // At once, before the note could be stored by itself.
  await mark(page, 'Hard').click()
  await expect(mark(page, 'Hard')).toHaveAttribute('aria-pressed', 'true')
  await expect(cell(page, 'Ahri', 'mark')).toHaveText('Hard')
  await expect(cell(page, 'Ahri', 'note')).toContainText('Barrier. Dodge')
  await expect(cell(page, 'Ahri', 'total')).toHaveText(total)
  // The list shows only the beginning.
  expect(await cell(page, 'Ahri', 'note').evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true)

  // Typed, and another row opened at once.
  await row(page, 'Syndra').click()
  await note(page).fill('Never')
  await row(page, 'LeBlanc').click()
  await expect(cell(page, 'Syndra', 'note')).toHaveText('Never')
  // Typed, and another page opened at once.
  await note(page).fill('Fine after level 6')
  await go(page, 'Matchups')
  await expect(cell(page, 'Zed', 'mark')).toHaveText('Hard')
  await expect(note(page)).toHaveValue(/^Barrier\. Dodge.*trade\.$/)

  const again = (await reopen('Counter pick')).page
  await expect(cell(again, 'Ahri', 'mark')).toHaveText('Hard')
  await expect(cell(again, 'Syndra', 'note')).toHaveText('Never')
  await expect(cell(again, 'LeBlanc', 'note')).toHaveText('Fine after level 6')
  await mark(again, 'Hard').click()
  await expect(cell(again, 'Ahri', 'mark')).toHaveText('–')
  await expect(mark(again, 'Hard')).toHaveAttribute('aria-pressed', 'false')
})

test('@spec CNTR-010.S1 a note typed right before the app is closed is kept', async () => {
  const { page } = await open('Counter pick')
  await note(page).click()
  await page.keyboard.type('Ban him')
  const again = (await reopen('Counter pick')).page
  await expect(note(again)).toHaveValue('Ban him')
})

test('@spec CNTR-010.S2 a note that cannot be stored stays in the field', async () => {
  const { app, page } = await open('Counter pick')
  const replace = (fails: boolean) =>
    app.evaluate(({ ipcMain }, fails) => {
      const world = globalThis as unknown as { kept?: (...input: unknown[]) => unknown }
      world.kept ??= (ipcMain as unknown as { _invokeHandlers: Map<string, (...input: unknown[]) => unknown> })._invokeHandlers.get('saveMatchupNote')!
      ipcMain.removeHandler('saveMatchupNote')
      ipcMain.handle('saveMatchupNote', (...input) => {
        if (fails) throw new Error('The disk is full')
        return world.kept!(...input)
      })
    }, fails)
  await replace(true)
  await note(page).fill('Take exhaust')
  await expect(page.getByRole('alert').filter({ hasText: 'Your note on Ahri into Zed could not be saved.' })).toBeVisible()
  await expect(note(page)).toHaveValue('Take exhaust')
  // On every page, and over it: the row under the mouse stays where it is.
  await go(page, 'Overview')
  await expect(page.getByRole('alert').filter({ hasText: 'The text stays in its field as long as the app is open.' })).toBeVisible()
  await replace(false)
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'could not be saved' })).toHaveCount(0)
  const again = (await reopen('Counter pick')).page
  await expect(note(again)).toHaveValue('Take exhaust')
})

test('@spec CNTR-008.S2 CNTR-008.S3 CNTR-002.S1 both sources are named with a link, their age and their patch', async () => {
  const { app, page } = await open('Counter pick', { more: { ago: 20 * HOUR, patch: '16.23' } })
  const sources = page.locator('.foot')
  await expect(sources).toContainText(/OP\.GG, patch 16\.23, loaded 20 h ago; Lolalytics, patch 16\.23, loaded 20 h ago/)
  await expect(detail(page)).toContainText('patch 16.23')
  await app.evaluate(({ shell }) => {
    const opened: string[] = []
    Object.assign(globalThis, { opened })
    shell.openExternal = async (url) => void opened.push(url)
  })
  await sources.getByRole('button', { name: 'OP.GG' }).click()
  await sources.getByRole('button', { name: 'Lolalytics' }).click()
  await expect.poll(() => app.evaluate(() => (globalThis as unknown as { opened: string[] }).opened)).toEqual(['https://op.gg/', 'https://lolalytics.com/'])
  // Asked less than 24 hours ago.
  expect(riot.sources.requests).toEqual([])
})

test('@spec CNTR-001.S1 CNTR-001.S4 CNTR-012.S1 the numbers arrive by themselves, also from one source alone', async () => {
  riot.sources.fault = ({ site }) => (site === 'lolalytics' ? { status: 200, body: '<html>All new</html>' } : undefined)
  riot.sources.pair('opgg', AHRI, MIDDLE, ZED, 44, 9_000)
  const { page } = await open('Counter pick', { pairs: null })
  const top = page.getByRole('main').locator('header').first()
  await expect(top).toContainText(/public numbers: [012] of 3 loaded/)
  await expect(cell(page, 'Ahri', 'matchup')).toHaveText(/^-5[.,]4$/)
  await expect(top).toContainText('public numbers: OP.GG only', { timeout: 15_000 })
  await expect(detail(page)).toContainText('OP.GG only')
  await expect(page.locator('.foot')).toContainText('Lolalytics, nothing loaded yet, failing right now')
  await expect(page.getByRole('contentinfo')).toContainText(/OP\.GG working.*Lolalytics failing/)
  // The list, and each of the three champions at both sources.
  await expect.poll(() => riot.sources.requests.length).toBe(7)
  for (const { text, headers } of riot.sources.requests) {
    expect(headers['user-agent']).toMatch(/^LeagueTeamPlanner\/[\d.]+$/)
    expect(headers).not.toHaveProperty('cookie')
    expect(JSON.stringify([text, headers])).not.toMatch(/Rowan|euw|RGAPI/i)
  }
})

test('@spec CNTR-012 a page that moved stops no other one', async () => {
  // Really sent on by the server: the app must not follow, and must not take it for a missing connection.
  riot.sources.fault = ({ site, champion }) => (site === 'lolalytics' && champion === AHRI ? { status: 302, headers: { location: '/lol/zed/build/?lane=middle' } } : undefined)
  const { page } = await open('Matchups', { pairs: null })
  await expect.poll(() => riot.sources.asked('lolalytics').length, { timeout: 15_000 }).toBe(3)
  await expect(page.getByRole('contentinfo')).toContainText('Lolalytics working')
  await expect(page.getByRole('main').locator('header').first()).toContainText('public numbers: OP.GG only')
  expect(riot.sources.asked('lolalytics').toSorted()).toEqual([AHRI, LEBLANC, SYNDRA].toSorted())
})

test('@spec CNTR-012.S2 without a connection the stored numbers stay, with their age', async () => {
  riot.sources.fault = () => ({ status: 503 })
  const { page } = await open('Counter pick', { more: { ago: 5 * DAY } })
  await expect(page.locator('.foot')).toContainText(/OP\.GG, loaded 5 d ago, failing right now; Lolalytics, loaded 5 d ago, failing right now/)
  await expect(cell(page, 'Ahri', 'matchup')).toHaveText(/^-2[.,]7$/)
})

test('@spec CNTR-012.S3 the pages work without any public number', async () => {
  riot.sources.fault = () => ({ status: 403 })
  const { page } = await open('Counter pick', { games: many(6, 4, DARIUS, ZED, { role: MIDDLE }), pairs: null })
  await expect(cell(page, 'Darius', 'record')).toHaveText('67% of 6')
  await expect(cell(page, 'Darius', 'matchup')).toHaveText('no public numbers')
  await expect(page.getByRole('main').locator('header').first()).toContainText('no public numbers yet')
  await mark(page, 'Easy').click()
  await go(page, 'Matchups')
  await expect(names(page)).toHaveText(['Zed'])
  await expect(cell(page, 'Zed', 'mark')).toHaveText('Easy')
  const top = region(page, 'Key numbers')
  await expect(top).toContainText('to expect against an average opponent')
  // What nobody knows is not called 50%.
  await page.getByRole('checkbox', { name: 'Include my results' }).uncheck()
  await expect(top).not.toContainText('to expect against an average opponent')
  await expect(top).not.toContainText('for everybody')
})
