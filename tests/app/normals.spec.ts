// Normal, ARAM and Arena games among the last games of a profile, and loading them. spec: STAT-034, ACC-017
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import type { FakePlayer, FakeRiot, GameOptions } from '../fakeRiot'
import { withGames } from './seed'
import { cardOf, champions, cutOff, openSolo, openTeamPage, playersOf, queueTab, record, resize, say, seedTeams, showGerman, teamRow, TEXTS, withSeed, wonLost, type SeedTeam, leaveTab } from './teamSeed'

const MINUTE = 60_000
const games = (page: Page) => page.getByRole('region', { name: say('stat.recent'), exact: true }).filter({ visible: true })
const rows = (page: Page) => games(page).locator('tbody tr')
const aside = (page: Page) => games(page).locator('tbody tr.uncounted')
const show = (page: Page) => page.getByRole('checkbox', { name: say('profile.normals'), exact: true }).filter({ visible: true })
const line = (page: Page) => page.locator('.normals').filter({ visible: true })
const button = (page: Page, key: string, values = {}) => line(page).getByRole('button', { name: say(key, values), exact: true })
const cell = (page: Page, row: number, column: string) => rows(page).nth(row).locator(`[data-column="${column}"]`)

async function fits(app: ElectronApplication, page: Page, name: string) {
  for (const [width, height] of [[960, 700], [1366, 768], [1920, 1080]] as const) {
    await resize(app, width, height)
    await page.waitForTimeout(150)
    expect.soft((await cutOff(page)).filter((each) => each !== 'cut: Nunu & Willump'), `${name} at ${width}`).toEqual([])
    if (process.env.LTP_SHOTS) await page.screenshot({ path: `${process.env.LTP_SHOTS}/${name}-${width}.png` })
  }
}

const RANKED: GameOptions[] = Array.from({ length: 20 }, (_, i) => ({ queue: i % 5 === 0 ? 440 : 420, win: i % 3 !== 0, championId: [103, 238][i % 2], role: 'MIDDLE', gold: 150 }))

/** Newer than the ranked ones, the last one being the newest: ten ARAM games, an unknown mode, a normal and an Arena game. */
function playOthers(riot: FakeRiot, player: FakePlayer) {
  const others: GameOptions[] = [
    ...Array.from({ length: 10 }, (_, i) => ({ queue: 450, role: '', win: i % 2 === 0, championId: 222 })),
    { queue: 1020, championId: 64 },
    { queue: 400, role: 'TOP', win: true, championId: 122 },
    { queue: 1700, role: '', win: true, championId: 7, more: [{ placement: 2 }] },
  ]
  others.forEach((options, i) => riot.play([player], { startedAt: Date.now() - (58 - 4 * i) * MINUTE, minutes: 20, ...options }))
  return others.length
}

test('@spec STAT-005.S5 STAT-034.S1 STAT-034.S2 STAT-034.S3 STAT-034.S4 ACC-017.S1 ACC-017.S2 normals are offered, loaded, and listed paler among the others, and no number moves', async () => {
  test.setTimeout(150_000)
  const { riot, app, page, players, stop } = await withGames(RANKED)
  const count = playOthers(riot, players[0]!)
  const numbers = async () => [await record(page).innerText(), await champions(page).innerText(), await page.getByRole('contentinfo').getByText(/stored/).innerText(), await page.getByRole('tablist').innerText()]
  await expect(record(page)).toHaveText(wonLost(13, 7))
  const before = await numbers()
  await expect(show(page)).not.toBeChecked()
  await expect(line(page)).toHaveCount(0)

  // Offered with how many, how long and why.
  await show(page).check()
  await expect(line(page)).toContainText(say('profile.normals.not'))
  await expect(line(page)).toContainText(/The newest 100 take about [23] min, because Riot allows only so many requests\./)
  await expect(rows(page)).toHaveCount(20)
  expect(riot.matchRequests()).toEqual([])
  await fits(app, page, 'normals-offer')

  // They appear by themselves, and it says how far it is.
  riot.slow = 250
  await button(page, 'profile.normals.load').press('Enter')
  await expect(line(page)).toContainText(/\d+ of 13 loaded/)
  await expect(line(page).getByRole('progressbar')).toBeVisible()
  await expect(button(page, 'profile.normals.stop')).toBeVisible()
  await expect(aside(page).first()).toBeVisible()
  riot.slow = 0
  await expect(line(page)).toContainText(say('profile.normals.loaded', { n: count }))
  await expect(line(page).getByRole('button')).toHaveCount(0)
  // The keyboard goes on from the switch.
  await expect(show(page)).toBeFocused()

  // By time among the others, each with its mode.
  await expect(rows(page)).toHaveCount(20)
  await expect(aside(page)).toHaveCount(13)
  // Only what counts has the ground of won and lost.
  const grounds = await rows(page).evaluateAll((all) => all.map((row) => [row.classList.contains('uncounted'), getComputedStyle(row).backgroundColor === 'rgba(0, 0, 0, 0)']))
  expect(grounds.every(([isAside, isPlain]) => isAside === isPlain)).toBe(true)
  await expect(cell(page, 0, 'queue')).toHaveText('Arena')
  await expect(cell(page, 1, 'queue')).toHaveText('Normal')
  await expect(cell(page, 2, 'queue')).toHaveText('Other mode')
  await expect(cell(page, 3, 'queue')).toHaveText('ARAM')
  await expect(cell(page, 13, 'queue')).toHaveText('Solo')
  // A place in stead of a win, no lane, no opponent and no gold.
  await expect(cell(page, 0, 'result')).toHaveText('#2')
  await expect(cell(page, 0, 'result').locator('abbr')).toHaveAttribute('title', 'Place 2')
  for (const column of ['role', 'opponent', 'gold', 'cs', 'lp']) await expect(cell(page, 0, column), column).toHaveText('–')
  await expect(cell(page, 1, 'result')).toHaveText('W')
  await expect(cell(page, 1, 'opponent').locator('.champion')).toBeVisible()
  const colour = (row: number) => cell(page, row, 'score').locator('.kda').evaluate((element) => getComputedStyle(element).color)
  expect(await colour(3)).not.toBe(await colour(13))
  expect(await numbers()).toEqual(before)
  await fits(app, page, 'normals')

  // Show more goes on over both.
  await page.getByRole('button', { name: say('stat.showMore', { n: 20 }) }).filter({ visible: true }).click()
  await expect(rows(page)).toHaveCount(33)

  // Only in the tab "All", and there it is still on.
  await queueTab(page, 'Solo').click()
  await expect(show(page)).toHaveCount(0)
  await expect(line(page)).toHaveCount(0)
  await expect(aside(page)).toHaveCount(0)
  await queueTab(page, 'All').click()
  await expect(show(page)).toBeChecked()
  await expect(aside(page).first()).toBeVisible()
  await show(page).uncheck()
  await expect(aside(page)).toHaveCount(0)
  await expect(rows(page)).toHaveCount(20)
  await show(page).check()
  await showGerman(page)
  await page.getByRole('checkbox', { name: TEXTS.de['profile.normals']!, exact: true }).filter({ visible: true }).check()
  await expect(page.getByText(TEXTS.de['profile.normals.not']!).filter({ visible: true })).toBeVisible()
  await fits(app, page, 'normals-de')
  await stop()
})

test('@spec ACC-017.S2 ACC-017.S6 loading can be stopped, and without a valid key the list says that it needs one', async () => {
  test.setTimeout(120_000)
  const { riot, app, page, players, stop } = await withGames(RANKED, ['Birke', 'Rowan'])
  for (let i = 0; i < 30; i++) riot.play([players[0]!], { queue: 450, role: '', startedAt: Date.now() - (90 - i) * MINUTE, minutes: 15 })
  await show(page).check()
  await expect(line(page)).toContainText('The newest 200')
  riot.slow = 400
  await button(page, 'profile.normals.load').click()
  // Riot answers slowly here.
  await expect(aside(page).nth(2)).toBeVisible({ timeout: 20_000 })
  await fits(app, page, 'normals-loading')
  await button(page, 'profile.normals.stop').click()
  riot.slow = 0
  // Riot has none of the other account.
  await expect(button(page, 'profile.normals.more', { n: 100 })).toBeVisible()
  const stored = riot.matchRequests().length
  await page.waitForTimeout(800)
  expect(riot.matchRequests()).toHaveLength(stored)
  expect(stored).toBeLessThan(30)
  await expect(line(page)).toContainText(say('profile.normals.loaded', { n: stored }))

  riot.keys.clear()
  await page.getByRole('button', { name: say('sync.start'), exact: true }).click()
  await expect(line(page)).toContainText(say('profile.normals.key'))
  await expect(line(page).getByRole('button')).toHaveCount(0)
  await fits(app, page, 'normals-key')
  await stop()
})

test('@spec STAT-034.S5 ACC-017.S1 the switch stays as it was set, also for a player of a team, whose games are loaded for themselves', async () => {
  const enemy: SeedTeam = {
    ...{ kind: 'enemy', name: 'Alpenfalken', inDays: 3 },
    players: [{ name: 'Lawine', role: 'JUNGLE', games: [{ champion: 64, games: 6, wins: 3 }] }],
  }
  let foe: FakePlayer | undefined
  const { riot, page, stop } = await withSeed(async (folder, fake) => {
    foe = fake.player('Lawine')
    await seedTeams(folder, fake, [{ ...enemy, players: [{ ...enemy.players[0]!, known: foe }] }])
  })
  for (let i = 0; i < 5; i++) riot.play([foe!], { queue: 450, role: '', startedAt: Date.now() - (30 - i) * MINUTE, minutes: 15 })
  const open = async () => {
    await openTeamPage(page, 'Teams')
    await teamRow(page, 'Alpenfalken').click()
    await cardOf(playersOf(page, 'Alpenfalken'), 'Lawine').getByRole('button', { name: 'Lawine', exact: true }).click()
  }
  await open()
  await show(page).check()
  const asked = riot.matchRequests().length
  await button(page, 'profile.normals.load').click()
  await expect(aside(page)).toHaveCount(5)
  expect(riot.matchRequests().length - asked).toBe(5)
  await expect(record(page)).toHaveText(wonLost(3, 3))
  await leaveTab(page)
  await openSolo(page, 'Profile')
  await openTeamPage(page, 'Teams')
  await cardOf(playersOf(page, 'Alpenfalken'), 'Lawine').getByRole('button', { name: 'Lawine', exact: true }).click()
  await expect(show(page)).toBeChecked()
  await expect(aside(page)).toHaveCount(5)
  await stop()
})

test('@spec STAT-034.S6 somebody who only plays ARAM has the list as well', async () => {
  const { riot, app, page, players, stop } = await withGames([])
  await expect(page.getByText(say('stat.empty.noGames.title'))).toBeVisible()
  await expect(page.getByRole('region', { name: say('stat.recent') }).getByRole('table')).toHaveCount(0)
  for (let i = 0; i < 3; i++) riot.play([players[0]!], { startedAt: Date.now() - (i + 1) * 60 * MINUTE, minutes: 20, queue: 450, role: '', win: i === 0, championId: 222 })
  await show(page).check()
  await button(page, 'profile.normals.load').click()
  await expect(rows(page)).toHaveCount(3)
  await expect(page.getByText(say('stat.empty.noGames.title'))).toBeVisible()
  await expect(record(page)).toHaveCount(0)
  await fits(app, page, 'normals-only')
  await stop()
})
