import { expect, test, type Locator, type Page } from '@playwright/test'
import type { GameOptions } from '../fakeRiot'
import { enterKey, GOOD_KEY, launch, newFolder, startFakeRiot, updated, type Running } from './helpers'
import { seed, seedPublic, type PublicPairs } from './seed'
import { cutOff, resize, say, shoot, showGerman, TEXTS } from './teamSeed'

const [AHRI, LEBLANC, SYNDRA, VIKTOR, LEONA, LUX, YASUO, ZED, SYLAS] = [103, 7, 134, 112, 89, 99, 157, 238, 517]
const [WUKONG, LEESIN, JINX, THRESH, DARIUS, GAREN] = [62, 64, 222, 412, 122, 86]
const HOUR = 3_600_000
const MIDDLE = 'MIDDLE'

let riot: Awaited<ReturnType<typeof startFakeRiot>>
let folder: string
let running: Running | undefined

test.beforeEach(async () => {
  riot = await startFakeRiot()
  // What is not stored stays away, unless a test wants to see it come (CNTR-018).
  riot.sources.fault = () => ({ status: 500, body: '' })
  folder = newFolder()
})
test.afterEach(async () => {
  await running?.stop()
  running = undefined
  riot.close()
})

const many = (count: number, wins: number, championId: number): GameOptions[] =>
  Array.from({ length: count }, (_, i) => ({ championId, role: MIDDLE, win: i < wins, against: { MIDDLE: ZED }, gold: 200 }))
/** Ahri is a blind pick, Syndra ok and LeBlanc has to wait. */
const GAMES = [...many(40, 24, AHRI), ...many(14, 8, SYNDRA), ...many(12, 6, LEBLANC)]
/** Two lane opponents, one so much better and one as much worse. */
const apart = (points: number): Record<number, [number, number]> => ({ [ZED]: [points, points], [SYLAS]: [-points, -points] })
const PUBLIC: PublicPairs = [
  [AHRI, MIDDLE, apart(1)],
  [SYNDRA, MIDDLE, apart(1.6)],
  [LEBLANC, MIDDLE, apart(4)],
  [VIKTOR, MIDDLE, apart(0.8)],
  [LEONA, MIDDLE, apart(1.1)],
  [YASUO, MIDDLE, { [DARIUS]: [1, 1], [GAREN]: [-1, -1] }],
]
/** Ahri is bad into Wukong and good into Lee Sin. */
const ACROSS: NonNullable<Parameters<typeof seedPublic>[2]>['across'] = {
  [AHRI]: [[WUKONG, 'JUNGLE', -3], [LEESIN, 'JUNGLE', 2], [JINX, 'BOTTOM', -1.5]],
  [SYNDRA]: [[WUKONG, 'JUNGLE', 0.2], [LEESIN, 'JUNGLE', -1]],
  [LEBLANC]: [[WUKONG, 'JUNGLE', 1.5], [LEESIN, 'JUNGLE', 0.4], [JINX, 'BOTTOM', 1]],
}

/** The app with these games stored already, on the blind pick. */
async function open({ games = GAMES, pairs = PUBLIC, mid = [AHRI, SYNDRA, LEBLANC, VIKTOR, LEONA, LUX, YASUO] } = {}) {
  const player = riot.player('Rowan')
  const ids = games.map((game, i) => riot.play([player], { startedAt: Date.now() - (i + 1) * HOUR, ...game }))
  await seed(folder, riot, [player], ids)
  const played = { MIDDLE: mid, JUNGLE: [WUKONG, LEESIN], BOTTOM: [JINX], UTILITY: [THRESH] }
  await seedPublic(folder, pairs, { played, across: ACROSS, against: { [DARIUS]: 900, [GAREN]: 900 } })
  running = await launch(folder, riot.url)
  await enterKey(running.page, GOOD_KEY)
  await updated(running.page)
  await go(running.page, 'Blind pick')
  return running
}

async function go(page: Page, name: string) {
  await page.getByRole('navigation').getByRole('button', { name, exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
}
const lane = (page: Page, name: string) => page.getByRole('group', { name: 'My lane' }).getByRole('button', { name: new RegExp(`^${name}( \\(main\\))?$`) })
const tab = (page: Page, name: 'From my pool' | 'In general') => page.getByRole('group', { name: 'Which champions', exact: true }).getByRole('button', { name, exact: true })
const only = (page: Page, name: RegExp) => page.getByRole('group', { name: 'Which champions are listed' }).getByRole('button', { name })
const roles = (page: Page) => page.getByRole('combobox', { name: 'Role of this pick' })
const their = (page: Page, role: string) => page.getByRole('combobox', { name: `Their ${role}, optional` })
const lead = (page: Page) => page.getByRole('region', { name: 'Recommendation' })
const rows = (page: Page) => page.locator('.blindList tbody tr')
const row = (page: Page, name: string) => rows(page).filter({ has: page.locator('th .champion').getByText(name, { exact: true }) })
const names = (page: Page) => page.locator('.blindList tbody th .champion > :last-child')
const headings = (page: Page) => page.locator('.blindList thead th')
const numberIn = async (text: Locator) => Number((await text.innerText()).replace(',', '.').replace('−', '-').replace(/[^\d.-]/g, ''))

async function pick(page: Page, role: string, name: string) {
  await their(page, role).fill(name)
  await page.keyboard.press('Enter')
  await expect(page.locator('.blindSetup .slot strong').filter({ hasText: name })).toBeVisible()
}

/** Nothing is cut off and nothing scrolls sideways, in both sizes. */
async function fits(page: Page) {
  for (const [width, height] of [[960, 600], [1366, 768]] as const) {
    await resize(running!.app, width, height)
    await page.waitForTimeout(100)
    expect(await cutOff(page), `${width}`).toEqual([])
  }
}

test('@spec CNTR-017.S1 CNTR-017.S3 CNTR-017.S4 my main role, no pick entered, and the best of my pool with every part of its number', async () => {
  const { app, page } = await open()
  await expect(lane(page, 'Mid')).toHaveAttribute('aria-pressed', 'true')
  await expect(lane(page, 'Mid')).toContainText('(main)')
  await expect(roles(page)).toHaveCount(1)
  await expect(roles(page)).toHaveValue('JUNGLE')
  await expect(their(page, 'Jungle')).toHaveValue('')
  await expect(tab(page, 'From my pool')).toHaveAttribute('aria-pressed', 'true')

  await expect(names(page)).toHaveText(['Ahri', 'Syndra', 'LeBlanc'])
  await expect(rows(page).locator('.verdict')).toHaveText(['blind', 'ok', 'wait'])
  await expect(row(page, 'Ahri')).toHaveClass('best')
  await expect(lead(page).locator('.who1 strong')).toHaveText('Ahri')
  await expect(lead(page).locator('.who1 .verdict')).toHaveText('blind')
  await expect(lead(page).locator('.first > p').last()).toContainText('40 games')
  await expect(lead(page).locator('dt')).toHaveText(['Picked blind', 'You on it', 'Total'])
  const parts = lead(page).locator('dd strong')
  expect(await numberIn(parts.nth(2))).toBeCloseTo((await numberIn(parts.nth(0))) + (await numberIn(parts.nth(1))), 6)
  const next = lead(page).locator('.next')
  await expect(next).toContainText('Syndra')
  await expect(next.locator('.verdict')).toHaveText('ok')
  await expect(page.getByRole('status').filter({ hasText: /^Ahri, / })).toHaveCount(1)
  await shoot(app, page, 'blind-en')
  await fits(page)
})

test('@spec CNTR-017.S4 the best total is recommended, also when another one is countered less', async () => {
  const { app, page } = await open()
  // Ahri is countered least, but far behind into Wukong.
  await pick(page, 'Jungle', 'Wukong')
  await expect(lead(page).locator('.who1 strong')).toHaveText('Syndra')
  await expect(lead(page).locator('.who1 .verdict')).toHaveText('ok')
  await expect(lead(page)).toContainText('even into Wukong')
  await expect(lead(page)).toContainText('No second good blind pick.')
  await expect(names(page)).toHaveText(['Syndra', 'Ahri', 'LeBlanc'])
  await shoot(app, page, 'blind-total-en')
  await fits(page)
})

test('@spec CNTR-017.S2 their picks count with a column each, my lane is not offered, and what was entered stays', async () => {
  const { app, page } = await open()
  expect(await roles(page).locator('option').allTextContents()).toEqual(['Top', 'Jungle', 'Bot', 'Support'])
  // By keyboard.
  await their(page, 'Jungle').focus()
  await page.keyboard.type('lee')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: '+ Add pick' })).toBeFocused()
  await expect(headings(page).getByRole('button', { name: 'Into Lee Sin, Jungle' })).toBeVisible()
  await expect(lead(page).locator('dt')).toHaveText(['Picked blind', 'You on it', 'Into Lee Sin', 'Total'])
  const parts = lead(page).locator('dd strong')
  const sum = (await numberIn(parts.nth(0))) + (await numberIn(parts.nth(1))) + (await numberIn(parts.nth(2)))
  expect(await numberIn(parts.nth(3))).toBeCloseTo(sum, 6)

  await page.keyboard.press('Enter')
  await expect(their(page, 'Bot')).toBeFocused()
  await pick(page, 'Bot', 'Jinx')
  await expect(headings(page).getByRole('button', { name: 'Into Jinx, Bot' })).toBeVisible()
  await expect(lead(page).locator('.first > p').last()).toContainText('good into Lee Sin')
  await expect(lead(page).locator('.first > p').last()).toContainText('bad into Jinx')
  await go(page, 'Profile')
  await go(page, 'Blind pick')
  await expect(page.locator('.blindSetup .slot strong')).toHaveText(['Lee Sin', 'Jinx'])
  await shoot(app, page, 'blind-picks-en')
  await fits(page)

  // A pick for my own lane does not count.
  await lane(page, 'Jungle').click()
  await expect(page.locator('.blindSetup .slot strong')).toHaveText(['Jinx'])
  await expect(page.locator('.blindSetup .known')).toContainText('Their Jungle is Lee Sin: not counted here')
  await lane(page, 'Mid').click()
  await expect(page.locator('.blindSetup .slot strong')).toHaveText(['Lee Sin', 'Jinx'])
  await page.getByRole('button', { name: 'Take out Jinx, Bot' }).click()
  await expect(page.getByRole('button', { name: '+ Add pick' })).toBeFocused()
  await page.getByRole('button', { name: 'Clear', exact: true }).click()
  await expect(page.locator('.blindSetup .slot strong')).toHaveCount(0)
  await expect(roles(page)).toHaveValue('JUNGLE')

  await page.locator('.blindSetup .known').getByRole('button', { name: 'Counter pick' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Counter pick' })).toBeVisible()
  await expect(page.getByLabel('Role', { exact: true })).toHaveValue(MIDDLE)
  await expect(page.getByRole('heading', { name: 'Which champion did they pick?' })).toBeVisible()
  // spec: SET-034.S3
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Blind pick' })).toBeVisible()
})

test('@spec CNTR-017.S5 with nothing safe it says so, advises to pick late and names the one that loses least', async () => {
  const { app, page } = await open({ games: many(12, 6, LEBLANC) })
  await pick(page, 'Jungle', 'Wukong')
  await expect(lead(page)).toContainText('No good blind pick in your pool for Mid. Pick late.')
  await expect(lead(page)).toContainText('Loses least:')
  await expect(lead(page).locator('.champion')).toHaveText('LeBlanc')
  await expect(lead(page).locator('.verdict')).toHaveText('wait')
  await expect(names(page)).toHaveText(['LeBlanc'])
  await expect(lead(page)).toContainText('good into Wukong')
  await expect(lead(page).locator('dt')).toHaveCount(0)
  await expect(page.locator('.blindList tr.best')).toHaveCount(0)
  await shoot(app, page, 'blind-none-en')
  await fits(page)
  await lead(page).getByRole('button', { name: 'Blind picks in general' }).click()
  await expect(tab(page, 'In general')).toHaveAttribute('aria-pressed', 'true')
  await expect(lead(page).locator('.who1 strong')).toHaveText('Viktor')
})

test('@spec CNTR-017.S5 without public numbers it says only that, and nothing about picking late', async () => {
  const { app, page } = await open({ pairs: [] })
  await expect(lead(page)).toContainText('No champion of your pool has enough public numbers here.')
  await expect(lead(page)).not.toContainText('Pick late')
  await expect(names(page)).toHaveCount(3)
  await shoot(app, page, 'blind-no-numbers-en')
  await tab(page, 'In general').click()
  await expect(lead(page)).toContainText('No champion of this lane has enough public numbers yet.')
  await expect(lead(page)).not.toContainText('Pick late')
})

test('@spec CNTR-017.S5 a blind pick that is behind into their picks is not recommended', async () => {
  const { page } = await open({ games: many(40, 24, AHRI) })
  await pick(page, 'Jungle', 'Wukong')
  await expect(lead(page)).toContainText('No good blind pick in your pool for Mid. Pick late.')
  await expect(lead(page).locator('.champion')).toHaveText('Ahri')
  await expect(lead(page)).toContainText(/countered, but [−-]2[.,]3 into their picks/)
})

test('@spec CNTR-017.S6 CNTR-017.S7 in general every champion without my results, mine marked, too few games at the end', async () => {
  const { app, page } = await open()
  await tab(page, 'In general').click()
  await expect(names(page)).toHaveText(['Viktor', 'Ahri', 'Leona', 'Syndra', 'LeBlanc', 'Yasuo', 'Lux'])
  await expect(headings(page)).not.toContainText(['You on it'])
  await expect(row(page, 'Ahri')).toHaveClass('pooled')
  await expect(row(page, 'Ahri').locator('th')).toContainText('pool')
  await expect(row(page, 'Ahri').locator('td').nth(3)).toHaveText('40')
  await expect(row(page, 'Ahri').locator('td').nth(4)).toHaveText('60%')
  await expect(row(page, 'Viktor').locator('th')).not.toContainText('pool')
  // Without my results the total is the number picked blind.
  await expect(row(page, 'Ahri').locator('td.estimate')).toHaveText(await row(page, 'Ahri').locator('td').nth(2).innerText())
  await expect(row(page, 'Yasuo').locator('.verdict')).toHaveText('too few games')
  await expect(row(page, 'Yasuo').locator('td.estimate')).toHaveText('–')
  await expect(row(page, 'Lux').locator('.verdict')).toHaveText('not loaded')
  await expect(page.locator('.blindList')).toContainText('1 champion without loaded numbers')
  await expect(lead(page)).toContainText('Best of your pool:')
  await shoot(app, page, 'blind-general-en')
  await fits(page)

  await only(page, /^In my pool 3$/).click()
  await expect(names(page)).toHaveText(['Ahri', 'Syndra', 'LeBlanc'])
  await only(page, /^All 7$/).click()
  await expect(names(page)).toHaveCount(7)
  // Only what is missing is asked of a source.
  expect(riot.sources.asked().filter((id) => id !== LUX)).toEqual([])
})

/** All champions of the stand-in, 17 of them. Ahri, Syndra, LeBlanc, Viktor, Leona and Yasuo have numbers. */
const EVERYBODY = [AHRI, LUX, SYNDRA, ZED, LEBLANC, SYLAS, VIKTOR, DARIUS, LEONA, WUKONG, YASUO, LEESIN, JINX, THRESH, 266, 59, 20]

test('@spec CNTR-018.S1 CNTR-018.S2 CNTR-018.S3 in general the rest of the lane comes while the page is open, and any other with a click', async () => {
  riot.sources.fault = undefined
  riot.sources.games = 5_000
  const { app, page } = await open({ mid: EVERYBODY })
  const lines = page.locator('.laneLoad')
  await expect(lines).toHaveCount(0)
  const before = riot.sources.asked().length
  await tab(page, 'In general').click()
  await expect(lines).toHaveText('6 of 15 loaded: the most played champions, Mid')
  await expect(row(page, 'Zed').getByRole('button')).toHaveText(/not loaded|loading/)
  await shoot(app, page, 'blind-lane-en')
  await fits(page)
  await expect(lines).toHaveText(/^(8|9|1\d) of 15 loaded: the most played champions, Mid$/, { timeout: 15_000 })
  // The most played one that was missing came first.
  await expect(row(page, 'Lux').locator('.verdict')).toHaveText(/^(blind|ok|wait)$/)
  expect(riot.sources.asked()[before]).toBe(LUX)

  // Beyond the 15, by keyboard.
  const nunu = row(page, 'Nunu & Willump').getByRole('button')
  await expect(nunu).toHaveText('not loaded')
  await expect(nunu).toHaveAttribute('title', 'Load the numbers of Nunu & Willump')
  await nunu.focus()
  await page.keyboard.press('Enter')
  await expect(nunu).toHaveText('loading')
  await expect(row(page, 'Nunu & Willump').locator('.verdict')).toHaveText(/^(blind|ok|wait)$/, { timeout: 15_000 })
  await expect(row(page, 'Jarvan IV').locator('.verdict')).toHaveText('not loaded')

  // Left: at most the one that was on its way is still answered.
  await tab(page, 'From my pool').click()
  await expect(lines).toHaveCount(0)
  const asked = riot.sources.asked().length
  await page.waitForTimeout(4_000)
  expect(riot.sources.asked().length).toBeLessThanOrEqual(asked + 1)
})

test('@spec CNTR-018.S4 without a connection the page says so and shows what is there', async () => {
  riot.sources.fault = () => ({ status: 0 })
  const { app, page } = await open({ mid: EVERYBODY })
  await tab(page, 'In general').click()
  await expect(page.locator('.laneLoad')).toHaveText('No connection to OP.GG and Lolalytics. 6 of 15 loaded: the most played champions, Mid', { timeout: 30_000 })
  await expect(row(page, 'Ahri').locator('.verdict')).toHaveText('blind')
  await expect(row(page, 'Zed').locator('.verdict')).toHaveText('not loaded')
  await shoot(app, page, 'blind-offline-en')
  await fits(page)
  await showGerman(page)
  await page.getByRole('navigation').getByRole('button', { name: 'Blind Pick', exact: true }).click()
  await page.getByRole('button', { name: 'Allgemein', exact: true }).click()
  await expect(page.locator('.laneLoad')).toContainText('6 von 15 geladen', { timeout: 30_000 })
  await shoot(app, page, 'blind-lane-de')
  await fits(page)
})

test('@spec CNTR-017.S8 CNTR-017.S9 with no champion of mine in the lane my pool is grey, says why, and the general list is there', async () => {
  const { app, page } = await open()
  await lane(page, 'Support').click()
  await expect(tab(page, 'In general')).toHaveAttribute('aria-pressed', 'true')
  // Grey, and it says why to the pointer and to the keyboard, but nowhere else.
  const mine = page.getByRole('button', { name: 'From my pool empty', exact: true })
  await expect(mine).toHaveAttribute('aria-disabled', 'true')
  await expect(mine).toContainText('empty')
  await expect(page.locator('.emptyPool')).toHaveText('You see all Support champions. No champion in your pool for Support.')
  const why = page.getByRole('tooltip', { name: '' }).filter({ hasText: 'No champion in your pool for Support.' })
  await expect(why).toBeHidden()
  await mine.hover()
  await expect(why).toBeVisible()
  await mine.click({ force: true })
  await expect(tab(page, 'In general')).toHaveAttribute('aria-pressed', 'true')
  await page.mouse.move(0, 0)
  await tab(page, 'In general').focus()
  await expect(why).toBeHidden()
  await page.keyboard.press('Shift+Tab')
  await expect(mine).toBeFocused()
  await expect(why).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(tab(page, 'In general')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('heading', { name: 'Enemy picks', exact: true })).toBeVisible()
  await expect(names(page)).toHaveText(['Thresh'])
  await expect(lead(page)).toContainText('No champion of this lane has enough public numbers yet.')
  await shoot(app, page, 'blind-empty-en')
  await fits(page)
  await lane(page, 'Mid').click()
  await expect(tab(page, 'From my pool')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.emptyPool')).toHaveCount(0)
})

test('@spec CNTR-017.S1 CNTR-017.S2 CNTR-017.S5 German, with four picks, fits both window sizes', async () => {
  const { app, page } = await open()
  await showGerman(page)
  await page.getByRole('navigation').getByRole('button', { name: 'Blind Pick', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Blind Pick' })).toBeVisible()
  await shoot(app, page, 'blind-de')
  await fits(page)
  const add = page.getByRole('button', { name: '+ Pick' })
  const fill = async (role: string, name: string) => {
    await page.getByRole('combobox', { name: `Ihr ${role}, optional` }).fill(name)
    await page.keyboard.press('Enter')
  }
  await fill('Jungle', 'Lee Sin')
  await add.click()
  await fill('Bot', 'Jinx')
  await shoot(app, page, 'blind-picks-de')
  await fits(page)
  await add.click()
  await fill('Support', 'Thresh')
  await add.click()
  await fill('Top', 'Darius')
  await expect(page.locator('.blindSetup .slot strong')).toHaveCount(4)
  await expect(add).toHaveCount(0)
  await shoot(app, page, 'blind-four-de')
  await fits(page)
  await page.getByRole('button', { name: 'Allgemein', exact: true }).click()
  await shoot(app, page, 'blind-general-de')
  await fits(page)
  await page.getByRole('button', { name: 'Jungle', exact: true }).click()
  await shoot(app, page, 'blind-empty-de')
  await fits(page)
})

test('@spec POOL-012.S3 what I am bad at is never the named one nor behind it, and stands at the end with its label', async () => {
  const { app, page } = await open()
  const setBad = async (...champions: string[]) => {
    await go(page, 'Champion pool')
    for (const name of champions) {
      await page.getByLabel(`Status of ${name}`, { exact: true }).selectOption({ label: 'Bad at it' })
      await expect(page.getByLabel(`Status of ${name}`, { exact: true })).toHaveValue('bad')
    }
    await go(page, 'Blind pick')
  }
  await expect(names(page)).toHaveText(['Ahri', 'Syndra', 'LeBlanc'])
  await setBad('Ahri')
  await expect(names(page)).toHaveText(['Syndra', 'LeBlanc', 'Ahri'])
  await expect(row(page, 'Ahri').locator('.held')).toHaveText('Bad at it')
  await expect(row(page, 'Syndra')).toHaveClass('best')
  await expect(lead(page).locator('.who1 strong')).toHaveText('Syndra')
  await expect(lead(page)).not.toContainText('Ahri')
  for (const heading of await headings(page).getByRole('button').all()) {
    await heading.click()
    await expect(names(page).last()).toHaveText('Ahri')
  }
  await shoot(app, page, 'blind-bad-en')
  await fits(page)
  await tab(page, 'In general').click()
  await expect(names(page).last()).toHaveText('Ahri')
  await expect(lead(page)).not.toContainText('Ahri')
  await shoot(app, page, 'blind-general-bad-en')
  await fits(page)

  // With nothing else left nobody is named, and it says why.
  await tab(page, 'From my pool').click()
  await setBad('Syndra', 'LeBlanc')
  await expect(page.getByRole('main')).toContainText(say('pool.onlyBad'))
  await expect(page.locator('.blindList tbody tr.best')).toHaveCount(0)
  await expect(page.locator('.blindList .held')).toHaveCount(3)
  await shoot(app, page, 'blind-only-bad-en')
  await showGerman(page)
  await page.getByRole('navigation').getByRole('button', { name: TEXTS.de['nav.blind']!, exact: true }).click()
  await expect(page.locator('.blindList .held').first()).toHaveText('Liegt mir nicht')
  await fits(page)
  await shoot(app, page, 'blind-bad-de')
})
