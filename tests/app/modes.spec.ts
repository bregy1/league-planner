// Normals, ARAM and Arena on a page of their own. spec: MODE-001 to MODE-006
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { arenaGame, type GameOptions } from '../fakeRiot'
import { lowContrast } from './contrast'
import { withGames } from './seed'
import { closesTab, cutOff, openSolo, record, resize, say, showGerman, TEXTS } from './teamSeed'

const HOUR = 3_600_000
const open = (page: Page) => openSolo(page, say('nav.modes'))
const tab = (page: Page, mode: 'all' | 'normal' | 'aram' | 'arena', texts = TEXTS.en) => page.getByRole('tab', { name: new RegExp(`^${texts[`modes.${mode}`]} \\d`) })
const box = (page: Page, name: string) => page.getByRole('region', { name, exact: true }).filter({ visible: true })
const row = (page: Page, name: string, of: string) => box(page, name).locator('tbody tr').filter({ hasText: of })
const line = (page: Page) => page.locator('.normals').filter({ visible: true })
const big = (page: Page) => page.locator('.big').filter({ visible: true })

async function fits(app: ElectronApplication, page: Page, name: string) {
  expect.soft((await lowContrast(page)).low, name).toEqual([])
  for (const [width, height] of [[960, 700], [1366, 768], [1920, 1080]] as const) {
    await resize(app, width, height)
    await page.waitForTimeout(150)
    expect.soft(await cutOff(page), `${name} at ${width}`).toEqual([])
    if (process.env.LTP_SHOTS) {
      await page.screenshot({ path: `${process.env.LTP_SHOTS}/${name}-${width}.png` })
      await page.locator('.page').evaluate((frame) => frame.scrollTo({ top: frame.scrollHeight }))
      await page.screenshot({ path: `${process.env.LTP_SHOTS}/${name}-${width}-end.png` })
      await page.locator('.page').evaluate((frame) => frame.scrollTo({ top: 0 }))
    }
  }
}

const [AHRI, ZED, DARIUS, LEE, LEBLANC, JINX, THRESH, LEONA] = [103, 238, 122, 64, 7, 222, 412, 89]
/** One every five hours, the last one being the newest. */
const GAMES: GameOptions[] = [
  ...[AHRI, AHRI, ZED, AHRI, ZED].map((championId, i): GameOptions => ({ queue: i === 4 ? 440 : 420, role: 'MIDDLE', championId, win: i % 2 === 0, minutes: 30 })),
  ...Array.from({ length: 12 }, (_, i): GameOptions => ({ queue: 400, role: i < 9 ? 'MIDDLE' : 'TOP', championId: i < 9 ? AHRI : DARIUS, win: i % 3 !== 0, minutes: 25, cs: 190 })),
  ...[LEE, LEBLANC, JINX, THRESH, LEONA, 266, 99, 517].map((championId): GameOptions => ({ queue: 430, role: 'JUNGLE', championId, minutes: 25 })),
  ...Array.from({ length: 11 }, (_, i): GameOptions => ({ queue: 450, role: '', championId: [JINX, AHRI, LEONA][i % 3], win: i % 2 === 0, minutes: 20 })),
  ...[1, 8, 4].map((place, i): GameOptions => ({ ...arenaGame(place, 2), champions: [i ? JINX : ZED, THRESH] })),
  ...[2, 1, 6, 3, 5].map((place, i): GameOptions => ({ ...arenaGame(place), champions: i % 2 ? [LEE, LEONA, THRESH] : [AHRI, LEONA, DARIUS] })),
].map((game, i, all) => ({ ...game, startedAt: Date.now() - (all.length - i) * 5 * HOUR }))

test('@spec MODE-001.S1 MODE-001.S2 MODE-001.S3 MODE-001.S7 MODE-002.S1 MODE-002.S2 MODE-003.S1 MODE-003.S2 MODE-003.S3 MODE-004.S1 MODE-004.S3 all modes side by side, and normals and ARAM on their own', async () => {
  test.setTimeout(120_000)
  // The ranked games are older than the others but for one.
  const games = GAMES.map((game, i) => (i === 4 ? { ...game, startedAt: Date.now() - 2 * HOUR } : game))
  const { app, page, stop } = await withGames(games)
  // spec: MODE-002.S1
  await expect(record(page)).toContainText(/^3 wins/)
  await open(page)
  await expect(big(page)).toContainText('Time in these modes')
  await expect(big(page).locator('strong')).toHaveText('15 hours')
  await expect(big(page)).toContainText('97% of the time, beside 30 minutes of ranked on the same days')
  await expect(line(page)).toContainText('Normals, ARAM and Arena count in no statistic.')
  for (const [mode, count] of [['all', 39], ['normal', 20], ['aram', 11], ['arena', 8]] as const) await expect(tab(page, mode)).toContainText(String(count))

  const table = say('modes.table')
  await expect(row(page, table, 'Normals')).toContainText(/20.*16–4/)
  // spec: MODE-001.S3
  await expect(row(page, table, 'Arena')).toContainText(/8.*62\.5%.*upper half, 2× first/)
  await expect(row(page, table, 'Ranked, same days')).toContainText(/1.*100\.0%.*1–0.*30 minutes/)
  await expect(box(page, 'ARAM').getByRole('row')).toHaveCount(4)
  await expect(box(page, 'Normals').getByRole('row')).toHaveCount(6)
  // spec: MODE-001.S7 — the newest first, and in Arena the places.
  await expect(row(page, table, 'Arena').locator('.mo-last > *')).toHaveText(['5', '3', '6', '1', '2', '4', '8', '1'])
  await expect(row(page, table, 'Arena').locator('.mo-last button')).toHaveCount(0)
  await fits(app, page, 'modes-all')
  await row(page, table, 'ARAM').locator('.mo-last button').first().click()
  await expect(closesTab(page)).toBeVisible()
  await closesTab(page).click()
  await expect(big(page)).toContainText('Time in these modes')

  await box(page, 'Normals').getByRole('button', { name: 'All 10' }).click()
  await expect(tab(page, 'normal')).toHaveAttribute('aria-selected', 'true')
  await expect(big(page).locator('strong')).toHaveText('80.0%')
  const champions = box(page, 'Champions')
  await expect(champions.locator('tbody tr')).toHaveCount(8)
  await expect(champions.locator('tbody tr').first()).toContainText(/Ahri.*9.*66\.7%.*7\.6.*33\.3% of 3/)
  await expect(row(page, 'Champions', 'Darius')).toContainText('never')
  await champions.getByRole('button', { name: 'All 10' }).click()
  await expect(champions.locator('tbody tr')).toHaveCount(10)
  await expect(row(page, 'Roles', 'Mid')).toContainText(/9.*45%.*100%/)
  await fits(app, page, 'modes-normal')

  // The arrows go from one mode to the next.
  await tab(page, 'normal').press('ArrowRight')
  await expect(tab(page, 'aram')).toBeFocused()
  await expect(champions.getByRole('columnheader')).toHaveText(['Champion', 'Games', 'Win rate', 'KDA', 'Last game'])
  const labels = box(page, 'By label')
  await expect(labels).toContainText('the rows do not add up to all games')
  expect(await labels.locator('tbody tr').count()).toBeGreaterThan(1)
  for (const text of await labels.locator('tbody tr td:nth-child(2)').allTextContents()) expect(Number(text)).toBeGreaterThanOrEqual(5)
  await fits(app, page, 'modes-aram')
  await stop()
})

test('@spec MODE-005.S1 MODE-005.S2 MODE-005.S3 MODE-005.S4 MODE-005.S5 Arena shows one size of teams at a time, and a chosen champion alone', async () => {
  test.setTimeout(120_000)
  const { app, page, stop } = await withGames(GAMES)
  await open(page)
  await tab(page, 'arena').click()
  await expect(big(page)).toContainText('Average place')
  await expect(big(page).locator('strong')).toHaveText('3.4')
  await expect(big(page).locator('strong')).toHaveClass('good')
  await expect(big(page)).toContainText('3.5 is even')
  const size = page.getByRole('group', { name: 'Size of the teams' })
  await expect(size.getByRole('button')).toHaveText([/^Teams of 3\s*5$/, /^Teams of 2\s*3$/])
  await expect(size.getByRole('button').first()).toHaveAttribute('aria-pressed', 'true')
  const places = box(page, 'Places')
  await expect(places.getByRole('listitem')).toHaveText([/^#1.*1.*20%$/, /^#2.*1/, /^#3.*1/, /^#4.*0.*0%$/, /^#5.*1/, /^#6.*1/])
  await expect(row(page, 'Partners', 'Leona')).toContainText(/5.*3\.4.*60%/)
  await expect(row(page, 'Partners', 'Thresh')).toContainText('2')
  await expect(page.getByRole('main')).not.toContainText('Stranger')
  await fits(app, page, 'modes-arena')

  // spec: MODE-005.S3
  const lee = box(page, 'Champions').getByRole('button', { name: 'Lee Sin' })
  await lee.focus()
  await page.keyboard.press('Enter')
  await expect(lee).toHaveAttribute('aria-pressed', 'true')
  await expect(places).toContainText('Only the 2 games with Lee Sin')
  await expect(places.getByRole('listitem').nth(0)).toContainText('50%')
  await expect(box(page, 'Partners').locator('tbody tr')).toHaveCount(2)
  await fits(app, page, 'modes-arena-one')
  await lee.click()
  await expect(places).not.toContainText('Only')
  // The button beside the note is the other way back.
  await box(page, 'Champions').getByRole('button', { name: 'Ahri' }).click()
  await expect(places).toContainText('Only the 3 games with Ahri')
  await places.getByRole('button', { name: 'Show all' }).click()
  await expect(places).not.toContainText('Only')

  await size.getByRole('button', { name: /^Teams of 2/ }).click()
  await expect(big(page)).toContainText('4.5 is even')
  await expect(places.getByRole('listitem')).toHaveCount(8)
  await expect(box(page, 'Partners').locator('tbody tr')).toHaveCount(1)
  await showGerman(page)
  await page.getByRole('navigation').getByRole('button', { name: TEXTS.de['nav.modes']!, exact: true }).click()
  await tab(page, 'arena', TEXTS.de).click()
  await fits(app, page, 'modes-arena-de')
  await tab(page, 'all', TEXTS.de).click()
  await fits(app, page, 'modes-all-de')
  await tab(page, 'normal', TEXTS.de).click()
  await fits(app, page, 'modes-normal-de')
  await tab(page, 'aram', TEXTS.de).click()
  await fits(app, page, 'modes-aram-de')
  await stop()
})

test('@spec MODE-001.S6 MODE-006.S1 MODE-006.S2 MODE-006.S3 MODE-006.S4 loading from this page, and what it says without games and without a key', async () => {
  test.setTimeout(120_000)
  const { riot, app, page, players, stop } = await withGames(GAMES.slice(0, 5))
  for (let i = 0; i < 60; i++) riot.play([players[0]!], { queue: 450, role: '', startedAt: Date.now() - (200 - i) * HOUR, minutes: 15 })
  await open(page)
  const before = box(page, 'Normals, ARAM and Arena')
  await expect(before).toContainText('The newest 100 take about 2 min')
  await fits(app, page, 'modes-before')
  riot.slow = 300
  await before.getByRole('button', { name: 'Load normals' }).press('Enter')
  // It fills by itself.
  await expect(tab(page, 'aram')).toBeVisible({ timeout: 20_000 })
  await expect(line(page)).toContainText(/\d+ of (60|100)/)
  await expect(line(page).getByRole('progressbar')).toBeVisible()
  await fits(app, page, 'modes-loading')
  // spec: MODE-001.S6
  await expect(row(page, say('modes.table'), 'Arena')).toContainText('No game loaded in this period')
  await tab(page, 'arena').click()
  await expect(page.getByRole('main')).toContainText('No game loaded in this period: Arena')
  await line(page).getByRole('button', { name: 'Stop' }).click()
  await expect(line(page).getByRole('button')).toHaveText(['Load 100 more', 'Get them all'])
  riot.slow = 0
  await line(page).getByRole('button', { name: 'Get them all' }).click()
  await expect(tab(page, 'aram')).toContainText('60', { timeout: 60_000 })
  // spec: MODE-006.S3
  await expect(line(page).getByRole('button')).toHaveCount(0)
  await expect(line(page)).toContainText('60 loaded')
  await stop()
})

test('@spec MODE-006.S4 without a key the page says so, and what is stored stays', async () => {
  const { riot, page, stop } = await withGames(GAMES)
  await open(page)
  riot.keys.clear()
  await page.getByRole('button', { name: say('sync.start'), exact: true }).click()
  await expect(line(page)).toContainText(say('profile.normals.key'))
  await expect(line(page).getByRole('button')).toHaveCount(0)
  await expect(tab(page, 'aram')).toContainText('11')
  await stop()
})
