// The rows of tabs in the area Team stay at the top while the page scrolls.
import { expect, test, type Page } from '@playwright/test'
import { atTop, cutOff, openAnalysis, openPart, openTeamPage, resize, say, scrollDown, seedTeams, teamRow, withSeed, type SeedPlayer } from './teamSeed'

const CHAMPIONS = [266, 103, 122, 62, 59, 7, 20, 222, 64, 89, 412, 238]
const five = (names: string[]): SeedPlayer[] =>
  names.map((name, i) => ({
    name,
    role: (['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'] as const)[i]!,
    games: CHAMPIONS.map((champion) => ({ champion, games: 4, wins: 2 })),
  }))
const US = ['Steinbock', 'Zimtstern', 'Halm', 'Arve', 'Moos']
const THEM = ['Granitkopf', 'Lawine', 'Nebelhorn', 'Pfeffer', 'Wetterleuchten']

const main = (page: Page) => page.getByRole('main')
const title = (page: Page, name: string) => page.getByRole('heading', { level: 1, name, exact: true })
const players = (page: Page) => page.getByRole('navigation', { name: say('tabs.label') })
const parts = (page: Page) => page.getByRole('group', { name: say('ana.parts') })
const roles = (page: Page) => page.getByRole('group', { name: say('over.roles') })
const queues = (page: Page) => main(page).getByRole('tablist', { name: say('filter.queue') }).filter({ visible: true })

const start = () =>
  withSeed((folder, riot) =>
    seedTeams(folder, riot, [
      { kind: 'own', name: '', players: five(US) },
      { kind: 'enemy', name: 'Alpenfalken', inDays: 3, players: five(THEM) },
    ]),
  )
/** The places of the heads of the lists in the part "Champions", below the filters. */
const heads = (page: Page) =>
  page.evaluate(() => {
    const line = document.querySelector('.an-tools')!.getBoundingClientRect().bottom
    return [...document.querySelectorAll('.an-pool > section > header')].map((head) => Math.round(head.getBoundingClientRect().top - line))
  })
async function shot(page: Page, name: string) {
  if (process.env.LTP_SHOTS) await page.screenshot({ path: `${process.env.LTP_SHOTS}/${name}.png` })
}

test('@spec SCOUT-052.S1 SCOUT-052.S2 SCOUT-052.S4 SCOUT-052.S5 SCOUT-052.S6 players, parts and roles stay at the top of Face-off', async () => {
  test.setTimeout(90_000)
  const { app, page, stop } = await start()
  await resize(app, 1366, 620)
  await openAnalysis(page, 'players', 'Alpenfalken')
  await scrollDown(page)
  await atTop(page, '.an-bar', '.ov-tools')

  // Opened behind the page, so that it stays.
  for (const name of THEM.slice(0, 4)) await main(page).getByRole('button', { name: new RegExp(`^${name} `) }).first().click({ modifiers: ['Control'] })
  for (const width of [1366, 960]) {
    await resize(app, width, 620)
    await scrollDown(page)
    await atTop(page, '.tabRow', '.an-bar', '.ov-tools')
    expect(await cutOff(page), `at ${width}`).toEqual([])
    await shot(page, `sticky-players-${width}`)
  }

  // The role is changed from down there.
  await roles(page).getByRole('button', { name: 'Mid', exact: true }).click()
  await expect(roles(page).getByRole('button', { name: 'Mid', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await roles(page).getByRole('button').first().click()

  // Another part begins with its first line.
  for (const part of ['pool', 'players', 'facts', 'players'] as const) {
    // Not every part is longer than the window.
    await page.locator('.page').evaluate((frame) => frame.scrollTo({ top: frame.scrollHeight }))
    await openPart(page, part)
    const first = await page.evaluate(() => document.querySelector('.an-bar')!.nextElementSibling!.getBoundingClientRect().top - document.querySelector('.an-bar')!.getBoundingClientRect().bottom)
    expect(first, part).toBeGreaterThanOrEqual(0)
    expect(first, part).toBeLessThanOrEqual(40)
  }

  // From one player to the next, and each begins at the top.
  await players(page).getByRole('button', { name: 'Lawine (Jungle)', exact: true }).click()
  await expect(title(page, 'Lawine (Jungle)')).toBeVisible()
  await scrollDown(page)
  await atTop(page, '.tabRow')
  await shot(page, 'sticky-player-960')
  await players(page).getByRole('button', { name: 'Granitkopf (Top)', exact: true }).click()
  await expect(title(page, 'Granitkopf (Top)')).toBeInViewport()

  // With Shift and Tab upwards, nothing that has the focus is behind the tabs.
  await players(page).getByRole('button', { name: 'Face-off', exact: true }).click()
  await openPart(page, 'players')
  await scrollDown(page)
  await main(page).getByRole('button', { name: new RegExp(`^${US[4]} `) }).first().focus()
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press('Shift+Tab')
    const hidden = await page.evaluate(() => {
      const now = document.activeElement!
      if (now.closest('.tabRow, .an-bar, .ov-tools') || !now.closest('.ov-ten')) return ''
      return now.getBoundingClientRect().bottom <= document.querySelector('.ov-tools')!.getBoundingClientRect().bottom ? now.textContent : ''
    })
    expect(hidden).toBe('')
  }

  // A window as low as with a large zoom keeps only the players.
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.webContents.setZoomFactor(1.5))
  await expect.poll(() => page.evaluate(() => innerHeight)).toBeLessThan(480)
  await scrollDown(page)
  await atTop(page, '.tabRow')
  await expect(parts(page)).not.toBeInViewport()
  await stop()
})

test('@spec SET-033.S1 SET-033.S2 SET-033.S4 SET-033.S6 what steers a page stays at the top, whatever it is', async () => {
  test.setTimeout(90_000)
  const { app, page, stop } = await start()
  await resize(app, 1366, 620)
  await openAnalysis(page, 'pool', 'Alpenfalken')
  for (const width of [1366, 960, 800]) {
    await resize(app, width, 620)
    // Into the lists, however many lines stand above them.
    await page.locator('.page').evaluate((frame) => {
      frame.scrollTo({ top: 0 })
      frame.scrollTo({ top: document.querySelector('.an-pool > section')!.getBoundingClientRect().top })
    })
    await atTop(page, '.an-bar', '.an-tools')
    // Whose list each of them is, as far as the list is still there.
    expect((await heads(page))[0], `at ${width}`).toBe(0)
    expect(await cutOff(page), `at ${width}`).toEqual([])
    await shot(page, `sticky-champions-${width}`)
  }
  // The side is changed from down there.
  const side = page.getByRole('group', { name: say('can.side') })
  await side.getByRole('button').nth(1).click()
  await expect(side.getByRole('button').nth(1)).toHaveAttribute('aria-pressed', 'true')

  // With a large zoom the filters scroll away.
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.webContents.setZoomFactor(1.5))
  await expect.poll(() => page.evaluate(() => innerHeight)).toBeLessThan(480)
  await scrollDown(page)
  await expect(side).not.toBeInViewport()
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.webContents.setZoomFactor(1))

  // A page without tabs keeps its head.
  await resize(app, 960, 620)
  await openTeamPage(page, 'Docs')
  await page.getByRole('group', { name: say('docs.topics') }).getByRole('button', { name: say('maths.topic.pool'), exact: true }).click()
  await scrollDown(page)
  await atTop(page, '.bar')
  await stop()
})

test('@spec SCOUT-052.S1 SCOUT-052.S3 profiles below the row of players', async () => {
  test.setTimeout(90_000)
  const { app, page, stop } = await start()
  await resize(app, 1366, 620)
  await openTeamPage(page, 'Teams')
  await teamRow(page, 'Alpenfalken').click()
  for (const name of ['Granitkopf', 'Lawine']) await main(page).getByRole('button', { name, exact: true }).click({ modifiers: ['Control'] })
  const tab = (name: string) => players(page).getByRole('button', { name: say('profile.tab', { name }), exact: true })
  await tab('Granitkopf').click()
  await expect(title(page, 'Granitkopf')).toBeVisible()
  await scrollDown(page)
  await atTop(page, '.tabRow', '.queueTabs')
  await queues(page).getByRole('tab').nth(1).click()
  await expect(queues(page).getByRole('tab').nth(1)).toHaveAttribute('aria-selected', 'true')
  await shot(page, 'sticky-profile-1366')
  await tab('Lawine').click()
  await expect(title(page, 'Lawine')).toBeInViewport()

  await main(page).getByRole('group', { name: say('strengths.pages') }).getByRole('button', { name: say('strengths.view.strengths') }).click()
  await scrollDown(page)
  await atTop(page, '.tabRow', '.strengthsBar')
  await shot(page, 'sticky-strengths-1366')

  // The pages that have a head only keep it below the row.
  await openTeamPage(page, 'Docs')
  await page.getByRole('group', { name: say('docs.topics') }).getByRole('button', { name: say('maths.topic.pool'), exact: true }).click()
  await scrollDown(page)
  await atTop(page, '.tabRow', '.bar')
  await stop()
})
