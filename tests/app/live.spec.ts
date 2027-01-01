// The one live match: at the top of the sidebar, and one click from its draft. spec: MATCH-013
import { expect, test, type Page } from '@playwright/test'
import { launch } from './helpers'
import { cutOff, draftField, enterDraft, openTeamPage, resize, say, seedTeams, shoot, showGerman, TEXTS, withSeed, type SeedTeam } from './teamSeed'

const games = (champion: number) => [{ champion, games: 6, wins: 3 }]
const enemy = (name: string, inDays: number, players: string[]): SeedTeam => ({
  kind: 'enemy',
  name,
  inDays,
  players: players.map((player, i) => ({ name: player, role: (['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'] as const)[i]!, games: games([122, 62, 112, 222, 89][i]!) })),
})
const OWN: SeedTeam = {
  kind: 'own',
  name: 'own',
  players: (['Steinbock', 'Zimtstern', 'Halm', 'Arve', 'Moos'] as const).map((name, i) => ({ name, role: (['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'] as const)[i]!, games: games([266, 64, 103, 99, 7][i]!) })),
}
/** The longest name that is to be expected, so that the sidebar has to cope with it. */
const LONG = 'Murmeltiere vom Sustenpass'
const seeded = () =>
  withSeed((folder, riot) =>
    seedTeams(folder, riot, [OWN, enemy('Alpenfalken', 7, ['Granitkopf', 'Lawine', 'Quarz', 'Firn', 'Nebelhorn']), enemy(LONG, 12, ['Fossil', 'Marder', 'Kauz', 'Dachs', 'Murmel'])]),
  )

const sidebar = (page: Page) => page.getByRole('navigation', { name: say('nav.label') })
const live = (page: Page) => sidebar(page).getByRole('group', { name: say('live.match'), exact: true })
/** The entry itself, without the X beside it. */
const entry = (page: Page) => live(page).locator('.liveOpen')
const closeX = (page: Page) => live(page).getByRole('button', { name: say('live.close'), exact: true })
const head = (page: Page) => page.locator('main header.bar')
const headButton = (page: Page, key: 'live.set' | 'live.close' | 'live.back') => head(page).getByRole('button', { name: say(key), exact: true })
const title = (page: Page, name: string) => page.getByRole('heading', { level: 1, name: say('match.title', { us: say('teams.own'), name }) })
const card = (page: Page, name: string) => page.getByRole('article', { name: new RegExp(`against ${name}`) })
const setLiveAt = (page: Page, name: string) => page.getByRole('button', { name: say('matches.open.label', { text: say('live.set'), name }), exact: true })
const shows = (game: number, key: string, n?: number) => say('live.progress', { n: game, progress: say(key, n === undefined ? {} : { n }) })
const gameButton = (page: Page, n: number) => page.getByRole('group', { name: say('match.games'), exact: true }).getByRole('button', { name: new RegExp(`^${say('match.game', { n })}( |$)`) })
const banned = (page: Page, champion: string) => page.getByRole('group', { name: say('match.bans.us'), exact: true }).getByRole('button', { name: say('match.ban.set', { champion }), exact: true })
const gone = (page: Page) => page.locator('main .liveGone')
const goneText = (name: string) => new RegExp(say('live.gone', { name: `${name} on \\w{3} \\d+ \\w{3}( \\d{4})?` }).replace(/\.$/, '\\.'))

test('@spec MATCH-013.S1 MATCH-013.S2 TEAM-008.S8 set live at the list, at a match and on Face-off; the newest takes the place', async () => {
  const { page, stop } = await seeded()
  await openTeamPage(page, 'Matches')
  await expect(entry(page)).toHaveCount(0)

  // From the list: it opens and stands in the sidebar, above the pages.
  await setLiveAt(page, 'Alpenfalken').press('Enter')
  await expect(title(page, 'Alpenfalken')).toBeVisible()
  await expect(entry(page)).toContainText('Alpenfalken')
  await expect(entry(page)).toContainText(say('live.mark'))
  await expect(entry(page)).toContainText(shows(1, 'live.ban', 0))
  await expect(entry(page)).toHaveAttribute('aria-current', 'page')
  await expect(sidebar(page).locator('[aria-current]')).toHaveCount(1)
  expect((await live(page).boundingBox())!.y).toBeLessThan((await sidebar(page).getByRole('button', { name: say('nav.teams'), exact: true }).boundingBox())!.y)
  await expect(headButton(page, 'live.close')).toBeVisible()
  await expect(gone(page)).toBeEmpty()

  // It follows the draft.
  await enterDraft(page, ['Aatrox', 'Ahri', 'Zed'])
  // spec: TEAM-008.S8 — nobody else is there.
  await expect(page.locator('.writes, .youWrite')).toHaveCount(0)
  await expect(entry(page)).toContainText(shows(1, 'live.ban', 3))
  await enterDraft(page, ['Lux', 'Jinx', 'Lee Sin', 'Sylas'])
  await expect(entry(page)).toContainText(shows(1, 'live.pick', 1))

  // At a match itself: the other one takes its place, and the page says which one it was.
  await openTeamPage(page, 'Matches')
  await expect(card(page, 'Alpenfalken').locator('.liveTag')).toHaveText(say('live.mark'))
  await expect(setLiveAt(page, 'Alpenfalken')).toHaveCount(0)
  await card(page, LONG).getByRole('button', { name: say('matches.open.label', { text: say('matches.continue'), name: LONG }) }).click()
  await expect(entry(page)).not.toHaveAttribute('aria-current', 'page')
  const button = headButton(page, 'live.set')
  await button.focus()
  await button.press('Enter')
  await expect(headButton(page, 'live.close')).toBeFocused()
  await expect(entry(page)).toContainText(LONG)
  await expect(entry(page)).toContainText(shows(1, 'live.ban', 0))
  await expect(gone(page)).toHaveText(goneText('Alpenfalken'))
  // Once it was left, the line is not there any more.
  await openTeamPage(page, 'Champion labels')
  await entry(page).click()
  await expect(gone(page)).toBeEmpty()

  // On Face-off, at the second team with its match to come.
  await openTeamPage(page, 'Face-off')
  await expect(headButton(page, 'live.set')).toHaveCount(0)
  await page.getByRole('combobox', { name: say('ana.compare.label') }).selectOption({ label: 'Alpenfalken' })
  await expect(headButton(page, 'live.back')).toHaveCount(0)
  await head(page).getByRole('button', { name: say('matches.open.label', { text: say('live.set'), name: 'Alpenfalken' }) }).click()
  await expect(title(page, 'Alpenfalken')).toBeVisible()
  await expect(entry(page)).toContainText('Alpenfalken')
  await expect(entry(page)).toContainText(shows(1, 'live.pick', 1))
  await expect(gone(page)).toHaveText(goneText(LONG))
  await stop()
})

test('@spec MATCH-013.S3 the draft is there as it was left, on the same game, after other pages, a player and Solo', async () => {
  const { page, stop } = await seeded()
  await openTeamPage(page, 'Matches')
  await setLiveAt(page, 'Alpenfalken').click()
  await expect(draftField(page)).toBeVisible()
  await enterDraft(page, ['Aatrox'])
  await page.getByRole('button', { name: say('match.game.add'), exact: true }).click()
  await expect(gameButton(page, 2)).toHaveAttribute('aria-pressed', 'true')
  await enterDraft(page, ['Ahri', 'Zed'])
  await expect(entry(page)).toContainText(shows(2, 'live.ban', 2))
  const back = async (game: number, champions: string) => {
    await entry(page).click()
    await expect(title(page, 'Alpenfalken')).toBeVisible()
    await expect(gameButton(page, game)).toHaveAttribute('aria-pressed', 'true')
    await expect(banned(page, champions)).toBeVisible()
    await expect(entry(page)).toHaveAttribute('aria-current', 'page')
  }

  // Another page, also the list of the matches.
  await openTeamPage(page, 'Matches')
  await expect(entry(page)).toContainText(shows(2, 'live.ban', 2))
  await back(2, 'Zed')
  await openTeamPage(page, 'Teams')
  await back(2, 'Zed')

  // A player in a tab.
  await openTeamPage(page, 'Face-off')
  await page.locator('main').getByRole('button', { name: 'Steinbock' }).first().click()
  await expect(page.getByRole('navigation', { name: say('tabs.label') })).toBeVisible()
  await expect(sidebar(page).locator('[aria-current]')).toHaveCount(0)
  await back(2, 'Zed')

  // The area Solo has no such entry, and the way over it changes nothing. The other game stays when it was the last one.
  await gameButton(page, 1).click()
  await page.getByRole('group', { name: 'Area' }).getByRole('button', { name: 'Solo', exact: true }).click()
  await expect(live(page)).toHaveCount(0)
  await page.getByRole('group', { name: 'Area' }).getByRole('button', { name: 'Team', exact: true }).click()
  await sidebar(page).getByRole('button', { name: 'Matches', exact: true }).click()
  await expect(entry(page)).toContainText(shows(1, 'live.ban', 1))
  await back(1, 'Aatrox')
  await stop()
})

test('@spec MATCH-013.S4 closed by the X or by the button, the match stays with its draft', async () => {
  const { page, stop } = await seeded()
  await openTeamPage(page, 'Matches')
  await setLiveAt(page, 'Alpenfalken').click()
  await expect(draftField(page)).toBeVisible()
  await enterDraft(page, ['Aatrox'])

  await openTeamPage(page, 'Teams')
  await closeX(page).press('Enter')
  await expect(entry(page)).toHaveCount(0)
  await expect(page.getByRole('group', { name: 'Area' }).getByRole('button', { name: 'Team', exact: true })).toBeFocused()
  await expect(live(page).getByRole('status')).toHaveText(goneText('Alpenfalken'))
  await openTeamPage(page, 'Matches')
  await card(page, 'Alpenfalken').getByRole('button', { name: say('matches.open.label', { text: say('matches.continue'), name: 'Alpenfalken' }) }).click()
  await expect(banned(page, 'Aatrox')).toBeVisible()

  // And by the button of the match itself, which stays where it is.
  await headButton(page, 'live.set').click()
  await expect(entry(page)).toHaveAttribute('aria-current', 'page')
  await headButton(page, 'live.close').focus()
  await headButton(page, 'live.close').press('Enter')
  await expect(headButton(page, 'live.set')).toBeFocused()
  await expect(entry(page)).toHaveCount(0)
  await expect(title(page, 'Alpenfalken')).toBeVisible()
  await expect(sidebar(page).getByRole('button', { name: 'Matches', exact: true })).toHaveAttribute('aria-current', 'page')
  await openTeamPage(page, 'Matches')
  await expect(card(page, 'Alpenfalken')).toBeVisible()
  await expect(setLiveAt(page, 'Alpenfalken')).toBeVisible()
  await stop()
})

test('@spec MATCH-013.S5 Face-off with its two teams, and one click back', async () => {
  const { page, stop } = await seeded()
  await openTeamPage(page, 'Matches')
  await setLiveAt(page, LONG).click()
  await expect(title(page, LONG)).toBeVisible()
  await head(page).getByRole('button', { name: say('nav.facts'), exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: say('nav.facts'), exact: true })).toBeVisible()
  const teams = page.getByRole('group', { name: say('ana.teams') })
  await expect(teams.getByRole('combobox').nth(0).locator('option:checked')).toHaveText(say('teams.own'))
  await expect(teams.getByRole('combobox').nth(1).locator('option:checked')).toHaveText(LONG)
  // The live match is its match to come, so there is nothing to set.
  await expect(head(page).getByRole('button', { name: new RegExp(say('live.set')) })).toHaveCount(0)
  await headButton(page, 'live.back').click()
  await expect(title(page, LONG)).toBeVisible()
  await expect(entry(page)).toHaveAttribute('aria-current', 'page')
  await stop()
})

test('@spec MATCH-013.S6 MATCH-013.S7 still live after a restart, and gone with its match', async () => {
  const { riot, folder, app, page, stop } = await seeded()
  await openTeamPage(page, 'Matches')
  await setLiveAt(page, 'Alpenfalken').click()
  await expect(draftField(page)).toBeVisible()
  await enterDraft(page, ['Aatrox', 'Ahri'])
  await expect(entry(page)).toContainText(shows(1, 'live.ban', 2))
  await app.close()

  const again = await launch(folder, riot.url)
  await again.page.getByRole('group', { name: 'Area' }).getByRole('button', { name: 'Team', exact: true }).click()
  await expect(entry(again.page)).toContainText('Alpenfalken')
  await expect(entry(again.page)).toContainText(shows(1, 'live.ban', 2))
  await entry(again.page).click()
  await expect(banned(again.page, 'Aatrox')).toBeVisible()

  // Another match that is deleted leaves it, the live one takes it along.
  await openTeamPage(again.page, 'Matches')
  for (const [name, left] of [[LONG, 1], ['Alpenfalken', 0]] as const) {
    await card(again.page, name).getByRole('button', { name: say('match.delete.label', { name }) }).click()
    await again.page.getByRole('button', { name: say('match.delete'), exact: true }).filter({ visible: true }).last().click()
    await expect(card(again.page, name)).toHaveCount(0)
    await expect(entry(again.page)).toHaveCount(left)
  }
  await again.stop()
  await stop()
})

test('@spec MATCH-013.S1 fits both sizes in both languages, also a low window with a tab open', async () => {
  test.slow()
  const { app, page, stop } = await seeded()
  const fits = async (name: string) => {
    for (const [width, height] of [[960, 600], [1366, 768]] as const) {
      await resize(app, width, height)
      await page.waitForTimeout(150)
      expect.soft(await cutOff(page), `${name} at ${width}`).toEqual([])
      // The name of the other team breaks into lines and stays inside the entry.
      expect(await page.locator('.liveOpen').evaluate((entry) => entry.scrollWidth - entry.clientWidth), `entry, ${name} at ${width}`).toBeLessThanOrEqual(0)
      expect(await page.locator('.side').evaluate((side) => side.scrollHeight - side.clientHeight), `sidebar, ${name} at ${width}`).toBeLessThanOrEqual(0)
    }
    await shoot(app, page, name)
  }
  await openTeamPage(page, 'Matches')
  await setLiveAt(page, LONG).click()
  await expect(draftField(page)).toBeVisible()
  await enterDraft(page, ['Aatrox', 'Ahri', 'Zed', 'Lux', 'Jinx', 'Lee Sin', 'Sylas'])
  await setStage(page)

  async function setStage(page: Page) {
    await fits('en-draft')
    await page.getByRole('button', { name: say('match.game.add'), exact: true }).click()
    await page.getByRole('button', { name: say('match.game.add'), exact: true }).click()
    await expect(gameButton(page, 3)).toHaveAttribute('aria-pressed', 'true')
    await fits('en-draft-three')
    await gameButton(page, 1).click()
    await openTeamPage(page, 'Teams')
    await fits('en-sidebar')
    await openTeamPage(page, 'Matches')
    await fits('en-list')
    await openTeamPage(page, 'Face-off')
    await page.getByRole('combobox', { name: say('ana.compare.label') }).selectOption({ label: 'Alpenfalken' })
    await expect(headButton(page, 'live.set').or(head(page).getByRole('button', { name: new RegExp(say('live.set')) }))).toBeVisible()
    await fits('en-faceoff')
  }

  await showGerman(page)
  const de = TEXTS.de
  const teamArea = page.getByRole('group', { name: de['nav.area'] })
  await teamArea.getByRole('button', { name: de['nav.team'], exact: true }).click()
  const open = (name: string) => page.getByRole('navigation', { name: de['nav.label'] }).getByRole('button', { name, exact: true }).click()
  const german = page.locator('.side .liveOpen')
  await expect(german).toContainText(LONG)
  await open(de['nav.teams']!)
  await fits('de-sidebar')
  await open(de['nav.matches']!)
  await fits('de-list')
  await german.click()
  await expect(page.locator('main header.bar')).toContainText(de['live.close']!)
  await fits('de-draft')
  await open(de['nav.facts']!)
  await page.getByRole('combobox', { name: de['ana.compare.label'] }).selectOption({ label: LONG })
  await expect(page.locator('main header.bar')).toContainText(de['live.back']!)
  await fits('de-faceoff')
  await stop()
})
