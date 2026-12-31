// One season or several together as the period of a page (STAT-032).
import { expect, test, type Page } from '@playwright/test'
import type { GameOptions } from '../fakeRiot'
import { showStatistics } from './helpers'
import { withGames } from './seed'
import { cardOf, choosePeriod, cutOff, openTeamPage, periodButton, playersOf, say, seedTeams, shoot, showGerman, teamRow, TEXTS, withSeed } from './teamSeed'

const DAY = 24 * 3_600_000
const many = (count: number, game: GameOptions) => Array<GameOptions>(count).fill(game)
const ago = (days: number) => Date.now() - days * DAY
const header = (page: Page) => page.getByRole('main').locator('header').filter({ visible: true }).first()
const panel = (page: Page) => page.locator('.period:popover-open')
const season = (page: Page, year: number) => panel(page).getByRole('checkbox', { name: new RegExp(`^${year}`) })
const offer = (page: Page) => page.locator('.seasonOffer').filter({ visible: true })
const open = (page: Page) => periodButton(page).filter({ visible: true }).click()

test('@spec STAT-032.S1 STAT-032.S2 STAT-032.S3 STAT-032.S4 ticking seasons, with the keyboard as well', async () => {
  test.setTimeout(90_000)
  const { app, page, stop } = await withGames([
    ...many(3, { patch: '14.20', startedAt: ago(800) }),
    ...many(22, { patch: '16.20', startedAt: ago(40) }),
  ])
  await expect(header(page)).toContainText('22 games')
  await expect(periodButton(page)).toHaveText(say('filter.period.season'))
  await expect(offer(page)).toHaveCount(0)

  await open(page)
  await expect(panel(page).locator('label')).toHaveText(['30 days', '60 days', 'Season', 'All games', /^2026\s*22 games$/, /^2024\s*3 games$/])
  await expect(panel(page).getByRole('radio', { name: say('filter.period.season') })).toBeChecked()
  // "Season" is the current one, ticked.
  await expect(season(page, 2026)).toBeChecked()
  await season(page, 2024).check()
  await expect(periodButton(page)).toHaveText('2026 + 2024')
  await expect(header(page)).toContainText('25 games')
  await expect(panel(page).getByRole('radio', { checked: true })).toHaveCount(0)
  await shoot(app, page, 'panel')
  expect(await cutOff(page)).toEqual([])

  // Shooting can close the panel, which a click outside does as well.
  await page.keyboard.press('Escape')
  await open(page)
  await season(page, 2026).uncheck()
  await expect(header(page)).toContainText('3 games')
  await season(page, 2024).uncheck()
  await expect(periodButton(page)).toHaveText(say('filter.period.season'))
  await expect(season(page, 2026)).toBeChecked()
  await page.keyboard.press('Escape')

  // A single choice ticks no season, and ticking one replaces it.
  await choosePeriod(page, 'all')
  await open(page)
  await expect(panel(page).getByRole('checkbox', { checked: true })).toHaveCount(0)
  await season(page, 2024).check()
  await expect(periodButton(page)).toHaveText('2024')
  await page.keyboard.press('Escape')
  await expect(panel(page)).toHaveCount(0)
  await expect(periodButton(page)).toBeFocused()

  // With the keyboard: the panel begins at what is chosen, the arrows only move, the space bar takes.
  await page.keyboard.press('Enter')
  await expect(season(page, 2024)).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(panel(page).getByRole('radio', { name: say('filter.period.days30') })).toBeFocused()
  await expect(periodButton(page)).toHaveText('2024')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  await expect(season(page, 2026)).toBeFocused()
  await page.keyboard.press('Space')
  await expect(periodButton(page)).toHaveText('2026 + 2024')
  await page.keyboard.press('Escape')
  await expect(periodButton(page)).toBeFocused()

  // The ticked seasons count on the other pages too.
  await showStatistics(page)
  await page.getByRole('navigation').getByRole('button', { name: say('nav.statistics'), exact: true }).click()
  await expect(periodButton(page).filter({ visible: true })).toHaveText('2026 + 2024')
  await expect(header(page)).toContainText('25 games')
  await showGerman(app, page)
  await page.getByRole('main').getByRole('button', { name: /^Zeitraum: / }).click()
  await panel(page).getByRole('radio', { name: TEXTS.de['filter.period.season'] }).waitFor()
  await shoot(app, page, 'panel-de')
  expect(await cutOff(page)).toEqual([])
  await stop()
})

test('@spec STAT-032.S6 a short current season offers the one before', async () => {
  test.setTimeout(90_000)
  const { app, page, stop } = await withGames([
    ...many(30, { patch: '15.20', startedAt: ago(400) }),
    ...many(8, { patch: '16.1', startedAt: ago(3) }),
  ])
  const line = say('filter.period.offer', { year: 2026, games: say('stat.games', { n: 8 }), before: 2025 })
  await expect(offer(page)).toContainText(line)
  await shoot(app, page, 'offer')
  expect(await cutOff(page)).toEqual([])

  // Closed, it stays away on every page.
  await offer(page).getByRole('button', { name: say('filter.period.offer.close') }).click()
  await expect(offer(page)).toHaveCount(0)
  await showStatistics(page)
  await page.getByRole('navigation').getByRole('button', { name: say('nav.statistics'), exact: true }).click()
  await expect(header(page)).toContainText('8 games')
  await expect(offer(page)).toHaveCount(0)
  // The page is built again, so nothing is closed any more.
  await showGerman(app, page)
  await expect(offer(page)).toContainText('Saison 2026: 8 Spiele. 2025 dazunehmen?')
  await shoot(app, page, 'offer-de')
  expect(await cutOff(page)).toEqual([])
  await stop()
})

test('@spec STAT-032.S6 STAT-032.S7 one click takes both, also on a profile, which offers its own seasons', async () => {
  test.setTimeout(90_000)
  const { app, page, stop } = await withSeed((folder, riot) =>
    seedTeams(folder, riot, [
      { kind: 'enemy', name: 'Alpenfalken', players: [{ name: 'Pfeffer', role: 'BOTTOM', games: [{ champion: 222, games: 6, wins: 3 }, { champion: 99, games: 12, wins: 6, daysAgo: 400, patch: '15.20' }] }] },
    ]),
  )
  await openTeamPage(page, 'Teams')
  await teamRow(page, 'Alpenfalken').click()
  await cardOf(playersOf(page, 'Alpenfalken'), 'Pfeffer').getByRole('button', { name: 'Pfeffer', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Pfeffer', exact: true })).toBeVisible()
  await open(page)
  await expect(panel(page).locator('label:has([type="checkbox"])')).toHaveText([/^2026\s*6 games$/, /^2025\s*12 games$/])
  await page.keyboard.press('Escape')
  await shoot(app, page, 'profile-offer')
  await offer(page).getByRole('button', { name: say('filter.period.offer.take') }).click()
  await expect(periodButton(page).filter({ visible: true })).toHaveText('2026 + 2025')
  await expect(header(page)).toContainText('18 games')
  await expect(offer(page)).toHaveCount(0)
  await shoot(app, page, 'profile-both')
  expect(await cutOff(page)).toEqual([])
  await stop()
})
