import { expect, test, type Page } from '@playwright/test'
import type { GameOptions } from '../fakeRiot'
import { addAccount, firstKey, launch, newFolder, showStatistics, startFakeRiot, updated } from './helpers'
import { withGames } from './seed'
import { shoot, choosePeriod, periodButton } from './teamSeed'

const HOUR = 3_600_000
const DAY = 24 * HOUR

const many = (count: number, game: GameOptions) => Array<GameOptions>(count).fill(game)
const open = (page: Page, name: 'Profile' | 'Statistics') => page.getByRole('navigation').getByRole('button', { name, exact: true }).click()
const names = (page: Page) => page.locator('.breakdown tbody tr:not(.divider) > th').allTextContents()
/** The period is no list: its button says what is chosen. */
const chosen = (page: Page, label: string) =>
  label === 'Period' ? periodButton(page).filter({ visible: true }).textContent() : page.getByLabel(label, { exact: true }).locator('option:checked').textContent()

test('@spec STAT-007.S1 STAT-007.S4 STAT-007.S5 STAT-007.S6 the filters start with the season and stay while the app is open', async () => {
  const { page, stop } = await withGames([
    { patch: '15.20', startedAt: Date.now() - 400 * DAY },
    ...many(3, { queue: 440, role: 'TOP' }),
    ...many(5, { queue: 420, role: 'MIDDLE', championId: 103 }),
  ])
  const header = page.getByRole('main').locator('header').first()
  await expect(header).toContainText('8 games')
  expect([await chosen(page, 'Period'), await chosen(page, 'Queue')]).toEqual(['Season', 'All queues'])
  // The overview does not offer the role.
  await expect(page.getByLabel('Role', { exact: true })).toHaveCount(0)
  await choosePeriod(page, 'all')
  await expect(header).toContainText('9 games')
  await page.getByLabel('Queue', { exact: true }).selectOption('Solo')
  await expect(header).toContainText('6 games')

  await showStatistics(page)
  await open(page, 'Statistics')
  await expect(header).toContainText('6 games')
  expect([await chosen(page, 'Period'), await chosen(page, 'Queue'), await chosen(page, 'Role')]).toEqual(['All games', 'Solo', 'All roles'])
  await page.getByLabel('Role').selectOption('Mid')
  await expect(page.locator('.breakdown')).toContainText('Ahri')
  await page.getByLabel('Role').selectOption('Support')
  await expect(page.getByRole('heading', { name: 'No game matches the filters' })).toBeVisible()

  // The role does not count here, because the page does not show it.
  await open(page, 'Profile')
  await expect(header).toContainText('6 games')
  await open(page, 'Statistics')
  expect(await chosen(page, 'Role')).toBe('Support')
  await page.getByRole('button', { name: 'Show all games' }).click()
  await expect(header).toContainText('9 games')
  expect([await chosen(page, 'Period'), await chosen(page, 'Queue'), await chosen(page, 'Role')]).toEqual(['All games', 'All queues', 'All roles'])
  await stop()
})

test('@spec STAT-011.S1 STAT-011.S3 STAT-011.S4 the most played champions can be expanded to all', async () => {
  // Nine champions; only seven of them in flex.
  const played = [222, 103, 412, 122, 266, 64, 20, 59, 7]
  const { page, stop } = await withGames(played.flatMap((championId, i) => many(10 - i, { championId, queue: i < 7 ? 440 : 420 })))
  const most = page.getByRole('region', { name: 'Most played' })
  const games = () => most.locator('tbody td:nth-child(2)').allTextContents()
  await expect(most.locator('tbody tr')).toHaveCount(7)
  expect(await games()).toEqual(['10', '9', '8', '7', '6', '5', '4'])
  await most.getByRole('button', { name: 'Show all 9' }).click()
  await expect(most.locator('tbody tr')).toHaveCount(9)
  expect(await games()).toEqual(['10', '9', '8', '7', '6', '5', '4', '3', '2'])
  await most.getByRole('button', { name: 'Show fewer' }).click()
  await expect(most.locator('tbody tr')).toHaveCount(7)

  await most.getByRole('button', { name: 'Show all 9' }).click()
  await page.getByLabel('Queue', { exact: true }).selectOption('Flex')
  await expect(most.locator('tbody tr')).toHaveCount(7)
  await expect(most.getByRole('button', { name: /^Show/ })).toHaveCount(0)
  await page.getByLabel('Queue', { exact: true }).selectOption('All queues')
  // Until the answer is there, the last row is still the one of flex.
  await expect(most.locator('tbody tr')).toHaveCount(9)
  await most.locator('button.champion').last().click()
  await expect(page.getByRole('main').locator('header').first()).toContainText('2 games')
  await stop()
})

test('@spec STAT-027.S1 STAT-027.S2 STAT-027.S3 STAT-027.S4 STAT-027.S5 the best champions stand in a row of their own, few games count little', async () => {
  const won = (championId: number, wins: number, games: number, queue = 420) => Array.from({ length: games }, (_, i) => ({ championId, queue, win: i < wins, minutes: 14 }))
  const { app, page, stop } = await withGames([...won(103, 24, 40), ...won(222, 8, 12, 440), ...won(122, 5, 5), ...won(64, 8, 35)])
  const best = page.getByRole('region', { name: 'Best champions' })
  await expect(best.getByRole('listitem')).toHaveText(['Ahri60.0% 40 games', 'Jinx66.7% 12 games'])
  await expect(best.getByRole('heading')).toHaveAttribute('title', /^By win rate\. Few games count little/)
  // Below the tables, not beside the most played ones.
  const [table, row, last] = await Promise.all(['Most played', 'Best champions', 'Recent games'].map((name) => page.getByRole('region', { name }).boundingBox()))
  expect(row!.y).toBeGreaterThanOrEqual(table!.y + table!.height)
  expect(last!.y).toBeGreaterThanOrEqual(row!.y + row!.height)
  await shoot(app, page, 'best-champions')

  // Nothing is above the average of a single champion.
  await page.getByLabel('Queue', { exact: true }).selectOption('Flex')
  await expect(best).toHaveCount(0)
  await page.getByLabel('Queue', { exact: true }).selectOption('All queues')
  await best.getByRole('button', { name: 'Ahri' }).click()
  await expect(page.getByRole('main').locator('header').first()).toContainText('40 games')
  await stop()
})

test('@spec STAT-009.S2 STAT-009.S3 STAT-003.S4 STAT-004.S3 too few games and unknown gold are said', async () => {
  const { page, stop } = await withGames([...many(20, { minutes: 14 }), ...many(2, { gold: 340 })])
  const gold = page.locator('.numbers > div').filter({ hasText: 'GD@15' })
  await expect(gold).toContainText('+340')
  await expect(gold).toContainText('from 2 of 22 games')
  await expect(gold).toContainText('too few games to compare')
  await gold.getByRole('button').hover()
  await expect(page.getByRole('tooltip')).toContainText('Average gold difference to your lane opponent')
  // Short games have no value, and it is not shown as 0.
  await expect(page.locator('.recent tbody tr').nth(0)).toContainText('+340')
  expect(await page.locator('.recent tbody tr').nth(5).locator('td').nth(7).textContent()).toBe('–')
  await stop()
})

test('@spec STAT-011.S1 STAT-011.S2 STAT-012.S1 STAT-012.S4 STAT-013.S1 STAT-013.S2 STAT-013.S4 STAT-014.S1 STAT-014.S2 the breakdown is grouped and sorted', async () => {
  const { page, stop } = await withGames(
    [
      // Jinx: 12 games, 6 won. Ahri: 11, all won. Thresh: 10, none won. Darius, Aatrox: fewer than 10.
      ...many(6, { championId: 222, win: true, role: 'BOTTOM' }),
      ...many(6, { championId: 222, win: false, role: 'BOTTOM' }),
      ...many(11, { championId: 103, win: true, role: 'MIDDLE' }),
      ...many(10, { championId: 412, win: false, role: 'UTILITY', queue: 440 }),
      ...many(4, { championId: 122, win: true, role: 'TOP' }),
      ...many(2, { championId: 266, win: true, role: '' }),
    ],
    ['Birke', 'Smurf'],
  )
  await showStatistics(page)
  await open(page, 'Statistics')
  await page.getByLabel('Group by').selectOption('Queue')
  expect(await names(page)).toEqual(['Solo', 'Flex'])
  await open(page, 'Profile')
  const most = page.getByRole('region', { name: 'Most played' })
  await expect(most.locator('tbody tr')).toHaveCount(5)
  await expect(most.locator('tbody tr').first()).toContainText(/Jinx.*12.*50\.0%/)
  await most.getByRole('button', { name: 'Open statistics' }).click()

  const table = page.locator('.breakdown')
  await expect(page.getByRole('heading', { name: 'Statistics' })).toBeVisible()
  /** The only column marked as sorted. */
  const sorted = async (name: string, direction: string) => {
    await expect(table.locator('[aria-sort]')).toHaveCount(1)
    await expect(table.locator('[aria-sort]')).toContainText(name)
    await expect(table.locator('[aria-sort]')).toHaveAttribute('aria-sort', direction)
  }
  await sorted('Games', 'descending')
  // The ones with few games come last under their own heading, whatever the order is.
  expect(await names(page)).toEqual(['Jinx', 'Ahri', 'Thresh', 'Darius', 'Aatrox'])
  await expect(table.locator('.divider')).toHaveText('Fewer than 10 games, 2 rows')
  const sort = (name: string) => table.getByRole('button', { name, exact: true })
  await sort('Win rate').click()
  await sorted('Win rate', 'descending')
  expect(await names(page)).toEqual(['Ahri', 'Jinx', 'Thresh', 'Darius', 'Aatrox'])
  await sort('Win rate').click()
  expect(await names(page)).toEqual(['Thresh', 'Jinx', 'Ahri', 'Darius', 'Aatrox'])
  await sorted('Win rate', 'ascending')
  const arrow = () => table.locator('[aria-sort] button').evaluate((button) => getComputedStyle(button, '::after').content)
  expect(await arrow()).toContain('▲')
  // By keyboard alone, column by column.
  await page.getByLabel('Group by').focus()
  for (const column of ['Champion', 'Games', 'Wins', 'Losses', 'Win rate', 'KDA', 'CS/min', 'GD@15', 'Vision/min', 'Last 10']) {
    await page.keyboard.press('Tab')
    await expect(sort(column)).toBeFocused()
    await page.keyboard.press('Enter')
    await sorted(column, column === 'Champion' ? 'ascending' : 'descending')
    expect(await arrow()).toContain(column === 'Champion' ? '▲' : '▼')
  }
  await sort('Champion').click()
  await sorted('Champion', 'ascending')
  expect(await names(page)).toEqual(['Ahri', 'Jinx', 'Thresh', 'Aatrox', 'Darius'])

  await page.getByLabel('Group by').selectOption('Role')
  await expect(table).toContainText('No role')
  expect((await names(page)).sort()).toEqual(['Bot', 'Mid', 'No role', 'Support', 'Top'])
  await page.getByLabel('Group by').selectOption('Account')
  await expect(table).toContainText('Smurf')
  expect(await names(page)).toEqual(['Birke', 'Smurf'])
  await expect(table.locator('.divider')).toHaveCount(0)
  await open(page, 'Profile')
  await open(page, 'Statistics')
  expect(await chosen(page, 'Group by')).toBe('Account')
  await expect(table.getByRole('img').first()).toHaveAttribute('aria-label', /^Won \d+ of the last 10$/)
  await stop()
})

test('@spec STAT-023.S1 STAT-023.S2 STAT-023.S3 STAT-023.S4 STAT-023.S5 the opponents of one own champion', async () => {
  const against = (championId: number, enemy: number, wins: number, losses: number, game: GameOptions = {}): GameOptions[] =>
    Array.from({ length: wins + losses }, (_, i) => ({ championId, role: 'MIDDLE', against: { MIDDLE: enemy }, win: i < wins, ...game }))
  const [AHRI, JINX, SYNDRA, ZED, LUX] = [103, 222, 134, 238, 99]
  const { page, stop } = await withGames([
    ...against(AHRI, ZED, 4, 1),
    ...against(AHRI, LUX, 2, 0),
    ...against(JINX, ZED, 0, 3),
    ...against(SYNDRA, LUX, 1, 0, { queue: 440 }),
  ])
  await showStatistics(page)
  await open(page, 'Statistics')
  const own = page.getByLabel('Champion', { exact: true })
  const header = page.getByRole('main').locator('header').first()
  const zed = page.locator('.breakdown tbody tr').filter({ hasText: 'Zed' })
  const met = page.getByRole('region', { name: 'Matchups' }).locator('tbody tr').filter({ hasText: 'Zed' }).first()
  await expect(own.locator('option')).toHaveText(['All champions', 'Ahri (7)', 'Jinx (3)', 'Syndra (1)'])
  await page.getByLabel('Group by').selectOption('Opponent')
  await expect(zed).toContainText(/8.*50\.0%/)

  await own.selectOption('Ahri (7)')
  await expect(header).toContainText('7 games')
  await expect(zed).toContainText(/5.*80\.0%/)
  await expect(met).toContainText('4–1')

  // It stays while the app is open, and only this page counts it.
  await open(page, 'Profile')
  await expect(header).toContainText('11 games')
  await open(page, 'Statistics')
  await expect(header).toContainText('7 games')
  expect(await chosen(page, 'Champion')).toBe('Ahri (7)')
  await open(page, 'Profile')
  await page.getByRole('region', { name: 'Most played' }).getByRole('button', { name: 'Open statistics' }).click()
  await expect(header).toContainText('11 games')
  expect(await chosen(page, 'Champion')).toBe('All champions')

  await page.getByLabel('Queue', { exact: true }).selectOption('Solo')
  await expect(own.locator('option')).toHaveText(['All champions', 'Ahri (7)', 'Jinx (3)'])
  await own.selectOption('Jinx (3)')
  await expect(header).toContainText('3 games')
  await page.getByLabel('Queue', { exact: true }).selectOption('Flex')
  await expect(page.getByRole('heading', { name: 'No game matches the filters' })).toBeVisible()
  expect(await chosen(page, 'Champion')).toBe('Jinx (0)')
  await page.getByRole('button', { name: 'Show all games' }).click()
  await expect(header).toContainText('11 games')
  expect(await chosen(page, 'Champion')).toBe('All champions')
  await stop()
})

test('@spec ACC-014.S5 the gold is loaded in the background and its progress is shown', async () => {
  const riot = await startFakeRiot()
  const player = riot.player('Birke')
  // Riot allows 20 requests per second and 100 in two minutes, so after 60 games part of the gold has to wait.
  for (let i = 60; i > 0; i--) riot.play([player], { startedAt: Date.now() - i * HOUR, gold: 250 })
  const { page, stop } = await launch(newFolder(), riot.url)
  await firstKey(page)
  await addAccount(page, 'Birke#EUW')
  await updated(page)
  const status = page.getByRole('contentinfo')
  await expect(status).toContainText(/Gold at 15 min: \d+ of 60 loaded, (about|less than) \d+ min left/)
  await expect(page.getByRole('main')).toContainText('60 games')
  await expect(page.locator('.recent tbody tr').first()).toContainText('+250')
  // The button works meanwhile, and a new match comes first.
  riot.play([player], { startedAt: Date.now() - 1_000, championId: 222 })
  await status.getByRole('button', { name: 'Update' }).click()
  await expect(page.locator('.recent tbody tr').first()).toContainText('Jinx', { timeout: 20_000 })
  await expect(page.getByRole('main')).toContainText('61 games')
  await stop()
  riot.close()
})

test('@spec SET-021.S1 SET-021.S2 SET-021.S3 the page Statistics is hidden until it is switched on in the settings', async () => {
  const { app, page, folder, riot, stop } = await withGames(many(3, { championId: 103, role: 'MIDDLE' }))
  const side = (page: Page) => page.getByRole('navigation')
  const entry = (page: Page) => side(page).getByRole('button', { name: 'Statistics', exact: true })
  const settings = (page: Page) => page.getByRole('contentinfo').getByRole('button', { name: 'Settings' }).click()
  const tick = (page: Page) => page.getByRole('checkbox', { name: 'Show the page Statistics' })
  const link = page.getByRole('button', { name: 'Open statistics' })
  await expect(page.getByRole('region', { name: 'Most played' })).toContainText('Ahri')
  await expect(entry(page)).toHaveCount(0)
  await expect(link).toHaveCount(0)

  await settings(page)
  await expect(tick(page)).not.toBeChecked()
  await tick(page).focus()
  await page.keyboard.press('Space')
  await expect(tick(page)).toBeChecked()
  await expect(entry(page)).toBeVisible()
  await shoot(app, page, 'settings-pages')
  await open(page, 'Profile')
  await link.click()
  await expect(page.getByRole('heading', { level: 1, name: 'Statistics' })).toBeVisible()

  // A champion that was opened there goes with it.
  await page.locator('.breakdown').getByRole('button', { name: 'Ahri' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Ahri' })).toBeVisible()
  await settings(page)
  await tick(page).click()
  await expect(entry(page)).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible()
  await side(page).getByRole('button', { name: 'Team', exact: true }).click()
  await side(page).getByRole('button', { name: 'Solo', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Profile' })).toBeVisible()

  await settings(page)
  await tick(page).click()
  await expect(entry(page)).toBeVisible()
  await stop({ keepRiot: true })
  const again = await launch(folder, riot.url)
  await expect(entry(again.page)).toBeVisible()
  await again.stop()
  riot.close()
})
