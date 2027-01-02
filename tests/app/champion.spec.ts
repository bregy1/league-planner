import { expect, test, type Page } from '@playwright/test'
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import type { GameOptions } from '../fakeRiot'
import { launch } from './helpers'
import { withGames } from './seed'
import { chosenQueue, queueTab, record, wonLost } from './teamSeed'

const [AHRI, JINX] = [103, 222]
const many = (count: number, game: GameOptions) => Array<GameOptions>(count).fill(game)
const region = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
const heading = (page: Page) => page.getByRole('main').getByRole('heading', { level: 1 })
const opponents = (page: Page, side: 'Hardest' | 'Best') => region(page, side).locator('tbody th .champion > :last-child').allTextContents()
const side = (page: Page) => page.getByRole('navigation')
/** Only on the page that is shown: the one behind an open champion has some of the same. */
const filter = (page: Page, name: string) => page.getByRole('combobox', { name, exact: true })
const chosen = (page: Page, name: string) => filter(page, name).locator('option:checked')
/** One of the roles on the page Strengths. */
const role = (page: Page, name: string) => page.getByRole('main').getByRole('group', { name: 'Role', exact: true }).getByRole('button', { name: new RegExp(`^${name}`) })
const back = (page: Page) => page.getByRole('main').getByRole('button', { name: 'Back', exact: true })
const scrolled = (page: Page) => page.getByRole('main').evaluate((main) => main.scrollTop)
const artwork = (page: Page) => page.locator('.artwork')
const arrived = (page: Page) => expect.poll(() => artwork(page).evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)

test('@spec STAT-015.S1 STAT-015.S2 STAT-015.S3 STAT-015.S4 STAT-022.S1 STAT-007.S4 a champion opens in place from every table, also by keyboard', async () => {
  const { page, stop } = await withGames([...many(30, { championId: AHRI, role: 'MIDDLE' }), ...many(10, { championId: JINX, role: 'BOTTOM', queue: 440 })])
  await expect(side(page).locator('.nav')).toHaveCount(12)
  const pages = await side(page).locator('.nav').allTextContents()
  expect(pages).toEqual(['Profile', 'Guests', 'Strengths', 'Unranked', 'Reality check', 'Champion pool', 'Counter pick', 'Blind pick', 'Live game', 'Ask AI', 'Docs', 'About'])
  const marked = side(page).locator('[aria-current]')

  await region(page, 'Champions').getByRole('button', { name: 'Ahri' }).click()
  await expect(heading(page)).toHaveText('Ahri')
  await expect(page.getByRole('main').locator('header').first()).toContainText('30 games')
  // The sidebar marks the page it was opened from, and has nothing new.
  await expect(marked).toHaveText('Profile')
  await expect(side(page).locator('.nav')).toHaveText(pages)
  // The button that was clicked is gone, so the keyboard goes on from the top of the page.
  await expect(heading(page)).toBeFocused()

  const games = region(page, 'Games with Ahri')
  await expect(games.locator('tbody tr')).toHaveCount(20)
  await expect(games.getByRole('columnheader', { name: 'Champion' })).toHaveCount(0)
  await expect(games.getByRole('columnheader', { name: 'Opponent' })).toHaveCount(1)
  await page.getByRole('button', { name: 'Show 20 more' }).click()
  await expect(games.locator('tbody tr')).toHaveCount(30)
  await expect(page.getByRole('button', { name: 'Show 20 more' })).toHaveCount(0)

  await back(page).focus()
  await page.keyboard.press('Enter')
  await expect(heading(page)).toHaveText('Profile')
  await expect(region(page, 'Champions').getByRole('button', { name: 'Ahri' })).toBeFocused()

  await queueTab(page, 'Flex').click()
  await expect(region(page, 'Recent games').locator('tbody tr')).toHaveCount(10)
  await region(page, 'Recent games').getByRole('button', { name: 'Jinx' }).first().focus()
  await page.keyboard.press('Enter')
  await expect(heading(page)).toHaveText('Jinx')
  await expect(marked).toHaveText('Profile')
  await expect(chosen(page, 'Queue')).toHaveText('Flex')

  // Another page of the sidebar leaves the champion.
  await side(page).getByRole('button', { name: 'Strengths', exact: true }).click()
  await expect(heading(page)).toHaveText('Strengths')
  await queueTab(page, 'All').click()
  await role(page, 'Mid').click()
  await region(page, 'Your champions compared').getByRole('button', { name: 'Ahri' }).focus()
  await page.keyboard.press('Space')
  await expect(heading(page)).toHaveText('Ahri')
  await expect(marked).toHaveText('Strengths')
  // With the role it was looked at in.
  await expect(chosen(page, 'Role')).toHaveText('Mid')
  // Opponents are not my champions.
  await expect(page.getByRole('main').getByRole('button', { name: /^(Ahri|Jinx|Zed)$/ })).toHaveCount(0)
  await side(page).getByRole('button', { name: 'Profile', exact: true }).click()
  await expect(heading(page)).toHaveText('Profile')
  await expect(back(page)).toHaveCount(0)
  await stop()
})

test('@spec STAT-015.S3 SET-012.S2 the way back leads to the page as it was left', async () => {
  const { page, stop } = await withGames([...many(45, { championId: AHRI, role: 'MIDDLE' }), ...many(12, { championId: JINX, role: 'BOTTOM', win: false })])
  const rows = region(page, 'Recent games').locator('tbody tr')
  await page.getByRole('button', { name: 'Show 20 more' }).click()
  await expect(rows).toHaveCount(40)
  const clicked = rows.nth(33).getByRole('button', { name: 'Ahri' })
  await clicked.scrollIntoViewIfNeeded()
  /** The page, and the table in its box. */
  const places = async () => [await scrolled(page), await region(page, 'Recent games').locator('.scroll').evaluate(({ scrollTop }) => scrollTop)]
  const before = await places()
  expect(before[0]).toBeGreaterThan(100)
  expect(before[1]).toBeGreaterThan(300)

  // Three ways: "Back", the first part of the name, and the marked page in the sidebar.
  const outer = page.getByRole('main').getByRole('button', { name: 'Profile', exact: true })
  for (const way of [back(page), outer, side(page).getByRole('button', { name: 'Profile', exact: true })]) {
    await clicked.click()
    await expect(heading(page)).toHaveText('Ahri')
    await expect(page.locator('main .pageName').first()).toHaveText(/Profile›Ahri$/)
    expect(await scrolled(page)).toBe(0)
    // What is chosen here changes nothing there.
    await filter(page, 'Queue').selectOption('Solo')
    await way.click()
    await expect(heading(page)).toHaveText('Profile')
    await expect(rows).toHaveCount(40)
    expect(await places()).toEqual(before)
    await expect(chosenQueue(page)).toHaveText('All 57')
  }
  await clicked.click()
  await back(page).click()
  await expect(clicked).toBeFocused()

  // The order, the filters and the measure that is looked at on the page Strengths.
  await side(page).getByRole('button', { name: 'Strengths', exact: true }).click()
  const table = region(page, 'Your champions compared')
  await role(page, 'Mid').click()
  await table.getByRole('button', { name: 'Vision', exact: true }).click()
  const order = await table.locator('[aria-sort]').textContent()
  await table.getByRole('button', { name: 'Ahri' }).click()
  await expect(heading(page)).toHaveText('Ahri')
  await expect(chosen(page, 'Role')).toHaveText('Mid')
  await page.getByRole('main').getByRole('button', { name: 'Strengths', exact: true }).click()
  await expect(heading(page)).toHaveText('Strengths')
  await expect(role(page, 'Mid')).toHaveAttribute('aria-pressed', 'true')
  expect(order).toContain('Vision')
  await expect(table.locator('[aria-sort]')).toHaveText(order!)
  await expect(table.locator('thead .on')).toHaveText(order!)
  await expect(table.getByRole('button', { name: 'Ahri' })).toBeFocused()

  // Also after a look at the other area.
  await table.getByRole('button', { name: 'Ahri' }).click()
  await side(page).getByRole('button', { name: 'Team', exact: true }).click()
  await side(page).getByRole('button', { name: 'Solo', exact: true }).click()
  await expect(heading(page)).toHaveText('Ahri')
  await back(page).click()
  await expect(heading(page)).toHaveText('Strengths')
  await stop()
})

test('@spec STAT-016.S1 STAT-016.S2 STAT-016.S3 STAT-018.S3 STAT-018.S4 STAT-019.S2 the numbers of a champion, and what is said when they are missing', async () => {
  const { page, stop } = await withGames([
    ...many(6, { championId: AHRI, win: true, gold: 900 }),
    ...many(2, { championId: AHRI, win: false, minutes: 14 }),
    ...many(8, { championId: JINX, win: false, minutes: 14, queue: 440 }),
  ])
  const open = (name: string) => region(page, 'Champions').getByRole('button', { name }).click()
  await open('Ahri')
  const numbers = region(page, 'Key numbers')
  await expect(numbers).toContainText(/Win rate 75\.0%.*my average 37\.5% \+37\.5/)
  await expect(numbers).toContainText('from 6 of 8 games')
  const lane = region(page, 'After laning')
  await expect(lane).toContainText('from 6 of 8 games')
  await expect(lane.locator('tbody tr').first()).toContainText(/Ahead over \+300.*6.*6–0.*100%.*79–100%/)
  const length = region(page, 'Game length').locator('tbody tr')
  await expect(length.nth(0)).toContainText(/Under 25.*2.*0–2.*0%/)
  await expect(length.nth(1)).toContainText(/25 to 30.*0.*0–0.*–.*–/)
  await expect(length.nth(1).locator('.track > *')).toHaveCount(0)
  await expect(length.nth(2).locator('.track > *')).toHaveCount(2)
  await region(page, 'Game length').getByRole('button', { name: 'Likely range' }).focus()
  await expect(page.getByRole('tooltip')).toContainText('80% certainty')

  await filter(page, 'Queue').selectOption('Flex')
  await expect(page.getByRole('heading', { name: 'No game with Ahri here' })).toBeVisible()
  await expect(heading(page)).toHaveText('Ahri')
  await page.getByRole('button', { name: 'Show all games' }).click()
  await expect(numbers).toContainText('75.0%')

  await back(page).click()
  await open('Jinx')
  await expect(numbers.locator('.numbers > div').filter({ hasText: 'GD@15' })).toContainText('not known for these games')
  await expect(lane).toContainText('The gold at 15 minutes is not known for these games.')
  await expect(lane.getByRole('table')).toHaveCount(0)
  // With all games shown there is nothing more to offer.
  await filter(page, 'Role').selectOption('Mid')
  await expect(page.getByRole('button', { name: 'Show all games' })).toBeVisible()
  await stop()
})

test('@spec STAT-017.S1 STAT-017.S2 STAT-017.S3 STAT-017.S4 STAT-017.S7 STAT-017.S8 STAT-017.S9 the hardest and the best matchups', async () => {
  const against = (championId: number, wins: number, losses: number) => [
    ...many(wins, { championId: AHRI, role: 'MIDDLE', win: true, against: { MIDDLE: championId, JUNGLE: 64 } }),
    ...many(losses, { championId: AHRI, role: 'MIDDLE', win: false, against: { MIDDLE: championId, JUNGLE: 64 } }),
  ]
  const { page, stop } = await withGames([
    ...[against(157, 2, 5), against(238, 0, 1), against(517, 0, 3), against(112, 4, 0), against(99, 1, 0), against(134, 5, 1)].flat(),
    ...[against(266, 1, 1), against(122, 2, 1), against(59, 1, 2), against(20, 3, 2)].flat(),
    ...many(2, { championId: JINX, role: 'MIDDLE', win: true, against: { MIDDLE: 517, JUNGLE: 64 } }),
  ])
  await region(page, 'Champions').getByRole('button', { name: 'Ahri' }).click()
  await expect(region(page, 'Matchups')).toBeVisible()
  expect(await opponents(page, 'Hardest')).toEqual(['Yasuo', 'Sylas', 'Jarvan IV', 'Zed', 'Aatrox', 'Lux', 'Darius'])
  expect(await opponents(page, 'Best')).toEqual(['Syndra', 'Nunu & Willump', 'Viktor', 'Darius', 'Lux', 'Aatrox', 'Zed'])
  const rows = region(page, 'Hardest').locator('tbody tr')
  await expect(rows.first()).toContainText(/Yasuo.*7.*2–5.*28\.6%/)
  // Met fewer than 5 times is paler.
  const style = (row: number, cell: number) =>
    rows.nth(row).locator('td').nth(cell).evaluate((cell) => (({ color, fontWeight }) => `${color} ${fontWeight}`)(getComputedStyle(cell)))
  const [games, record] = [0, 1]
  expect(await style(1, record)).not.toBe(await style(0, record))
  expect(await style(3, record)).toBe(await style(1, record))
  // The number of games stands out in both.
  expect(await style(1, games)).toBe(await style(0, games))
  expect(await style(0, games)).not.toBe(await style(0, record))
  await page.getByRole('button', { name: 'Show all 10' }).click()
  expect((await opponents(page, 'Hardest')).slice(-3)).toEqual(['Viktor', 'Nunu & Willump', 'Syndra'])
  expect(await opponents(page, 'Best')).toHaveLength(10)
  await page.getByRole('button', { name: 'Show fewer' }).click()
  expect(await opponents(page, 'Best')).toHaveLength(7)

  const kind = page.getByLabel('Kind of opponent')
  await kind.selectOption('Duo')
  await expect(rows.first()).toContainText(/Yasuo.*Lee Sin.*7.*2–5/)
  await expect(rows.nth(1)).toContainText(/Sylas.*Lee Sin.*3.*0–3/)
  // The gold is that of the own lane, not against the two in this row.
  const gold = region(page, 'Hardest').getByRole('button', { name: 'Lane GD@15' })
  await gold.focus()
  await expect(page.getByRole('tooltip')).toContainText('your lane opponent')
  await expect(page.getByRole('tooltip')).toBeInViewport({ ratio: 1 })
  await kind.selectOption('Any enemy')
  await expect(region(page, 'Hardest').getByRole('columnheader', { name: 'Role' })).toBeVisible()
  await kind.selectOption('Enemy jungler')
  await expect(region(page, 'Hardest').locator('tbody tr')).toHaveCount(1)
  await expect(region(page, 'Hardest').locator('tbody tr')).toContainText(/Lee Sin.*35.*19–16/)
  await expect(page.getByRole('button', { name: /^Show all/ })).toHaveCount(0)

  // The games with another champion are on its own page only, and the choice stays.
  await page.getByRole('button', { name: 'Strengths', exact: true }).click()
  await expect(heading(page)).toHaveText('Strengths')
  await expect(region(page, 'Matchups')).toHaveCount(0)
  await page.getByRole('button', { name: 'Profile' }).click()
  await region(page, 'Champions').getByRole('button', { name: 'Jinx' }).click()
  await expect(kind.locator('option:checked')).toHaveText('Enemy jungler')
  await expect(region(page, 'Hardest').locator('tbody tr')).toContainText(/Lee Sin.*2.*2–0/)
  await back(page).click()
  await region(page, 'Champions').getByRole('button', { name: 'Ahri' }).click()
  await expect(kind.locator('option:checked')).toHaveText('Enemy jungler')
  await stop()
})

test('@spec STAT-015.S1 STAT-007.S5 a role chosen on the page Strengths does not empty a page opened from the overview', async () => {
  const { page, stop } = await withGames([...many(3, { championId: AHRI, role: 'MIDDLE' }), ...many(2, { championId: JINX, role: 'BOTTOM' })])
  await page.getByRole('button', { name: 'Strengths', exact: true }).click()
  await role(page, 'Mid').click()
  await page.getByRole('button', { name: 'Profile' }).click()
  await region(page, 'Champions').getByRole('button', { name: 'Jinx' }).click()
  await expect(page.getByRole('main').locator('header').first()).toContainText('2 games')
  await expect(chosen(page, 'Role')).toHaveText('All roles')
  // The choice is still there.
  await page.getByRole('navigation').getByRole('button', { name: 'Strengths', exact: true }).click()
  await expect(role(page, 'Mid')).toHaveAttribute('aria-pressed', 'true')
  await stop()
})

test('@spec STAT-036.S1 STAT-021.S1 STAT-021.S2 STAT-021.S3 the picture of the most played champion follows the queue', async () => {
  const { riot, folder, page, stop } = await withGames([
    ...many(6, { championId: AHRI, role: 'MIDDLE' }),
    ...many(4, { championId: JINX, role: 'BOTTOM', queue: 440, win: false }),
  ])
  await expect(rolesOf(page)).toHaveText([/^Mid6100\.0%/, /^Bot40\.0%/])
  await expect(artwork(page)).toHaveAttribute('src', `/artwork/${AHRI}`)
  await arrived(page)
  await queueTab(page, 'Flex').click()
  await expect(rolesOf(page)).toHaveText([/^Bot4/])
  await expect(artwork(page)).toHaveAttribute('src', `/artwork/${JINX}`)
  await arrived(page)
  await queueTab(page, 'All').click()
  await arrived(page)
  const large = () => riot.dragonRequests.filter((path) => path.includes('/splash/'))
  expect(large()).toHaveLength(2)

  // Without internet the stored picture is there, and one that is not stored leaves the numbers readable.
  await page.locator('.portrait').first().waitFor()
  const file = (id: number) => join(folder, 'pictures', `${id}-artwork.jpg`)
  riot.offline = true
  rmSync(file(JINX))
  await stop({ keepRiot: true })
  const again = await launch(folder, riot.url)
  await arrived(again.page)
  await queueTab(again.page, 'Flex').click()
  await expect(rolesOf(again.page)).toHaveCount(1)
  await expect(artwork(again.page)).toHaveCount(0)
  await expect(record(again.page)).toHaveText(wonLost(0, 4))
  expect(large()).toHaveLength(2)
  await again.stop()
  riot.close()
})
const rolesOf = (page: Page) => region(page, 'Roles').locator('tbody tr')
