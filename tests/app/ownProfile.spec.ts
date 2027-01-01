// The own profile (SCR-overview): one account, and several of them together.
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import type { FakePlayer, GameOptions } from '../fakeRiot'
import { showStatistics } from './helpers'
import { withGames } from './seed'
import { champions, choosePeriod, chosenQueue, cutOff, openSolo, queueTab, record, resize, say, shoot, showGerman, TEXTS, wonLost } from './teamSeed'

const SOLO = 420
const FLEX = 440
const FIVES = 710
const rank = (tier: string, division: string, leaguePoints: number) => ({ tier, rank: division, leaguePoints, wins: 30, losses: 20 })

const main = (page: Page) => page.getByRole('main')
const side = (page: Page) => page.getByRole('navigation', { name: say('nav.label') })
const ticks = (page: Page) => side(page).getByRole('checkbox')
const box = (page: Page, key: string) => page.getByRole('region', { name: say(key), exact: true }).filter({ visible: true })
const roles = (page: Page) => box(page, 'profile.roles').locator('tbody tr')
const games = (page: Page) => box(page, 'stat.recent')
const listed = (page: Page) => champions(page).locator('tbody .champion')

async function fits(app: ElectronApplication, page: Page, name: string) {
  for (const [width, height] of [[960, 700], [1366, 768], [1920, 1080]] as const) {
    await resize(app, width, height)
    await page.waitForTimeout(150)
    expect.soft(await cutOff(page), `${name} at ${width}`).toEqual([])
    if (process.env.LTP_SHOTS) await page.screenshot({ path: `${process.env.LTP_SHOTS}/${name}-${width}.png` })
  }
  await shoot(app, page, name)
}

/** 40 games of one account: 24 in Solo, 12 in Flex, 4 in Ranked 5s. */
const ALONE: GameOptions[] = Array.from({ length: 40 }, (_, i) => ({
  queue: i % 10 === 0 ? FIVES : i % 10 < 4 ? FLEX : SOLO,
  win: i % 3 !== 0,
  championId: [103, 103, 238, 103, 7][i % 5],
  role: i % 5 === 2 ? 'TOP' : 'MIDDLE',
  gold: 120,
}))

test('@spec STAT-035.S1 STAT-035.S2 STAT-035.S3 STAT-035.S4 STAT-036.S1 STAT-036.S2 STAT-036.S3 STAT-036.S4 STAT-028.S1 STAT-037.S7 STAT-024.S1 STAT-024.S3 one account: its name, record, ranks and roles, and the tabs of the queues', async () => {
  test.setTimeout(120_000)
  const player: Partial<FakePlayer> & { name: string } = { name: 'Birke', level: 487, rank: rank('EMERALD', 'I', 42), otherRanks: { RANKED_FLEX_SR: rank('PLATINUM', 'II', 71) }, mastery: { 103: 312_000 } }
  const { app, page, stop } = await withGames(ALONE, [player])
  const head = main(page).locator('.profileName')
  const ranks = box(page, 'profile.rankAndRecord')
  await expect(head).toContainText('Birke')
  await expect(head).toContainText('EUW')
  await expect(head.locator('.level')).toHaveText(say('profile.level', { level: 487 }))
  await expect(page.locator('.who .level')).toHaveText(say('profile.level', { level: 487 }))

  // The record is the largest number, and each side has its word.
  await expect(record(page)).toHaveText(wonLost(26, 14))
  await expect(record(page)).toContainText('65.0%')
  const size = (part: string) => record(page).locator(part).evaluate((element) => parseFloat(getComputedStyle(element).fontSize))
  expect(await size('.wins')).toBeGreaterThan(await size('.share'))
  expect(await record(page).locator('.wins').evaluate((element) => getComputedStyle(element).color)).not.toBe(await record(page).locator('.losses').evaluate((element) => getComputedStyle(element).color))

  // The best rank is the large one, and the other queue has a line. The account is not named.
  await expect(ranks.locator('.bestRank')).toContainText('Emerald I')
  await expect(ranks.locator('.bestRank')).toContainText('42 LP')
  await expect(ranks.locator('.bestRank .crest')).toBeVisible()
  await expect(ranks.getByRole('listitem')).toHaveText(['FlexPlatinum II71 LP'])
  await expect(ranks).not.toContainText('Birke')
  await expect(roles(page)).toHaveText([/^Mid3262.5%$/, /^Top875.0%$/])
  // Nothing says "combined", and no game names the account.
  await expect(page.locator('.combined')).toHaveCount(0)
  await expect(games(page)).not.toContainText('Birke')
  await expect(games(page).getByRole('columnheader', { name: say('stat.recent.account') })).toHaveCount(0)
  await fits(app, page, 'one')

  // The tabs with their games. Nothing was played in a tournament.
  await expect(page.getByRole('tab')).toHaveText(['All 40', 'Solo 24', 'Flex 12', 'Ranked 5s 4'])
  await queueTab(page, 'Flex').click()
  await expect(main(page)).toContainText('1 account, 12 games')
  await expect(ranks.locator('.bestRank')).toContainText('Platinum II')
  await expect(ranks.getByRole('listitem')).toHaveCount(0)
  await expect(record(page)).toHaveText(/^\d+ wins–\d+ losses/)
  await expect(games(page).locator('tbody tr')).toHaveCount(12)
  await expect(games(page).locator('[data-column="queue"]').filter({ hasNotText: 'Flex' })).toHaveCount(1)
  await expect(page.getByRole('tab')).toHaveText(['All 40', 'Solo 24', 'Flex 12', 'Ranked 5s 4'])
  // By keyboard, around the end as well.
  await expect(chosenQueue(page)).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(chosenQueue(page)).toHaveText('Ranked 5s 4')
  await expect(chosenQueue(page)).toBeFocused()
  await expect(ranks).toContainText(say('rank.none.queue'))
  await page.keyboard.press('ArrowRight')
  await expect(chosenQueue(page)).toHaveText('All 40')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('Home')
  await page.keyboard.press('ArrowRight')
  await expect(chosenQueue(page)).toHaveText('Solo 24')
  // One stop for the Tab key.
  await expect(page.locator('[role="tab"][tabindex="0"]')).toHaveCount(1)

  // The other pages of the own accounts go along, and this one with them.
  await listed(page).first().click()
  await expect(main(page).getByLabel(say('filter.queue'), { exact: true }).filter({ visible: true })).toHaveValue('solo')
  await showStatistics(page)
  await openSolo(page, 'Statistics')
  await expect(main(page).getByLabel(say('filter.queue'), { exact: true }).filter({ visible: true })).toHaveValue('solo')
  await main(page).getByLabel(say('filter.queue'), { exact: true }).filter({ visible: true }).selectOption('flex')
  await openSolo(page, 'Profile')
  await expect(chosenQueue(page)).toHaveText('Flex 12')
  await stop()
})

/** Three accounts in turn, with their own champions. */
const TOGETHER: GameOptions[] = Array.from({ length: 48 }, (_, i) => ({
  queue: i % 6 === 0 ? FLEX : SOLO,
  win: i % 4 !== 0,
  championId: [103, 238, 7][i % 3],
  role: i % 3 === 1 ? 'TOP' : 'MIDDLE',
  gold: -80,
}))
const THREE: (Partial<FakePlayer> & { name: string })[] = [
  { name: 'Birke', level: 487, rank: rank('EMERALD', 'I', 42), otherRanks: { RANKED_FLEX_SR: rank('PLATINUM', 'II', 71) }, mastery: { 103: 312_000 } },
  { name: 'Rowan', level: 211, rank: rank('DIAMOND', 'IV', 5), mastery: { 103: 50_000, 238: 90_000 } },
  { name: 'Holunder', level: 40 },
]

test('@spec STAT-037.S1 STAT-037.S2 STAT-037.S3 STAT-037.S4 STAT-037.S5 STAT-037.S7 STAT-037.S8 STAT-024.S5 STAT-024.S6 several accounts: every box says that it is a sum, and a name leads to that account', async () => {
  test.setTimeout(150_000)
  const { app, page, stop } = await withGames(TOGETHER, THREE)
  const head = main(page).locator('.profileName')
  const ranks = box(page, 'profile.ranks')
  const mark = say('profile.combined.mark', { n: 3 })
  await expect(head).toContainText(say('profile.combined'))
  await expect(head).toContainText(say('profile.combined.of', { n: 3, all: 3 }))
  await expect(head.locator('.onlyAccount')).toHaveText(['Birke', 'Rowan', 'Holunder'])
  // Nothing that only one account has.
  await expect(head.locator('.level')).toHaveCount(0)
  await expect(head.getByRole('img')).toHaveCount(0)
  await expect(page.locator('.peak')).toHaveCount(0)
  await expect(box(page, 'profile.past')).toHaveCount(0)

  // The highest of each queue, and whose it is.
  await expect(ranks.getByRole('listitem')).toHaveText([/^Diamond IV5 LPSolo, Rowan/, /^Platinum II71 LPFlex, Birke/])
  await expect(record(page)).toHaveText(wonLost(36, 12))
  await expect(roles(page)).toHaveText([/^Mid32/, /^Top16/])
  await expect(champions(page).getByRole('row', { name: /^Ahri/ })).toContainText('362k')
  // Every game names its account, whatever the width.
  for (const width of [960, 1366, 1920]) {
    await resize(app, width, 760)
    await expect(games(page).locator('tbody [data-column="account"]')).toHaveCount(20)
    for (const cell of await games(page).locator('tbody [data-column="account"]').all()) await expect(cell).toBeVisible()
  }

  // The mark is on every box, says whose games these are, and can be reached by keyboard.
  await expect(ranks.getByRole('button', { name: say('profile.combined.ranks', { n: 3 }) })).toBeVisible()
  for (const key of ['stat.record', 'profile.roles', 'profile.champions', 'stat.recent']) {
    const button = box(page, key).getByRole('button', { name: mark })
    await expect(button, key).toBeVisible()
    await button.focus()
    await expect(page.getByRole('tooltip').filter({ visible: true }), key).toHaveText('Birke, Rowan, Holunder')
  }
  await head.click({ position: { x: 2, y: 2 } })
  await fits(app, page, 'several')

  // A tab: only the rank of its queue.
  await queueTab(page, 'Flex').click()
  await expect(ranks.getByRole('listitem')).toHaveText([/^Platinum II71 LPFlex, Birke/])
  await queueTab(page, 'All').click()

  // With two of three.
  await ticks(page).nth(2).uncheck()
  await expect(head).toContainText(say('profile.combined.of', { n: 2, all: 3 }))
  await expect(head.locator('.onlyAccount')).toHaveText(['Birke', 'Rowan'])
  await expect(box(page, 'stat.record').getByRole('button')).toHaveText(say('profile.combined.mark', { n: 2 }))

  // A name leads to this account alone, and "All" back.
  await games(page).getByRole('button', { name: 'Rowan', exact: true }).first().click()
  await expect(head.locator('strong')).toHaveText('Rowan')
  await expect(head.locator('.level')).toHaveText(say('profile.level', { level: 211 }))
  await expect(page.locator('.combined')).toHaveCount(0)
  await expect(games(page)).not.toContainText('Rowan')
  await expect(ticks(page).nth(0)).not.toBeChecked()
  await expect(ticks(page).nth(1)).toBeChecked()
  await expect(page.getByRole('heading', { level: 1 }).filter({ visible: true })).toBeFocused()
  await side(page).getByRole('button', { name: say('account.all') }).click()
  await expect(head).toContainText(say('profile.combined.of', { n: 3, all: 3 }))
  await ranks.getByRole('button', { name: 'Birke', exact: true }).press('Enter')
  await expect(head.locator('strong')).toHaveText('Birke')
  await side(page).getByRole('button', { name: say('account.all') }).click()

  await showGerman(app, page)
  await expect(page.locator('.profileName')).toContainText(TEXTS.de['profile.combined']!)
  await fits(app, page, 'several-de')
  await page.locator('.highestRanks').getByRole('button', { name: 'Birke', exact: true }).click()
  await expect(page.locator('.profileName strong')).toHaveText('Birke')
  await fits(app, page, 'one-de')
  await stop()
})

/** Twelve champions: the first has twelve games, the last one. */
const POOL = [103, 238, 7, 266, 122, 62, 59, 20, 222, 412, 64, 157]
const TWELVE: GameOptions[] = POOL.flatMap((championId, i) => Array.from({ length: 12 - i }, (_, j) => ({ championId, win: j % 2 === 0, queue: championId === 157 ? FLEX : SOLO })))

test('@spec STAT-011.S1 STAT-011.S3 STAT-011.S4 STAT-011.S5 STAT-011.S6 STAT-011.S7 the champions by games and by mastery, eight at first', async () => {
  test.setTimeout(90_000)
  const { app, page, stop } = await withGames(TWELVE, [{ name: 'Birke', mastery: { 64: 312_000, 103: 21_000, 99: 300_000 } }])
  const inBox = (name: string) => champions(page).getByRole('button', { name, exact: true })
  const row = (name: string) => champions(page).getByRole('row', { name: new RegExp(`^${name}`) })
  await expect(listed(page)).toHaveCount(8)
  await expect(listed(page).first()).toHaveText('Ahri')
  await inBox('All 12').click()
  await expect(listed(page)).toHaveCount(12)
  await expect(row('Lee Sin')).toContainText('312k')
  await expect(row('Zed').locator('td').last()).toHaveText('–')
  await champions(page).getByRole('button', { name: say('pool.mastery'), exact: true }).hover()
  await expect(page.getByText(say('pool.mastery.meaning')).filter({ visible: true })).toBeVisible()
  await inBox('Fewer').click()
  await expect(listed(page)).toHaveCount(8)

  // The most points first, and with them what was only played in other modes.
  await inBox(say('stat.mastery')).click()
  await expect(inBox(say('stat.mastery'))).toHaveAttribute('aria-pressed', 'true')
  await expect(listed(page).nth(0)).toHaveText('Lee Sin')
  await expect(listed(page).nth(1)).toHaveText('Lux')
  await expect(listed(page).nth(2)).toHaveText('Ahri')
  await expect(row('Lux').locator('td')).toHaveText(['–', '–', '–', '–', '300k'])
  await expect(inBox('All 13')).toBeVisible()
  await shoot(app, page, 'mastery')
  // In a queue, only what was played in it.
  await queueTab(page, 'Flex').click()
  await expect(listed(page)).toHaveText(['Yasuo'])
  await expect(champions(page).getByRole('button', { name: /^All / })).toHaveCount(0)
  await queueTab(page, 'All').click()
  // It stays while the app is open.
  await openSolo(page, 'Champion pool')
  await openSolo(page, 'Profile')
  await expect(inBox(say('stat.mastery'))).toHaveAttribute('aria-pressed', 'true')
  await expect(listed(page).first()).toHaveText('Lee Sin')
  await inBox(say('stat.mostPlayed')).press('Enter')
  await expect(listed(page).first()).toHaveText('Ahri')
  await stop()
})

test('@spec STAT-035.S5 STAT-037.S2 without a rank the page says so, and a period without a game keeps the rank', async () => {
  const { page, stop } = await withGames([{ startedAt: Date.now() - 45 * 86_400_000 }, { startedAt: Date.now() - 44 * 86_400_000 }], ['Birke', { name: 'Rowan', rank: rank('GOLD', 'III', 12) }])
  await ticks(page).nth(1).uncheck()
  await expect(box(page, 'profile.rankAndRecord')).toContainText(say('rank.none.yet'))
  await ticks(page).nth(1).check()
  await expect(box(page, 'profile.ranks').getByRole('listitem')).toHaveCount(1)
  await choosePeriod(page, 'days30')
  await expect(main(page)).toContainText(say('stat.empty.filtered'))
  await expect(box(page, 'profile.ranks')).toContainText('Gold III')
  await expect(record(page)).toHaveCount(0)
  await stop()
})

test('@spec STAT-005.S1 STAT-011.S1 the longest champion name and the longest numbers have room at every width', async () => {
  const longest: GameOptions = { role: 'MIDDLE', championId: 20, against: { MIDDLE: 20 }, kills: 12, deaths: 11, assists: 14, gold: -1234 }
  const { app, page, stop } = await withGames(Array.from({ length: 26 }, (_, i) => ({ ...longest, queue: i % 2 ? FLEX : SOLO })), ['Birke', 'Zwerg'])
  const name = games(page).locator('tbody tr').first().locator('[data-column="champion"]')
  await expect(name).toContainText('Nunu & Willump')
  for (const width of [960, 1024, 1100, 1200, 1280, 1366, 1500, 1600, 1920]) {
    await resize(app, width, 768)
    await page.waitForTimeout(100)
    expect.soft(await cutOff(page), `at ${width}`).toEqual([])
  }
  await stop()
})
