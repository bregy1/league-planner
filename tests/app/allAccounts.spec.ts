// All accounts of a player side by side. spec: STAT-038
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import type { FakePlayer, GameOptions } from '../fakeRiot'
import { withGames } from './seed'
import { cardOf, choosePeriod, cutOff, openSolo, openTeamPage, playersOf, queueTab, record, resize, say, seedTeams, shoot, showGerman, teamRow, TEXTS, withSeed, wonLost, type SeedTeam } from './teamSeed'

const [SOLO, FLEX] = [420, 440]
const rank = (tier: string, division: string, leaguePoints: number) => ({ tier, rank: division, leaguePoints, wins: 30, losses: 20 })

const side = (page: Page) => page.getByRole('navigation', { name: say('nav.label') })
const tick = (page: Page, name: string) => side(page).getByRole('checkbox', { name: say('account.tick', { name }), exact: true })
const head = (page: Page) => page.getByRole('main').locator('.profileName').filter({ visible: true })
const view = (page: Page, key: string) => head(page).getByRole('group', { name: say('profile.view') }).getByRole('button', { name: say(key), exact: true })
const box = (page: Page, key: string) => page.getByRole('region', { name: say(key), exact: true }).filter({ visible: true })
const table = (page: Page) => box(page, 'profile.accounts')
const matrix = (page: Page) => box(page, 'profile.accounts.champions')
const rows = (page: Page) => table(page).locator('tbody tr')
const row = (page: Page, name: string) => table(page).getByRole('row', { name: new RegExp(`^${name}`) })
const cell = (page: Page, name: string, column: string) => row(page, name).locator(`[data-column="${column}"]`)
const names = (page: Page) => rows(page).locator('.onlyAccount')
const heading = (page: Page, column: string) => table(page).locator(`thead [data-column="${column}"]`)

async function fits(app: ElectronApplication, page: Page, name: string) {
  for (const [width, height] of [[960, 700], [1366, 768], [1920, 1080]] as const) {
    await resize(app, width, height)
    await page.waitForTimeout(150)
    expect.soft(await cutOff(page), `${name} at ${width}`).toEqual([])
    if (process.env.LTP_SHOTS) await page.screenshot({ path: `${process.env.LTP_SHOTS}/${name}-${width}.png` })
  }
}

/** The fourth has a level that is far too low for its rank. */
const FOUR: (Partial<FakePlayer> & { name: string })[] = [
  { name: 'Birke', level: 487, rank: rank('EMERALD', 'I', 42), otherRanks: { RANKED_FLEX_SR: rank('PLATINUM', 'II', 71) } },
  { name: 'Rowan', level: 211, rank: rank('DIAMOND', 'IV', 5) },
  { name: 'Holunder', level: 95 },
  { name: 'Schwarzpappel', level: 38, rank: rank('MASTER', 'I', 112) },
]
/** 60 games, 15 of each account in turn. The third plays Flex only, the fourth nothing but Zed. */
const GAMES: GameOptions[] = Array.from({ length: 60 }, (_, i) => {
  const [account, n] = [i % 4, Math.floor(i / 4)]
  return {
    queue: account === 2 ? FLEX : SOLO,
    win: n % 5 < [2, 3, 1, 4][account]!,
    championId: account === 3 ? 238 : [103, 103, 7, 266, 238][n % 5],
    role: account === 1 ? 'TOP' : n % 5 === 4 ? 'JUNGLE' : 'MIDDLE',
    minutes: [30, 25, 35, 20][account],
  }
})

test('@spec STAT-038.S1 STAT-038.S2 STAT-038.S3 STAT-038.S4 STAT-038.S5 STAT-038.S6 STAT-038.S7 STAT-038.S9 the own accounts side by side', async () => {
  test.setTimeout(150_000)
  const { app, page, stop } = await withGames(GAMES, FOUR)
  await expect(view(page, 'profile.view.profile')).toHaveAttribute('aria-pressed', 'true')
  await resize(app, 1920, 1080)
  // At the right of the head, by keyboard as well.
  await view(page, 'profile.accounts').press('Enter')
  await expect(view(page, 'profile.accounts')).toHaveAttribute('aria-pressed', 'true')
  const right = await view(page, 'profile.accounts').boundingBox()
  expect(right!.x).toBeGreaterThan(1500)
  await expect(head(page)).toContainText(say('profile.accounts.mine'))
  await expect(head(page)).toContainText(say('profile.accounts.ticked', { all: 4, n: 4 }))

  // One row for each, in the order of the sidebar.
  await expect(names(page)).toHaveText(['Birke', 'Rowan', 'Holunder', 'Schwarzpappel'])
  await expect(cell(page, 'Birke', 'name')).toContainText(say('profile.accounts.main'))
  await expect(cell(page, 'Schwarzpappel', 'name').getByRole('button', { name: say('smurf.sure') })).toBeVisible()
  await expect(cell(page, 'Rowan', 'name')).toHaveText('Rowan')
  await expect(cell(page, 'Birke', 'level')).toHaveText('487')
  await expect(cell(page, 'Birke', 'solo')).toHaveText('Emerald I42 LP')
  await expect(cell(page, 'Birke', 'flex')).toHaveText('Platinum II71 LP')
  await expect(cell(page, 'Birke', 'peak')).toContainText('Emerald I')
  await expect(cell(page, 'Holunder', 'solo')).toHaveText('–')
  await expect(cell(page, 'Birke', 'games')).toHaveText('1525%')
  await expect(cell(page, 'Birke', 'record')).toHaveText('6–9')
  await expect(cell(page, 'Birke', 'winRate')).toHaveText('40.0%')
  await expect(cell(page, 'Birke', 'kda')).toHaveText(/^\d+\.\d\d$/)
  await expect(cell(page, 'Birke', 'role')).toHaveText('Mid 80%')
  await expect(cell(page, 'Birke', 'champions').getByRole('img')).toHaveText(['6', '3', '3'])
  await expect(cell(page, 'Birke', 'champions').getByRole('img').first()).toHaveAttribute('aria-label', 'Ahri, 6 games')
  await expect(cell(page, 'Birke', 'time')).toHaveText('7 h 30 min')
  await expect(cell(page, 'Birke', 'last')).toHaveText(/^(today|yesterday)$/)

  // Together: sums, the highest ranks, and nothing where neither makes sense.
  const together = say('profile.combined.mark', { n: 4 })
  await expect(table(page).locator('tfoot').getByRole('button', { name: together })).toBeVisible()
  await expect(cell(page, together, 'games')).toHaveText('60')
  await expect(cell(page, together, 'record')).toHaveText('30–30')
  await expect(cell(page, together, 'solo')).toHaveText('Master112 LP')
  await expect(cell(page, together, 'flex')).toHaveText('Platinum II71 LP')
  await expect(cell(page, together, 'time')).toHaveText('1 d 3 h')
  for (const column of ['level', 'peak', 'last']) await expect(cell(page, together, column), column).toHaveText('')

  // Champions: all together first, then each account.
  await expect(matrix(page).locator('thead th')).toHaveText(['Champion', say('profile.combined.column'), 'Birke', 'Rowan', 'Holunder', 'Schwarzpappel'])
  await expect(matrix(page).locator('tbody tr').first()).toHaveText(/^Zed.*24.*3.*3.*3.*15$/)
  await expect(matrix(page).getByRole('row', { name: /^Ahri/ }).locator('td').last()).toHaveText('–')
  await matrix(page).getByRole('button', { name: 'Birke', exact: true }).click()
  await expect(matrix(page).locator('tbody tr').first()).toContainText('Ahri')

  // The order can be changed; a missing value is last, and the third click brings the first order back.
  await heading(page, 'solo').getByRole('button').click()
  await expect(names(page)).toHaveText(['Schwarzpappel', 'Rowan', 'Birke', 'Holunder'])
  await heading(page, 'solo').getByRole('button').click()
  await expect(names(page)).toHaveText(['Birke', 'Rowan', 'Schwarzpappel', 'Holunder'])
  await heading(page, 'solo').getByRole('button').click()
  await expect(names(page)).toHaveText(['Birke', 'Rowan', 'Holunder', 'Schwarzpappel'])
  for (const column of ['name', 'level', 'flex', 'peak', 'games', 'record', 'winRate', 'kda', 'role', 'time', 'last']) {
    await heading(page, column).getByRole('button').press('Enter')
    await expect(heading(page, column), column).toHaveAttribute('aria-sort', /ending$/)
  }

  // Not ticked: below the others in every order, and not in the sum.
  await tick(page, 'Schwarzpappel').uncheck()
  await expect(cell(page, 'Schwarzpappel', 'name')).toContainText(say('profile.accounts.off'))
  await expect(cell(page, 'Schwarzpappel', 'games')).toHaveText('15')
  await expect(cell(page, say('profile.combined.mark', { n: 3 }), 'games')).toHaveText('45')
  await expect(cell(page, 'Birke', 'games')).toHaveText('1533%')
  await expect(matrix(page).locator('thead th')).toHaveText(['Champion', say('profile.combined.column'), 'Birke', 'Rowan', 'Holunder'])
  for (let i = 0; i < 2; i++) {
    await heading(page, 'solo').getByRole('button').click()
    await expect(names(page).last()).toHaveText('Schwarzpappel')
  }
  const colour = (name: string) => cell(page, name, 'games').evaluate((element) => getComputedStyle(element).color)
  expect(await colour('Schwarzpappel')).not.toBe(await colour('Birke'))
  await page.getByRole('heading', { level: 1 }).filter({ visible: true }).click()
  await fits(app, page, 'accounts')

  // The less important columns go, these stay.
  await resize(app, 960, 700)
  for (const column of ['name', 'solo', 'games', 'record', 'winRate']) await expect(cell(page, 'Birke', column), column).toBeVisible()
  await expect(cell(page, 'Birke', 'level')).toBeHidden()

  // A queue and a period.
  await queueTab(page, 'Flex').click()
  await expect(cell(page, 'Holunder', 'games')).toHaveText('15100%')
  await expect(cell(page, 'Birke', 'games')).toHaveText('–')
  await expect(cell(page, 'Birke', 'solo')).toHaveText('Emerald I42 LP')
  await queueTab(page, 'All').click()
  await choosePeriod(page, 'days30')
  await expect(cell(page, 'Birke', 'games')).toHaveText('1533%')

  // A champion opens its page, and the way back leads here.
  await matrix(page).getByRole('button', { name: 'Ahri', exact: true }).click()
  await page.getByRole('button', { name: say('nav.back') }).filter({ visible: true }).click()
  await expect(table(page)).toBeVisible()
  // It is still so after another page.
  await openSolo(page, 'Champion pool')
  await openSolo(page, 'Profile')
  await expect(names(page)).toHaveCount(4)

  // A name leads to the profile of this account alone.
  await names(page).getByText('Rowan').click()
  await expect(table(page)).toHaveCount(0)
  await expect(head(page).locator('strong')).toHaveText('Rowan')
  await expect(tick(page, 'Birke')).not.toBeChecked()
  await expect(page.getByRole('heading', { level: 1 }).filter({ visible: true })).toBeFocused()
  // With one of several ticked there is nothing to add up.
  await view(page, 'profile.accounts').click()
  await expect(rows(page)).toHaveCount(4)
  await expect(names(page).first()).toHaveText('Rowan')
  await expect(table(page).locator('tfoot')).toHaveCount(0)
  await expect(matrix(page).locator('thead th')).toHaveText(['Champion', 'Rowan'])
  await side(page).getByRole('button', { name: say('account.all') }).click()

  await showGerman(app, page)
  await page.getByRole('button', { name: TEXTS.de['profile.accounts']!, exact: true }).click()
  await expect(page.locator('.sideBySide tfoot')).toBeVisible()
  await fits(app, page, 'accounts-de')
  await stop()
})

test('@spec STAT-038.S9 many accounts with long names and large numbers fit into every window', async () => {
  test.setTimeout(90_000)
  const long = ['Wacholderbeeren', 'Schwarzpappeln', 'Mammutbaumwald', 'Kastanienbaeume', 'Zitterpappelhain', 'Haselnussstrauch', 'Rosskastanien'].map((name, i) => ({
    ...{ name, level: 60 + 90 * i },
    ...(i !== 3 && { rank: rank(['GRANDMASTER', 'EMERALD', 'PLATINUM'][i % 3]!, 'III', 1_024), otherRanks: { RANKED_FLEX_SR: rank('GRANDMASTER', 'I', 1_024) } }),
  }))
  const { app, page, stop } = await withGames(Array.from({ length: 35 }, (_, i) => ({ championId: [20, 136, 103][i % 3], role: 'UTILITY' })), long)
  await view(page, 'profile.accounts').click()
  await expect(rows(page)).toHaveCount(7)
  // So many games would take minutes to write.
  await page.evaluate(() => {
    const put = (selector: string, text: string) => document.querySelectorAll(`.sideBySide ${selector}`).forEach((element) => (element.firstChild!.textContent = text))
    put('td[data-column="games"]', '12,345')
    put('.wins', '1,612')
    put('.losses', '1,598')
    put('td[data-column="time"]', '134 d 22 h')
    document.querySelectorAll('.faces > span').forEach((face) => (face.lastChild!.textContent = '1,312'))
    document.querySelectorAll('.byAccount .number small').forEach((games) => (games.textContent = '1,312'))
  })
  await fits(app, page, 'accounts-many')
  await stop()
})

test('@spec STAT-038.S1 with one account there is no switch', async () => {
  const { page, stop } = await withGames([{}], ['Birke'])
  await expect(head(page)).toContainText('Birke')
  await expect(page.getByRole('button', { name: say('profile.accounts'), exact: true })).toHaveCount(0)
  await stop()
})

test('@spec STAT-038.S8 STAT-038.S3 a player of a team: their accounts and their own ticks', async () => {
  const ENEMY: SeedTeam = {
    ...{ kind: 'enemy', name: 'Alpenfalken', inDays: 3 },
    players: [
      {
        ...{ name: 'Pfeffer', role: 'BOTTOM', rank: { tier: 'PLATINUM', rank: 'I', leaguePoints: 40 } },
        games: [{ champion: 222, games: 24, wins: 15 }],
        second: { name: 'Pfefferminz', level: 60, rank: { tier: 'EMERALD', rank: 'III', leaguePoints: 40 }, games: [{ champion: 103, games: 10, wins: 2, role: 'MIDDLE' }] },
      },
      { name: 'Lawine', role: 'JUNGLE', games: [{ champion: 64, games: 6, wins: 3 }] },
    ],
  }
  const { app, page, stop } = await withSeed((folder, riot) => seedTeams(folder, riot, [ENEMY]))
  await openTeamPage(page, 'Teams')
  await teamRow(page, 'Alpenfalken').click()
  await cardOf(playersOf(page, 'Alpenfalken'), 'Pfeffer').getByRole('button', { name: 'Pfeffer', exact: true }).click()
  await view(page, 'profile.accounts').click()
  await expect(head(page).locator('strong')).toHaveText('Pfeffer')
  await expect(names(page)).toHaveText(['Pfeffer', 'Pfefferminz'])
  await expect(cell(page, say('profile.combined.mark', { n: 2 }), 'games')).toHaveText('34')
  await fits(app, page, 'accounts-player')
  // A queue without a game: the ranks stay, and it says why there are no numbers.
  await queueTab(page, 'Flex').click()
  await expect(cell(page, 'Pfefferminz', 'solo')).toHaveText('Emerald III40 LP')
  await expect(cell(page, say('profile.combined.mark', { n: 2 }), 'games')).toHaveText('–')
  await expect(page.getByText(say('stat.empty.filtered.title')).filter({ visible: true })).toBeVisible()
  await expect(matrix(page)).toHaveCount(0)
  await queueTab(page, 'All').click()
  await resize(app, 1366, 768)
  await tick(page, 'Pfeffer').uncheck()
  await expect(names(page)).toHaveText(['Pfefferminz', 'Pfeffer'])
  // The one beside it has a single account.
  await page.getByRole('button', { name: say('nav.back') }).filter({ visible: true }).click()
  await cardOf(playersOf(page, 'Alpenfalken'), 'Lawine').getByRole('button', { name: 'Lawine', exact: true }).click()
  await expect(head(page)).toContainText('Lawine')
  await expect(page.getByRole('button', { name: say('profile.accounts'), exact: true })).toHaveCount(0)
  await page.getByRole('navigation', { name: say('tabs.label') }).getByRole('button', { name: say('profile.tab', { name: 'Pfeffer' }), exact: true }).click()
  await names(page).getByText('Pfeffer', { exact: true }).click()
  await expect(record(page)).toHaveText(wonLost(15, 9))
  await shoot(app, page, 'accounts-player-one')
  await stop()
})
