import { expect, test, type Page } from '@playwright/test'
import type { GameOptions } from '../fakeRiot'
import { addAccount, connect, firstKey, launch, newFolder, startFakeRiot, updated } from './helpers'
import { seed } from './seed'

const HOUR = 3_600_000
const DAY = 24 * HOUR

/** Starts the app with these games already loaded. The newest one is the last. */
async function withGames(games: GameOptions[], names = ['Bregy']) {
  const riot = await startFakeRiot()
  const folder = newFolder()
  const players = names.map((name) => riot.player(name))
  const ids = games.map((game, i) =>
    riot.play([players[i % players.length]!], { startedAt: Date.now() - (games.length - i) * HOUR, ...game }),
  )
  const first = await launch(folder, riot.url)
  await connect(first.page)
  await first.stop()
  await seed(folder, riot, players, ids)
  const running = await launch(folder, riot.url)
  await updated(running.page)
  const stop = async () => {
    await running.stop()
    riot.close()
  }
  return { riot, folder, players, page: running.page, stop }
}
const many = (count: number, game: GameOptions) => Array<GameOptions>(count).fill(game)
const open = (page: Page, name: 'Overview' | 'Statistics') => page.getByRole('button', { name, exact: true }).click()
const names = (page: Page) => page.locator('.breakdown tbody tr:not(.divider) > th').allTextContents()
const chosen = (page: Page, label: string) => page.getByLabel(label, { exact: true }).locator('option:checked').textContent()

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
  await expect(page.getByLabel('Role')).toHaveCount(0)
  await page.getByLabel('Period').selectOption('All games')
  await expect(header).toContainText('9 games')
  await page.getByLabel('Queue').selectOption('Solo')
  await expect(header).toContainText('6 games')

  await open(page, 'Statistics')
  await expect(header).toContainText('6 games')
  expect([await chosen(page, 'Period'), await chosen(page, 'Queue'), await chosen(page, 'Role')]).toEqual(['All games', 'Solo', 'All roles'])
  await page.getByLabel('Role').selectOption('Mid')
  await expect(page.locator('.breakdown')).toContainText('Ahri')
  await page.getByLabel('Role').selectOption('Support')
  await expect(page.getByRole('heading', { name: 'No game matches the filters' })).toBeVisible()

  // The role does not count here, because the page does not show it.
  await open(page, 'Overview')
  await expect(header).toContainText('6 games')
  await open(page, 'Statistics')
  expect(await chosen(page, 'Role')).toBe('Support')
  await page.getByRole('button', { name: 'Show all games' }).click()
  await expect(header).toContainText('9 games')
  expect([await chosen(page, 'Period'), await chosen(page, 'Queue'), await chosen(page, 'Role')]).toEqual(['All games', 'All queues', 'All roles'])
  await stop()
})

test('@spec STAT-010.S1 STAT-010.S2 STAT-010.S4 STAT-010.S5 the trend can be read by pointer and by keyboard', async () => {
  // 40 lost, then 20 won: 0% at first, 100% in the end.
  const { page, stop } = await withGames([...many(40, { win: false, gold: -300 }), ...many(20, { win: true, gold: 500, minutes: 30 })])
  const chart = page.getByRole('slider', { name: 'Win rate over time' })
  await expect(chart).toHaveAttribute('aria-valuemax', '41')
  await expect(chart).toContainText('now 100.0%')
  await expect(chart).toContainText('avg 33.3%')
  await expect(page.getByLabel('Key number', { exact: true })).toHaveCount(0)

  await open(page, 'Statistics')
  const { width, height } = (await chart.boundingBox())!
  await chart.hover({ position: { x: 60, y: height / 2 } })
  await expect(page.locator('.read')).toContainText(/^0\.0% \d/)
  await chart.hover({ position: { x: width - 100, y: height / 2 } })
  await expect(page.locator('.read')).toContainText(/^100\.0% \d/)
  await page.mouse.move(5, 5)
  await expect(page.locator('.read')).toHaveCount(0)

  await page.getByLabel('Key number', { exact: true }).focus()
  await page.keyboard.press('Tab')
  await expect(chart).toBeFocused()
  await expect(page.locator('.read')).toContainText(/^100\.0%/)
  await page.keyboard.press('ArrowLeft')
  await expect(page.locator('.read')).toContainText(/^95\.0%/)
  await expect(chart).toHaveAttribute('aria-valuetext', /^95\.0% on \d/)
  await page.keyboard.press('Home')
  await expect(page.locator('.read')).toContainText(/^0\.0%/)
  await page.keyboard.press('ArrowLeft')
  await expect(chart).toHaveAttribute('aria-valuenow', '1')
  await page.keyboard.press('ArrowUp')
  await expect(chart).toHaveAttribute('aria-valuenow', '2')
  await page.keyboard.press('ArrowDown')
  await expect(chart).toHaveAttribute('aria-valuenow', '1')
  await expect(chart).toHaveAttribute('aria-description', 'avg 33.3%')
  await page.keyboard.press('End')
  await expect(chart).toHaveAttribute('aria-valuenow', '41')

  await page.getByLabel('Key number', { exact: true }).selectOption('GD@15')
  await expect(page.getByRole('slider', { name: 'GD@15 over time' })).toContainText('now +500')
  await open(page, 'Overview')
  await open(page, 'Statistics')
  expect(await chosen(page, 'Key number')).toBe('GD@15')
  await stop()
})

test('@spec STAT-010.S5 STAT-009.S2 STAT-009.S3 STAT-003.S4 too few games and unknown gold are said, not drawn', async () => {
  const { page, stop } = await withGames([...many(20, { minutes: 14 }), ...many(2, { gold: 340 })])
  const gold = page.locator('.numbers > div').filter({ hasText: 'GD@15' })
  await expect(gold).toContainText('+340')
  await expect(gold).toContainText('from 2 of 22 games')
  await expect(gold).toContainText('too few games to compare')
  await gold.getByRole('button').hover()
  await expect(page.getByRole('tooltip')).toContainText('minus that of your lane opponent')
  // Short games have no value, and it is not shown as 0.
  await expect(page.locator('.recent tbody tr').nth(0)).toContainText('+340')
  expect(await page.locator('.recent tbody tr').nth(5).locator('td').nth(7).textContent()).toBe('–')

  await open(page, 'Statistics')
  await expect(page.getByRole('slider')).toBeVisible()
  await page.getByLabel('Key number', { exact: true }).selectOption('GD@15')
  await expect(page.getByRole('region', { name: 'Trend' })).toContainText('A trend needs 21 games with this value. There are 2.')
  await expect(page.getByRole('slider')).toHaveCount(0)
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
    ['Bregy', 'Smurf'],
  )
  await open(page, 'Statistics')
  await page.getByLabel('Group by').selectOption('Queue')
  expect(await names(page)).toEqual(['Solo', 'Flex'])
  await open(page, 'Overview')
  const most = page.getByRole('region', { name: 'Most played' })
  await expect(most.locator('tbody tr')).toHaveCount(5)
  await expect(most.locator('tbody tr').first()).toContainText(/Jinx.*12.*50\.0%/)
  await most.getByRole('button', { name: 'All champions' }).click()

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
  expect(await names(page)).toEqual(['Bregy', 'Smurf'])
  await expect(table.locator('.divider')).toHaveCount(0)
  await open(page, 'Overview')
  await open(page, 'Statistics')
  expect(await chosen(page, 'Group by')).toBe('Account')
  await expect(table.getByRole('img').first()).toHaveAttribute('aria-label', /^Won \d+ of the last 10$/)
  await stop()
})

test('@spec ACC-014.S5 the gold is loaded in the background and its progress is shown', async () => {
  const riot = await startFakeRiot()
  const player = riot.player('Bregy')
  // Riot allows 20 requests per second and 100 in two minutes, so after 60 games part of the gold has to wait.
  for (let i = 60; i > 0; i--) riot.play([player], { startedAt: Date.now() - i * HOUR, gold: 250 })
  const { page, stop } = await launch(newFolder(), riot.url)
  await firstKey(page)
  await addAccount(page, 'Bregy#EUW')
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
