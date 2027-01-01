// The LP of each game in the list of games of a profile. spec: STAT-045, STAT-005, STAT-022
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { addAccount, connect, launch, newFolder, startFakeRiot, updated } from './helpers'
import { champions, cutOff, resize, say, shoot, showGerman } from './teamSeed'

const MINUTE = 60_000
const AHRI = 103
const rank = (leaguePoints: number, games: number) => ({ tier: 'DIAMOND', rank: 'II', leaguePoints, wins: games, losses: 0 })
const list = (page: Page) => page.getByRole('region', { name: say('stat.recent'), exact: true }).filter({ visible: true })
const column = (page: Page) => list(page).locator('tbody [data-column="lp"]')
const heading = (page: Page, text: string) => list(page).getByRole('columnheader', { name: text, exact: true })

async function fits(app: ElectronApplication, page: Page, name: string) {
  for (const [width, height] of [[960, 600], [1366, 768]] as const) {
    await resize(app, width, height)
    await page.waitForTimeout(150)
    // A long champion name in a table is shortened on purpose.
    expect.soft((await cutOff(page)).filter((each) => each !== 'cut: Nunu & Willump'), `${name} at ${width}`).toEqual([])
  }
  await shoot(app, page, name)
}

test('@spec STAT-045.S1 STAT-045.S3 STAT-045.S4 STAT-045.S8 STAT-045.S9 STAT-005.S4 STAT-022 each game says what it brought, games without a look between share their sum, and the rest say why not', async () => {
  const riot = await startFakeRiot()
  const { app, page } = await launch(newFolder(), riot.url)
  const birke = riot.player('Birke', 'EUW', 'euw1', rank(30, 100))
  /** They end now, so after the last look and before the next one. */
  const play = (win: boolean, more = {}) => riot.play([birke], { championId: AHRI, role: 'MIDDLE', win, minutes: 20, startedAt: Date.now() - 20 * MINUTE, ...more })
  const update = async (points: number, games: number) => {
    birke.rank = rank(points, games)
    await page.getByRole('button', { name: 'Update' }).click()
    await expect(column(page)).toHaveCount(games - 100 + 1)
    await updated(page)
  }
  play(true, { startedAt: Date.now() - 600 * MINUTE })
  await connect(page)
  await addAccount(page, 'Birke#EUW')
  await updated(page)
  await expect(column(page)).toHaveText(['–'])
  await expect(column(page).locator('span')).toHaveAttribute('title', say('stat.lp.unknown'))

  play(true)
  await update(52, 101)
  await expect(column(page)).toHaveText(['+22', '–'])
  play(false)
  await update(34, 102)
  await expect(column(page)).toHaveText(['-18', '+22', '–'])
  for (const win of [true, false, true]) play(win)
  await update(75, 105)
  const sum = column(page).getByText('+41 in 3', { exact: true })
  await expect(sum).toHaveCount(3)
  await expect(sum.first()).toHaveAttribute('title', say('stat.lp.shared.meaning', { n: '+41', games: 3 }))

  // Gained and lost have two colours, a sum the same ones.
  const colour = (text: string) => column(page).getByText(text, { exact: true }).first().evaluate((element) => getComputedStyle(element).color)
  expect(await colour('+22')).not.toBe(await colour('-18'))
  expect(await colour('+22')).toBe(await colour('+41 in 3'))

  // The row says how the game went, and the letter says the same.
  const grounds = await list(page).locator('tbody tr').evaluateAll((rows) => rows.map((row) => [row.querySelector('.result')!.textContent, getComputedStyle(row).backgroundColor]))
  expect(grounds).toEqual([true, false, true, false, true, true].map((win) => (win ? [say('stat.win.short'), 'rgb(18, 51, 31)'] : [say('stat.loss.short'), 'rgb(58, 21, 25)'])))

  // A share of 13.7 stands between 22 and -18, and what is not known comes last.
  await heading(page, 'LP').getByRole('button').click()
  await expect(column(page)).toHaveText(['+22', '+41 in 3', '+41 in 3', '+41 in 3', '-18', '–'])
  await heading(page, 'LP').getByRole('button').click()
  await expect(column(page)).toHaveText(['-18', '+41 in 3', '+41 in 3', '+41 in 3', '+22', '–'])
  await heading(page, 'LP').getByRole('button').click()
  await expect(heading(page, say('stat.vision'))).toHaveCount(0)

  // As long as it gets.
  for (let i = 0; i < 10; i++) play(i > 0)
  birke.rank = { ...rank(20, 115), tier: 'MASTER', rank: 'I' }
  await page.getByRole('button', { name: 'Update' }).click()
  await expect(column(page).getByText('+145 in 10', { exact: true })).toHaveCount(10)
  await updated(page)
  await fits(app, page, 'lp')

  // The page of a champion keeps the vision, one of its key numbers.
  await champions(page).getByRole('button', { name: 'Ahri' }).click()
  const games = page.getByRole('region', { name: say('champion.games', { name: 'Ahri' }), exact: true })
  await expect(games.getByRole('columnheader', { name: say('stat.vision'), exact: true })).toBeVisible()
  await expect(games.getByRole('columnheader', { name: 'LP', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: say('nav.back') }).click()

  await showGerman(page)
  await expect(page.locator('[data-column="lp"]').getByText('+41 in 3', { exact: true })).toHaveCount(3)
  await fits(app, page, 'lp-de')
  await app.close()
  riot.close()
})
