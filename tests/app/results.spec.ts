// Results that come from Riot by themselves (SCR-match, SCR-matches).
import { expect, test, type Page } from '@playwright/test'
import { addDays, dayOf } from '../../src/core/team'
import { openStore } from '../../src/data/store'
import { TOURNAMENT, type FakePlayer, type FakeRiot, type GameOptions } from '../fakeRiot'
import { dataFile, GOOD_KEY } from './helpers'
import { closesTab, cutOff, draftField, enterDraft, openTeamPage, resize, say, seedTeams, shoot, showGerman, TEXTS, withSeed, type SeedTeam } from './teamSeed'

const ROLES = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'] as const
const OURS = ['Steinbock', 'Zimtstern', 'Halm', 'Arve', 'Moos']
const THEIRS = ['Granitkopf', 'Lawine', 'Quarz', 'Firn', 'Nebelhorn']
const FOE = 'Alpenfalken'
/** Wukong, Lee Sin, Ahri, Jinx and Thresh against Darius, Jarvan IV, LeBlanc, Lux and Leona. */
const CHAMPIONS = { champions: [62, 64, 103, 222, 412], against: { TOP: 122, JUNGLE: 59, MIDDLE: 7, BOTTOM: 99, UTILITY: 89 } }

/** Counted from the match day that lasts now: it ends at six in the morning, also when the tests run at night (MATCH-009.S5). */
const dayIn = (days: number) => addDays(dayOf(Date.now() - 6 * 60 * 60_000), days)

/** Both teams with a match on the given day, and a way to let them play. */
async function matchDay(days: number, before: (play: (options: GameOptions, top?: string) => string, riot: FakeRiot) => void = () => {}) {
  let everybody: FakePlayer[] = []
  /** `top`: who plays there instead of our own one. */
  let play: (options: GameOptions, top?: string) => string
  const running = await withSeed(async (folder, riot) => {
    everybody = [...OURS, ...THEIRS].map((name) => riot.player(name))
    const team = (kind: SeedTeam['kind'], name: string, players: FakePlayer[]): SeedTeam => ({
      ...{ kind, name, inDays: null },
      players: players.map((known, i) => ({ name: known.name, role: ROLES[i]!, games: [], known })),
    })
    await seedTeams(folder, riot, [team('enemy', FOE, everybody.slice(5)), team('own', 'own', everybody.slice(0, 5))])
    const opened = openStore(dataFile(folder), 'drizzle')
    if (!opened.ok) throw new Error(opened.problem)
    const { teams, fixtures, close } = opened.store
    const teamId = (await teams.list()).find(({ name }) => name === FOE)!.id
    await fixtures.add({ teamId, date: dayIn(days), league: 'alpine', withDraft: true, fearless: true }, 'us', Date.now())
    close()
    play = (options, top) => riot.play(top ? [riot.player(top), ...everybody.slice(1)] : everybody, { queue: TOURNAMENT, startedAt: Date.now(), ...CHAMPIONS, ...options })
    before(play, riot)
  })
  return { ...running, play: play! }
}
const card = (page: Page) => page.getByRole('article', { name: new RegExp(`against ${FOE}`) })
async function open(page: Page) {
  await openTeamPage(page, 'Matches')
  await card(page).getByRole('button', { name: /^(Open|Continue)/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: say('match.title', { us: say('teams.own'), name: FOE }) })).toBeVisible()
}
const line = (page: Page) => page.locator('.riot')
const look = (page: Page) => page.getByRole('button', { name: say('match.riot.look'), exact: true })
/** One for each game and the one that adds a game, without the small ones that remove a game. */
const gameButtons = (page: Page) => page.getByRole('group', { name: say('match.games'), exact: true }).getByRole('button').filter({ hasNotText: '×' })

test('@spec MATCH-009.S1 MATCH-012.S1 MATCH-012.S4 DRAFT-009.S9 the games of today are there by themselves, and the next one after a click', async () => {
  const { app, page, play, stop } = await matchDay(0, (play) => {
    play({ win: true, bans: [[238, 157, 517, 134, 112], [20, 266, -1, -1, -1]] })
    play({ win: false })
  })
  await openTeamPage(page, 'Matches')
  const rows = card(page).locator('.game')
  await expect(rows).toHaveCount(2)
  await expect(rows.locator('.word')).toHaveText([say('match.state.won'), say('match.state.lost')])
  await expect(card(page).locator('header .mono')).toHaveText('1:1')
  for (const n of [0, 1]) await expect(rows.nth(n).getByRole('listitem')).toHaveCount(10)
  await shoot(app, page, 'riot-list')

  await open(page)
  await expect(line(page)).toContainText(say('match.riot.found', { n: 2 }))
  await expect(line(page)).toContainText(say('match.riot.looked', { ago: TEXTS.en['time.now']! }))
  await expect(page.getByRole('list', { name: say('match.champions.us') }).or(page.locator('.stage'))).toContainText('Wukong')
  await expect(page.locator('main')).not.toContainText(say('match.role.unsure'))
  // Riot does not tell the order of the picks.
  await expect(page.locator('.stage .slot')).toHaveCount(10)
  for (const n of [1, 5]) await expect(page.locator('.stage')).not.toContainText(say('match.pick.number', { n }))
  // Riot named no bans for the second one.
  await gameButtons(page).nth(1).click()
  await expect(page.locator('.stage')).toContainText(say('match.complete'))
  await expect(page.locator('.stage')).not.toContainText(say('match.complete.text'))
  await shoot(app, page, 'riot-match')

  play({ win: true })
  await look(page).focus()
  await page.keyboard.press('Enter')
  await expect(line(page)).toContainText(say('match.riot.found', { n: 3 }))
  await expect(look(page)).toBeFocused()
  await expect(gameButtons(page)).toHaveText([/won/, /lost/, /won/, /\+/])
  await stop()
})

test('@spec MATCH-014.S1 MATCH-014.S2 MATCH-014.S4 MATCH-014.S6 a game from Riot opens in a tab, and the match stays as it was', async () => {
  const { app, page, stop } = await matchDay(0, (play) => {
    play({ win: true, startedAt: Date.now() - 60 * 60_000 })
    // Somebody else is top in the second one.
    play({ win: false }, 'Ersatz')
  })
  await open(page)
  await expect(line(page)).toContainText(say('match.riot.found', { n: 2 }))
  const details = page.getByRole('button', { name: say('match.details'), exact: true })
  await gameButtons(page).nth(0).click()
  await shoot(app, page, 'riot-details')
  for (const width of [960, 1366]) {
    await resize(app, width, 768)
    expect(await cutOff(page)).toEqual([])
  }
  await details.click()
  const facts = page.locator('.gd-line').filter({ visible: true })
  await expect(page.locator('.bar h1').filter({ visible: true })).toHaveText('Wukong against Darius')
  await expect(page.locator('.tabRow > span:has([aria-current])')).toContainText(/Wukong vs Darius \d+\/\d+\/\d+/)
  await expect(facts).toContainText(say('stat.win'))
  await expect(facts).toContainText('Steinbock')
  await page.getByRole('button', { name: say('game.newer'), exact: true }).click()
  await expect(facts).toContainText(say('stat.loss'))
  await expect(facts).toContainText('Zimtstern')
  await closesTab(page).click()
  await expect(gameButtons(page).nth(0)).toHaveAttribute('aria-pressed', 'true')
  await expect(details).toBeFocused()

  // One that is entered by hand has nothing more to show.
  await page.getByRole('button', { name: say('match.game.add'), exact: true }).click()
  await expect(gameButtons(page)).toHaveCount(4)
  await expect(details).toHaveCount(0)
  await stop()
})

test('@spec MATCH-010.S1 MATCH-010.S7 MATCH-012.S2 a draft entered along gets its result, and keeps the order in which it was entered', async () => {
  const { page, riot, play, stop } = await matchDay(0)
  await open(page)
  await expect(line(page)).toContainText(say('match.riot.none'))
  await enterDraft(page, ['', '', '', '', '', '', 'Ahri', 'Darius', 'Leona', 'Wukong'])
  play({ win: true })
  await look(page).click()
  await expect(line(page)).toContainText(say('match.riot.found', { n: 1 }))
  await expect(gameButtons(page)).toHaveText([/won/, /\+/])
  // Four picks as before, so it goes on with the fifth.
  await expect(page.locator('.stage')).toContainText(say('match.turn.pick.us', { n: 3 }))
  // Another game arrives while a champion is being typed.
  await draftField(page).fill('Jin')
  play({ win: false })
  await look(page).click()
  await expect(gameButtons(page)).toHaveText([/won/, /lost/, /\+/])
  await expect(draftField(page)).toHaveValue('Jin')
  expect(riot.overLimit).toBe(0)
  await stop()
})

test('@spec MATCH-011.S3 MATCH-012.S3 nothing before the day; with a rejected key the line says so, and the result is entered by hand', async () => {
  const ahead = await matchDay(3)
  await open(ahead.page)
  await expect(ahead.page.locator('.stage')).toBeVisible()
  await expect(line(ahead.page)).toHaveCount(0)
  await ahead.stop()

  const { app, page, stop } = await matchDay(0, (_play, riot) => void riot.keys.delete(GOOD_KEY))
  await open(page)
  await expect(line(page)).toContainText(say('match.riot.problem.key'))
  await page.getByRole('group', { name: say('match.result') }).getByRole('button', { name: say('match.result.won'), exact: true }).click()
  await expect(gameButtons(page)).toHaveText([/won/, /\+/])
  await shoot(app, page, 'riot-key')
  expect(await cutOff(page)).toEqual([])
  await showGerman(page)
  await page.locator('[role=group] button', { hasText: /^Team$/ }).first().click()
  await page.locator('nav button', { hasText: TEXTS.de['nav.matches']! }).click()
  await page.locator('.match .end button').first().click()
  await expect(line(page)).toContainText(TEXTS.de['match.riot.problem.key']!)
  expect(await cutOff(page)).toEqual([])
  await shoot(app, page, 'riot-german')
  await stop()
})
