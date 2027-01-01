// The peak of this season and the ranks of earlier ones, from OP.GG (SCR-overview, SCR-profile). spec: STAT-030
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { opggProfile } from '../fakeSources'
import { launch } from './helpers'
import { withGames } from './seed'
import { cardOf, cutOff, openTeamPage, playersOf, queueTab, resize, say, seedTeams, showGerman, teamRow, withSeed, type SeedTeam } from './teamSeed'

const rank = (tier: string, division: string, leaguePoints: number) => ({ tier, rank: division, leaguePoints, wins: 30, losses: 20 })
const past = (page: Page) => page.getByRole('region', { name: say('profile.past'), exact: true }).filter({ visible: true })
const peak = (page: Page) => page.locator('.peak').filter({ visible: true })
const ticks = (page: Page) => page.getByRole('navigation', { name: say('nav.label') }).getByRole('checkbox')
const again = (page: Page) => past(page).getByRole('button', { name: say('data.tryAgain') })
const footer = (page: Page) => page.getByRole('contentinfo')

/** Twelve years, two of them with splits, one of them without a rank. */
const MANY = opggProfile(
  [
    ...([[31, 'EMERALD', 1, 88], [29, 'EMERALD', 3, 20], [27, 'DIAMOND', 4, 5], [25, 'EMERALD', 4, 1], [23, 'PLATINUM', 2, 30], [21, 'PLATINUM', 3, 9]] as const),
    ...([[19, 'PLATINUM', 1, 4], [17, 'GOLD', 1, 77], [15, null, null, null], [13, 'GOLD', 3, 12], [11, 'SILVER', 1, 60], [7, 'SILVER', 2, 0], [3, 'BRONZE', null, null]] as const),
  ].map((each) => [...each] as [number, string | null, number | null, number | null]),
  [[31, 'GRANDMASTER', 1, 612, '2025-08-03T10:00:00+09:00']],
  [33, 'DIAMOND', 2, 61, '2026-05-02T10:00:00+09:00'],
)

async function fits(app: ElectronApplication, page: Page, name: string) {
  for (const [width, height] of [[960, 700], [1366, 768], [1920, 1080]] as const) {
    await resize(app, width, height)
    await page.waitForTimeout(150)
    expect.soft((await cutOff(page)).filter((each) => each !== 'cut: Nunu & Willump'), `${name} at ${width}`).toEqual([])
    if (process.env.LTP_SHOTS) await page.screenshot({ path: `${process.env.LTP_SHOTS}/${name}-${width}.png` })
  }
}

test('@spec STAT-030.S1 STAT-030.S2 STAT-030.S3 STAT-030.S4 STAT-030.S5 STAT-030.S6 STAT-030.S7 one own account: OP.GG is asked once, and what it says stays when it fails', async () => {
  test.setTimeout(150_000)
  const games = Array.from({ length: 24 }, (_, i) => ({ queue: i % 4 === 0 ? 440 : 420, win: i % 3 !== 0 }))
  const { riot, folder, app, page, stop } = await withGames(games, [
    { name: 'Birke', rank: rank('EMERALD', 'I', 42), otherRanks: { RANKED_FLEX_SR: rank('GOLD', 'II', 71) } },
    { name: 'Rowan', rank: rank('GOLD', 'I', 3) },
  ], { isTicked: false })
  const asked = () => riot.sources.profileRequests.map(({ player }) => player)
  // Without a ticked account there is neither a peak nor a past season, and nobody is asked.
  await expect(peak(page)).toHaveCount(0)
  await expect(past(page)).toHaveCount(0)
  expect(asked()).toEqual([])

  // The page is there while OP.GG is asked. Until then the peak is what the app has seen.
  riot.sources.profiles.set('Birke#EUW', MANY)
  riot.slow = 1_500
  await ticks(page).nth(0).check()
  await expect(past(page)).toContainText(say('profile.past.asking'))
  await expect(peak(page)).toContainText('Solo peak Emerald I, 42 LP')
  await expect(peak(page)).toContainText('Watching since')
  riot.slow = 0
  await expect(past(page).getByRole('listitem')).toHaveText([
    /^2025Emerald Ipeak GM/, /^2024Emerald IIIpeak D4$/, '2023Platinum II', '2022Platinum I', '2021Gold I', '2019Gold III', '2018Silver I', '2017Silver II', '2013Bronze',
  ])
  await expect(past(page)).toContainText('Solo, final rank')
  await expect(peak(page)).toContainText('Solo peak Diamond II, 61 LP')
  await expect(peak(page)).not.toContainText('Watching since')
  await expect(again(page)).toHaveCount(0)
  await expect(footer(page)).toContainText('Sources okay')
  expect(asked()).toEqual(['Birke#EUW'])
  await fits(app, page, 'past')

  // In "Flex" the peak is that of flex, and the seasons before are those of solo and say so.
  await queueTab(page, 'Flex').click()
  await expect(peak(page)).toContainText('Flex peak Gold II, 71 LP')
  await expect(past(page)).toContainText('Solo, final rank')
  await expect(past(page).getByRole('listitem')).toHaveCount(9)
  await queueTab(page, 'All').click()
  await showGerman(page)
  await fits(app, page, 'past-de')
  // The rest is read in English again, after the restarts as well.
  await page.evaluate(() => window.api.setLanguage('en'))

  // Nobody is asked twice.
  await stop({ keepRiot: true })
  let running = await launch(folder, riot.url)
  await expect(past(running.page).getByRole('listitem')).toHaveCount(9)
  await running.page.waitForTimeout(500)
  expect(asked()).toEqual(['Birke#EUW'])

  // The other one, while OP.GG is down. The player tries again with the keyboard.
  riot.sources.profileFault = () => ({ status: 500 })
  await ticks(running.page).nth(0).uncheck()
  await ticks(running.page).nth(1).check()
  await expect(past(running.page)).toContainText(say('profile.past.failed'))
  await expect(peak(running.page)).toContainText('Gold I, 3 LP')
  await expect(footer(running.page)).toContainText('OP.GG not working')
  await fits(running.app, running.page, 'past-failed')
  riot.sources.profiles.set('Rowan#EUW', MANY.replace('"GRANDMASTER"', '"COPPER"'))
  riot.sources.profileFault = undefined
  await again(running.page).press('Enter')
  // An answer the app cannot read: no rank from it.
  await expect(past(running.page)).toContainText(say('profile.past.unreadable'))
  await expect(past(running.page).getByRole('listitem')).toHaveCount(0)
  expect(asked()).toEqual(['Birke#EUW', 'Rowan#EUW', 'Rowan#EUW'])
  await running.stop()

  // Later it can be asked once more, and the keyboard goes on from the box.
  running = await launch(folder, riot.url)
  riot.sources.profiles.set('Rowan#EUW', MANY)
  await again(running.page).press('Enter')
  await expect(past(running.page).getByRole('listitem')).toHaveCount(9)
  await expect(running.page.getByRole('heading', { name: say('profile.past') })).toBeFocused()
  await running.stop()
  riot.close()
})

test('@spec STAT-030.S11 STAT-030.S12 STAT-037.S1 STAT-037.S5 STAT-037.S8 several accounts: the highest of each season, and whose it is', async () => {
  test.setTimeout(150_000)
  const games = Array.from({ length: 30 }, (_, i) => ({ queue: 420, win: i % 3 !== 0 }))
  const { riot, app, page, stop } = await withGames(
    games,
    [
      { name: 'Birke', rank: rank('EMERALD', 'I', 42) },
      { name: 'Schwarzpappel', rank: rank('GOLD', 'I', 3) },
      { name: 'Holunder', rank: rank('GOLD', 'IV', 3) },
    ],
    { before: (fake) => {
      fake.sources.profiles.set('Birke#EUW', MANY)
      fake.sources.profiles.set('Schwarzpappel#EUW', opggProfile([[31, 'DIAMOND', 4, 12], [29, 'GOLD', 1, 3]], [], [33, 'GOLD', 1, 3, '2026-05-02T10:00:00+09:00']))
      fake.sources.profileFault = (player) => (player === 'Holunder#EUW' ? { status: 500 } : undefined)
    } },
  )
  const rows = past(page).getByRole('listitem')
  await expect(past(page)).toContainText('Holunder: No answer from OP.GG')
  await expect(past(page)).toContainText(say('profile.combined.ranks', { n: 3 }))
  await expect(past(page)).toContainText('Solo, final rank')
  await expect(rows.nth(0)).toHaveText(/^2025Diamond IVpeak GMSchwarzpappelpeak on Birke$/)
  await expect(rows.nth(1)).toHaveText(/^2024Emerald IIIpeak D4Birke$/)
  await expect(peak(page)).toHaveCount(0)
  await fits(app, page, 'past-together')

  // Only the one without an answer is asked again.
  const before = riot.sources.profileRequests.length
  riot.sources.profileFault = undefined
  riot.sources.profiles.set('Holunder#EUW', opggProfile([[31, 'MASTER', 1, 120]], [], [33, 'GOLD', 4, 3, '2026-05-02T10:00:00+09:00']))
  await again(page).click()
  await expect(rows.nth(0)).toHaveText(/^2025Masterpeak GMHolunderpeak on Birke$/)
  await expect(again(page)).toHaveCount(0)
  expect(riot.sources.profileRequests.slice(before).map(({ player }) => player)).toEqual(['Holunder#EUW'])

  // The same stands in the view of all accounts.
  await page.getByRole('button', { name: say('profile.accounts'), exact: true }).click()
  await expect(rows).toHaveCount(9)
  await expect(rows.nth(0)).toContainText('Holunder')
  await past(page).scrollIntoViewIfNeeded()
  await fits(app, page, 'past-all')

  // A name leads to this account alone.
  await rows.nth(0).getByRole('button', { name: 'Holunder' }).click()
  await expect(rows).toHaveText([/^2025Master$/])
  await ticks(page).nth(0).check()
  await ticks(page).nth(1).check()
  await showGerman(page)
  await fits(app, page, 'past-together-de')
  await stop()
})

test('@spec STAT-030.S1 STAT-030.S2 a player of a team: only the accounts that are shown', async () => {
  const enemy: SeedTeam = {
    ...{ kind: 'enemy', name: 'Alpenfalken', inDays: 3 },
    players: [
      { name: 'Pfeffer', role: 'BOTTOM', rank: rank('PLATINUM', 'I', 40), games: [{ champion: 222, games: 6, wins: 3 }], second: { name: 'Pfefferminz', level: 60, games: [{ champion: 103, games: 6, wins: 2 }] } },
      { name: 'Lawine', role: 'JUNGLE', rank: rank('DIAMOND', 'IV', 1), games: [{ champion: 64, games: 6, wins: 3 }] },
    ],
  }
  const { riot, page, stop } = await withSeed((folder, fake) => seedTeams(folder, fake, [enemy]))
  const asked = () => riot.sources.profileRequests.map(({ player }) => player)
  riot.sources.profiles.set('Lawine#EUW', MANY)
  await openTeamPage(page, 'Teams')
  await teamRow(page, 'Alpenfalken').click()
  await cardOf(playersOf(page, 'Alpenfalken'), 'Lawine').getByRole('button', { name: 'Lawine', exact: true }).click()
  await expect(past(page).getByRole('listitem')).toHaveCount(9)
  expect(asked()).toEqual(['Lawine#EUW'])
  await page.getByRole('button', { name: say('nav.back') }).click()
  await cardOf(playersOf(page, 'Alpenfalken'), 'Pfeffer').getByRole('button', { name: 'Pfeffer', exact: true }).click()
  await expect(page.locator('.highestRanks').filter({ visible: true })).toBeVisible()
  // OP.GG knows neither of these two, and is asked with a pause in between.
  await expect(past(page)).toContainText(say('profile.past.none'), { timeout: 30_000 })
  expect(asked()).toEqual(['Lawine#EUW', 'Pfeffer#EUW', 'Pfefferminz#EUW'])
  await ticks(page).nth(1).uncheck()
  await expect(past(page)).toContainText(say('profile.past.none'))
  await expect(past(page)).not.toContainText(say('profile.combined.ranks', { n: 2 }))
  expect(asked()).toHaveLength(3)
  await stop()
})
