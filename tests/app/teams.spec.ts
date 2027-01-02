import { expect, test, type Page } from '@playwright/test'
import { openStore } from '../../src/data/store'
import type { FakePlayer, FakeRiot, GameOptions } from '../fakeRiot'
import { addAccount, connect, dataFile, launch, newFolder, startFakeRiot, updated } from './helpers'
import { seed, withGames } from './seed'
import { cardOf, chooseInMenu, dayIn, deleteTeam, enemyList, enterEnemy, namesIn, newTeam, openAnalysis, openPart, openSolo, openTeamPage, paste, pasteField, playersOf, say, seedTeams, shoot, teamLoaded, teamRow, withSeed } from './teamSeed'

const HOUR = 3_600_000
/** So many ranked games on one champion in one role, the newest an hour ago. */
function play(riot: FakeRiot, player: FakePlayer, games: number, options: GameOptions) {
  return Array.from({ length: games }, (_, i) => riot.play([player], { startedAt: Date.now() - (i + 1) * HOUR, win: i % 2 === 0, ...options }))
}

const suggested = (role: string) => say('teams.role.suggestion', { role: say(`role.${role}`) })
const card = (page: Page, team: string, player: string) => cardOf(playersOf(page, team), player)

/** Enters a match against a team on the page Matches, and goes back to the teams. */
async function enterMatch(page: Page, team: string, inDays: number) {
  await openTeamPage(page, 'Matches')
  const form = page.getByRole('form', { name: 'New match' })
  await form.getByLabel('Against').selectOption(team)
  await form.getByLabel('Date').fill(dayIn(inDays))
  await form.getByRole('button', { name: 'New match' }).click()
  await expect(form).toHaveCount(0)
  await openTeamPage(page, 'Teams')
}

test('@spec SCOUT-001.S1 SCOUT-001.S2 SCOUT-001.S3 SCOUT-001.S4 SCOUT-002.S1 SCOUT-002.S2 SCOUT-002.S3 SCOUT-004.S4 SCOUT-005.S1 SCOUT-005.S2 SCOUT-005.S3 SCOUT-031.S2 SCOUT-007.S2 SCOUT-007.S3 SCOUT-011.S1 SCOUT-011.S4 SCOUT-011.S5 SCOUT-012.S6 an enemy team from a pasted list and a link, loaded, corrected and compared', async () => {
  test.setTimeout(90_000)
  const riot = await startFakeRiot()
  const roles = [['Granitkopf', 'TOP', 122], ['Lawine', 'JUNGLE', 62], ['Zimtstern', 'MIDDLE', 103], ['Pfeffer', 'BOTTOM', 222], ['Nebelhorn', 'UTILITY', 412], ['Moosbart', 'TOP', 266]] as const
  for (const [name, role, championId] of roles) play(riot, riot.player(name), 4, { role, championId })
  play(riot, riot.player('Granitzwerg'), 2, { role: 'TOP', championId: 122 })
  play(riot, riot.player('Quarz'), 3, { role: 'TOP', championId: 157 })
  const { app, page, stop } = await launch(newFolder(), riot.url)
  await connect(page)
  await openTeamPage(page, 'Teams')
  await expect(enemyList(page)).toContainText('No next opponent yet')

  await page.getByRole('button', { name: 'New enemy team' }).click()
  const form = page.getByRole('region', { name: 'New enemy team' })
  const save = form.getByRole('button', { name: 'Save and load games' })
  // What is missing is named one after the other, and nothing entered is lost.
  await save.click()
  await expect(form.getByRole('alert').filter({ hasText: 'Enter a name for the team.' })).toBeVisible()
  await expect(form.getByLabel('Team name')).toBeFocused()
  await form.getByLabel('Team name').fill('Alpenfalken')
  await save.click()
  await expect(form.getByRole('alert').filter({ hasText: 'Enter at least one Riot ID.' })).toBeVisible()
  await expect(form.getByLabel('Team name')).toHaveValue('Alpenfalken')
  await expect(enemyList(page)).toContainText('No next opponent yet')

  // A list as it is copied out of a chat: two ways to separate, one part that is no Riot ID, one name twice.
  await paste(pasteField(form), 'Granitkopf#EUW, Lawine#EUW\nZimtstern#EUW\nPfeffer#EUW\nnobody knows\nGranitkopf#EUW\nGranitzwerg#EUW')
  await expect(form.getByRole('alert').filter({ hasText: 'No Riot ID: nobody knows.' })).toBeVisible()
  await expect(form.getByRole('textbox', { name: /^Name of player/ })).toHaveCount(5)
  await form.getByLabel('Granitzwerg is the same player as').selectOption('Granitkopf')
  await expect(form.getByRole('textbox', { name: /^Name of player/ })).toHaveCount(4)
  await pasteField(form).fill('https://op.gg/lol/multisearch/euw?summoners=Nebelhorn%23EUW%2CMoosbart%23OLD')
  await form.getByRole('button', { name: 'Fill players' }).click()
  await expect(form.getByRole('textbox', { name: /^Name of player/ })).toHaveCount(6)
  await expect(form.getByLabel('Region')).toHaveValue('euw1')
  await shoot(app, page, 'teams-form')
  await save.click()

  // The wrong tag keeps nobody else from loading.
  await expect(card(page, 'Alpenfalken', 'Moosbart')).toContainText(say('teams.notFound'), { timeout: 25_000 })
  await expect(playersOf(page, 'Alpenfalken').locator('header')).toContainText('last checked', { timeout: 25_000 })
  await expect(playersOf(page, 'Alpenfalken').locator('.teams-correct')).toHaveCount(1)
  await expect(teamRow(page, 'Alpenfalken')).toContainText(say('teams.notFound'))
  await expect(card(page, 'Alpenfalken', 'Moosbart').getByLabel('Role of Moosbart')).toHaveValue('')
  await expect(card(page, 'Alpenfalken', 'Moosbart').getByLabel('Role of Moosbart').locator('option:checked')).toHaveText('after loading')
  for (const [name, role] of roles.slice(0, 5)) {
    // Suggested, so nothing is chosen, and the entry says which role that is.
    await expect(card(page, 'Alpenfalken', name).getByLabel(`Role of ${name}`), name).toHaveValue('')
    await expect(card(page, 'Alpenfalken', name).locator('option:checked'), name).toHaveText(suggested(role))
  }
  // Both accounts of one player count together.
  await expect(card(page, 'Alpenfalken', 'Granitkopf')).toContainText('Granitzwerg#EUW')
  await expect(card(page, 'Alpenfalken', 'Granitkopf')).toContainText('few games: 6')
  await expect(card(page, 'Alpenfalken', 'Lawine')).toContainText('few games: 4')
  await shoot(app, page, 'teams-not-found')

  // Another team without a connection: stored at once, listed first as the newest, and nobody is called unknown.
  riot.offline = true
  await enterEnemy(page, 'Bergwoelfe', ['Quarz#EUW'])
  await expect(namesIn(enemyList(page))).toHaveText(['Bergwoelfe', 'Alpenfalken'])
  await expect(playersOf(page, 'Bergwoelfe')).toContainText('waits for the internet connection')
  await expect(teamRow(page, 'Bergwoelfe')).toContainText('waits for the internet connection')
  await expect(card(page, 'Bergwoelfe', 'Quarz')).toContainText('0 of 100 games')
  await expect(page.getByRole('main').getByText(say('teams.notFound'))).toHaveCount(1)

  riot.offline = false
  await teamRow(page, 'Alpenfalken').click()
  const right = page.getByLabel('Correct Riot ID in place of Moosbart#OLD')
  const again = playersOf(page, 'Alpenfalken').getByRole('button', { name: say('teams.notFound.again', { riotId: 'Moosbart#OLD' }) })
  // Somebody else of this team.
  await right.fill('Lawine#EUW')
  await again.click()
  await expect(card(page, 'Alpenfalken', 'Moosbart').getByRole('alert')).toHaveText(say('teams.problem.existed'))
  await right.fill('Moosbart#EUW')
  await again.click()
  await teamLoaded(page, 'Alpenfalken', 6)
  await expect(teamRow(page, 'Alpenfalken')).not.toContainText(say('teams.notFound'))
  await expect(cardOf(page.getByRole('region', { name: say('teams.substitutes') }), 'Moosbart')).toBeVisible()
  await expect(card(page, 'Alpenfalken', 'Moosbart').locator('option:checked')).toHaveText(suggested('TOP'))
  await teamRow(page, 'Bergwoelfe').click()
  await teamLoaded(page, 'Bergwoelfe', 1)
  await shoot(app, page, 'teams-loaded')

  // With a match a team comes before those without one, and says when it is.
  await enterMatch(page, 'Alpenfalken', 5)
  await expect(namesIn(enemyList(page))).toHaveText(['Alpenfalken', 'Bergwoelfe'])
  await expect(teamRow(page, 'Alpenfalken')).toContainText('in 5 days')
  await expect(teamRow(page, 'Bergwoelfe')).toContainText(say('teams.noMatch'))

  // The overview opens for the open team, not for the one with the next match.
  await playersOf(page, 'Bergwoelfe').getByRole('button', { name: say('nav.facts'), exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Face-off', exact: true })).toBeVisible()
  const shown = page.getByLabel(say('ana.first'))
  await expect(shown.locator('option:checked')).toHaveText('Bergwoelfe')
  await expect(page.getByRole('main')).toContainText('Your own team is missing')
  await openPart(page, 'players')
  const board = page.getByRole('region', { name: say('comparison.board.alone') })
  await expect(board).toContainText('Quarz')
  await shown.selectOption({ label: 'Alpenfalken' })
  await expect(board).toContainText('Granitkopf')
  await stop()
  riot.close()
})

test('@spec SCOUT-003.S1 SCOUT-003.S2 SCOUT-003.S3 SCOUT-032.S3 the own team with "you: all your accounts"', async () => {
  test.setTimeout(60_000)
  const { app, riot, page, stop } = await withGames(Array.from({ length: 6 }, () => ({ role: 'MIDDLE', championId: 103 })), ['Eigener'])
  play(riot, riot.player('Zweitkonto'), 4, { role: 'MIDDLE', championId: 134 })
  play(riot, riot.player('Steinbock'), 3, { role: 'TOP', championId: 89 })
  play(riot, riot.player('Murmel'), 3, { role: 'JUNGLE', championId: 64 })
  play(riot, riot.player('Quarz'), 3, { role: 'MIDDLE', championId: 238 })

  // Without an own team the enemy can already be looked at, and both pages lead to entering it.
  await openTeamPage(page, 'Teams')
  await expect(page.getByRole('region', { name: say('teams.ours') })).toContainText('Enter your team once.')
  await enterEnemy(page, 'Bergwoelfe', ['Quarz#EUW'])
  await teamLoaded(page, 'Bergwoelfe', 1)
  await openTeamPage(page, 'Face-off')
  await page.getByLabel(say('ana.first')).selectOption({ label: 'Bergwoelfe' })
  await openPart(page, 'players')
  await expect(page.getByRole('region', { name: say('comparison.board.alone') })).toContainText('Quarz')
  await expect(page.getByRole('main')).toContainText('Your own team is missing')
  await shoot(app, page, 'comparison-no-own')
  await page.getByRole('button', { name: 'Open teams' }).first().click()

  await page.getByRole('button', { name: 'Enter our team' }).click()
  const form = page.getByRole('region', { name: 'Our team' })
  await expect(form).toContainText('you: all your accounts')
  await form.getByLabel('Role of Me').selectOption('Mid')
  await paste(pasteField(form), 'Steinbock#EUW\nMurmel#EUW')
  await form.getByRole('button', { name: 'Save and load games' }).click()
  const own = page.getByRole('region', { name: 'Our team' })
  const me = cardOf(own, 'Me')
  await expect(me).toContainText('you: all your accounts')
  await expect(me.getByLabel('Role of Me')).toHaveValue('MIDDLE')
  await expect(me).toContainText('few games: 6')
  for (const name of ['Steinbock', 'Murmel']) await expect(cardOf(own, name)).toContainText('few games: 3', { timeout: 20_000 })
  await shoot(app, page, 'teams-own')

  // An account added in the sidebar counts for "me" without any further input, with or without its tick.
  await openSolo(page, 'Profile')
  await addAccount(page, 'Zweitkonto#EUW')
  await updated(page)
  await openTeamPage(page, 'Teams')
  await expect(me).toContainText('few games: 10')
  await openSolo(page, 'Profile')
  const tick = page.getByRole('navigation').getByRole('checkbox', { name: /Zweitkonto/ })
  await tick.uncheck()
  await expect(tick).not.toBeChecked()
  await openTeamPage(page, 'Teams')
  await expect(me).toContainText('few games: 10')
  await stop()
})

/** Everything the pages of the area Solo show, without what only depends on the time. */
async function soloPages(page: Page) {
  const shown: Record<string, string> = {}
  for (const name of ['Profile', 'Strengths', 'Champion pool', 'Counter pick']) {
    await openSolo(page, name)
    await expect(page.getByRole('heading', { level: 1, name, exact: true })).toBeVisible()
    // It shows no number before somebody is chosen.
    if (name === 'Counter pick') await page.getByRole('group', { name: /^Met most often/ }).getByRole('button').first().click()
    await expect(page.getByRole('main').locator('table').first()).toBeVisible()
    if (name === 'Counter pick') await expect(page.locator('.foot')).toContainText('they are averaged', { timeout: 15_000 })
    // They arrive one after the other.
    await expect(page.getByRole('main')).not.toContainText(/public numbers: \d+ of \d+ loaded/, { timeout: 30_000 })
    // One number after the other for each opponent without an answer. spec: POOL-014
    if (name === 'Champion pool') {
      await expect(page.locator('.gaps')).toContainText('they are averaged', { timeout: 15_000 })
      await expect(page.locator('.gaps')).not.toContainText(/\d+ of \d+ loaded/, { timeout: 45_000 })
    }
    shown[name] = (await page.getByRole('main').innerText()).replace(/just now|\d+ (seconds?|minutes?) ago/g, 'recently')
    // So that the next look begins the same way (CNTR-006.S5).
    if (name === 'Counter pick') await page.getByRole('button', { name: 'Clear', exact: true }).click()
  }
  shown.accounts = await page.getByRole('navigation').innerText()
  shown.stored = await page.getByRole('contentinfo').getByText(/match(es)? stored/).innerText()
  return shown
}

test('@spec SCOUT-004.S5 a form in which nothing was changed is closed when the page is left, one with a change stays', async () => {
  const { page, stop } = await withSeed((folder, riot) =>
    seedTeams(folder, riot, [
      { kind: 'own', name: '', players: [{ name: 'Nino', role: 'MIDDLE', games: [{ champion: 103, games: 3, wins: 2 }] }] },
      { kind: 'enemy', name: 'Bergwoelfe', players: [{ name: 'Quarz', role: 'TOP', games: [{ champion: 157, games: 3, wins: 1 }] }] },
    ]),
  )
  const save = page.getByRole('button', { name: say('teams.form.save') })
  const awayAndBack = async () => {
    await openTeamPage(page, 'Face-off')
    await openTeamPage(page, 'Teams')
  }
  await openTeamPage(page, 'Teams')
  const change = page.getByRole('button', { name: say('teams.change'), exact: true })
  await change.click()
  await expect(save).toBeVisible()
  await awayAndBack()
  await expect(change).toBeVisible()
  await expect(save).toHaveCount(0)

  await change.click()
  const name = page.getByLabel(say('teams.form.playerName', { n: 1 }))
  await name.fill('Nina')
  await awayAndBack()
  await expect(name).toHaveValue('Nina')
  // Taken back, nothing is changed.
  await name.fill('Nino')
  await awayAndBack()
  await expect(change).toBeVisible()
  await expect(save).toHaveCount(0)

  // The same for an enemy team, also by way of the other area.
  const enemy = page.getByRole('region', { name: 'Change Bergwoelfe' })
  await teamRow(page, 'Bergwoelfe').click()
  await change.click()
  await expect(enemy).toBeVisible()
  await openSolo(page, 'Profile')
  await openTeamPage(page, 'Teams')
  await expect(enemy).toHaveCount(0)
  await expect(playersOf(page, 'Bergwoelfe')).toBeVisible()
  await stop()
})

test('@spec SCOUT-024.S1 SCOUT-024.S2 one player of the own team is the captain, wherever it is listed', async () => {
  const [mid, top] = ['MIDDLE', 'TOP'] as const
  const games = (champion: number) => [{ champion, games: 4, wins: 2 }]
  const { app, page, stop } = await withSeed((folder, riot) =>
    seedTeams(folder, riot, [
      {
        ...{ kind: 'own', name: '' },
        players: [
          { name: 'Nino', role: top, games: games(266) },
          { name: 'Lina', role: mid, games: games(103) },
          { name: 'Extra', role: mid, substitute: true, games: games(238) },
        ],
      },
      { kind: 'enemy', name: 'Bergwoelfe', players: [{ name: 'Quarz', role: mid, games: games(157) }] },
    ]),
  )
  await openTeamPage(page, 'Teams')
  const own = page.getByRole('region', { name: 'Our team' })
  const field = own.getByRole('combobox', { name: 'Captain' })
  const labels = page.locator('.captain')
  const change = async (what: () => Promise<unknown>) => {
    await own.getByRole('button', { name: say('teams.change'), exact: true }).click()
    await what()
    await own.getByRole('button', { name: say('teams.form.save') }).click()
    await expect(field).toHaveCount(0)
  }
  await expect(own.locator('.teams-who')).toHaveText(['Nino', 'Lina', 'Extra'])
  await expect(labels).toHaveCount(0)

  await change(async () => {
    await expect(field).toHaveValue('')
    await field.selectOption('Nino')
  })
  await expect(cardOf(own, 'Nino').locator('.captain')).toHaveText('Captain')
  await expect(own.locator('header')).toContainText('Nino is captain')
  await change(async () => {
    await expect(field.locator('option:checked')).toHaveText('Nino')
    await field.selectOption('Lina')
    await shoot(app, page, 'teams-form-captain')
  })
  await expect(labels).toHaveCount(1)
  await expect(cardOf(own, 'Lina').locator('.captain')).toHaveText('Captain')
  await shoot(app, page, 'teams-captain')

  await openAnalysis(page, 'players', 'Bergwoelfe')
  await expect(labels).toHaveCount(1)
  await expect(page.getByRole('button', { name: /Lina Captain/ })).toBeVisible()
  await shoot(app, page, 'overview-captain')
  await page.getByRole('button', { name: 'Open the match' }).click()
  await expect(page.locator('.substitutes option').filter({ hasText: 'Captain' })).toHaveText(['Lina, Captain'])
  await shoot(app, page, 'match-captain')

  // Without its captain the team has none.
  await openTeamPage(page, 'Teams')
  await change(() => own.getByRole('button', { name: say('teams.form.remove', { name: 'Lina' }), exact: true }).click())
  await expect(own.locator('.teams-who')).toHaveText(['Nino', 'Extra'])
  await expect(labels).toHaveCount(0)
  await change(async () => expect(field).toHaveValue(''))
  // Nobody can be the captain of an enemy team.
  await newTeam(page).click()
  await expect(page.getByRole('region', { name: 'New enemy team' })).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Captain' })).toHaveCount(0)
  await stop()
})

test('@spec SCOUT-022.S1 the rest of the season comes with one click', async () => {
  const { app, page, stop } = await withSeed(async (folder, riot) => {
    // Older than the games that are loaded already.
    const known = riot.player('Falke')
    play(riot, known, 8, { championId: 157, role: 'TOP' })
    await seedTeams(folder, riot, [
      { kind: 'enemy', name: 'Alpenfalken', inDays: 3, players: [{ name: 'Falke', role: 'TOP', known, games: [{ champion: 122, games: 30, wins: 20 }] }] },
    ])
  })
  await openTeamPage(page, 'Teams')
  await expect(card(page, 'Alpenfalken', 'Falke')).toContainText('30 games in this role')
  await chooseInMenu(page, 'Alpenfalken', say('teams.all'))
  await expect(card(page, 'Alpenfalken', 'Falke')).toContainText('38 games in this role')
  // The focus is on the menu again, which now says that it is done.
  const menu = page.getByRole('button', { name: say('teams.menu', { name: 'Alpenfalken' }) })
  await expect(menu).toBeFocused()
  await menu.click()
  await expect(page.getByRole('button', { name: /^Whole season/ })).toBeDisabled()
  await expect(page.getByRole('status').filter({ hasText: 'Alpenfalken' }).first()).toBeAttached()
  await shoot(app, page, 'teams-season')
  await stop()
})

test('@spec SCOUT-004.S4 SCOUT-009.S1 SCOUT-009.S4 SCOUT-009.S6 SCOUT-009.S7 SCOUT-009.S8 SCOUT-009.S9 SCOUT-012.S8 past teams wait in the archive, can be compared, and come back with a new match', async () => {
  const past = (name: string, inDays: number | null, player: string, champion: number) => ({
    ...{ kind: 'enemy' as const, name, inDays },
    players: [{ name: player, role: 'TOP' as const, games: [{ champion, games: 12, wins: 7 }] }],
  })
  const { app, page, riot, stop } = await withSeed((folder, riot) =>
    seedTeams(folder, riot, [
      ...[past('Altlast', -40, 'Fossil', 157), past('Urgestein', -15, 'Ammonit', 122), past('Neulich', -14, 'Farn', 266)],
      past('Zeitlos', null, 'Moos', 103),
    ]),
  )
  await openTeamPage(page, 'Teams')
  const list = enemyList(page)
  const archive = page.getByRole('region', { name: say('teams.archive'), exact: true })
  // Without any match it is no past team.
  await expect(namesIn(list)).toHaveText(['Zeitlos', 'Neulich'])
  await expect(teamRow(page, 'Neulich')).toContainText('Last match')
  await expect(archive).toHaveCount(0)
  await list.getByRole('button', { name: 'Show archive (2)' }).click()
  await expect(namesIn(archive)).toHaveText(['Urgestein', 'Altlast'])
  await shoot(app, page, 'teams-archive')

  // Its players and the comparison, like for any other team.
  await teamRow(page, 'Altlast').click()
  await expect(card(page, 'Altlast', 'Fossil')).toContainText('few games: 12')
  const asked = riot.requests.length
  await chooseInMenu(page, 'Altlast', say('teams.box.renew'))
  await expect.poll(() => riot.requests.length).toBeGreaterThan(asked)
  await playersOf(page, 'Altlast').getByRole('button', { name: say('nav.facts'), exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Face-off', exact: true })).toBeVisible()
  await openPart(page, 'players')
  await expect(page.getByRole('region', { name: say('comparison.board.alone') })).toContainText('Yasuo')
  await openTeamPage(page, 'Teams')
  await expect(playersOf(page, 'Altlast')).toBeVisible()
  // Out of sight, the next team of the list takes its place.
  await list.getByRole('button', { name: 'Hide archive' }).click()
  await expect(archive).toHaveCount(0)
  await expect(playersOf(page, 'Zeitlos')).toBeVisible()

  await list.getByRole('button', { name: 'Show archive (2)' }).click()
  await teamRow(page, 'Altlast').click()
  await playersOf(page, 'Altlast').getByRole('button', { name: say('teams.change'), exact: true }).click()
  // Its title follows the name.
  const form = page.getByRole('region', { name: /^Change Alt/ })
  await form.getByLabel('Team name').fill('Altmeister')
  await form.getByRole('button', { name: /^Save/ }).click()
  await expect(namesIn(archive)).toHaveText(['Urgestein', 'Altmeister'])
  await expect(namesIn(list)).toHaveText(['Zeitlos', 'Neulich'])

  // A new match brings it back with its games, and none of them is asked for again.
  await enterMatch(page, 'Altmeister', 3)
  await expect(namesIn(list)).toHaveText(['Altmeister', 'Zeitlos', 'Neulich'])
  await expect(teamRow(page, 'Altmeister')).toContainText('in 3 days')
  await expect(namesIn(archive)).toHaveText(['Urgestein'])
  await expect(card(page, 'Altmeister', 'Fossil')).toContainText('few games: 12')
  expect(riot.matchRequests()).toEqual([])

  await teamRow(page, 'Urgestein').click()
  await chooseInMenu(page, 'Urgestein', say('teams.delete'))
  const ask = page.getByRole('dialog', { name: 'Delete Urgestein?' })
  await expect(ask).toContainText('everything loaded for its 1 player will be gone')
  await ask.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(archive).toHaveCount(0)
  await expect(list.getByRole('button', { name: /archive/ })).toHaveCount(0)
  await expect(namesIn(list)).toHaveText(['Altmeister', 'Zeitlos', 'Neulich'])
  await stop()
})

test('@spec SCOUT-009.S3 SCOUT-009.S4 SCOUT-010.S1 SCOUT-010.S2 teams are loaded and deleted, and the own pages stay as they were', async () => {
  test.setTimeout(120_000)
  const riot = await startFakeRiot()
  const folder = newFolder()
  const own = riot.player('Eigener', 'EUW', 'euw1', { tier: 'GOLD', rank: 'II', leaguePoints: 45 })
  const enemy = riot.player('Gegner')
  const ids = Array.from({ length: 24 }, (_, i) =>
    // Four of the own games are against somebody of the enemy team.
    riot.play(i % 6 === 0 ? [own, enemy] : [own], { startedAt: Date.now() - (30 - i) * HOUR, win: i % 3 > 0, championId: [103, 134, 99][i % 3]!, role: 'MIDDLE', against: { MIDDLE: 238 } }),
  )
  play(riot, enemy, 5, { role: 'TOP', championId: 122 })
  // Already on the patch of a new season, which must not change the season of the own pages.
  riot.play([enemy], { startedAt: Date.now() - HOUR / 2, role: 'TOP', championId: 122, patch: '17.1' })
  const first = await launch(folder, riot.url)
  await connect(first.page)
  await first.stop()
  await seed(folder, riot, [own], ids)

  const { page, stop } = await launch(folder, riot.url)
  await updated(page)
  // The own profile asks OP.GG once, whatever happens with teams.
  await expect(page.getByText(say('profile.past.none'))).toBeVisible()
  await openTeamPage(page, 'Teams')
  await expect(enemyList(page)).toContainText('No next opponent yet')
  const before = await soloPages(page)
  expect(before.stored).toBe('24 matches stored')

  await openTeamPage(page, 'Teams')
  await enterEnemy(page, 'Gegnerteam', ['Gegner#EUW'])
  await teamLoaded(page, 'Gegnerteam', 1)
  await expect(card(page, 'Gegnerteam', 'Gegner')).toContainText('few games')
  expect(await soloPages(page)).toEqual(before)
  await page.getByRole('button', { name: 'Update' }).click()
  await updated(page)
  expect(await soloPages(page)).toEqual(before)

  await openTeamPage(page, 'Teams')
  await teamRow(page, 'Gegnerteam').click()
  const ask = page.getByRole('dialog', { name: 'Delete Gegnerteam?' })
  await chooseInMenu(page, 'Gegnerteam', say('teams.delete'))
  await expect(ask).toContainText('everything loaded for its 1 player will be gone: Riot IDs, ranks, mastery and games')
  await ask.getByRole('button', { name: 'Cancel' }).click()
  await deleteTeam(page, 'Gegnerteam')
  // What had the focus is gone, so the keyboard goes on from the title.
  await expect(page.getByRole('heading', { level: 1, name: 'Teams' })).toBeFocused()
  await expect(enemyList(page)).toContainText('No next opponent yet')
  expect(await soloPages(page)).toEqual(before)
  await stop()
  riot.close()

  // What is gone is gone from the data file as well, and the shared games stayed.
  const opened = openStore(dataFile(folder), 'drizzle')
  if (!opened.ok) throw new Error(opened.problem)
  expect(await opened.store.teams.list()).toEqual([])
  expect((await opened.store.allAccounts()).map(({ name }) => name)).toEqual(['Eigener'])
  expect(await opened.store.countMatches()).toBe(24)
  opened.store.close()
})

test('@spec SCOUT-006.S2 SCOUT-006.S3 SCOUT-006.S5 SCOUT-006.S6 SCOUT-007.S1 closed in the middle of loading, the app goes on after the next start', async () => {
  test.setTimeout(90_000)
  const riot = await startFakeRiot()
  const folder = newFolder()
  const rank = { tier: 'GOLD', rank: 'I', leaguePoints: 10 }
  const players = ['Quarz', 'Kiesel'].map((name) => riot.player(name, 'EUW', 'euw1', rank))
  const ids = players.map((player, i) => play(riot, player, 15, { role: i ? 'JUNGLE' : 'TOP', championId: i ? 64 : 157 }))
  const first = await launch(folder, riot.url)
  await connect(first.page)
  await openTeamPage(first.page, 'Teams')
  riot.slow = 400
  await enterEnemy(first.page, 'Bergwoelfe', ['Quarz#EUW', 'Kiesel#EUW'])
  await expect(card(first.page, 'Bergwoelfe', 'Quarz')).toContainText(/[2-9] of 15 games/, { timeout: 20_000 })
  await expect(teamRow(first.page, 'Bergwoelfe')).toContainText(/loading, \d+%/)
  await expect(card(first.page, 'Bergwoelfe', 'Quarz').locator('.teams-bar')).toBeVisible()
  await shoot(first.app, first.page, 'teams-loading')
  await first.stop()
  const before = riot.matchRequests().length
  expect(before).toBeLessThan(30)

  riot.slow = 0
  const second = await launch(folder, riot.url)
  await openTeamPage(second.page, 'Teams')
  await teamLoaded(second.page, 'Bergwoelfe', 2)
  for (const name of ['Quarz', 'Kiesel']) await expect(card(second.page, 'Bergwoelfe', name)).toContainText('few games: 15')
  await expect(second.page.locator('.teams-bar')).toHaveCount(0)
  const asked = riot.matchRequests()
  expect(new Set(asked).size).toBe(30)
  // Only what was on its way when the app was closed may be asked for a second time.
  expect(asked.length).toBeLessThanOrEqual(31)
  // Rank and mastery of everybody come first.
  const paths = riot.requests.map(({ path }) => path)
  const lastRank = paths.findLastIndex((path) => /champion-masteries|league\/v4/.test(path))
  expect(lastRank).toBeLessThan(paths.findIndex((path) => /matches\/EUW1_\d+$/.test(path)))
  // And then nobody gets far ahead of the other.
  const loaded = [0, 0]
  for (const id of new Set(asked)) {
    loaded[ids[0]!.includes(id) ? 0 : 1]!++
    expect(Math.abs(loaded[0]! - loaded[1]!), asked.join()).toBeLessThanOrEqual(1)
  }
  await second.stop()
  riot.close()
})

test('@spec SCOUT-021.S3 SCOUT-021.S4 a box for the area and one for the library, and the accounts only where they count', async () => {
  const { page, stop } = await withGames([{ championId: 103 }], ['Eigener'])
  // The list of the chats is one of its own.
  const nav = page.getByRole('navigation').first()
  const press = (name: string) => nav.getByRole('button', { name, exact: true }).click()
  const pages = nav.locator('.ofArea .nav')
  const library = nav.locator('.library')
  const accounts = nav.getByRole('region', { name: say('account.list') })
  await expect(pages).toHaveText(['Profile', 'Guests', 'Strengths', 'Unranked', 'Reality check', 'Champion pool', 'Counter pick', 'Blind pick', 'Live game', 'Ask AI'])
  for (const name of await pages.allInnerTexts()) {
    await press(name)
    await expect(nav.locator('[aria-current]')).toHaveText(name)
    // The own accounts count nowhere on the page of the guests.
    await expect(accounts).toBeVisible({ visible: name !== 'Guests' })
  }
  await accounts.getByRole('checkbox').uncheck()
  const bottom = async () => {
    const { y, height } = (await library.boundingBox())!
    return Math.round(y + height)
  }
  const at = await bottom()
  for (const name of ['Docs', 'About']) {
    await press(name)
    await expect(nav.locator('[aria-current]')).toHaveText(name)
    await expect(accounts).toHaveCount(0)
    expect(await bottom()).toBe(at)
  }
  await page.getByRole('contentinfo').getByRole('button', { name: say('nav.settings') }).click()
  await expect(accounts).toHaveCount(0)

  await press('Team')
  await expect(pages).toHaveText(['Teams', 'Face-off', 'Synergies', 'Matches', 'Ask AI'])
  await expect(library.locator('.nav')).toHaveText(['Champion labels', 'Docs', 'About'])
  await expect(accounts).toHaveCount(0)
  expect(await bottom()).toBe(at)

  await press('Solo')
  await press('Profile')
  await expect(accounts.getByRole('checkbox')).not.toBeChecked()
  await accounts.getByRole('checkbox').check()
  await stop()
})

test('@spec SCOUT-021.S1 SCOUT-021.S2 each area remembers its page', async () => {
  const { page, stop } = await withGames([{ championId: 103 }], ['Eigener'])
  const nav = page.getByRole('navigation')
  const area = (name: string) => page.getByRole('group', { name: 'Area' }).getByRole('button', { name, exact: true })
  const title = (name: string) => page.getByRole('heading', { level: 1, name, exact: true })
  await nav.getByRole('button', { name: 'Strengths', exact: true }).click()
  await expect(nav.getByRole('checkbox', { name: /Eigener/ })).toBeVisible()

  await area('Team').click()
  await expect(title('Teams')).toBeVisible()
  await expect(area('Team')).toHaveAttribute('aria-pressed', 'true')
  await expect(nav.getByRole('checkbox', { name: /Eigener/ })).toHaveCount(0)
  await expect(nav).not.toContainText('Eigener')
  await expect(nav.getByRole('button', { name: 'Strengths' })).toHaveCount(0)
  // Both areas have an overview, and this one is about the teams.
  await nav.getByRole('button', { name: 'Face-off', exact: true }).click()
  await expect(title('Face-off')).toBeVisible()
  await expect(page.getByRole('main')).toContainText(say('comparison.noOwn.title'))

  await area('Solo').click()
  await expect(title('Strengths')).toBeVisible()
  await expect(nav.getByRole('checkbox', { name: /Eigener/ })).toBeVisible()
  await area('Team').click()
  await expect(title('Face-off')).toBeVisible()
  await expect(page.getByRole('main')).toContainText(say('comparison.noOwn.title'))
  await stop()
})
