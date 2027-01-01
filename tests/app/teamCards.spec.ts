import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { cardOf, chooseInMenu, cutOff, enemyList, namesIn, openAnalysis, openPart, openTeamPage, playersOf, resize, say, seedKits, seedTeams, shoot, teamRow, withSeed, type SeedPlayer, type SeedTeam } from './teamSeed'

const [AATROX, DARIUS, YASUO, LEE, WUKONG, JARVAN, AHRI, ZED, LUX, JINX, THRESH, LEONA] = [266, 122, 157, 64, 62, 59, 103, 238, 99, 222, 412, 89]
const rank = (tier: string, division = 'II') => ({ tier, rank: division, leaguePoints: 40 })
const games = (...champions: number[]) => champions.map((champion, i) => ({ champion, games: 24 - 9 * i, wins: 12 - 4 * i }))

const FIVE: SeedPlayer[] = [
  { name: 'Granitkopf', role: 'TOP', rank: rank('EMERALD'), games: games(DARIUS, AATROX, YASUO) },
  { name: 'Lawine', role: 'JUNGLE', rank: rank('DIAMOND', 'IV'), games: games(WUKONG, JARVAN, LEE) },
  { name: 'Zimtstern', role: 'MIDDLE', rank: rank('MASTER', 'I'), games: games(AHRI, ZED, LUX) },
  { name: 'Pfeffer', role: 'BOTTOM', rank: rank('PLATINUM', 'I'), games: games(JINX, LUX) },
  { name: 'Nebelhorn', role: 'UTILITY', games: games(LEONA, THRESH) },
]
const OWN: SeedTeam = {
  ...{ kind: 'own', name: '' },
  players: [
    { name: 'Steinbock', role: 'TOP', rank: rank('GOLD'), games: games(LEONA, AATROX) },
    { name: 'Murmel', role: 'JUNGLE', rank: rank('EMERALD', 'I'), games: games(LEE, WUKONG, JARVAN) },
    { name: 'Nino', role: 'MIDDLE', games: games(ZED, AHRI) },
    { name: 'Lina', role: 'BOTTOM', rank: rank('DIAMOND', 'III'), games: games(JINX) },
    { name: 'Extra', role: 'MIDDLE', substitute: true, games: games(LUX, AHRI) },
    { name: 'Reserve', role: 'TOP', substitute: true, games: games(YASUO) },
  ],
}
const NEXT: SeedTeam = { kind: 'enemy', name: 'Alpenfalken', inDays: 3, players: FIVE }
const LATER: SeedTeam = { kind: 'enemy', name: 'Bergwoelfe', inDays: null, players: [{ name: 'Quarz', role: 'TOP', games: games(YASUO) }] }

const ownTeam = (page: Page) => page.getByRole('region', { name: say('teams.own'), exact: true })
const title = (page: Page, name: string) => page.getByRole('heading', { level: 1, name, exact: true })
const back = (page: Page) => page.getByRole('button', { name: say('nav.back') })

/** Also at the size the window has when it is opened for the first time. */
async function shots(app: ElectronApplication, page: Page, name: string) {
  await shoot(app, page, name)
  if (!process.env.LTP_SHOTS) return
  await resize(app, 1280, 800)
  await page.waitForTimeout(200)
  await page.screenshot({ path: `${process.env.LTP_SHOTS}/${name}-1280.png` })
}

test('@spec SCOUT-031.S1 SCOUT-031.S2 SCOUT-031.S3 SCOUT-031.S4 SCOUT-031.S5 SCOUT-031.S6 all teams in short, and one of them open', async () => {
  const { app, page, stop } = await withSeed((folder, riot) => seedTeams(folder, riot, [LATER, OWN, NEXT]))
  await openTeamPage(page, 'Teams')
  // The own team is open first.
  const own = page.getByRole('region', { name: say('teams.ours') }).getByRole('button')
  await expect(own).toHaveAttribute('aria-current', 'true')
  await expect(own).toContainText('4 + 2 subs')
  await expect(ownTeam(page).getByRole('heading', { level: 2 })).toHaveText(say('teams.own'))
  await expect(ownTeam(page).getByRole('button', { name: say('nav.facts'), exact: true })).toBeVisible()
  await expect(ownTeam(page)).not.toContainText(say('teams.match'))
  await page.getByRole('button', { name: say('teams.menu', { name: say('teams.own') }) }).click()
  // Nobody deletes the own team by accident.
  await expect(page.locator('.menu').getByRole('button')).toHaveText([/^Renew data/, /^Load all/])
  await page.keyboard.press('Escape')

  await expect(namesIn(enemyList(page))).toHaveText(['Alpenfalken', 'Bergwoelfe'])
  await expect(teamRow(page, 'Alpenfalken')).toContainText(say('match.league.alpine'))
  await expect(teamRow(page, 'Alpenfalken')).toContainText('in 3 days')
  await expect(teamRow(page, 'Bergwoelfe')).toContainText(say('teams.noMatch'))
  for (const width of [960, 1100, 1280, 1366]) {
    await resize(app, width, 600)
    expect(await cutOff(page), `own team at ${width}`).toEqual([])
  }

  await teamRow(page, 'Alpenfalken').click()
  const team = playersOf(page, 'Alpenfalken')
  await expect(ownTeam(page)).toHaveCount(0)
  await expect(own).not.toHaveAttribute('aria-current')
  await expect(team.getByRole('button', { name: say('nav.facts') })).toBeVisible()
  await expect(team.getByRole('button', { name: say('teams.change'), exact: true })).toBeVisible()
  await page.getByRole('button', { name: say('teams.menu', { name: 'Alpenfalken' }) }).click()
  await expect(page.locator('.menu').getByRole('button')).toHaveText([/^Renew data/, /^Load all/, /^Delete team/])
  await shots(app, page, 'cards-menu')
  await page.keyboard.press('Escape')
  for (const width of [960, 1100, 1280, 1366]) {
    await resize(app, width, 600)
    expect(await cutOff(page), `enemy team at ${width}`).toEqual([])
    // The five stand in one row.
    const tops = await team.locator('.teams-card').evaluateAll((cards) => cards.map((card) => card.getBoundingClientRect().top))
    expect(new Set(tops).size, `rows at ${width}`).toBe(1)
  }
  await shots(app, page, 'cards-enemy')

  // It stays open while other pages are visited, and the overview compares with it.
  await openTeamPage(page, 'Matches')
  await openTeamPage(page, 'Teams')
  await expect(team).toBeVisible()
  await teamRow(page, 'Bergwoelfe').click()
  await expect(playersOf(page, 'Bergwoelfe').getByRole('button', { name: say('teams.match.open') })).toHaveCount(0)
  await playersOf(page, 'Bergwoelfe').getByRole('button', { name: say('nav.facts') }).click()
  await expect(page.getByRole('group', { name: say('ana.teams') }).locator('select option:checked')).toHaveText([say('teams.own'), 'Bergwoelfe'])
  // From the own team it is about us alone.
  await openTeamPage(page, 'Teams')
  await teamRow(page, say('teams.own')).click()
  await ownTeam(page).getByRole('button', { name: say('nav.facts'), exact: true }).click()
  await expect(page.getByRole('group', { name: say('ana.teams') }).locator('select option:checked')).toHaveText([say('teams.own'), say('ana.compare')])

  await openTeamPage(page, 'Teams')
  await teamRow(page, 'Alpenfalken').click()
  await team.getByRole('button', { name: say('teams.match.open') }).click()
  await expect(page.locator('.stage')).toBeVisible()
  await expect(page.getByRole('main')).toContainText('Alpenfalken')
  await stop()
})

test('@spec SCOUT-032.S1 SCOUT-032.S2 SCOUT-032.S3 SCOUT-032.S5 SCOUT-032.S6 SCOUT-011.S2 every player as a card that opens their page', async () => {
  const { app, page, stop } = await withSeed((folder, riot) => seedTeams(folder, riot, [OWN, NEXT, LATER]))
  await openTeamPage(page, 'Teams')
  const own = ownTeam(page)
  await expect(own.locator('.teams-card .teams-who')).toHaveText(['Steinbock', 'Murmel', 'Nino', 'Lina'])
  await shots(app, page, 'cards-own')

  const murmel = cardOf(own, 'Murmel')
  await expect(murmel).toContainText('Emerald I')
  await expect(murmel).toContainText('45 games in this role')
  await expect(murmel.locator('.teams-played').getByRole('listitem')).toHaveText([/^24Lee Sin: 24 games$/, /^15Wukong: 15 games$/, /^6Jarvan IV: 6 games$/])
  await expect(murmel.locator('.artwork')).toHaveAttribute('src', `/artwork/${LEE}`)
  await expect(murmel.locator('.teams-accounts')).toHaveText('Murmel#EUW')
  await expect(murmel.locator('.teams-accounts')).toHaveCSS('font-style', 'italic')

  // The symbol has the word, and another role is chosen with it. From the games again, it is only suggested.
  const role = murmel.getByRole('combobox', { name: 'Role of Murmel' })
  await expect(role).toHaveAttribute('title', /^Jungle, chosen by you/)
  await role.selectOption('')
  await expect(role).toHaveAttribute('title', /^Jungle, suggested/)
  await expect(role.locator('option:checked')).toHaveText('Jungle, suggested')
  await role.selectOption('JUNGLE')
  await expect(role).toHaveAttribute('title', /^Jungle, chosen by you/)
  await expect(title(page, 'Teams')).toBeVisible()

  // A role that nobody has leads to the players.
  const empty = own.getByRole('listitem').filter({ hasText: say('teams.card.nobody', { role: say('role.UTILITY') }) })
  await empty.getByRole('button').click()
  await expect(page.getByRole('button', { name: say('teams.form.save') })).toBeVisible()
  await shots(app, page, 'cards-form')
  await page.getByRole('button', { name: 'Cancel' }).click()

  // A click anywhere on the card, and back to it.
  await murmel.locator('.face').click()
  await expect(title(page, 'Murmel')).toBeVisible()
  await shoot(app, page, 'cards-profile')
  await back(page).click()
  await expect(title(page, 'Teams')).toBeVisible()
  await expect(murmel.getByRole('button', { name: 'Murmel', exact: true })).toBeFocused()

  // The substitutes, below the five.
  const substitutes = page.getByRole('region', { name: say('teams.substitutes') })
  await expect(substitutes.locator('.teams-who')).toHaveText(['Extra', 'Reserve'])
  await expect(cardOf(substitutes, 'Extra').getByRole('combobox')).toHaveAttribute('title', /^Mid, /)
  await expect(cardOf(substitutes, 'Extra').getByRole('listitem')).toHaveText([/Lux: 24 games/, /Ahri: 15 games/])
  await cardOf(substitutes, 'Extra').getByRole('button', { name: 'Extra' }).press('Enter')
  await expect(title(page, 'Extra')).toBeFocused()
  await back(page).click()

  // An enemy, and with Ctrl in a tab.
  await teamRow(page, 'Bergwoelfe').click()
  const quarz = cardOf(playersOf(page, 'Bergwoelfe'), 'Quarz')
  await quarz.locator('.face').click({ modifiers: ['Control'] })
  await expect(title(page, 'Teams')).toBeVisible()
  await page.getByRole('navigation', { name: say('tabs.label') }).getByRole('button', { name: say('profile.tab', { name: 'Quarz' }), exact: true }).click()
  await expect(title(page, 'Quarz')).toBeVisible()
  await page.getByRole('main').getByRole('button', { name: say('player.close'), exact: true }).click()
  await expect(title(page, 'Teams')).toBeVisible()

  // A page that is chosen in the sidebar shows itself and not the player.
  await quarz.getByRole('button', { name: 'Quarz', exact: true }).click()
  await expect(title(page, 'Quarz')).toBeVisible()
  await openTeamPage(page, 'Face-off')
  await openTeamPage(page, 'Teams')
  await expect(quarz).toBeVisible()

  // The page of a player, against the next enemy, opens from Face-off.
  await openAnalysis(page, 'players', 'Alpenfalken')
  await page.getByRole('main').getByRole('button', { name: /^Murmel (?!·)/ }).first().click()
  await expect(title(page, 'Murmel (Jungle)')).toBeVisible()
  await expect(page.getByRole('main')).toContainText(say('player.against', { name: 'Alpenfalken' }))
  await shoot(app, page, 'cards-player')
  await stop()
})

test('@spec SCOUT-032.S7 a player with five main champions has all of them on the card', async () => {
  const often = (...champions: number[]) => champions.map((champion, i) => ({ champion, games: 44 - 3 * i, wins: 20 }))
  const team: SeedTeam = {
    ...{ kind: 'own', name: '' },
    players: [
      { name: 'Steinbock', role: 'TOP', games: often(AATROX, DARIUS, YASUO, WUKONG, LEE, JARVAN) },
      { name: 'Murmel', role: 'JUNGLE', games: games(LEE, WUKONG, JARVAN) },
      { name: 'Nino', role: 'MIDDLE', games: often(AHRI, ZED, LUX, YASUO) },
    ],
  }
  const { app, page, stop } = await withSeed((folder, riot) => seedTeams(folder, riot, [team]))
  await openTeamPage(page, 'Teams')
  const icons = (name: string) => cardOf(ownTeam(page), name).locator('.teams-played').getByRole('listitem')
  await expect(icons('Steinbock')).toHaveText([/^44/, /^41/, /^38/, /^35/, /^32/])
  await expect(icons('Murmel')).toHaveCount(3)
  await expect(icons('Nino')).toHaveCount(4)
  await shots(app, page, 'cards-five')
  for (const width of [1600, 1280, 1240, 960]) {
    await resize(app, width, 800)
    const [first, last, card] = await Promise.all([icons('Steinbock').first().boundingBox(), icons('Steinbock').last().boundingBox(), cardOf(ownTeam(page), 'Steinbock').boundingBox()])
    expect(last!.y, `one row at ${width}`).toBe(first!.y)
    expect(last!.x + last!.width, `inside the card at ${width}`).toBeLessThanOrEqual(card!.x + card!.width - 8)
  }
  await stop()
})

test('@spec SCOUT-031.S1 SCOUT-032.S2 SCOUT-032.S4 without an own team the next enemy is open, and without an enemy or a picture the cards stay calm', async () => {
  const first = await withSeed((folder, riot) => seedTeams(folder, riot, [LATER, NEXT]))
  await openTeamPage(first.page, 'Teams')
  await expect(playersOf(first.page, 'Alpenfalken')).toBeVisible()
  await expect(first.page.getByRole('button', { name: say('teams.own.enter') })).toBeVisible()
  await shots(first.app, first.page, 'cards-no-own')
  await first.stop()

  const { app, page, stop } = await withSeed(async (folder, riot) => {
    riot.fault = (host, path) => (host === 'dragon' && path.includes('/img/') ? { status: 503 } : undefined)
    await seedTeams(folder, riot, [OWN])
  })
  await openTeamPage(page, 'Teams')
  const murmel = cardOf(ownTeam(page), 'Murmel')
  await expect(murmel.locator('.artwork')).toHaveCount(0)
  await expect(murmel).toContainText('45 games in this role')
  await expect(murmel.locator('.teams-played .portrait').first()).toHaveText('LS')
  await shots(app, page, 'cards-offline')
  // There is no enemy to stand against, so the page has only the own numbers.
  await openAnalysis(page, 'players')
  await page.getByRole('main').getByRole('button', { name: /^Murmel (?!·)/ }).first().click()
  await expect(title(page, 'Murmel (Jungle)')).toBeVisible()
  await expect(page.locator('.pl-head')).not.toContainText('against')
  await stop()
})

test('@spec SCOUT-036.S1 SCOUT-036.S2 SCOUT-036.S3 ACC-015.S4 an account with a low level for its rank is marked, and the player when no other one is known', async () => {
  test.setTimeout(90_000)
  const five = FIVE.map((player) => ({ Lawine: { ...player, level: 80 }, Granitkopf: { ...player, level: 190 }, Pfeffer: { ...player, level: 60, second: { name: 'Hauptkonto', level: 512 } } })[player.name] ?? player)
  const { app, page, stop } = await withSeed(async (folder, riot) => {
    await seedTeams(folder, riot, [OWN, { ...NEXT, players: five }])
    await seedKits(folder)
  })
  await openTeamPage(page, 'Teams')
  await teamRow(page, 'Alpenfalken').click()
  const team = playersOf(page, 'Alpenfalken')
  const label = (name: string) => cardOf(team, name).locator('.smurf')
  await expect(label('Lawine')).toHaveText(say('smurf.sure'))
  await label('Lawine').hover()
  await expect(page.getByRole('tooltip')).toHaveText(`${say('smurf.level.sure', { level: 80, rank: 'Diamond IV' })} ${say('smurf.sure.meaning')} ${say('smurf.main')}`)
  // Emerald II: up to level 175.
  await expect(label('Granitkopf')).toHaveCount(0)
  // The main account of the player is known, so only the account has it.
  await expect(label('Pfeffer')).toHaveCount(1)
  const accounts = cardOf(team, 'Pfeffer').locator('.teams-accounts li')
  await expect(accounts.filter({ hasText: 'Pfeffer#EUW' }).locator('.smurf')).toHaveText(say('smurf.sure'))
  await expect(accounts.filter({ hasText: 'Hauptkonto#EUW' }).locator('.smurf')).toHaveCount(0)
  await expect(label('Nebelhorn')).toHaveCount(0)
  await shots(app, page, 'smurf-cards')
  for (const width of [960, 1366]) {
    await resize(app, width, 600)
    expect(await cutOff(page), `at ${width}`).toEqual([])
  }

  await openAnalysis(page, 'lanes', 'Alpenfalken')
  const main = page.getByRole('main')
  for (const part of ['lanes', 'pool', 'players'] as const) {
    await openPart(page, part)
    if (part === 'pool') await main.getByRole('button', { name: say('can.side.team', { name: 'Alpenfalken' }) }).click()
    // Lawine as a whole, and the second account of Pfeffer beside the main one.
    await expect(main.locator('.smurf:not(.more)')).toHaveText([say('smurf.sure')])
    await expect(main.locator('.smurf.more')).toHaveText([say('smurf.sure.more')])
    await main.locator('.smurf.more').hover()
    const why = `${say('smurf.level.sure', { level: 60, rank: 'Platinum I' })} ${say('smurf.sure.meaning')}`
    await expect(page.getByRole('tooltip')).toHaveText(say('smurf.account', { name: 'Pfeffer', why }))
    await shoot(app, page, `smurf-${part}`)
  }
  await stop()
})

test('a name of 16 characters, the longest there is, stays in one piece on the card', async () => {
  const long: SeedTeam = {
    ...{ kind: 'enemy', name: 'Alpenfalken', inDays: 3 },
    players: [
      { name: 'Gletscherspalten', role: 'TOP', games: games(DARIUS) },
      { name: 'Der Kaminfegermei', role: 'JUNGLE', games: games(LEE) },
    ],
  }
  const { app, page, stop } = await withSeed((folder, riot) => seedTeams(folder, riot, [long]))
  await openTeamPage(page, 'Teams')
  for (const [width, height] of [[1366, 768], [960, 600]] as const) {
    await resize(app, width, height)
    await page.waitForTimeout(100)
    const lines = await page.locator('.teams-card .teams-who').evaluateAll((all) =>
      all.map((each) => {
        const words = document.createTreeWalker(each, NodeFilter.SHOW_TEXT).nextNode()!
        const range = document.createRange()
        range.selectNodeContents(words)
        return new Set([...range.getClientRects()].map(({ top }) => Math.round(top))).size
      }),
    )
    expect(lines, `${width}`).toEqual([1, 2])
    expect(await cutOff(page), `${width}`).toEqual([])
  }
  await shots(app, page, 'long-names')
  await stop()
})
