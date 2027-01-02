import { expect, test, type Locator, type Page } from '@playwright/test'
import type { FakePlayer, GameOptions } from '../fakeRiot'
import type { Leads } from '../fakeSources'
import { enterKey, GOOD_KEY, launch, newFolder, startFakeRiot, updated, type Running } from './helpers'
import { seed, seedPublic, type PublicPairs } from './seed'
import { cutOff, resize, say, shoot, showGerman, TEXTS } from './teamSeed'

const [AHRI, DARIUS, LEBLANC, YASUO, ZED, SYLAS, VIKTOR, SYNDRA, WUKONG] = [103, 122, 7, 157, 238, 517, 112, 134, 62]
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
/** Zed is met most, then Sylas, then Yasuo. */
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
interface Seeded {
  games?: GameOptions[]
  pairs?: PublicPairs | null
  more?: Parameters<typeof seedPublic>[2]
}
/** The app with these games stored already, on the counter pick. Nobody is chosen there yet. */
async function openChoice({ games = GAMES, pairs = PUBLIC, more = {} }: Seeded = {}) {
  const player: FakePlayer = riot.player('Rowan')
  const ids = games.map((game, i) => riot.play([player], { startedAt: Date.now() - (i + 1) * HOUR, ...game }))
  await seed(folder, riot, [player], ids)
  if (pairs) await seedPublic(folder, pairs, more)
  const started = await start()
  await enterKey(started.page, GOOD_KEY)
  await updated(started.page)
  await go(started.page, 'Counter pick')
  return started
}
/** The same with the answers against Zed. */
async function open(seeded?: Seeded) {
  const started = await openChoice(seeded)
  await choose(started.page, 'Zed')
  return started
}
/** Closes the app, opens it again and chooses Zed. */
async function reopen() {
  await running.pop()!.stop()
  const started = await start()
  await updated(started.page)
  await go(started.page, 'Counter pick')
  await choose(started.page, 'Zed')
  return started
}

async function go(page: Page, name: string) {
  await page.getByRole('navigation').getByRole('button', { name, exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
}
const search = (page: Page) => page.getByRole('combobox', { name: 'Enemy champion' })
const pictures = (page: Page) => page.getByRole('group', { name: /^Met most often/ }).getByRole('button')
const another = (page: Page) => page.getByRole('button', { name: 'Choose another enemy' })
const into = (page: Page, enemy: string) => page.getByRole('heading', { name: `What I can play into ${enemy}` })
/** One of those met most, by its picture. */
async function choose(page: Page, enemy: string) {
  await page.getByRole('group', { name: /^Met most often/ }).getByRole('button', { name: enemy, exact: true }).click()
  await expect(into(page, enemy)).toBeVisible()
}
const region = (page: Page, name: string | RegExp) => page.getByRole('region', { name, exact: true })
const list = (page: Page) => page.locator('table.matchups')
const row = (page: Page, name: string) => list(page).locator('tbody tr').filter({ has: page.getByRole('button', { name, exact: true }) })
const cell = (page: Page, name: string, column: 'total' | 'matchup' | 'seen' | 'record' | 'last' | 'mark' | 'note') =>
  row(page, name).locator('td').nth({ total: 0, matchup: 2, seen: 3, record: 4, last: 5, mark: 6, note: 7 }[column])
/** Whose results count. */
const results = (page: Page, name: 'Official statistics' | '+ my results' | 'Only my results') =>
  page.getByRole('group', { name: 'Whose results count' }).getByRole('button', { name, exact: true })
const label = (page: Page) => region(page, 'They picked').locator('.whose')
const names = (page: Page) => list(page).locator('tbody button.champion')
const note = (page: Page) => page.getByLabel('My note', { exact: true })
const mark = (page: Page, name: 'Hard' | 'Easy') => page.getByRole('group', { name: 'My mark' }).getByRole('button', { name })
const detail = (page: Page) => page.locator('.detail')
const numberIn = async (text: Locator) => Number((await text.innerText()).replace(',', '.').replace('−', '-').replace(/[^\d.-]/g, ''))

async function sumOfParts(page: Page) {
  const parts = await detail(page).locator('dd.part').all()
  return (await Promise.all(parts.map(numberIn))).reduce((sum, value) => sum + value, 0)
}

test('@spec CNTR-006.S3 CNTR-006.S1 CNTR-006.S4 CNTR-005.S4 nobody is chosen at first, then the enemy leads the page', async () => {
  const { page } = await openChoice()
  const main = page.getByRole('main')
  const empty = async () => {
    await expect(page.getByRole('heading', { name: 'Which champion did they pick?' })).toBeVisible()
    // The role, the search and the pictures, and no answer about anybody.
    await expect(main.getByRole('combobox')).toHaveCount(2)
    await expect(search(page)).toBeFocused()
    await expect(search(page)).toHaveValue('')
    await expect(main.locator('.numbers, .detail, .artwork')).toHaveCount(0)
    // Only what is true without an enemy (CNTR-015).
    await expect(main.getByRole('table')).toHaveCount(1)
    await expect(main.getByRole('region', { name: say('blind.mine') }).getByRole('table')).toHaveCount(1)
  }
  await empty()
  await expect(pictures(page)).toHaveText(['Zed', 'Sylas', 'Yasuo'])
  await expect(main.getByRole('button').and(page.locator(':not(th button)'))).toHaveCount(3)
  // Champion select leaves little time, so a picture is easy to hit.
  expect((await pictures(page).first().boundingBox())!.height).toBeGreaterThanOrEqual(44)
  // The role the player plays most.
  await expect(page.getByLabel('Role', { exact: true })).toHaveValue(MIDDLE)

  // An empty search lists nobody, because all champions of the game can be found.
  const offered = page.getByRole('listbox', { name: 'Champion' }).getByRole('option')
  await search(page).click()
  await expect(search(page)).toHaveAttribute('aria-expanded', 'false')
  await expect(offered).toHaveCount(0)
  await page.keyboard.type('ze')
  await expect(offered.first()).toHaveText('Zed')
  await page.keyboard.press('Enter')
  await expect(into(page, 'Zed')).toBeVisible()
  const picked = region(page, 'They picked')
  await expect(picked.locator('.picked')).toContainText('Zed')
  await expect(picked.locator('.picked img.portrait')).toHaveAttribute('src', `/portrait/${ZED}`)
  await expect(search(page)).toHaveCount(0)
  await expect(pictures(page)).toHaveCount(0)
  // The role and the way to another enemy stand beside each other, below the name.
  const [role, button] = [await picked.getByLabel('Role', { exact: true }).boundingBox(), await another(page).boundingBox()]
  expect(Math.abs(role!.y + role!.height / 2 - button!.y - button!.height / 2)).toBeLessThan(2)
  expect(button!.x - role!.x - role!.width).toBeGreaterThan(0)
  expect(button!.x - role!.x - role!.width).toBeLessThan(20)
  await expect(page.getByLabel('Role', { exact: true })).toHaveCount(1)

  await another(page).click()
  await empty()
  await choose(page, 'Yasuo')
  await expect(picked.locator('.picked')).toContainText('Yasuo')
})

test('@spec CNTR-015.S1 CNTR-015.S2 CNTR-015.S3 my champions as blind picks while nobody is chosen', async () => {
  const { app, page } = await openChoice()
  const table = region(page, say('blind.mine'))
  const names = () => table.locator('tbody th').allTextContents()
  await expect(table.getByRole('columnheader')).toHaveCount(6)
  expect((await names()).toSorted()).toEqual(['Ahri', 'LeBlanc', 'Syndra'])
  await shoot(app, page, 'counter-blind')
  await page.getByLabel('Role', { exact: true }).selectOption('TOP')
  await expect.poll(names).not.toContain('Ahri')
  await page.getByLabel('Role', { exact: true }).selectOption(MIDDLE)
  await choose(page, 'Zed')
  await expect(table).toHaveCount(0)
})

test('@spec CNTR-006.S5 CNTR-006.S6 CNTR-005.S4 the page stays as it was left until it is cleared', async () => {
  const { app, page } = await openChoice()
  const role = page.getByLabel('Role', { exact: true })
  const isPressed = (name: Parameters<typeof results>[1]) => expect(results(page, name)).toHaveAttribute('aria-pressed', 'true')
  const clear = page.getByRole('button', { name: 'Clear', exact: true })
  const top = () => page.getByRole('main').evaluate((element) => element.scrollTop)
  // On the first visit there is nothing to clear.
  await expect(clear).toHaveCount(0)
  await choose(page, 'Zed')
  await shoot(app, page, 'counter')
  await results(page, 'Official statistics').click()
  await row(page, 'Syndra').click()
  // Low enough that the page has to scroll.
  await resize(app, 960, 600)
  await page.getByRole('main').evaluate((element) => element.scrollTo({ top: 120 }))
  await expect.poll(top).toBe(120)
  const asLeft = async () => {
    await expect(into(page, 'Zed')).toBeVisible()
    await expect(detail(page)).toContainText('Syndra into Zed')
    await isPressed('Official statistics')
    await expect.poll(top).toBe(120)
  }
  // By the sidebar.
  await go(page, 'Profile')
  await expect(into(page, 'Zed')).toHaveCount(0)
  await go(page, 'Counter pick')
  await asLeft()
  // By the status bar and by the other area.
  await page.getByRole('contentinfo').getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: 'Team', exact: true }).click()
  await page.getByRole('button', { name: 'Solo', exact: true }).click()
  await asLeft()
  // By a click on the page that is open already.
  await go(page, 'Counter pick')
  await asLeft()
  // A new choice of the role stays too.
  await role.selectOption('Top')
  await go(page, 'Profile')
  await go(page, 'Counter pick')
  await expect(role).toHaveValue('TOP')
  await expect(region(page, 'They picked')).toContainText('Zed')
  await role.selectOption('Mid')

  await clear.click()
  await expect(page.getByRole('heading', { name: 'Which champion did they pick?' })).toBeVisible()
  await expect(search(page)).toBeFocused()
  await expect(role).toHaveValue(MIDDLE)
  await expect(clear).toHaveCount(0)
  await go(page, 'Profile')
  await go(page, 'Counter pick')
  await expect(search(page)).toBeFocused()
  await choose(page, 'Zed')
  await isPressed('+ my results')
  await expect(detail(page)).toContainText('Ahri into Zed')
})

test('@spec CNTR-014.S1 CNTR-014.S2 CNTR-014.S3 the guide for an answer opens in the browser or is copied', async () => {
  const JUNGLE = 'JUNGLE'
  const { app, page } = await openChoice({ games: many(6, 4, WUKONG, SYLAS, { role: JUNGLE, against: { JUNGLE: SYLAS } }), pairs: null })
  await choose(page, 'Sylas')
  // Neither the browser nor the clipboard of this PC is touched.
  await app.evaluate(({ shell, clipboard }) => {
    const used: string[] = []
    Object.assign(globalThis, { used })
    shell.openExternal = async (url) => void used.push(`open ${url}`)
    clipboard.writeText = async (text) => void used.push(`copy ${text}`)
  })
  const used = () => app.evaluate(() => (globalThis as unknown as { used: string[] }).used)
  const address = 'https://www.skill-capped.com/lol/guides/builds/monkeyking/jungle'
  const guide = detail(page).locator('.guide')
  await expect(guide).toContainText('Guide for Wukong at Skill Capped')
  await guide.getByRole('button', { name: 'Open' }).click()
  await expect.poll(used).toEqual([`open ${address}`])
  await guide.getByRole('button', { name: 'Copy' }).click()
  await expect(guide.getByRole('button', { name: 'Copied' })).toBeVisible()
  await expect(guide.getByRole('status')).toHaveText('Copied')
  expect(await used()).toEqual([`open ${address}`, `copy ${address}`])
  // Afterwards it can be copied again.
  await expect(guide.getByRole('button', { name: 'Copy' })).toBeVisible({ timeout: 8_000 })
  // Only a champion and a role get through, never an address. The guard of every test sees that the app loads nothing itself.
  const refused = await page.evaluate(() =>
    Promise.all(
      [['https://example.org', 'JUNGLE'], [62, 'https://example.org'], [999_999, 'JUNGLE']].map(([champion, role]) =>
        window.api.openGuide(champion as number, role as 'JUNGLE').then(() => 'opened', () => 'refused'),
      ),
    ),
  )
  expect(refused).toEqual(['refused', 'refused', 'refused'])
  expect(await used()).toHaveLength(2)
})

test('@spec CNTR-005.S1 CNTR-005.S2 CNTR-008.S1 CNTR-008.S5 what to play into a pick, with all parts', async () => {
  const { page } = await open()
  await expect(names(page)).toHaveText(['Ahri', 'LeBlanc', 'Syndra'])
  await expect(cell(page, 'Ahri', 'matchup')).toHaveText(/^-2[.,]7$/)
  await expect(cell(page, 'Ahri', 'record')).toHaveText('75% of 8')
  const best = region(page, 'They picked')
  await expect(best.locator('.numbers > div')).toHaveCount(3)
  await expect(best).toContainText(/a tie with Ahri/)
  await expect(best).toContainText(/\d[.,]\d points less/)

  // The parts of the chosen row add up to its total. The page stays where it is.
  await row(page, 'LeBlanc').click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Counter pick')
  await expect(detail(page)).toContainText('LeBlanc into Zed')
  await expect(detail(page).locator('dd.part')).toHaveCount(5)
  expect(await sumOfParts(page)).toBeCloseTo(await numberIn(cell(page, 'LeBlanc', 'total')), 6)
  expect(await numberIn(detail(page).locator('dd.sum'))).toBe(await numberIn(cell(page, 'LeBlanc', 'total')))
  await expect(detail(page).getByRole('heading', { level: 3 })).toHaveText(['My results', 'Public numbers'])
  await expect(detail(page)).toContainText(/OP.GG, 9.000 games/)

  await another(page).click()
  await choose(page, 'Yasuo')
  await expect(names(page)).toHaveText(['Ahri', 'Syndra', 'LeBlanc'])
})

test('@spec CNTR-006.S2 everything works by keyboard', async () => {
  const { page } = await openChoice()
  await expect(search(page)).toBeFocused()
  await expect(pictures(page)).toHaveCount(3)
  // From the search to the last picture.
  for (const name of ['Zed', 'Sylas', 'Yasuo']) {
    await page.keyboard.press('Tab')
    await expect(page.locator(':focus')).toHaveAccessibleName(name)
  }
  await page.keyboard.press('Enter')
  await expect(into(page, 'Yasuo')).toBeVisible()
  // The picture is gone, so the keyboard goes on from the top of the page.
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  await names(page).first().focus()
  await page.keyboard.press('ArrowDown')
  await expect(names(page).nth(1)).toBeFocused()
  await expect(names(page).nth(1)).toHaveAttribute('aria-current', 'true')
  await expect(detail(page)).toContainText('Syndra into Yasuo')
  await mark(page, 'Easy').focus()
  await page.keyboard.press('Space')
  await expect(cell(page, 'Syndra', 'mark')).toHaveText('Easy')
  await another(page).focus()
  await page.keyboard.press('Enter')
  await expect(search(page)).toBeFocused()
})

test('@spec CNTR-005.S3 a role without a champion leads to the champion pool', async () => {
  const { page } = await openChoice()
  const nobody = page.getByRole('heading', { name: 'Nobody for this role: Jungle' })
  await page.getByLabel('Role', { exact: true }).selectOption('JUNGLE')
  await expect(nobody).toBeVisible()
  await expect(page.getByRole('main')).toContainText('You have not met a lane opponent in this role yet.')
  await search(page).fill('zed')
  await page.getByRole('option', { name: 'Zed' }).click()
  await expect(region(page, 'They picked')).toContainText('Zed')
  await expect(nobody).toBeVisible()
  // Nothing about public numbers, which are there for the other roles.
  await expect(page.getByRole('main')).not.toContainText('no public numbers yet')
  await page.getByRole('button', { name: 'Open champion pool' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Champion pool' })).toBeVisible()
})

test('@spec CNTR-005 the only champion of the role is the enemy pick', async () => {
  const { page } = await openChoice({ games: many(6, 4, AHRI, ZED), pairs: [PUBLIC[0]!] })
  await search(page).fill('ahri')
  await page.getByRole('option', { name: 'Ahri' }).click()
  await expect(page.getByRole('main')).toContainText('Ahri is your only champion for this role, and they picked it.')
})

test('@spec CNTR-004.S3 a pair without public numbers says so, although the general strength is known', async () => {
  const { page } = await open()
  await expect(cell(page, 'Ahri', 'matchup')).toHaveText(/^-2[.,]7$/)
  await another(page).click()
  await choose(page, 'Sylas')
  await expect(cell(page, 'Ahri', 'matchup')).toHaveText('no public numbers')
  await expect(cell(page, 'Ahri', 'total')).toHaveText(/^\d\d[.,]\d%$/)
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
  await search(page).fill('vik')
  await expect(page.getByRole('option', { name: 'Viktor' })).toHaveCount(0)
  arrive()
  await expect(page.getByRole('option', { name: 'Viktor' })).toBeVisible()
})

test('@spec CNTR-013.S1 CNTR-013.S2 CNTR-013.S3 CNTR-013.S4 CNTR-013.S8 CNTR-008.S4 with and without my own results', async () => {
  const { app, page } = await open({ games: [...GAMES, ...many(5, 5, AHRI, ZED)] })
  const pressed = page.getByRole('group', { name: 'Whose results count' }).locator('[aria-pressed="true"]')
  await expect(pressed).toHaveText('+ my results')
  // Set apart in its own colour.
  await expect(label(page).locator('span')).toHaveText(['Official statistics', '+ my results'])
  const colours = await label(page).locator('span').evaluateAll((spans) => spans.map((span) => getComputedStyle(span).color))
  expect(new Set(colours).size).toBe(2)
  await expect(names(page)).toHaveText(['Ahri', 'LeBlanc', 'Syndra'])
  await expect(detail(page)).toContainText(/13 games count for 1[12]% of the result\./)
  await expect(detail(page)).not.toContainText('say little')
  await row(page, 'LeBlanc').click()
  await expect(detail(page)).toContainText('7 games count for 7% of the result. Fewer than 10 games say little.')
  await mark(page, 'Hard').click()

  await results(page, 'Official statistics').click()
  await expect(names(page)).toHaveText(['LeBlanc', 'Ahri', 'Syndra'])
  // Every champion wins 50% in general here, so only the matchup is left.
  await expect(cell(page, 'LeBlanc', 'total')).toHaveText(/^51[.,]8%$/)
  await expect(cell(page, 'Ahri', 'total')).toHaveText(/^47[.,]3%$/)
  await expect(label(page).locator('span')).toHaveText(['Official statistics'])
  await shoot(app, page, 'counter-all-players')
  await expect(region(page, 'They picked').locator('.numbers > div').first()).toContainText('LeBlanc')
  await expect(detail(page).getByRole('heading', { level: 3 })).toHaveText(['Public numbers', 'My results, not counted'])
  await expect(detail(page)).not.toContainText('count for')
  await expect(detail(page)).toContainText('Fewer than 10 games say little.')
  expect(await sumOfParts(page)).toBeCloseTo(51.8, 6)
  // What I have played and entered stays to be seen.
  await expect(cell(page, 'Ahri', 'record')).toHaveText('85% of 13')
  await expect(cell(page, 'LeBlanc', 'mark')).toHaveText('Hard')

  // It counts for every enemy, and stays while the app is open.
  await another(page).click()
  await choose(page, 'Yasuo')
  await expect(pressed).toHaveText('Official statistics')
  await go(page, 'Profile')
  await go(page, 'Counter pick')
  await expect(pressed).toHaveText('Official statistics')
  await another(page).click()
  await choose(page, 'Zed')
  await expect(pressed).toHaveText('Official statistics')
  await expect(names(page)).toHaveText(['LeBlanc', 'Ahri', 'Syndra'])
  await expect(cell(page, 'Ahri', 'total')).toHaveText(/^47[.,]3%$/)
  await results(page, '+ my results').click()
  await expect(names(page)).toHaveText(['Ahri', 'LeBlanc', 'Syndra'])
  await expect(cell(page, 'Ahri', 'total')).not.toHaveText(/^47[.,]3%$/)
})

test('@spec CNTR-013.S2 CNTR-013.S5 CNTR-013.S6 CNTR-013.S7 CNTR-005.S5 STAT-026.S5 only my results, and how many games of everybody there are', async () => {
  const { app, page } = await open({ more: { games: [7_000, 9_000] } })
  const columns = page.locator('table.matchups thead th')
  // The source with more games in it.
  await expect(columns.filter({ hasText: 'All games in it' })).toHaveCount(1)
  await expect(cell(page, 'Ahri', 'seen')).toHaveText(/^9\D?000$/)
  // Played games have a colour, an estimate has none.
  await expect(cell(page, 'Ahri', 'record').locator('.rate')).toHaveText(/^75%$/)
  await expect(cell(page, 'Ahri', 'total').locator('.rate')).toHaveCount(0)
  await expect(cell(page, 'Ahri', 'seen').locator('.rate')).toHaveCount(0)

  // The hardest matchup first. That column is gone with my results alone, so it does not sort any more.
  const matchup = columns.filter({ hasText: /^Matchup/ }).getByRole('button', { name: /^Matchup/ })
  await matchup.click()
  await matchup.click()
  await expect(names(page)).toHaveText(['Syndra', 'Ahri', 'LeBlanc'])
  await results(page, 'Only my results').click()
  await expect(label(page)).toHaveText('Only my results')
  // Syndra never met Zed: no number, at the end, and not among the best.
  await expect(names(page)).toHaveText(['Ahri', 'LeBlanc', 'Syndra'])
  await expect(row(page, 'Syndra').locator('td').first()).toHaveText('–')
  const best = region(page, 'They picked').locator('.numbers > div')
  await expect(best).toHaveCount(2)
  await expect(best.first()).toContainText('Ahri')
  // No column of everybody.
  await expect(columns.filter({ hasText: /^(Matchup|All games in it)/ })).toHaveCount(0)
  await expect(page.locator('.foot')).toHaveCount(0)
  await expect(detail(page).getByRole('heading', { level: 3 })).toHaveText(['My results', 'Public numbers, not counted'])
  expect(await sumOfParts(page)).toBeCloseTo(await numberIn(row(page, 'Ahri').locator('td').first()), 6)
  await shoot(app, page, 'counter-only-mine')
  await row(page, 'Syndra').click()
  await expect(detail(page)).toContainText('Syndra into Zed')

  // Nobody of mine has met this one.
  await another(page).click()
  await search(page).fill('Viktor')
  await page.keyboard.press('Enter')
  await expect(region(page, 'They picked')).toContainText('You have not played any of your champions into Viktor yet.')
  await expect(best).toHaveCount(0)
  await shoot(app, page, 'counter-only-mine-none')
})

test('@spec CNTR-009.S1 CNTR-009.S2 CNTR-010.S1 CNTR-010.S3 CNTR-010.S4 a mark and a note are there whenever this enemy is chosen, also after a restart', async () => {
  const { page } = await open()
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
  // Typed, and another enemy chosen at once. There is nothing about him yet.
  await note(page).fill('Fine after level 6')
  await another(page).click()
  await choose(page, 'Yasuo')
  await expect(cell(page, 'Ahri', 'mark')).toHaveText('–')
  await expect(cell(page, 'LeBlanc', 'note')).toHaveText('')
  // Typed, and another page opened at once.
  await row(page, 'Ahri').click()
  await note(page).fill('Save the charm')
  await go(page, 'Profile')
  await go(page, 'Counter pick')
  await expect(into(page, 'Yasuo')).toBeVisible()
  await expect(cell(page, 'Ahri', 'note')).toHaveText('Save the charm')
  await another(page).click()
  await choose(page, 'Zed')
  await expect(cell(page, 'Ahri', 'mark')).toHaveText('Hard')
  await expect(note(page)).toHaveValue(/^Barrier\. Dodge.*trade\.$/)

  const again = (await reopen()).page
  await expect(cell(again, 'Ahri', 'mark')).toHaveText('Hard')
  await expect(cell(again, 'Syndra', 'note')).toHaveText('Never')
  await expect(cell(again, 'LeBlanc', 'note')).toHaveText('Fine after level 6')
  await mark(again, 'Hard').click()
  await expect(cell(again, 'Ahri', 'mark')).toHaveText('–')
  await expect(mark(again, 'Hard')).toHaveAttribute('aria-pressed', 'false')
})

test('@spec CNTR-010.S1 a note typed right before the app is closed is kept', async () => {
  const { page } = await open()
  await note(page).click()
  await page.keyboard.type('Ban him')
  const again = (await reopen()).page
  await expect(note(again)).toHaveValue('Ban him')
})

test('@spec CNTR-010.S2 a note that cannot be stored stays in the field', async () => {
  const { app, page } = await open()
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
  await go(page, 'Profile')
  await expect(page.getByRole('alert').filter({ hasText: 'The text stays in its field as long as the app is open.' })).toBeVisible()
  await replace(false)
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'could not be saved' })).toHaveCount(0)
  const again = (await reopen()).page
  await expect(note(again)).toHaveValue('Take exhaust')
})

test('@spec CNTR-008.S2 CNTR-008.S3 CNTR-002.S1 both sources are named with a link, their age and their patch', async () => {
  const { app, page } = await open({ more: { ago: 20 * HOUR, patch: '16.23' } })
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
  const { page } = await open({ pairs: null })
  const top = page.getByRole('main').locator('header').first()
  await expect(top).toContainText(/public numbers: [012] of 3 loaded/)
  await expect(cell(page, 'Ahri', 'matchup')).toHaveText(/^-5[.,]4$/)
  await expect(top).toContainText('public numbers: OP.GG only', { timeout: 15_000 })
  await expect(detail(page)).toContainText('OP.GG only')
  await expect(page.locator('.foot')).toContainText('Lolalytics, nothing loaded yet, failing right now')
  // OP.GG works, so it is not named.
  await expect(page.getByRole('contentinfo').locator('.sources')).toHaveText('Lolalytics not working, all others okay')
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
  const { page } = await open({ pairs: null })
  await expect.poll(() => riot.sources.asked('lolalytics').length, { timeout: 15_000 }).toBe(3)
  await expect(page.getByRole('contentinfo')).toContainText('Sources okay')
  for (const [name, one] of [['Ahri', true], ['LeBlanc', false], ['Syndra', false]] as const) {
    await row(page, name).click()
    await expect(detail(page)).toContainText(`${name} into Zed`)
    await expect(detail(page).getByText('OP.GG only')).toHaveCount(one ? 1 : 0)
  }
  expect(riot.sources.asked('lolalytics').toSorted()).toEqual([AHRI, LEBLANC, SYNDRA].toSorted())
})

test('@spec CNTR-012.S2 without a connection the stored numbers stay, with their age', async () => {
  riot.sources.fault = () => ({ status: 503 })
  const { page } = await open({ more: { ago: 5 * DAY } })
  await expect(page.locator('.foot')).toContainText(/OP\.GG, loaded 5 d ago, failing right now; Lolalytics, loaded 5 d ago, failing right now/)
  await expect(cell(page, 'Ahri', 'matchup')).toHaveText(/^-2[.,]7$/)
})

test('@spec CNTR-012.S3 the page works without any public number', async () => {
  riot.sources.fault = () => ({ status: 403 })
  const { page } = await open({ games: many(6, 4, DARIUS, ZED, { role: MIDDLE }), pairs: null })
  await expect(cell(page, 'Darius', 'record')).toHaveText('67% of 6')
  await expect(cell(page, 'Darius', 'matchup')).toHaveText('no public numbers')
  await expect(page.getByRole('main').locator('header').first()).toContainText('no public numbers yet')
  await mark(page, 'Easy').click()
  await note(page).fill('Early trades')
  await another(page).click()
  await choose(page, 'Zed')
  await expect(cell(page, 'Darius', 'mark')).toHaveText('Easy')
  await expect(note(page)).toHaveValue('Early trades')
})

/** Against Zed, seen from Zed: Ahri and Viktor have numbers of their own side too. Lux is played by nobody here. */
const [LUX, ZEDS] = [99, 238]
const OF_ZED: PublicPairs = [...PUBLIC, [ZEDS, MIDDLE, { [LUX]: [-8, -8], [VIKTOR]: [-4, -4], [AHRI]: [9, 9] }]]
const part = (page: Page, name: 'What I can play' | 'General counters' | 'Lane') =>
  page.getByRole('group', { name: 'Which champions are shown' }).getByRole('button', { name, exact: true })
const everybody = (page: Page) => page.getByRole('heading', { name: 'Everybody into Zed' })
const inAll = (page: Page, name: string) => list(page).locator('tbody tr').filter({ has: page.locator('th .champion').getByText(name, { exact: true }) })
const listed = (page: Page) => list(page).locator('tbody th .champion > :last-child')

test('@spec CNTR-016.S1 an enemy chosen anew begins with my champions, and coming back finds the tab left', async () => {
  const { page } = await open({ pairs: OF_ZED })
  await expect(part(page, 'What I can play')).toHaveAttribute('aria-pressed', 'true')
  // By keyboard.
  await part(page, 'General counters').focus()
  await page.keyboard.press('Enter')
  await expect(everybody(page)).toBeVisible()
  await expect(part(page, 'General counters')).toBeFocused()
  await expect(part(page, 'General counters')).toHaveAttribute('aria-pressed', 'true')
  await go(page, 'Profile')
  await go(page, 'Counter pick')
  await expect(everybody(page)).toBeVisible()
  await expect(part(page, 'General counters')).toHaveAttribute('aria-pressed', 'true')
  await another(page).click()
  await choose(page, 'Zed')
  await expect(part(page, 'What I can play')).toHaveAttribute('aria-pressed', 'true')
  await part(page, 'General counters').click()
  await page.getByRole('button', { name: 'Clear', exact: true }).click()
  await choose(page, 'Zed')
  await expect(part(page, 'What I can play')).toHaveAttribute('aria-pressed', 'true')
  await part(page, 'What I can play').focus()
  await page.keyboard.press('Tab')
  await expect(part(page, 'General counters')).toBeFocused()
})

test('@spec CNTR-016.S2 CNTR-016.S3 CNTR-016.S4 CNTR-016.S6 every champion of the role, with my own marked and three at the top', async () => {
  const { app, page } = await open({ pairs: OF_ZED })
  await part(page, 'General counters').click()
  await expect(everybody(page)).toBeVisible()
  // All champions of the role but the enemy.
  await expect.poll(() => listed(page).count()).toBeGreaterThan(10)
  await expect(inAll(page, 'Zed')).toHaveCount(0)
  await expect(list(page).locator('thead th button')).toHaveText(['Champion', 'To expect', 'Matchup', 'All games in it', 'In general'])
  const value = async (name: string, column: number) => numberIn(inAll(page, name).locator('td').nth(column))
  // 50%, the champion in general (0 here) and the matchup.
  for (const name of ['Lux', 'Viktor', 'Ahri']) expect(await value(name, 0)).toBeCloseTo(50 + (await value(name, 2)) + 0, 6)
  await expect(inAll(page, 'Lux').locator('td').nth(2)).toHaveText(/^\+7[.,]2$/)
  await expect(inAll(page, 'Lux').locator('td').nth(3)).toHaveText(/^9.000$/)
  await expect(inAll(page, 'Ahri')).toContainText('13 own games')
  await expect(inAll(page, 'Ahri')).toHaveClass('played')
  await expect(inAll(page, 'Lux')).not.toContainText('own game')
  // Highest first, and the three at the top have public games.
  await expect(listed(page).first()).toHaveText('Lux')
  const best = region(page, 'They picked').locator('.numbers > div')
  await expect(best).toHaveCount(3)
  await expect(best.first()).toContainText('Lux')
  await expect(page.getByRole('group', { name: 'Whose results count' })).toHaveCount(0)
  await expect(label(page)).toHaveCount(0)
  await shoot(app, page, 'general')
  // Also in the smallest window, nothing has to be scrolled sideways.
  for (const [width, height] of [[960, 600], [1366, 768]] as const) {
    await resize(app, width, height)
    await expect.poll(() => page.locator('main').evaluate((main) => {
      const table = main.querySelector('table.matchups') as HTMLElement
      return Math.max(main.scrollWidth - main.clientWidth, table.offsetWidth - table.parentElement!.clientWidth)
    })).toBeLessThanOrEqual(0)
  }
  // Every column sorts.
  for (const column of ['Champion', 'To expect', 'Matchup', 'All games in it', 'In general']) {
    const heading = list(page).locator('thead th').filter({ has: page.getByRole('button', { name: column, exact: true }) })
    await heading.getByRole('button').click()
    await expect(heading).toHaveAttribute('aria-sort', /ascending|descending/)
    if (column === 'Champion') continue
    // The rows really follow, and those without a number stand below.
    const place = ['Champion', 'To expect', '', 'Matchup', 'All games in it', 'In general'].indexOf(column) - 1
    const texts = await list(page).locator(`tbody tr td:nth-of-type(${place + 1})`).allTextContents()
    const values = texts.map((text) => (/\d/.test(text) ? Number(text.replace(/[^\d.,-]/g, '').replace(',', '.')) : null))
    const known = values.filter((value) => value !== null)
    expect(values.slice(0, known.length)).toEqual(known)
    const isRising = (await heading.getAttribute('aria-sort')) === 'ascending'
    expect(known).toEqual(known.toSorted((a, b) => (isRising ? a - b : b - a)))
  }
  await list(page).locator('thead').getByRole('button', { name: 'Champion', exact: true }).click()
  const names = await listed(page).allTextContents()
  expect(names).toEqual(names.toSorted((a, b) => a.localeCompare(b)))
  await part(page, 'What I can play').click()
  await expect(into(page, 'Zed')).toBeVisible()
  await expect(label(page).locator('span')).toHaveText(['Official statistics', '+ my results'])
})

test('@spec CNTR-016.S4 the highest champion of the list is none of the three at the top when its games are few', async () => {
  const pairs: PublicPairs = [...PUBLIC, [ZEDS, MIDDLE, { [LUX]: [-60, -60], [VIKTOR]: [-4, -4], [AHRI]: [-3, -3], [LEBLANC]: [-2, -2] }]]
  const { page } = await open({ pairs, more: { against: { [LUX]: 900 } } })
  await part(page, 'General counters').click()
  await expect(listed(page).first()).toHaveText('Lux')
  const best = region(page, 'They picked').locator('.numbers > div')
  await expect(best).toHaveCount(3)
  await expect(region(page, 'They picked').locator('.numbers')).not.toContainText('Lux')
})

test('@spec CNTR-016.S4 without a champion with enough public games nobody stands at the top', async () => {
  const { page } = await open({ pairs: OF_ZED, more: { games: 900 } })
  await part(page, 'General counters').click()
  await expect(listed(page).first()).toHaveText('Lux')
  await expect(region(page, 'They picked')).toContainText(/No champion has 1.000 public games against Zed, so none stands at the top\./)
  await expect(region(page, 'They picked').locator('.numbers')).toHaveCount(0)
})

test('@spec CNTR-016.S5 CNTR-001.S6 the numbers of the enemy are loaded when the tab is opened, and the rows follow by themselves', async () => {
  const { app, page } = await open({ pairs: PUBLIC })
  const ofZed = () => riot.sources.asked().filter((id) => id === ZEDS).length
  // Nothing while only the first tab is seen.
  await page.waitForTimeout(1_000)
  expect(ofZed()).toBe(0)
  riot.slow = 2_500
  await part(page, 'General counters').click()
  await expect(page.getByRole('main')).toContainText('The numbers of Zed are being loaded.')
  await shoot(app, page, 'general-loading')
  await expect(listed(page).first()).toBeVisible({ timeout: 20_000 })
  await expect(page.getByRole('main')).not.toContainText('being loaded')
  expect(ofZed()).toBeGreaterThan(0)
})

test('@spec CNTR-016.S5 without an answer of any source a sentence says so', async () => {
  riot.sources.fault = () => ({ status: 500 })
  const { app, page } = await open()
  await part(page, 'General counters').click()
  await expect(page.getByRole('main')).toContainText('There are no numbers on Zed in this role: no source has sent any.', { timeout: 20_000 })
  await expect(list(page)).toHaveCount(0)
  await shoot(app, page, 'general-none')
})

/** On the champion pool, and back to the answers against Zed. */
async function setBad(page: Page, ...champions: string[]) {
  await go(page, 'Champion pool')
  for (const name of champions) {
    await page.getByLabel(`Status of ${name}`, { exact: true }).selectOption({ label: 'Bad at it' })
    await expect(page.getByLabel(`Status of ${name}`, { exact: true })).toHaveValue('bad')
  }
  await go(page, 'Counter pick')
  if (!(await into(page, 'Zed').isVisible())) await choose(page, 'Zed')
}

test('@spec POOL-012.S2 POOL-012.S5 what I am bad at stands below all others with its label, and is none of the three', async () => {
  const { app, page } = await open()
  const three = region(page, 'They picked').locator('.three .champion')
  const order = await names(page).allInnerTexts()
  const first = order[0]!
  await expect(three.first()).toContainText(first)
  const total = await cell(page, first, 'total').innerText()

  await setBad(page, first)
  await expect(names(page)).toHaveText([...order.slice(1), first])
  await expect(row(page, first).locator('.held')).toHaveText('Bad at it')
  await expect(cell(page, first, 'total')).toHaveText(total)
  await expect(list(page).locator('.held')).toHaveCount(1)
  await expect(three).toHaveCount(order.length - 1)
  await expect(three.filter({ hasText: first })).toHaveCount(0)
  // In every order of the table.
  for (const heading of await list(page).locator('thead button').all()) {
    await heading.click()
    await expect(names(page).last()).toHaveText(first)
  }
  await shoot(app, page, 'counter-bad-en')
  await part(page, 'General counters').click()
  await expect(list(page).locator('tbody tr').filter({ hasText: first }).locator('.held')).toHaveText('Bad at it')
  await expect(three.filter({ hasText: first })).toHaveCount(0)
  await shoot(app, page, 'counter-general-bad-en')
  await part(page, 'Lane').click()
  await expect(inLane(page, first).locator('.held')).toHaveText('Bad at it')
  await expect(laneNames(page).last()).toHaveText(first)

  // With nothing else in the role nobody is named, and it says why.
  await part(page, 'What I can play').click()
  await setBad(page, ...order)
  await expect(page.getByRole('main')).toContainText(say('pool.onlyBad'))
  await expect(three).toHaveCount(0)
  await expect(list(page).locator('.held')).toHaveCount(order.length)
  await shoot(app, page, 'counter-only-bad-en')
  await showGerman(page)
  await page.getByRole('navigation').getByRole('button', { name: TEXTS.de['nav.counter']!, exact: true }).click()
  await page.getByRole('button', { name: 'Zed', exact: true }).first().click()
  await expect(list(page).locator('.held').first()).toHaveText('Liegt mir nicht')
  await resize(app, 960, 700)
  await expect.poll(() => page.evaluate(() => innerWidth)).toBe(960)
  expect(await cutOff(page)).toEqual([])
  await shoot(app, page, 'counter-bad-de')
})

// The tab "Lane": who is ahead at 15 minutes.
const lane = (page: Page) => region(page, 'Lane into Zed')
const inLane = (page: Page, name: string) => lane(page).locator('tbody tr').filter({ has: page.getByRole('rowheader').getByText(name, { exact: true }) })
const laneNames = (page: Page) => lane(page).locator('tbody th .champion')
/** The page of Zed at metabot.gg: how far each opponent is ahead of him. Ahri has 8 own games, 200 gold ahead. */
const LANE_OF_ZED: Leads = { [AHRI]: [6_154, 60, 3.2, 85], [LUX]: [2_310, 145, 6.4, -60], [VIKTOR]: [1_480, -212, -4.8, -333], [YASUO]: [1_050, 0, 0.6, 12], [SYNDRA]: [150, 480, 9.5, 610], [WUKONG]: [40, -900, -21.3, -1_204] }

test('@spec CNTR-019.S1 CNTR-019.S2 CNTR-019.S3 CNTR-019.S4 CNTR-019.S6 who is ahead of the enemy at 15 minutes, loaded when the tab is opened', async () => {
  riot.sources.lanes(ZEDS, MIDDLE, LANE_OF_ZED)
  // Her page, which is loaded for my pool, does not name Zed either.
  riot.sources.lanes(LEBLANC, MIDDLE, { [AHRI]: [500, 0, 0, 0] })
  const { app, page } = await open({ pairs: OF_ZED })
  const ofZed = () => riot.sources.laneRequests.filter(({ champion }) => champion === ZEDS).length
  await page.waitForTimeout(1_000)
  expect(ofZed()).toBe(0)
  riot.slow = 2_000
  await part(page, 'Lane').click()
  await expect(lane(page).getByRole('status')).toHaveText(/^The lane numbers of Zed are being loaded\./)
  await shoot(app, page, 'lane-loading')
  await expect(inLane(page, 'Lux')).toBeVisible({ timeout: 20_000 })
  riot.slow = 0
  await expect(lane(page).getByRole('status')).toHaveCount(0)
  expect(ofZed()).toBe(1)

  // The highest lead in gold first; those with few games after all others, LeBlanc with 7 own games alone.
  await expect(lane(page).locator('thead th button')).toHaveText(['Champion', 'GD@15', 'CSD@15', 'XPD@15', 'Public games', 'My games'])
  await expect(laneNames(page)).toHaveText(['Lux', 'Ahri', 'Yasuo', 'Viktor', 'Syndra', 'LeBlanc', 'Wukong'])
  const cells = (name: string) => inLane(page, name).locator('td')
  await expect(cells('Lux').first()).toHaveText('+145')
  await expect(cells('Lux').nth(3)).toHaveText(/^2.310$/)
  await expect(cells('Lux').nth(4)).toHaveText('–')
  // 58 × 60 and 8 × 200, by 66. Both averages stand below.
  await expect(cells('Ahri').first().locator('.difference')).toHaveText('+77')
  await expect(cells('Ahri').first().locator('small')).toHaveText('all +60me +200')
  // One line of plain text below the lead, not a box.
  const made = await cells('Ahri').first().locator('small').evaluate((line) => ({ height: line.getBoundingClientRect().height, border: getComputedStyle(line).borderTopWidth }))
  expect(made.border).toBe('0px')
  expect(made.height).toBeLessThan(20)
  await expect(cells('Ahri').nth(4)).toHaveText('8')
  // 150 of 200 games: three quarters of the lead.
  await expect(cells('Syndra').first().locator('.difference')).toHaveText('+360')
  await expect(cells('Syndra').first()).toContainText('all +480')
  await expect(cells('Syndra').nth(3)).toContainText('few games')
  await expect(cells('Yasuo').first().locator('.good, .bad')).toHaveCount(0)
  // My pool is marked by a word as well.
  for (const name of ['Ahri', 'LeBlanc', 'Syndra']) await expect(inLane(page, name).getByRole('rowheader')).toContainText('my pool')
  await expect(inLane(page, 'Lux')).not.toContainText('my pool')
  // Nothing here is about the WR.
  await expect(region(page, 'They picked').locator('.numbers')).toHaveCount(0)
  await expect(page.getByRole('group', { name: 'Whose results count' })).toHaveCount(0)

  // Every column sorts, and few games stay at the end.
  const few = ['Syndra', 'Wukong', 'LeBlanc']
  for (const column of ['Champion', 'CSD@15', 'XPD@15', 'Public games', 'My games', 'GD@15']) {
    const heading = lane(page).locator('thead th').filter({ has: page.getByRole('button', { name: column, exact: true }) })
    for (let turn = 0; turn < 2; turn++) {
      await heading.getByRole('button').click()
      await expect(heading).toHaveAttribute('aria-sort', /ascending|descending/)
      expect((await laneNames(page).allTextContents()).slice(-3).toSorted(), column).toEqual(few.toSorted())
    }
  }
  await lane(page).getByRole('button', { name: 'XPD@15', exact: true }).click()
  await expect(laneNames(page)).toHaveText(['Ahri', 'Yasuo', 'Lux', 'Viktor', 'Syndra', 'LeBlanc', 'Wukong'])

  // The source with elo and patch, and a link to the exact page.
  const foot = lane(page).locator('.foot')
  await expect(foot).toContainText('metabot.gg, Zed, Emerald+, patch 16.24, loaded')
  await app.evaluate(({ shell }) => {
    const used: string[] = []
    Object.assign(globalThis, { used })
    shell.openExternal = async (url) => void used.push(url)
  })
  await foot.getByRole('button', { name: 'metabot.gg, Zed' }).click()
  await expect.poll(() => app.evaluate(() => (globalThis as unknown as { used: string[] }).used)).toEqual(['https://metabot.gg/en/league/champion/Zed/counters'])
  await shoot(app, page, 'lane')
  if (process.env.LTP_SHOTS) {
    await resize(app, 1920, 1080)
    await page.waitForTimeout(300)
    await page.screenshot({ path: `${process.env.LTP_SHOTS}/lane-1920.png` })
  }
  for (const [width, height] of [[960, 700], [1366, 768], [1920, 1080]] as const) {
    await resize(app, width, height)
    await expect.poll(() => cutOff(page), `${width}`).toEqual([])
  }
})

test('@spec CNTR-019.S1 only my pool with a tick, which stays, and everything by keyboard', async () => {
  riot.sources.lanes(ZEDS, MIDDLE, LANE_OF_ZED)
  // Her page, which is loaded for my pool, does not name Zed either.
  riot.sources.lanes(LEBLANC, MIDDLE, { [AHRI]: [500, 0, 0, 0] })
  const { app, page } = await open({ pairs: OF_ZED })
  await part(page, 'General counters').focus()
  await page.keyboard.press('Tab')
  await expect(part(page, 'Lane')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(inLane(page, 'Lux')).toBeVisible({ timeout: 20_000 })
  await expect(part(page, 'Lane')).toHaveAttribute('aria-pressed', 'true')
  await expect(part(page, 'Lane')).toBeFocused()
  await page.keyboard.press('Tab')
  const only = page.getByRole('checkbox', { name: 'Only my pool' })
  await expect(only).toBeFocused()
  // Right behind the title, with how many it leaves.
  const [title, tick] = [(await lane(page).getByRole('heading').first().boundingBox())!, (await lane(page).locator('.tick').boundingBox())!]
  expect(tick.x - (title.x + title.width)).toBeLessThan(20)
  await expect(lane(page).locator('.tick')).toHaveText('Only my pool (3)')
  await shoot(app, page, 'lane-pool')
  await page.keyboard.press('Space')
  await expect(laneNames(page)).toHaveText(['Ahri', 'Syndra', 'LeBlanc'])
  await page.keyboard.press('Tab')
  await expect(lane(page).getByRole('button', { name: 'Champion', exact: true })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(laneNames(page)).toHaveText(['Ahri', 'LeBlanc', 'Syndra'])
  await go(page, 'Profile')
  await go(page, 'Counter pick')
  await expect(only).toBeChecked()
  await expect(laneNames(page)).toHaveText(['Ahri', 'LeBlanc', 'Syndra'])
  await only.click()
  await expect(inLane(page, 'Lux')).toBeVisible()
})

test('@spec CNTR-019.S5 CNTR-005 CNTR-016 CNTR-012 a page of another form gives own games alone, and the other tabs stay as they are', async () => {
  riot.sources.laneFault = (_, body) => ({ body: body.replaceAll('Gold @15', 'Gold @10') })
  const { app, page } = await open({ pairs: OF_ZED })
  const tableOf = async (tab: 'What I can play' | 'General counters') => {
    await part(page, tab).click()
    await expect(list(page)).toBeVisible()
    return list(page).locator('tbody').innerText()
  }
  const before = [await tableOf('What I can play'), await tableOf('General counters')]
  await part(page, 'Lane').click()
  await expect(lane(page).getByRole('status')).toHaveText('metabot.gg did not answer, or its page has changed. These are your own games alone.', { timeout: 20_000 })
  // 8 and 7 own games with 200 gold each, mixed with 0.
  await expect(laneNames(page)).toHaveText(['Ahri', 'LeBlanc'])
  await expect(inLane(page, 'Ahri').locator('td').first().locator('.difference')).toHaveText('+24')
  await expect(inLane(page, 'Ahri').locator('td').first()).toContainText('me +200')
  await expect(inLane(page, 'Ahri').locator('td').nth(3)).toHaveText('–few games')
  await expect(lane(page).locator('.foot')).toContainText('metabot.gg, failing right now')
  await expect(lane(page).locator('.foot').getByRole('button')).toHaveCount(0)
  await shoot(app, page, 'lane-failed')
  expect([await tableOf('What I can play'), await tableOf('General counters')]).toEqual(before)
})

test('@spec CNTR-019.S5 the source has the enemy in another lane only', async () => {
  riot.sources.lanes(ZEDS, 'JUNGLE', { [WUKONG]: [900, 60, 1, 5] })
  riot.sources.lanes(AHRI, MIDDLE, { [ZEDS]: [6_000, 80, 2, 10] })
  const { app, page } = await open({ pairs: OF_ZED })
  await part(page, 'Lane').click()
  await expect(lane(page).getByRole('status')).toHaveText('metabot.gg has Zed only in another lane: Jungle. These are your own games and what the pages of your champions say.', { timeout: 20_000 })
  await expect(lane(page).locator('.foot')).toContainText('metabot.gg, Ahri, Emerald+, patch 16.24')
  await expect(inLane(page, 'Ahri').locator('td').first()).toContainText('all -80')
  await shoot(app, page, 'lane-other')
})

test('@spec CNTR-019.S1 CNTR-019.S3 CNTR-019.S6 the tab "Lane" in German, with long numbers, is not cut off', async () => {
  // As large as the largest of the real pages.
  riot.sources.lanes(ZEDS, MIDDLE, { ...LANE_OF_ZED, [AHRI]: [26_154, -2_433, -52.4, -1_877] })
  const { app, page } = await open({ pairs: OF_ZED })
  await part(page, 'Lane').click()
  await expect(inLane(page, 'Lux')).toBeVisible({ timeout: 20_000 })
  await showGerman(page)
  await page.locator('nav button[data-page=counter]').click()
  await page.getByRole('main').getByRole('button', { name: 'Zed', exact: true }).click()
  await page.getByRole('main').getByRole('button', { name: 'Lane', exact: true }).click()
  const box = region(page, 'Lane gegen Zed')
  await expect(box.locator('tbody tr').filter({ hasText: 'Ahri' })).toContainText('mein Pool')
  await expect(box.locator('tbody tr').filter({ hasText: 'Syndra' })).toContainText('wenige Spiele')
  await expect(box.locator('.foot')).toContainText('Öffentliche Zahlen: metabot.gg, Zed, Emerald+, Patch 16.24')
  await shoot(app, page, 'lane-de')
  for (const [width, height] of [[960, 700], [1366, 768], [1920, 1080]] as const) {
    await resize(app, width, height)
    await expect.poll(() => cutOff(page), `${width}`).toEqual([])
  }
})
