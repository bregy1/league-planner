// The profile of a player of a team (SCR-profile), and the name and symbol of Face-off.
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { addAccount, showStatistics, updated } from './helpers'
import { cardOf, champions, chosenQueue, cutOff, deleteTeam, enterEnemy, openAnalysis, openSolo, openTeamPage, playersOf, queueTab, record, resize, say, seedTeams, shoot, teamRow, withSeed, wonLost, type SeedPlayer, type SeedTeam, choosePeriod, periodButton } from './teamSeed'

const [AATROX, DARIUS, YASUO, LEE, AHRI, LUX, JINX] = [266, 122, 157, 64, 103, 99, 222]
const rank = (tier: string, division = 'II') => ({ tier, rank: division, leaguePoints: 40 })

/** Two accounts: 30 games with 18 wins, and 10 games with 2 wins. */
const PFEFFER: SeedPlayer = {
  ...{ name: 'Pfeffer', role: 'BOTTOM', rank: rank('PLATINUM', 'I') },
  games: [{ champion: JINX, games: 24, wins: 15 }, { champion: LUX, games: 6, wins: 3 }],
  second: { name: 'Pfefferminz', level: 60, rank: rank('EMERALD', 'III'), games: [{ champion: AHRI, games: 10, wins: 2, role: 'MIDDLE' }] },
}
const ENEMY: SeedTeam = {
  ...{ kind: 'enemy', name: 'Alpenfalken', inDays: 3 },
  players: [PFEFFER, { name: 'Lawine', role: 'JUNGLE', rank: rank('DIAMOND', 'IV'), games: [{ champion: LEE, games: 12, wins: 6 }] }],
}
const OWN: SeedTeam = { kind: 'own', name: '', players: [{ name: 'Steinbock', role: 'TOP', games: [{ champion: DARIUS, games: 8, wins: 5 }, { champion: AATROX, games: 4, wins: 1 }] }] }

const title = (page: Page, name: string) => page.getByRole('heading', { level: 1, name, exact: true })
const back = (page: Page) => page.getByRole('button', { name: say('nav.back') })
const side = (page: Page) => page.getByRole('navigation', { name: say('nav.label') })
const ticks = (page: Page) => side(page).getByRole('checkbox')
const tick = (page: Page, name: string) => side(page).getByRole('checkbox', { name: say('account.tick', { name }), exact: true })
const tabs = (page: Page) => page.getByRole('navigation', { name: say('tabs.label') })
const tab = (page: Page, name: string) => tabs(page).getByRole('button', { name, exact: true })
const main = (page: Page) => page.getByRole('main')

async function fits(app: ElectronApplication, page: Page, name: string) {
  for (const [width, height] of [[960, 600], [1366, 768]] as const) {
    await resize(app, width, height)
    expect(await cutOff(page), `${name} at ${width}`).toEqual([])
  }
}

async function openProfile(page: Page, team: string, player: string) {
  await openTeamPage(page, 'Teams')
  await teamRow(page, team).click()
  await cardOf(playersOf(page, team), player).getByRole('button', { name: player, exact: true }).click()
  await expect(title(page, player)).toBeVisible()
}

test('@spec SCOUT-037.S1 SCOUT-037.S2 SCOUT-037.S3 SCOUT-037.S4 SCOUT-037.S6 SCOUT-021.S2 SCOUT-032.S2 STAT-037.S5 STAT-037.S6 STAT-011.S2 a player as a profile, with their accounts in the sidebar', async () => {
  test.setTimeout(90_000)
  const { app, page, stop } = await withSeed((folder, riot) => seedTeams(folder, riot, [OWN, ENEMY]))
  await openTeamPage(page, 'Teams')
  await expect(ticks(page)).toHaveCount(0)
  await openProfile(page, 'Alpenfalken', 'Pfeffer')
  // The keyboard goes on from the title.
  await expect(title(page, 'Pfeffer')).toBeFocused()
  await expect(ticks(page)).toHaveCount(2)
  for (const name of ['Pfeffer', 'Pfefferminz']) await expect(tick(page, name)).toBeChecked()
  await expect(side(page).locator('.who').first()).toContainText('P1')
  await expect(side(page).locator('.who .smurf')).toHaveText(say('smurf.sure'))
  await expect(side(page).getByRole('button', { name: say('account.add') })).toHaveCount(0)
  // The menu of an account of somebody else has the links only.
  await expect(side(page).getByRole('button', { name: say('account.remove') })).toHaveCount(0)
  await expect(record(page)).toHaveText(wonLost(20, 20))
  await expect(main(page)).toContainText('2 accounts, 40 games')
  // Several accounts of one player: their name stays, and it says that they stand together.
  const head = main(page).locator('.profileName')
  await expect(head.locator('strong')).toHaveText('Pfeffer')
  await expect(head).toContainText(say('profile.combined'))
  await expect(head).toContainText(say('profile.combined.of', { n: 2, all: 2 }))
  await expect(page.locator('.highestRanks > li')).toHaveText([/^Emerald III40 LPSolo, Pfefferminz/])
  // Nothing compares, and nothing leads to pages that only the own accounts have.
  await expect(page.locator('.pl-head')).toHaveCount(0)
  await expect(main(page)).not.toContainText(say('comparison.takes'))
  await expect(main(page).getByRole('button', { name: say('stat.mostPlayed.open') })).toHaveCount(0)
  await shoot(app, page, 'profile')
  await fits(app, page, 'profile')

  // Every number follows the ticks, by keyboard as well.
  await tick(page, 'Pfefferminz').press('Space')
  await expect(record(page)).toHaveText(wonLost(18, 12))
  await expect(main(page)).toContainText('1 account, 30 games')
  await expect(page.locator('.bestRank')).toContainText('Platinum I')
  await expect(page.locator('.combined')).toHaveCount(0)
  await expect(head.locator('.level')).toHaveCount(1)
  await shoot(app, page, 'profile-one-ticked')
  await side(page).getByRole('button', { name: say('account.all') }).click()
  await expect(record(page)).toHaveText(wonLost(20, 20))
  await head.getByRole('button', { name: 'Pfeffer', exact: true }).click()
  await expect(record(page)).toHaveText(wonLost(18, 12))
  // A click on the name shows only this account.
  await side(page).getByRole('button', { name: 'Pfefferminz', exact: true }).click()
  await expect(record(page)).toHaveText(wonLost(2, 8))
  // The heading stays the player, and the account is named below it.
  await expect(head.locator('strong')).toHaveText('Pfeffer')
  await expect(head.locator('small')).toHaveText('Pfefferminz · EUW')

  await queueTab(page, 'Solo').click()
  await choosePeriod(page, 'all')
  const champion = champions(page).getByRole('button', { name: 'Ahri' })
  await champion.click()
  await expect(title(page, 'Ahri')).toBeFocused()
  await expect(main(page)).toContainText('1 account, 10 games')
  await expect(main(page).getByLabel(say('filter.queue'), { exact: true }).filter({ visible: true })).toHaveValue('solo')
  await expect(ticks(page)).toHaveCount(2)
  // Nothing calls them "my" numbers.
  await expect(page.getByRole('region', { name: say('stat.numbers') }).filter({ visible: true })).toContainText(say('champion.average_profile'))
  await expect(page.getByRole('region', { name: say('stat.numbers') }).filter({ visible: true })).not.toContainText(say('champion.average'))
  await shoot(app, page, 'profile-champion')
  await back(page).click()
  await expect(title(page, 'Pfeffer')).toBeVisible()
  await expect(champion).toBeFocused()
  await expect(tick(page, 'Pfeffer')).not.toBeChecked()
  await expect(chosenQueue(page)).toHaveText('Solo 10')

  await side(page).getByRole('button', { name: say('account.all') }).click()
  await champions(page).getByRole('button', { name: 'Jinx' }).click()
  await expect(title(page, 'Jinx')).toBeFocused()
  await back(page).click()

  // The area Solo keeps its own filters. spec: STAT-036.S4
  await showStatistics(page)
  await openSolo(page, 'Statistics')
  await expect(main(page).getByLabel(say('filter.queue'), { exact: true }).filter({ visible: true })).toHaveValue('')
  await expect(periodButton(main(page))).toHaveText(say('filter.period.season'))

  // One account stands there in the same way.
  await openProfile(page, 'Alpenfalken', 'Lawine')
  await expect(ticks(page)).toHaveCount(1)
  await expect(tick(page, 'Lawine')).toBeChecked()
  await expect(record(page)).toHaveText(wonLost(6, 6))
  // A profile keeps its filters in its tab, and begins anew once that was closed.
  await openProfile(page, 'Alpenfalken', 'Pfeffer')
  await expect(chosenQueue(page)).toHaveText('Solo 40')
  await main(page).getByRole('button', { name: say('player.close'), exact: true }).click()
  await openProfile(page, 'Alpenfalken', 'Pfeffer')
  await expect(record(page)).toHaveText(wonLost(20, 20))
  await expect(chosenQueue(page)).toHaveText('All 40')
  await stop()
})

test('@spec SCOUT-037.S8 SCOUT-023.S3 SCOUT-023.S8 SCOUT-025.S8 SCOUT-031.S4 back to the team, profiles in tabs, and Face-off', async () => {
  test.setTimeout(90_000)
  const { app, page, stop } = await withSeed((folder, riot) => seedTeams(folder, riot, [OWN, ENEMY]))
  await openProfile(page, 'Alpenfalken', 'Pfeffer')
  const name = cardOf(playersOf(page, 'Alpenfalken'), 'Pfeffer').getByRole('button', { name: 'Pfeffer', exact: true })
  await back(page).click()
  await expect(title(page, 'Teams')).toBeVisible()
  await expect(name).toBeFocused()
  await expect(ticks(page)).toHaveCount(0)

  // With Ctrl and the middle button the page stays.
  await name.click({ modifiers: ['Control'] })
  await cardOf(playersOf(page, 'Alpenfalken'), 'Lawine').locator('.face').click({ button: 'middle' })
  await expect(title(page, 'Teams')).toBeVisible()
  const [first, second] = ['Pfeffer', 'Lawine'].map((each) => say('profile.tab', { name: each })) as [string, string]
  await expect(tabs(page).getByRole('button', { name: /^(?!Close)/ })).toHaveText(['Teams', first, second])

  await tab(page, first).press('Enter')
  await expect(title(page, 'Pfeffer')).toBeVisible()
  await tick(page, 'Pfeffer').uncheck()
  await choosePeriod(page, 'all')
  await expect(record(page)).toHaveText(wonLost(2, 8))
  await shoot(app, page, 'profile-tab')
  await fits(app, page, 'profile in a tab')
  // Each tab has its own ticks and filters.
  await tab(page, second).click()
  await expect(tick(page, 'Lawine')).toBeChecked()
  await expect(periodButton(main(page))).toHaveText(say('filter.period.season'))
  await tab(page, first).click()
  await expect(tick(page, 'Pfeffer')).not.toBeChecked()
  await expect(periodButton(main(page))).toHaveText(say('filter.period.all'))

  // A champion inside the tab, and back to the profile there.
  await champions(page).getByRole('button', { name: 'Ahri' }).click()
  await expect(title(page, 'Ahri')).toBeVisible()
  await back(page).click()
  await expect(title(page, 'Pfeffer')).toBeVisible()
  await main(page).getByRole('button', { name: say('player.close'), exact: true }).click()
  await expect(title(page, 'Teams')).toBeVisible()
  await expect(tabs(page).getByRole('button', { name: /^(?!Close)/ })).toHaveText(['Teams', second])

  // A click shows it at once.
  await name.click()
  await expect(tab(page, first)).toHaveAttribute('aria-current', 'page')

  // Face-off, by its name and symbol; the page of a player from there is another tab.
  await openAnalysis(page, 'players', 'Alpenfalken')
  await expect(title(page, 'Face-off')).toBeVisible()
  await expect(side(page).getByRole('button', { name: 'Face-off', exact: true })).toHaveAttribute('aria-current', 'page')
  await expect(side(page).getByRole('button', { name: 'Face-off', exact: true }).locator('.symbol path')).toHaveCount(3)
  await expect(ticks(page)).toHaveCount(0)
  await shoot(app, page, 'face-off')
  await main(page).getByRole('button', { name: /^Pfeffer / }).filter({ hasNotText: 'Profile' }).first().click({ modifiers: ['Control'] })
  await expect(tabs(page).getByRole('button', { name: /^(?!Close)/ })).toHaveText(['Face-off', second, first, 'Pfeffer (Bot)'])

  // A profile whose team was deleted says so.
  await openTeamPage(page, 'Teams')
  await deleteTeam(page, 'Alpenfalken')
  await tab(page, first).click()
  await expect(main(page)).toContainText(say('profile.gone'))
  await expect(ticks(page)).toHaveCount(0)
  await main(page).getByRole('button', { name: say('player.close'), exact: true }).click()
  await expect(tab(page, first)).toHaveCount(0)
  await stop()
})

test('@spec SCOUT-037.S5 "me" has all own accounts, and the ticks of the area Solo stay', async () => {
  test.setTimeout(90_000)
  const { app, riot, page, stop } = await withSeed((folder, riot) =>
    seedTeams(folder, riot, [{ kind: 'own', name: '', players: [{ name: 'Ich', role: 'MIDDLE', me: true, games: [] }] }]),
  )
  const play = (name: string, games: number, championId: number) => {
    const player = riot.player(name)
    for (let i = 0; i < games; i++) riot.play([player], { startedAt: Date.now() - (i + 1) * 3_600_000, win: true, championId, role: 'MIDDLE' })
  }
  play('Eigener', 4, AHRI)
  play('Zweitkonto', 3, LUX)
  await openSolo(page, 'Profile')
  await addAccount(page, 'Eigener#EUW')
  await updated(page)
  await addAccount(page, 'Zweitkonto#EUW')
  await expect(main(page)).toContainText('2 accounts, 7 games', { timeout: 20_000 })
  await tick(page, 'Zweitkonto').uncheck()
  await expect(main(page)).toContainText('1 account, 4 games')

  await openTeamPage(page, 'Teams')
  await cardOf(page.getByRole('region', { name: say('teams.own'), exact: true }), 'Ich').getByRole('button', { name: 'Ich', exact: true }).click()
  await expect(ticks(page)).toHaveCount(2)
  await expect(main(page)).toContainText('2 accounts, 7 games')
  await tick(page, 'Eigener').uncheck()
  await expect(main(page)).toContainText('1 account, 3 games')
  await shoot(app, page, 'profile-me')
  await openSolo(page, 'Profile')
  await expect(tick(page, 'Eigener')).toBeChecked()
  await expect(tick(page, 'Zweitkonto')).not.toBeChecked()
  await stop()
})

test('@spec SCOUT-037.S7 without a game the profile says why, and shows rank and accounts all the same', async () => {
  test.setTimeout(90_000)
  const { app, riot, page, stop } = await withSeed((folder, riot) =>
    seedTeams(folder, riot, [
      {
        ...{ kind: 'enemy', name: 'Bergwoelfe' },
        players: [
          { name: 'Nebelhorn', role: 'TOP', rank: rank('GOLD'), games: [] },
          { name: 'Fossil', role: 'MIDDLE', games: [{ champion: YASUO, games: 3, wins: 1, daysAgo: 45 }] },
        ],
      },
    ]),
  )
  await openProfile(page, 'Bergwoelfe', 'Nebelhorn')
  await expect(main(page)).toContainText(say('profile.empty.noGames'))
  await expect(page.locator('.bestRank')).toContainText('Gold II')
  await expect(record(page)).toHaveCount(0)
  await expect(ticks(page)).toHaveCount(1)
  await shoot(app, page, 'profile-empty')
  await fits(app, page, 'empty profile')
  await tick(page, 'Nebelhorn').uncheck()
  await expect(main(page)).toContainText(say('stat.empty.noneTicked'))
  await main(page).getByRole('button', { name: say('stat.empty.tickAll') }).click()
  await expect(tick(page, 'Nebelhorn')).toBeChecked()

  await openProfile(page, 'Bergwoelfe', 'Fossil')
  await choosePeriod(page, 'days30')
  await expect(main(page)).toContainText(say('stat.empty.filtered'))
  await main(page).getByRole('button', { name: say('stat.empty.showAll') }).click()
  await expect(record(page)).toHaveText(wonLost(1, 2))

  // A new team while there is no connection: its games are still to come.
  riot.offline = true
  riot.player('Spaeter')
  await openTeamPage(page, 'Teams')
  await enterEnemy(page, 'Gratlaeufer', ['Spaeter#EUW'])
  await cardOf(playersOf(page, 'Gratlaeufer'), 'Spaeter').getByRole('button', { name: 'Spaeter', exact: true }).click()
  await expect(main(page)).toContainText(say('profile.empty.loading'))
  await expect(ticks(page)).toHaveCount(1)
  await stop()
})

/** Everything the page says: what stands on it, its hints for the pointer and for screen readers, open or not. */
const said = (page: Page) =>
  main(page).evaluate((element) => {
    // Without the page Teams, which waits behind the profile.
    const page = element.cloneNode(true) as HTMLElement
    page.querySelector('.tabbed')?.remove()
    const named = [...page.querySelectorAll('[title], [aria-label]')].flatMap((each) => [each.getAttribute('title'), each.getAttribute('aria-label')])
    return [page.textContent, ...named].join(' ')
  })

test('@spec SCOUT-037.S4 nothing on a profile or its champion page calls the numbers of somebody else "my" or "your"', async () => {
  const { page, stop } = await withSeed((folder, riot) => seedTeams(folder, riot, [ENEMY]))
  await openProfile(page, 'Alpenfalken', 'Pfeffer')
  await expect(champions(page)).toBeVisible()
  expect(await said(page)).not.toMatch(/\b(my|mine|your|yours)\b/i)
  await champions(page).getByRole('button', { name: 'Jinx' }).click()
  await expect(page.getByRole('region', { name: say('matchups') })).toBeVisible()
  const text = await said(page)
  // The hints are read as well.
  expect(text).toContain(say('range.meaning_profile'))
  expect(text).toContain(say('stat.gold.meaning_profile'))
  expect(text).not.toMatch(/\b(my|mine|your|yours)\b/i)
  await stop()
})

test('@spec SCOUT-037.S3 "Back" from a champion finds the profile scrolled as it was left, also after another tab', async () => {
  const { app, page, stop } = await withSeed((folder, riot) => seedTeams(folder, riot, [ENEMY]))
  await resize(app, 960, 600)
  await openTeamPage(page, 'Teams')
  await teamRow(page, 'Alpenfalken').click()
  for (const name of ['Pfeffer', 'Lawine']) await cardOf(playersOf(page, 'Alpenfalken'), name).locator('.face').click({ button: 'middle' })
  const [first, second] = ['Pfeffer', 'Lawine'].map((each) => say('profile.tab', { name: each })) as [string, string]
  const scrolled = () => main(page).evaluate((element) => element.scrollTop)
  const jinx = champions(page).getByRole('button', { name: 'Jinx' })
  async function openScrolled() {
    await expect(jinx).toBeVisible()
    await main(page).evaluate((element) => element.scrollTo(0, 200))
    // Without Playwright, which would scroll to the button first.
    await jinx.evaluate((button: HTMLButtonElement) => (button.focus({ preventScroll: true }), button.click()))
    await expect(title(page, 'Jinx')).toBeVisible()
  }
  await tab(page, first).click()

  // Straight back.
  await openScrolled()
  await back(page).click()
  await expect.poll(scrolled).toBe(200)
  await expect(jinx).toBeFocused()

  // With a look at another tab in between.
  await openScrolled()
  await tab(page, second).click()
  await expect(title(page, 'Lawine')).toBeVisible()
  await tab(page, first).click()
  await expect(title(page, 'Jinx')).toBeVisible()
  await back(page).click()
  await expect(jinx).toBeVisible()
  await expect.poll(scrolled).toBe(200)
  await stop()
})

test('@spec SCOUT-023.S9 SCOUT-023.S2 ten players are opened, and there are never more than five tabs', async () => {
  test.setTimeout(90_000)
  const five = (names: string[]): SeedPlayer[] => names.map((name, i) => ({ name, role: (['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'] as const)[i]!, games: [{ champion: AHRI, games: 6, wins: 3 }] }))
  const [us, them] = [
    ['Steinbock', 'Zimtstern', 'Halm', 'Arve', 'Moos'],
    ['Granitkopf', 'Lawine', 'Nebelhorn', 'Pfeffer', 'Wetterleuchten'],
  ]
  const { app, page, stop } = await withSeed((folder, riot) =>
    seedTeams(folder, riot, [
      { kind: 'own', name: '', players: five(us) },
      { kind: 'enemy', name: 'Alpenfalken', inDays: 3, players: five(them) },
    ]),
  )
  const names = tabs(page).getByRole('button', { name: /^(?!Close)/ })
  const tabOf = (name: string) => say('profile.tab', { name })
  await openTeamPage(page, 'Teams')
  for (const [team, players] of [['Our team', us], ['Alpenfalken', them]] as const) {
    await teamRow(page, team).click()
    for (const name of players) {
      await main(page).getByRole('button', { name, exact: true }).click()
      await expect(title(page, name)).toBeVisible()
      await back(page).click()
      await expect(title(page, 'Teams')).toBeVisible()
      expect(await names.count()).toBeLessThanOrEqual(5)
    }
  }
  await expect(names).toHaveText(['Teams', ...['Steinbock', 'Zimtstern', 'Halm', 'Wetterleuchten'].map(tabOf)])
  // One more: the row says whose tab went, and it is read out.
  await main(page).getByRole('button', { name: 'Lawine', exact: true }).click()
  await expect(tabs(page).getByRole('status')).toHaveText(say('tabs.room', { name: tabOf('Wetterleuchten') }))
  await expect(names).toHaveText(['Teams', ...['Steinbock', 'Zimtstern', 'Halm', 'Lawine'].map(tabOf)])
  await shoot(app, page, 'five-tabs')
  await fits(app, page, 'five tabs')
  await tab(page, tabOf('Halm')).click()
  await expect(tabs(page).getByRole('status')).toHaveText('')
  await back(page).press('Enter')
  await expect(main(page).getByRole('button', { name: 'Lawine', exact: true })).toBeFocused()
  // Whoever came through the row has clicked nothing on the page: the keyboard is on its title, not lost.
  await tab(page, tabOf('Halm')).press('Enter')
  await back(page).press('Enter')
  await expect(title(page, 'Teams')).toBeFocused()
  // Beside another page, the head names that one, and "Back" leads there.
  await openTeamPage(page, 'Face-off')
  await tab(page, tabOf('Halm')).click()
  await expect(page.locator('main .pageName').filter({ visible: true })).toHaveText(/Face-off›Halm$/)
  await back(page).click()
  await expect(title(page, 'Face-off')).toBeVisible()
  await stop()
})
