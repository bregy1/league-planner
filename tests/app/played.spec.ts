import { expect, test } from '@playwright/test'
import type { GameOptions } from '../fakeRiot'
import { withGames } from './seed'
import { cutOff, say, shoot, showGerman, TEXTS } from './teamSeed'

const DAY = 24 * 3_600_000

/** Games of the last weeks, the oldest first: some weeks busy, one without a game. */
const GAMES: GameOptions[] = [70, 69, 69, 62, 61, 48, 41, 41, 40, 34, 27, 20, 20, 19, 13, 6, 5, 5, 4, 3, 2, 1, 1, 0].map((daysAgo, i) => ({
  startedAt: Date.now() - daysAgo * DAY - (30 - i) * 60_000,
  queue: i % 4 === 0 ? 440 : 420,
  win: i % 3 !== 0,
  championId: 103,
}))

test('@spec STAT-028.S1 STAT-028.S2 STAT-029.S1 STAT-029.S2 STAT-029.S3 STAT-029.S4 STAT-029.S5 STAT-029.S6 the level and the games played on the own profile', async () => {
  test.setTimeout(90_000)
  const { app, page, stop } = await withGames(GAMES)
  const main = page.getByRole('main')
  const box = page.getByRole('region', { name: say('played.title') })
  const inBox = (name: string) => box.getByRole('button', { name, exact: true })
  const line = box.getByRole('status')
  const fact = (name: string) => box.locator('.facts > div').filter({ has: page.locator('dt', { hasText: name }) }).locator('dd').first()

  await expect(main.locator('.profileName')).toContainText('Birke')
  await expect(main.locator('.profileName .level')).toHaveText(say('profile.level', { level: 400 }))
  await expect(page.locator('.who .level')).toHaveText(say('profile.level', { level: 400 }))

  await expect(fact(say('played.games'))).toHaveText('24')
  await expect(fact(say('played.winRate'))).toHaveText('67%')
  await expect(box.locator('.col')).not.toHaveCount(0)
  // By keyboard: the newest week first, then one back and to the first.
  const chart = box.getByRole('img')
  const newest = await line.textContent()
  await chart.focus()
  await chart.press('ArrowLeft')
  await expect(line).not.toHaveText(newest!)
  await chart.press('Home')
  await expect(line).toContainText('games, ')
  await chart.press('End')
  await expect(line).toHaveText(newest!)
  await box.locator('.col').first().hover()
  await expect(line).not.toHaveText(newest!)

  // The box follows its own switch, and then the filter of the page.
  await inBox('Flex').click()
  await expect(fact(say('played.games'))).toHaveText('6')
  await expect(main.locator('header').first()).toContainText('24 games')
  await page.getByLabel('Queue', { exact: true }).selectOption('Solo')
  await expect(inBox('Solo')).toHaveAttribute('aria-pressed', 'true')
  await expect(fact(say('played.games'))).toHaveText('18')
  await page.getByLabel('Queue', { exact: true }).selectOption('All queues')
  await expect(inBox(say('played.all'))).toHaveAttribute('aria-pressed', 'true')

  expect(await cutOff(page)).toEqual([])
  await shoot(app, page, 'played')
  await inBox(say('played.table')).click()
  const rows = box.getByRole('region', { name: say('played.per.week') }).locator('tbody tr')
  await expect(rows.first()).toBeVisible()
  const games = await rows.locator('td:nth-child(2)').allTextContents()
  expect(games.reduce((sum, each) => sum + Number(each), 0)).toBe(24)
  expect(games).toContain('0')
  expect(await cutOff(page)).toEqual([])
  await shoot(app, page, 'played-table')
  await inBox(say('played.table')).click()

  await showGerman(app, page)
  const german = page.getByRole('region', { name: TEXTS.de['played.title']! })
  await expect(german).toBeVisible()
  expect(await cutOff(page)).toEqual([])
  await shoot(app, page, 'played-de')
  await stop()
})

test('@spec STAT-029.S6 STAT-028.S1 a period without a game is said in the box, and several accounts share one name', async () => {
  const { page, stop } = await withGames([{ startedAt: Date.now() - 45 * DAY }, { startedAt: Date.now() - 44 * DAY }], ['Birke', 'Rowan'])
  const box = page.getByRole('region', { name: say('played.title') })
  await expect(page.getByRole('main').locator('.profileName')).toContainText(say('profile.with', { names: 'Rowan' }))
  await page.getByLabel('Period').selectOption('30 days')
  await expect(box).toContainText(say('played.none'))
  await stop()
})
