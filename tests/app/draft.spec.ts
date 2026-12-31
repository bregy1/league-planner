// The matches of the team (SCR-matches) and the draft of a game (SCR-match).
import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import type { Question } from '../../src/core/draft'
import type { Entry, FixtureGame, Result, Side } from '../../src/core/fixture'
import { ROLES, type Role } from '../../src/core/match'
import { openStore } from '../../src/data/store'
import { dataFile, launch } from './helpers'
import { seed, seedPublic, type PublicPairs } from './seed'
import { answerBox, ask, cutOff, dayIn, deleteTeam, draftField, enterDraft, enterEnemy, openSolo, openTeamPage, resize, say, seedLaneMatches, seedTeams, shoot, showGerman, TEXTS, withSeed, type SeedGames, type SeedTeam } from './teamSeed'

const [AATROX, AHRI, DARIUS, WUKONG, JARVAN, LEBLANC, NUNU, JINX, LEE, THRESH] = [266, 103, 122, 62, 59, 7, 20, 222, 64, 412] as const
const [YASUO, ZED, SYLAS, VIKTOR, LUX, SYNDRA, LEONA] = [157, 238, 517, 112, 99, 134, 89] as const

const played = (champion: number, games: number, wins: number, more: Partial<SeedGames> = {}): SeedGames => ({ champion, games, wins, ...more })
/** The champion of their mid lane, which some of us met from another role. */
const viktor = { against: { MIDDLE: VIKTOR } }
const ENEMY: SeedTeam = {
  kind: 'enemy',
  name: 'Alpenfalken',
  players: [
    { name: 'Granitkopf', role: 'TOP', games: [played(DARIUS, 20, 14), played(AATROX, 12, 6), played(YASUO, 8, 2)] },
    { name: 'Lawine', role: 'JUNGLE', games: [played(WUKONG, 12, 6), played(JARVAN, 11, 5), played(LEE, 7, 3)] },
    { name: 'Quarz', role: 'MIDDLE', games: [played(VIKTOR, 30, 20), played(ZED, 12, 4)] },
    { name: 'Firn', role: 'BOTTOM', games: [played(JINX, 16, 9), played(LUX, 10, 5)] },
    { name: 'Nebelhorn', role: 'UTILITY', games: [played(LEONA, 15, 8), played(LEBLANC, 10, 5)] },
    { name: 'Murmel', role: 'JUNGLE', substitute: true, games: [played(NUNU, 20, 14), played(AHRI, 10, 4)] },
  ],
  together: [{ players: ['Firn', 'Nebelhorn'], champions: [JINX, LEONA], games: 10, wins: 7 }],
}
/** Little is known about them: one plays what no source knows, one has few games, one none in the role. */
const LATER: SeedTeam = {
  kind: 'enemy',
  name: 'Bergwoelfe',
  inDays: 12,
  players: [
    { name: 'Fossil', role: 'TOP', games: [AATROX, DARIUS, YASUO].map((champion) => played(champion, 10, 5)) },
    { name: 'Marder', role: 'JUNGLE', games: [played(SYLAS, 30, 15)] },
    { name: 'Kauz', role: 'MIDDLE', games: [played(VIKTOR, 12, 6)] },
    { name: 'Dachs', role: 'BOTTOM', games: [played(JINX, 10, 5, { role: 'TOP' })] },
  ],
}
const OWN: SeedTeam = {
  kind: 'own',
  name: 'own',
  players: [
    { name: 'Steinbock', role: 'TOP', games: [played(SYLAS, 30, 21), played(LEONA, 20, 8), played(AATROX, 15, 7), played(SYNDRA, 8, 8)] },
    { name: 'Zimtstern', role: 'JUNGLE', games: [played(LUX, 20, 10), played(LUX, 10, 8, viktor)] },
    { name: 'Halm', role: 'MIDDLE', games: [played(AHRI, 20, 12), played(SYNDRA, 15, 9), played(ZED, 20, 4)] },
    { name: 'Arve', role: 'BOTTOM', games: [played(JINX, 20, 14), played(AHRI, 6, 3), played(AHRI, 6, 2, viktor)] },
    { name: 'Moos', role: 'UTILITY', games: [played(LEBLANC, 20, 11), played(NUNU, 8, 2), played(NUNU, 4, 4, viktor)] },
  ],
  together: [{ players: ['Arve', 'Moos'], champions: [JINX, LEBLANC], games: 12, wins: 9 }],
}

/** Both sources say the same with 9,000 games, so a matchup is 0.9 times these points (ADR-0005). */
const even = Object.fromEntries([AATROX, AHRI, DARIUS, WUKONG, JARVAN, LEBLANC, NUNU, JINX, LEE, YASUO, ZED, VIKTOR, LUX, LEONA].map((id) => [id, [0, 0]])) as Record<number, [number, number]>
const PUBLIC: PublicPairs = [
  [SYLAS, 'TOP', { ...even, [DARIUS]: [3, 3] }],
  [LEONA, 'TOP', { ...even, [DARIUS]: [-5, -5] }],
  [AATROX, 'TOP', even],
  [LUX, 'JUNGLE', even],
  [AHRI, 'MIDDLE', { ...even, [VIKTOR]: [3, 3] }],
  [SYNDRA, 'MIDDLE', even],
  [JINX, 'BOTTOM', { ...even, [LUX]: [2, 2] }],
  [AHRI, 'BOTTOM', even],
  [LEBLANC, 'UTILITY', even],
  [NUNU, 'UTILITY', even],
]

/** Bans of both sides in turn, beginning with us. Null is a ban that is not used. */
const bans = (...champions: (number | null)[]): Entry[] => champions.map((champion, i) => ({ kind: 'ban', side: i % 2 ? 'them' : 'us', champion }))
const NO_BANS = bans(null, null, null, null, null, null)
const picks = (side: Side, ...champions: number[]): Entry[] => champions.map((champion) => ({ kind: 'pick', side, champion }))
type SeedGame = Partial<Pick<FixtureGame, 'log' | 'result' | 'first' | 'roles'>>
interface SeedMatch {
  /** Counted from today. */
  days: number
  games: SeedGame[]
  fearless?: boolean
}

/** Matches of a team in place of the one it has. */
async function seedMatches(folder: string, name: string, matches: SeedMatch[]) {
  const opened = openStore(dataFile(folder), 'drizzle')
  if (!opened.ok) throw new Error(opened.problem)
  const { teams, fixtures, close } = opened.store
  for (const { id, team } of await fixtures.list()) if (team.name === name) await fixtures.remove(id)
  const teamId = (await teams.list()).find((team) => team.name === name)!.id
  for (const { days, games, fearless = true } of matches) {
    const id = await fixtures.add({ teamId, date: dayIn(days), league: 'alpine', withDraft: true, fearless }, 'us', Date.now())
    for (const [i, game] of games.entries()) {
      if (i > 0) await fixtures.addGame(id, 'us', Date.now())
      await fixtures.saveGame(id, { number: i + 1, first: 'us', result: null, log: [], roles: {}, notes: {}, ...game }, Date.now())
    }
  }
  close()
}
/** One match for each team. `games`: those of the match against `ENEMY`, each with its own draft, so that one start shows many. */
const seedMatch = (teams: SeedTeam[], games: SeedGame[] = [{}], fearless = false) =>
  withSeed(async (folder, riot) => {
    // Both deal nearly only magic damage; everybody else in the stand-in deals mostly physical damage.
    for (const champion of [AHRI, LUX]) riot.damage.set(champion, [1_000, 17_000, 2_000])
    await seedTeams(folder, riot, teams)
    await seedPublic(folder, PUBLIC)
    if (teams.some(({ name }) => name === ENEMY.name)) await seedMatches(folder, ENEMY.name, [{ days: 7, games, fearless }])
  })

const card = (page: Page, name: string) => page.getByRole('article', { name: new RegExp(`against ${name}`) })
const openButton = (place: Page | Locator, text: 'open' | 'continue', name: string) => place.getByRole('button', { name: say('matches.open.label', { text: say(`matches.${text}`), name }), exact: true })
async function openMatch(page: Page, name = ENEMY.name) {
  await openTeamPage(page, 'Matches')
  await openButton(page, 'continue', name).click()
  await expect(page.getByRole('heading', { level: 1, name: say('match.title', { name }) })).toBeVisible()
}
const toList = async (page: Page) => {
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Matches', exact: true })).toBeVisible()
}
const games = (page: Page) => page.getByRole('group', { name: say('match.games'), exact: true })
async function openGame(page: Page, n: number) {
  const button = games(page).getByRole('button', { name: new RegExp(`^${say('match.game', { n })}( |$)`) })
  await button.click()
  await expect(button).toHaveAttribute('aria-pressed', 'true')
}
const score = (page: Page) => page.getByRole('main').getByRole('banner').or(page.locator('main header.bar')).locator('.mono')
const result = (page: Page, each: Result) => page.getByRole('group', { name: say('match.result') }).getByRole('button', { name: say(`match.result.${each}`), exact: true })
/** The question that stands in the place of a button which deletes something. */
const sure = (page: Page, question: string | RegExp) => page.getByRole('group', { name: question, exact: true })
/** A text about one match, which names its day. `n`: how many games, or which one. */
const dated = (key: string, name: string, days: number, n = 1) =>
  new RegExp(say(key, { n, name: '@' }).replace('?', '\\?').replace('@', `${name} on \\w{3} ${Number(dayIn(days).slice(8))} \\w{3}( \\d{4})?`))

/** Makes that nothing of a game can be stored, or that it works again. */
const setStoring = (app: ElectronApplication, works: boolean) =>
  app.evaluate(({ ipcMain }, works) => {
    type Handler = (event: unknown, ...input: unknown[]) => unknown
    const { _invokeHandlers: handlers } = ipcMain as unknown as { _invokeHandlers: Map<string, Handler> }
    const kept = globalThis as unknown as { saveGame?: Handler }
    kept.saveGame ??= handlers.get('saveGame')!
    ipcMain.removeHandler('saveGame')
    ipcMain.handle('saveGame', works ? kept.saveGame : () => Promise.reject(new Error('The disk is full')))
  }, works)
/** What was entered last, as it is read out. */
const said = (page: Page) => page.locator('main p.said[role=status]')

const phase = (page: Page) => page.locator('.phase')
const turn = (kind: Entry['kind'], side: Side, n: number) => say(`match.turn.${kind}.${side}`, { n })
const bansOf = (page: Page, side: Side) => page.getByRole('group', { name: say(`match.bans.${side}`), exact: true })
const five = (page: Page, side: Side) => page.getByRole('group', { name: say(`match.picks.${side}`), exact: true })
/** Where a role stands: at its pick, or while it is open in the list below the five of theirs. */
const place = (page: Page, side: Side, role: Role) => five(page, side).locator(`[data-role=${role}]`)
/** The five places of a side, in the order of picking. */
const places = (page: Page, side: Side) => five(page, side).locator('.slot')
/** The place that is filled next on this side, to click on it out of order. */
const nextPlace = (page: Page, side: Side) => places(page, side).and(page.locator('button:enabled'))
const large = (page: Page) => page.locator('.large')
const list = (page: Page, title: 'advice.pick' | 'advice.guess' | 'advice.risk' | 'advice.ban.more' | 'advice.ban.little') => page.getByRole('region', { name: say(title), exact: true })
/** Our open role in the list of advice. */
const row = (page: Page, role: Role) => list(page, 'advice.pick').locator(`[data-role=${role}]`)
const picture = (page: Page, name: string) => page.locator('.chooser').getByRole('button', { name, exact: true })
const gone = (champion: string) => say('match.gone', { champion })

async function openAnswer(page: Page, question: Question) {
  if ((await ask(page, question).getAttribute('aria-expanded')) !== 'true') await ask(page, question).click()
  await expect(ask(page, question)).toHaveAttribute('aria-expanded', 'true')
}
const answerRow = (page: Page, name: string | RegExp) => answerBox(page).getByRole('row', { name })
/** The rows of a table without its head, each as the text of its cells. */
const cells = (page: Page) =>
  answerBox(page)
    .getByRole('table')
    .evaluate((table: HTMLTableElement) => [...table.tBodies[0]!.rows].map((row) => [...row.cells].map((cell) => cell.textContent!.trim())))
const shorts = (page: Page) => page.locator('[data-ask] .shortly')

test('@spec MATCH-001.S1 MATCH-001.S2 MATCH-001.S3 MATCH-006.S3 DRAFT-011.S1 the first match, from an empty app to its draft', async () => {
  const { riot, page, stop } = await withSeed(async () => {})
  for (const name of ['Granitkopf', 'Fossil']) riot.player(name, 'EUW', 'euw1')
  await openTeamPage(page, 'Matches')
  const intro = page.getByText(say('matches.none'), { exact: true })
  const noTeam = page.getByRole('region', { name: say('matches.new'), exact: true })
  await expect(noTeam).toContainText(say('matches.noTeam'))
  expect((await intro.boundingBox())!.y).toBeLessThan((await noTeam.boundingBox())!.y)
  await noTeam.getByRole('button', { name: say('matches.toTeams') }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Teams', exact: true })).toBeVisible()
  await enterEnemy(page, ENEMY.name, ['Granitkopf#EUW'])
  await enterEnemy(page, LATER.name, ['Fossil#EUW'])

  await openTeamPage(page, 'Matches')
  const form = page.getByRole('form', { name: say('matches.new'), exact: true })
  const [team, date, league] = [form.getByRole('combobox', { name: say('matches.foe'), exact: true }), form.getByLabel(say('matches.date'), { exact: true }), form.getByRole('combobox', { name: say('matches.league'), exact: true })]
  const [withDraft, fearless] = [form.getByLabel(say('matches.withDraft')), form.getByLabel(say('match.fearless'))]
  await expect(intro).toBeVisible()
  await expect(withDraft).toBeChecked()
  await expect(fearless).toBeChecked()
  await expect(date).toHaveValue(dayIn(0))
  await expect(form).toContainText(say('matches.noOwn'))

  // Without a date nothing is stored, and the form says what is missing.
  await date.fill('')
  const create = form.getByRole('button', { name: say('matches.new'), exact: true })
  await create.click()
  await expect(form.getByRole('alert')).toHaveText(say('matches.problem.date'))
  await expect(intro).toBeVisible()
  await team.selectOption({ label: LATER.name })
  await date.fill(dayIn(3))
  await league.selectOption('prime')
  await create.click()

  // Its draft opens, ready for the first name. It can be entered without an own team as well.
  await expect(page.getByRole('heading', { level: 1, name: say('match.title', { name: LATER.name }) })).toBeVisible()
  await expect(page.locator('main header.bar')).toContainText(say('match.league.prime'))
  await expect(page.locator('main header.bar').getByLabel(say('match.fearless'))).toBeChecked()
  await expect(games(page).getByRole('button', { name: 'Game 1', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(phase(page)).toContainText(turn('ban', 'us', 1))
  await expect(draftField(page)).toBeFocused()
  await expect(page.getByText(say('advice.noOwn'))).toBeVisible()
  await enterDraft(page, ['Darius'])
  await expect(bansOf(page, 'us').getByRole('button', { name: say('match.ban.set', { champion: 'Darius' }) })).toBeVisible()

  // The next form begins with the league of this match.
  await toList(page)
  await expect(intro).toHaveCount(0)
  await expect(card(page, LATER.name)).toContainText(say('match.league.prime'))
  await expect(league).toHaveValue('prime')
  await expect(withDraft).toBeChecked()
  await expect(fearless).toBeChecked()
  await stop()
})

test('@spec MATCH-002.S1 MATCH-002.S2 MATCH-003.S1 MATCH-003.S2 MATCH-006.S2 games are added, won and removed', async () => {
  const { page, stop } = await seedMatch([LATER])
  await openMatch(page, LATER.name)
  const first = (side: Side) => page.getByRole('group', { name: say('match.first') }).getByRole('button', { name: say(`match.first.${side}`), exact: true })
  const remove = (n: number) => page.getByRole('button', { name: say('match.game.remove.label', { n }), exact: true })
  await expect(first('us')).toHaveAttribute('aria-pressed', 'true')
  // The only game stays.
  await expect(remove(1)).toHaveCount(0)
  await result(page, 'won').click()
  await expect(score(page)).toHaveText('1:0')
  await expect(games(page).getByRole('button').first()).toHaveText(`${say('match.game', { n: 1 })} ${say('match.game.won')}`)

  await games(page).getByRole('button', { name: say('match.game.add'), exact: true }).click()
  await expect(games(page).getByRole('button', { name: 'Game 2', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(first('them')).toHaveAttribute('aria-pressed', 'true')
  await expect(phase(page)).toContainText(turn('ban', 'them', 1))
  await first('us').click()
  await expect(phase(page)).toContainText(turn('ban', 'us', 1))
  await expect(score(page)).toHaveText('1:0')

  // One game is open, so the match is running, and it opens there again.
  await toList(page)
  await expect(card(page, LATER.name)).toContainText(say('match.state.running'))
  await expect(card(page, LATER.name).locator('header .mono')).toHaveText('1:0')
  await openButton(page, 'continue', LATER.name).click()
  await expect(games(page).getByRole('button', { name: 'Game 2', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(first('us')).toHaveAttribute('aria-pressed', 'true')

  const question = sure(page, say('match.game.remove.ask.nothing', { n: 2 }))
  await remove(2).click()
  await expect(question.getByRole('button', { name: say('match.keep') })).toBeFocused()
  await question.getByRole('button', { name: say('match.keep') }).click()
  await expect(games(page).getByRole('button', { name: 'Game 2', exact: true })).toBeVisible()
  await remove(2).click()
  await question.getByRole('button', { name: say('match.game.remove'), exact: true }).click()
  await expect(games(page).getByRole('button', { name: 'Game 2', exact: true })).toHaveCount(0)

  // The match stays open, at the game before.
  await expect(games(page).getByRole('button').first()).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('heading', { level: 1, name: say('match.title', { name: LATER.name }) })).toBeFocused()

  // The same button again takes a wrong result back.
  await expect(result(page, 'won')).toHaveAttribute('aria-pressed', 'true')
  await result(page, 'won').click()
  await expect(result(page, 'won')).toHaveAttribute('aria-pressed', 'false')
  await expect(score(page)).toHaveText('0:0')
  await toList(page)
  await expect(card(page, LATER.name)).toContainText(say('match.state.toCome'))
  await stop()
})

test('@spec MATCH-002.S2 every game can be removed at its tab and in the list, after a question that names it', async () => {
  const { app, page, stop } = await seedMatch([ENEMY, OWN], [
    { result: 'lost', log: [...NO_BANS, ...picks('us', AHRI)] },
    { result: 'won', log: [...NO_BANS, ...picks('us', JINX, LUX), ...picks('them', VIKTOR)] },
    { result: 'won' },
    { log: [...NO_BANS, ...picks('us', LEBLANC)] },
  ])
  await openTeamPage(page, 'Matches')
  const rows = card(page, ENEMY.name).locator('.game')
  const inList = (n: number) => rows.nth(n - 1).getByRole('button', { name: dated('matches.game.remove', ENEMY.name, 7, n) })
  await expect(rows).toHaveCount(4)
  await expect(inList(3)).toHaveText(say('match.game.remove'))
  await inList(3).click()
  const third = sure(page, say('match.game.remove.ask.result', { n: 3 }))
  await expect(third.getByRole('button', { name: say('match.keep') })).toBeFocused()
  // A click beside the two answers neither removes nor opens anything.
  await third.click({ position: { x: 5, y: 5 } })
  await expect(third).toBeVisible()
  await shoot(app, page, 'remove-list')
  // A question that is open for another game ends with it, because its number changes its meaning.
  await rows.nth(3).getByRole('button', { name: dated('matches.game.remove', ENEMY.name, 7, 4) }).click()
  await inList(1).click()
  await expect(page.locator('.sure')).toHaveCount(3)
  await third.getByRole('button', { name: say('match.game.remove'), exact: true }).click()
  await expect(rows).toHaveCount(3)
  await expect(page.locator('.sure')).toHaveCount(0)
  await expect(said(page)).toHaveText(say('match.game.removed', { n: 3 }))
  await expect(rows.locator('.word')).toHaveText([say('match.state.lost'), say('match.state.won'), say('match.state.open')])
  await expect(rows.nth(2).getByRole('listitem')).toHaveText(['LeBlanc'])
  // The next one has its number now, and nobody has asked for that one.
  await expect(inList(3)).toBeEnabled()

  // In the match: the one before the open one goes, and the open one stays open.
  await openMatch(page)
  const removes = games(page).getByRole('button', { name: /^Remove game \d$/ })
  await expect(games(page).getByRole('button', { name: 'Game 3', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(removes).toHaveCount(3)
  await removes.nth(0).click()
  await shoot(app, page, 'remove-tab')
  expect(await cutOff(page)).toEqual([])
  await sure(page, say('match.game.remove.ask.draft', { n: 1 })).getByRole('button', { name: say('match.game.remove'), exact: true }).click()
  await expect(removes).toHaveCount(2)
  await expect(games(page).getByRole('button', { name: 'Game 2', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(places(page, 'us').first()).toContainText('LeBlanc')
  await expect(score(page)).toHaveText('1:0')
  // The only game that is left has no such button, here and in the list.
  await removes.nth(1).click()
  await sure(page, say('match.game.remove.ask.draft', { n: 2 })).getByRole('button', { name: say('match.game.remove'), exact: true }).click()
  await expect(places(page, 'us').first()).toContainText('Jinx')
  await expect(removes).toHaveCount(0)
  await toList(page)
  await expect(rows).toHaveCount(1)
  await expect(inList(1)).toHaveCount(0)
  await stop()
})

test('@spec MATCH-004.S1 a match without a draft asks for results only, and gets its draft later', async () => {
  const { page, stop } = await seedMatch([{ ...LATER, inDays: null }])
  await openTeamPage(page, 'Matches')
  const form = page.getByRole('form', { name: say('matches.new'), exact: true })
  await form.getByLabel(say('matches.withDraft')).uncheck()
  await form.getByRole('button', { name: say('matches.new'), exact: true }).click()
  await expect(page.getByRole('heading', { level: 2, name: say('match.without', { n: 1 }) })).toBeVisible()
  await expect(draftField(page)).toHaveCount(0)
  await expect(page.locator('[data-ask]')).toHaveCount(0)
  await result(page, 'won').click()
  await games(page).getByRole('button', { name: say('match.game.add'), exact: true }).click()
  await result(page, 'lost').click()
  await expect(score(page)).toHaveText('1:1')
  await toList(page)
  await expect(card(page, LATER.name)).toContainText(say('matches.withoutDraft', { league: say('match.league.alpine') }))

  await openButton(page, 'continue', LATER.name).click()
  await page.getByRole('button', { name: say('match.without.add') }).click()
  await expect(draftField(page)).toBeVisible()
  await expect(score(page)).toHaveText('1:1')
  await openGame(page, 1)
  await expect(result(page, 'won')).toHaveAttribute('aria-pressed', 'true')
  await expect(phase(page)).toContainText(turn('ban', 'us', 1))
  await stop()
})

test('@spec MATCH-005.S1 MATCH-005.S2 DRAFT-017.S1 DRAFT-017.S2 DRAFT-001.S2 a draft and what we decided stay until the match is deleted', async () => {
  // The app starts twice.
  test.setTimeout(60_000)
  const { riot, folder, app, page: before, stop } = await seedMatch([ENEMY, LATER, OWN])
  await openMatch(before)
  await enterDraft(before, ['Darius', 'Sylas', 'Yasuo', '', 'Zed', 'Syndra', 'Jinx', 'Viktor', 'Leona', 'Lux'])
  await expect(ask(before, 'ban')).toContainText(say('draft.open'))
  await openAnswer(before, 'ban')
  await answerBox(before).getByLabel(say('draft.note')).fill('Leona goes first')
  await expect(ask(before, 'ban')).toContainText(say('draft.answered'))
  await expect(ask(before, 'ban')).toContainText('Leona goes first')
  await expect(ask(before, 'ban')).not.toContainText('?Open')
  await toList(before)
  await expect(card(before, ENEMY.name).getByRole('list', { name: say('match.picks.us') }).getByRole('listitem')).toHaveText(['Jinx', 'Lux'])
  await app.close()

  const { page, stop: stopSecond } = await launch(folder, riot.url)
  await openMatch(page)
  await expect(place(page, 'us', 'BOTTOM')).toContainText('Jinx')
  await expect(place(page, 'us', 'JUNGLE')).toContainText('Lux')
  await expect(place(page, 'them', 'MIDDLE')).toContainText('Viktor')
  await expect(place(page, 'them', 'UTILITY')).toContainText('Leona')
  await expect(bansOf(page, 'us').getByRole('button')).toHaveCount(5)
  await expect(bansOf(page, 'them').getByRole('button', { name: say('match.ban.none') })).toHaveCount(1)
  await expect(phase(page)).toContainText(turn('pick', 'us', 3))
  await expect(ask(page, 'ban')).toContainText('Leona goes first')
  await expect(ask(page, 'ban')).toContainText(say('draft.answered'))
  // Without the text the question is open again.
  await openAnswer(page, 'ban')
  await expect(answerBox(page).getByLabel(say('draft.note'))).toHaveValue('Leona goes first')
  await answerBox(page).getByLabel(say('draft.note')).fill('')
  await expect(ask(page, 'ban')).toContainText(say('draft.open'))
  await expect(ask(page, 'ban')).toContainText(say('draft.about.ban'))

  // "Delete" asks once in the same place, in the list and in the match.
  await toList(page)
  const days: Record<string, number> = { [ENEMY.name]: 7, [LATER.name]: 12 }
  const remove = (name: string) => page.getByRole('button', { name: dated('match.delete.label', name, days[name]!) })
  const question = (name: string) => sure(page, dated('match.delete.ask', name, days[name]!))
  await remove(ENEMY.name).click()
  await expect(question(ENEMY.name)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(question(ENEMY.name)).toHaveCount(0)
  await expect(remove(ENEMY.name)).toBeFocused()
  await remove(ENEMY.name).click()
  await question(ENEMY.name).getByRole('button', { name: say('match.delete'), exact: true }).click()
  await expect(card(page, ENEMY.name)).toHaveCount(0)
  await expect(said(page)).toHaveText(dated('match.deleted', ENEMY.name, 7))
  await openButton(page, 'continue', LATER.name).click()
  await remove(LATER.name).click()
  await question(LATER.name).getByRole('button', { name: say('match.delete'), exact: true }).click()
  await expect(page.getByText(say('matches.none'), { exact: true })).toBeVisible()
  await expect(page.getByRole('article')).toHaveCount(0)
  await stopSecond()
  await stop()
})

test('@spec MATCH-005.S3 MATCH-008.S2 DRAFT-001.S4 the matches of an archived and of a deleted team stay', async () => {
  const { page, stop } = await withSeed(async (folder, riot) => {
    await seedTeams(folder, riot, [ENEMY, LATER, OWN])
    await seedPublic(folder, PUBLIC)
    await seedMatches(folder, ENEMY.name, [{ days: -20, games: [{ log: [...NO_BANS, ...picks('us', JINX)] }] }])
    await seedMatches(folder, LATER.name, [{ days: 5, games: [{ log: [...NO_BANS, ...picks('us', JINX), ...picks('them', DARIUS)], result: 'won' }, {}] }])
  })
  // Its last match is long ago, so the team is in the archive. Everything works as before.
  await openMatch(page)
  await expect(place(page, 'us', 'BOTTOM')).toContainText('Jinx')
  await expect(list(page, 'advice.guess')).toBeVisible()
  await expect(page.getByRole('button', { name: say('match.when'), exact: true })).toBeVisible()
  await toList(page)

  await openTeamPage(page, 'Teams')
  await deleteTeam(page, LATER.name)
  await openTeamPage(page, 'Matches')
  const game = card(page, LATER.name).locator('.game').first()
  await expect(game).toContainText(say('match.state.won'))
  await expect(game.getByRole('list', { name: say('match.picks.us') }).getByRole('listitem')).toHaveText(['Jinx'])
  await expect(game.getByRole('list', { name: say('match.picks.them') }).getByRole('listitem')).toHaveText(['Darius'])

  await openButton(page, 'continue', LATER.name).click()
  await expect(page.getByText(say('advice.noTeam', { name: LATER.name }))).toBeVisible()
  // Its date and league can only be read.
  await expect(page.locator('main header.bar')).toContainText(say('match.league.alpine'))
  await expect(page.getByRole('button', { name: say('match.when'), exact: true })).toHaveCount(0)
  await expect(large(page)).toHaveCount(0)
  await expect(shorts(page)).toHaveText(Array(7).fill(say('draft.missing.noTeam')))
  await openAnswer(page, 'pair')
  await expect(answerBox(page)).toContainText(say('draft.missing.noTeam.text'))
  await enterDraft(page, ['Ahri'])
  await expect(bansOf(page, 'us').getByRole('button', { name: say('match.ban.set', { champion: 'Ahri' }) })).toBeVisible()
  await stop()
})

test('@spec MATCH-006.S1 MATCH-006.S2 MATCH-006.S4 MATCH-006.S5 MATCH-007.S1 MATCH-007.S2 all matches with their results, and our games together', async () => {
  const { app, page, stop } = await withSeed(async (folder, riot) => {
    await seedTeams(folder, riot, [ENEMY, { ...LATER, inDays: 7 }])
    await seedMatches(folder, ENEMY.name, [
      { days: 0, games: [{ result: 'won', log: picks('us', JINX) }, {}] },
      { days: -1, games: [{ result: 'won', log: [...picks('us', JINX, LEONA), ...picks('them', VIKTOR)] }, { result: 'won', log: picks('us', AHRI) }] },
      { days: -2, games: [{ result: 'lost', log: picks('us', JINX) }, { result: 'lost' }] },
      { days: -3, games: [{}] },
      { days: -4, games: [{}] },
      { days: -5, games: [{ log: picks('us', JINX) }] },
    ])
  })
  await openTeamPage(page, 'Matches')
  const all = page.getByRole('region', { name: say('matches.all'), exact: true }).getByRole('article')
  await expect(all).toHaveCount(7)
  await expect(all.nth(0)).toContainText(LATER.name)
  await expect(all.nth(0)).toContainText(say('match.state.toCome'))
  await expect(all.locator('header .mono')).toHaveText(['0:0', '1:0', '2:0', '0:2', '0:0', '0:0', '0:0'])
  await expect(all.nth(1)).toContainText(say('match.state.running'))

  /** Whether the ground is more green or more red, or neither. */
  const ground = (element: Locator) =>
    element.evaluate((element) => {
      const [red = 0, green = 0, , opaque = 1] = getComputedStyle(element).backgroundColor.match(/[\d.]+/g)!.map(Number)
      return opaque === 0 || Math.abs(green - red) < 15 ? 'plain' : green > red ? 'green' : 'red'
    })
  const [running, won, lost] = [all.nth(1), all.nth(2), all.nth(3)]
  expect(await ground(won.locator('header'))).toBe('green')
  await expect(won.locator('header')).toContainText(say('match.state.won'))
  expect(await ground(lost.locator('header'))).toBe('red')
  await expect(lost.locator('header')).toContainText(say('match.state.lost'))
  expect(await ground(running.locator('header'))).toBe('plain')
  for (const game of await won.locator('.game').all()) {
    expect(await ground(game)).toBe('green')
    await expect(game).toContainText(say('match.state.won'))
  }
  for (const game of await lost.locator('.game').all()) {
    expect(await ground(game)).toBe('red')
    await expect(game).toContainText(say('match.state.lost'))
  }
  expect(await ground(running.locator('.game').nth(1))).toBe('plain')
  await expect(won.locator('.game').first().getByRole('list', { name: say('match.picks.us') }).getByRole('listitem')).toHaveText(['Jinx', 'Leona'])

  // Five games with a result, three won. Jinx in a game without a result does not count.
  const together = page.getByRole('region', { name: say('matches.together'), exact: true }).getByRole('listitem')
  await expect(together.nth(0)).toContainText('3 of 5')
  await expect(together.nth(1)).toContainText('Jinx')
  await expect(together.nth(1)).toContainText(say('matches.together.picked', { n: 3, won: 2 }))

  // Five are shown whole, the older ones open with a click.
  await expect(all.nth(4).locator('.game')).toHaveCount(1)
  const oldest = all.nth(6)
  await expect(oldest.locator('.game')).toHaveCount(0)
  await expect(oldest).toContainText(`against ${ENEMY.name}`)
  await shoot(app, page, 'matches')
  await oldest.getByRole('button', { expanded: false }).click()
  await expect(oldest.locator('.game')).toHaveCount(1)
  await expect(oldest.getByRole('listitem')).toHaveText(['Jinx'])

  // A decided match opens at its last game, a running one at the game that is open.
  const opened = (n: number) => expect(games(page).getByRole('button', { name: new RegExp(`^Game ${n}`) })).toHaveAttribute('aria-pressed', 'true')
  await openButton(won, 'open', ENEMY.name).click()
  await opened(2)
  await expect(five(page, 'us')).toContainText('Ahri')
  // The same with a click anywhere on the match. A click on a game opens this one.
  await toList(page)
  await expect(won).toHaveCSS('cursor', 'pointer')
  await won.locator('header .state').click()
  await opened(2)
  await toList(page)
  await won.locator('.game').first().click({ position: { x: 600, y: 10 } })
  await opened(1)
  await expect(five(page, 'us')).toContainText('Leona')
  await toList(page)
  await won.getByRole('button', { name: say('matches.open.game', { n: 1, name: ENEMY.name }), exact: true }).focus()
  await page.keyboard.press('Enter')
  await opened(1)
  // An older one unfolds first. What has a click of its own keeps it.
  await toList(page)
  await oldest.locator('header .state').click()
  await expect(oldest.locator('.game')).toHaveCount(1)
  await won.getByRole('button', { name: dated('match.delete.label', ENEMY.name, -1) }).click()
  await expect(sure(page, dated('match.delete.ask', ENEMY.name, -1, 2))).toBeVisible()
  await stop()
})

test('@spec DRAFT-009.S1 DRAFT-009.S2 DRAFT-009.S5 DRAFT-009.S6 a whole draft with the keyboard, in the order of a tournament', async () => {
  const { page, stop } = await seedMatch([ENEMY, OWN])
  await openTeamPage(page, 'Matches')
  await openButton(page, 'continue', ENEMY.name).focus()
  await page.keyboard.press('Enter')
  /** Whose turn it is, what is typed, and who that is. */
  const steps: [Entry['kind'], Side, number, string, string][] = [
    ['ban', 'us', 1, 'dar', 'Darius'],
    ['ban', 'them', 1, 'syl', 'Sylas'],
    ['ban', 'us', 2, 'yas', 'Yasuo'],
    ['ban', 'them', 2, '', ''],
    ['ban', 'us', 3, 'zed', 'Zed'],
    ['ban', 'them', 3, 'synd', 'Syndra'],
    ['pick', 'us', 1, 'jin', 'Jinx'],
    ['pick', 'them', 1, 'vik', 'Viktor'],
    ['pick', 'them', 2, 'leo', 'Leona'],
    ['pick', 'us', 2, 'lux', 'Lux'],
    ['pick', 'us', 3, 'aat', 'Aatrox'],
    ['pick', 'them', 3, 'lees', 'Lee Sin'],
    ['ban', 'them', 4, '', ''],
    ['ban', 'us', 4, 'thr', 'Thresh'],
    ['ban', 'them', 5, '', ''],
    ['ban', 'us', 5, 'nunuw', 'Nunu & Willump'],
    ['pick', 'them', 4, 'wuk', 'Wukong'],
    ['pick', 'us', 4, 'ahr', 'Ahri'],
    ['pick', 'us', 5, 'lebl', 'LeBlanc'],
    ['pick', 'them', 5, 'jarv', 'Jarvan IV'],
  ]
  for (const [i, [kind, side, number, typed, champion]] of steps.entries()) {
    await expect(phase(page)).toContainText(turn(kind, side, number))
    await expect(draftField(page)).toBeFocused()
    if (typed === '') {
      await page.keyboard.press('Tab')
      await expect(page.getByRole('button', { name: say('match.noBan'), exact: true })).toBeFocused()
    } else {
      await page.keyboard.type(typed)
      await expect(page.locator('.chooser')).toContainText(say('match.type.takes', { champion }))
    }
    await page.keyboard.press('Enter')
    const next = steps[i + 1]
    // For those who do not see it.
    await expect(said(page)).toHaveText(say('match.entered', { champion: champion || say('match.noBan'), place: turn(kind, side, number), next: next ? turn(next[0], next[1], next[2]) : say('match.complete') }))
    const inPlace = kind === 'ban' ? bansOf(page, side).getByRole('button', { name: champion ? say('match.ban.set', { champion }) : say('match.ban.none') }) : five(page, side).getByText(champion, { exact: true })
    await expect(inPlace.first()).toBeVisible()
  }
  await expect(phase(page)).toContainText(say('match.complete'))
  await expect(draftField(page)).toHaveCount(0)
  await expect(result(page, 'won')).toBeVisible()

  const undo = page.getByRole('button', { name: say('match.undo'), exact: true })
  await undo.focus()
  await page.keyboard.press('Enter')
  await expect(phase(page)).toContainText(turn('pick', 'them', 5))
  await expect(five(page, 'them').getByText('Jarvan IV', { exact: true })).toHaveCount(0)
  await expect(draftField(page)).toBeFocused()
  // Any other one can be taken back too. The next name takes its place, then the order goes on.
  await five(page, 'us').getByRole('button', { name: say('match.pick.off', { champion: 'Jinx' }) }).click()
  await expect(phase(page)).toContainText(turn('pick', 'us', 1))
  await page.keyboard.type('jin')
  await page.keyboard.press('Enter')
  await expect(place(page, 'us', 'BOTTOM')).toContainText(say('match.pick.number', { n: 1 }))
  await expect(phase(page)).toContainText(turn('pick', 'them', 5))
  await bansOf(page, 'us').getByRole('button', { name: say('match.ban.set', { champion: 'Yasuo' }) }).click()
  await expect(phase(page)).toContainText(turn('ban', 'us', 2))
  await stop()
})

test('@spec DRAFT-009.S3 DRAFT-009.S4 another place first, and champions that are gone', async () => {
  const { page, stop } = await seedMatch([ENEMY, OWN])
  await openMatch(page)
  await bansOf(page, 'them').getByRole('button', { name: say('match.ban.empty', { n: 1 }) }).click()
  await expect(phase(page)).toContainText(turn('ban', 'them', 1))
  await expect(phase(page)).toContainText(say('match.turn.other'))
  await enterDraft(page, ['Sylas'])
  await expect(bansOf(page, 'them').getByRole('button', { name: say('match.ban.set', { champion: 'Sylas' }) })).toBeVisible()
  await expect(phase(page)).toContainText(turn('ban', 'us', 1))
  // Their first ban is entered already, so ours follow each other.
  await picture(page, 'Darius').click()
  await expect(phase(page)).toContainText(turn('ban', 'us', 2))

  // The next place of theirs, before it is their turn. The places after it have to wait.
  await expect(places(page, 'them').and(page.locator('button:disabled'))).toHaveCount(4)
  await nextPlace(page, 'them').click()
  await expect(phase(page)).toContainText(turn('pick', 'them', 1))
  await expect(places(page, 'them').nth(0)).toHaveAttribute('aria-current', 'step')
  await enterDraft(page, ['Viktor'])
  await expect(places(page, 'them').nth(0)).toContainText('Viktor')
  await expect(nextPlace(page, 'them')).toHaveText(say('match.pick.open', { n: 2 }))
  await expect(phase(page)).toContainText(turn('ban', 'us', 2))

  // Banned or picked: shown as gone, and neither a click nor Enter takes it.
  await expect(picture(page, gone('Darius'))).toHaveAttribute('aria-disabled', 'true')
  await picture(page, gone('Darius')).click({ force: true })
  await expect(said(page)).toHaveText(gone('Darius'))
  await expect(phase(page)).toContainText(turn('ban', 'us', 2))
  for (const name of ['Darius', 'Viktor']) {
    await draftField(page).fill(name)
    await expect(page.locator('.chooser')).toContainText(gone(name))
    await draftField(page).press('Enter')
    await expect(phase(page)).toContainText(turn('ban', 'us', 2))
    await expect(draftField(page)).toHaveValue(name)
  }
  await draftField(page).press('Escape')
  await expect(draftField(page)).toHaveValue('')
  await stop()
})

test('@spec DRAFT-009.S7 DRAFT-010.S2 the first pick stands first, whatever its role, and none moves', async () => {
  const { app, page, stop } = await seedMatch([ENEMY, OWN], [{ log: NO_BANS }])
  await openMatch(page)
  /** What stands in the five places, and how high the filled ones are on the page. */
  const look = async (side: Side) => {
    const names = await places(page, side).locator('.caption > b').allInnerTexts()
    const tops = await places(page, side).evaluateAll((all) => all.map((each) => (each as HTMLElement).offsetTop))
    return { names, tops }
  }
  const open = (n: number) => say('match.pick.open', { n })
  const empty = [1, 2, 3, 4, 5].map(open)
  expect((await look('us')).names).toEqual(empty)
  const { tops } = await look('us')
  // In the order of the draft: bot lane first, top last.
  const order: [Side, string][] = [['us', 'Jinx'], ['them', 'Viktor'], ['them', 'Leona'], ['us', 'Lux'], ['us', 'Aatrox'], ['them', 'Lee Sin']]
  const entered: Record<Side, string[]> = { us: [], them: [] }
  for (const [side, champion] of order) {
    await enterDraft(page, [champion])
    entered[side].push(champion)
    for (const each of ['us', 'them'] as const) await expect(places(page, each).locator('.caption > b')).toHaveText([...entered[each], ...empty.slice(entered[each].length)])
    expect((await look('us')).tops).toEqual(tops)
  }
  await expect(places(page, 'us').nth(0)).toContainText(`Arve (Bot) · ${say('match.pick.number', { n: 1 })}`)
  // Who of them is still to come, and what they probably take.
  const still = page.locator('.still li')
  await expect(still).toHaveCount(2)
  await expect(still.nth(0)).toContainText(/Top\s*Granitkopf.*Darius \d\d%/)
  await expect(still.nth(1)).toContainText(/Bot\s*Firn/)
  await shoot(app, page, 'draft-order')

  // Another role by hand moves no pick.
  await five(page, 'us').getByLabel(say('match.role.of', { champion: 'Jinx' })).selectOption('TOP')
  await expect(places(page, 'us').nth(0)).toContainText('Steinbock (Top)')
  await expect(places(page, 'us').locator('.caption > b')).toHaveText(['Jinx', 'Lux', 'Aatrox', open(4), open(5)])
  // One that is taken back leaves its own place open, and the others stay.
  await five(page, 'us').getByRole('button', { name: say('match.pick.off', { champion: 'Lux' }) }).click()
  await expect(places(page, 'us').locator('.caption > b')).toHaveText(['Jinx', open(2), 'Aatrox', open(4), open(5)])
  await expect(places(page, 'us').nth(1)).toHaveAttribute('aria-current', 'step')
  await enterDraft(page, ['Wukong'])
  await expect(places(page, 'us').locator('.caption > b')).toHaveText(['Jinx', 'Wukong', 'Aatrox', open(4), open(5)])
  // So it is kept.
  await toList(page)
  await openButton(page, 'continue', ENEMY.name).click()
  await expect(places(page, 'us').locator('.caption > b')).toHaveText(['Jinx', 'Wukong', 'Aatrox', open(4), open(5)])
  await stop()
})

test('@spec DRAFT-009.S5 DRAFT-009.S8 one place glows, and with the line above and its team it has the colour of the side', async () => {
  const { app, page, stop } = await seedMatch([ENEMY, OWN], [{}, { log: bans(null) }, { log: NO_BANS }, { log: [...NO_BANS, ...picks('us', JINX)] }])
  await openMatch(page)
  /** The places that glow, the outlined teams, and the colours of both and of the line above. */
  const signs = () =>
    page.locator('.stage').evaluate((stage) => {
      const now = [...stage.querySelectorAll('[aria-current=step]')]
      const teams = [...stage.querySelectorAll('.half')].filter((team) => getComputedStyle(team).outlineStyle !== 'none')
      const colours = [...now.map((each) => getComputedStyle(each).borderTopColor), ...teams.map((each) => getComputedStyle(each).outlineColor), getComputedStyle(stage.querySelector('.phase strong')!).color]
      return { now: now.length, teams: teams.map((team) => team.querySelector('.team')!.getAttribute('aria-label')), inside: now.every((each) => teams[0]?.contains(each)), colours: [...new Set(colours)] }
    })
  const seen: Record<Side, Set<string>> = { us: new Set(), them: new Set() }
  for (const [n, kind, side] of [[1, 'ban', 'us'], [2, 'ban', 'them'], [3, 'pick', 'us'], [4, 'pick', 'them']] as const) {
    await openGame(page, n)
    await expect(phase(page)).toContainText(turn(kind, side, 1))
    const { colours, ...found } = await signs()
    expect(found, `game ${n}`).toEqual({ now: 1, teams: [say(`match.picks.${side}`)], inside: true })
    expect(colours, `game ${n}`).toHaveLength(1)
    seen[side].add(colours[0]!)
  }
  await shoot(app, page, 'draft-turn')
  expect([seen.us.size, seen.them.size]).toEqual([1, 1])
  expect([...seen.us]).not.toEqual([...seen.them])
  // "Undo" stands beside it, and there is something to take back.
  await phase(page).getByRole('button', { name: say('match.undo'), exact: true }).click()
  await expect(phase(page)).toContainText(turn('pick', 'us', 1))
  await stop()
})

test('@spec DRAFT-010.S1 DRAFT-010.S2 DRAFT-010.S3 every champion finds its role, and can be moved', async () => {
  const { page, stop } = await seedMatch([ENEMY, OWN], [{ log: [...picks('them', JINX, DARIUS, LEONA, VIKTOR, WUKONG), ...picks('us', AHRI)] }])
  await openMatch(page)
  const expected: [Role, string, string, number][] = [
    ['TOP', 'Darius', 'Granitkopf (Top)', 2],
    ['JUNGLE', 'Wukong', 'Lawine (Jungle)', 5],
    ['MIDDLE', 'Viktor', 'Quarz (Mid)', 4],
    ['BOTTOM', 'Jinx', 'Firn (Bot)', 1],
    ['UTILITY', 'Leona', 'Nebelhorn (Support)', 3],
  ]
  for (const [role, champion, who, n] of expected) {
    await expect(place(page, 'them', role).getByText(champion, { exact: true })).toBeVisible()
    await expect(place(page, 'them', role)).toContainText(`${who} · ${say('match.pick.number', { n })}`)
  }
  await expect(five(page, 'them').getByText(say('match.role.unsure'), { exact: true })).toHaveCount(0)

  // The other one goes where this one was, and both stay there.
  await five(page, 'them').getByLabel(say('match.role.of', { champion: 'Darius' })).selectOption('JUNGLE')
  await expect(place(page, 'them', 'JUNGLE').getByText('Darius', { exact: true })).toBeVisible()
  await expect(place(page, 'them', 'TOP').getByText('Wukong', { exact: true })).toBeVisible()
  // The box that was used belongs to another champion now, so the next name can be typed instead.
  await expect(draftField(page)).toBeFocused()
  await toList(page)
  await openButton(page, 'continue', ENEMY.name).click()
  await expect(place(page, 'them', 'JUNGLE').getByText('Darius', { exact: true })).toBeVisible()
  await expect(place(page, 'them', 'TOP').getByText('Wukong', { exact: true })).toBeVisible()

  // Two of us play Ahri nearly as often. A click says that the role is right.
  const unsure = place(page, 'us', 'MIDDLE').getByRole('button', { name: say('match.role.unsure.label', { champion: 'Ahri', role: 'Mid' }) })
  await unsure.click()
  await expect(unsure).toHaveCount(0)
  await expect(draftField(page)).toBeFocused()
  await expect(place(page, 'us', 'MIDDLE').getByText('Ahri', { exact: true })).toBeVisible()
  await stop()
})

test('@spec DRAFT-011.S1 DRAFT-011.S2 SCOUT-018.S1 SCOUT-018.S2 fearless, and what is gone counts nowhere', async () => {
  const { page, stop } = await seedMatch([ENEMY, OWN], [{ log: [...bans(DARIUS), ...picks('us', JINX), ...picks('them', VIKTOR)], result: 'won' }, {}], true)
  await openMatch(page)
  const mid = place(page, 'them', 'MIDDLE')
  const before = page.locator('.goneBefore')
  await expect(before.getByRole('listitem')).toHaveText(['Jinx', 'Viktor'])
  await expect(picture(page, gone('Viktor'))).toBeVisible()
  // Zed has 71% of what is left, and Viktor is neither a ban nor asked about.
  await expect(mid).toContainText('Zed 71%')
  await expect(mid).not.toContainText('Viktor')
  await openAnswer(page, 'ban')
  await expect(answerRow(page, /Zed/)).toContainText('71%')
  await expect(answerRow(page, /Viktor|Jinx/)).toHaveCount(0)
  await openAnswer(page, 'counter')
  await expect(answerBox(page).getByLabel(say('draft.counter.choose'))).not.toContainText('Viktor')
  await enterDraft(page, ['Viktor'])
  await expect(said(page)).toHaveText(gone('Viktor'))
  await draftField(page).fill('')

  // Darius was only banned, so he is free. Taking the entry back brings everything back.
  const top = place(page, 'them', 'TOP')
  await expect(top).toContainText('Darius 44%')
  await enterDraft(page, ['Darius'])
  await expect(top).toContainText('Aatrox 48%')
  await expect(top).not.toContainText('Darius')
  await page.getByRole('button', { name: say('match.undo'), exact: true }).click()
  await expect(top).toContainText('Darius 44%')

  const fearless = page.locator('main header.bar').getByLabel(say('match.fearless'))
  await fearless.uncheck()
  await expect(before).toHaveCount(0)
  await expect(mid).toContainText('Viktor 64%')
  await expect(mid).toContainText('Zed 26%')
  await enterDraft(page, ['Viktor'])
  await expect(bansOf(page, 'us').getByRole('button', { name: say('match.ban.set', { champion: 'Viktor' }) })).toBeVisible()
  await fearless.check()
  await expect(before).toBeVisible()
  await stop()
})

test('@spec DRAFT-012.S1 DRAFT-012.S2 DRAFT-012.S3 DRAFT-012.S4 DRAFT-012.S5 DRAFT-012.S6 the best pick for every open role, and why', async () => {
  // More clear than the usual games, so that every role has a pick that is far enough ahead (DRAFT-013) and Sylas leads.
  const clearer: Record<string, SeedGames[]> = {
    Steinbock: [played(SYLAS, 30, 24), played(LEONA, 20, 8), played(AATROX, 15, 7), played(SYNDRA, 8, 8)],
    Halm: [played(AHRI, 20, 12), played(SYNDRA, 15, 9), played(ZED, 20, 1)],
    Moos: [played(LEBLANC, 20, 11), played(NUNU, 8, 0), played(NUNU, 4, 4, viktor)],
  }
  const own = { ...OWN, players: OWN.players.map((each) => ({ ...each, games: clearer[each.name] ?? each.games })) }
  const { app, page, stop } = await seedMatch([ENEMY, own], [
    { log: NO_BANS },
    { log: bans(VIKTOR, SYLAS, YASUO, JINX, LEE, LUX) },
    { log: [...bans(DARIUS, SYLAS, YASUO, JINX, LEE, LUX), ...picks('us', LEBLANC), ...picks('them', VIKTOR, LEONA)] },
  ])
  await openMatch(page)
  // The one that is furthest ahead stands large, and all five in the list.
  await expect(large(page).getByRole('heading')).toHaveText('Sylas')
  await expect(large(page)).toContainText('Steinbock (Top)')
  const lines = list(page, 'advice.pick').locator('.line')
  await expect(lines).toHaveCount(5)
  await expect(large(page).locator('strong')).toHaveText(await row(page, 'TOP').locator('.value').innerText())
  const values = (await list(page, 'advice.pick').locator('.value').allInnerTexts()).map(Number)
  expect(values).toHaveLength(5)
  expect(Math.max(...values)).toBe(values[0])
  for (const [role, champion] of [['TOP', 'Sylas'], ['JUNGLE', 'Lux'], ['MIDDLE', 'Ahri'], ['BOTTOM', 'Jinx'], ['UTILITY', 'LeBlanc']] as const) {
    await expect(row(page, role).locator('b')).toHaveText(champion)
  }
  // Firn plays Lux and Jinx, Nebelhorn LeBlanc. Nobody of them plays Sylas.
  const they = say('advice.contested')
  for (const role of ['JUNGLE', 'BOTTOM', 'UTILITY'] as const) await expect(row(page, role)).toContainText(they)
  await expect(row(page, 'TOP')).not.toContainText(they)
  await shoot(app, page, 'draft-our-pick')
  // Both teams, the field and all advice are in sight on a small laptop.
  await resize(app, 1366, 768)
  // The head is one line high, also with three games.
  await expect.poll(async () => (await page.locator('main header.bar').boundingBox())!.height).toBeLessThan(56)
  await expect.poll(() => page.evaluate(() => innerWidth)).toBe(1366)
  const outOfSight = await page.locator('main').evaluate((main) => {
    const end = main.getBoundingClientRect().bottom
    return [...main.querySelectorAll('.slot, .chooser, .large, .advice .line')].filter((element) => element.getBoundingClientRect().bottom > end).map((element) => element.textContent)
  })
  expect(outOfSight).toEqual([])
  // It follows the next entry at once.
  await enterDraft(page, ['Sylas'])
  await expect(row(page, 'TOP')).toHaveCount(0)
  await expect(large(page).getByRole('heading')).not.toHaveText('Sylas')

  await openGame(page, 2)
  await expect(row(page, 'MIDDLE').locator('b')).toHaveText('Ahri')
  await expect(row(page, 'MIDDLE')).toContainText(say('advice.asGood', { names: 'Syndra' }))

  // Every part of the number is listed, and together they make it.
  await openGame(page, 3)
  await expect(large(page).getByRole('heading')).toHaveText('Ahri')
  await expect(large(page)).toContainText(say('advice.goodInto.large_one'))
  await row(page, 'MIDDLE').getByRole('button', { name: say('advice.why.label', { champion: 'Ahri' }) }).click()
  // First a few sentences, the numbers only on request. spec: DRAFT-012.S6
  const reasons = row(page, 'MIDDLE').getByRole('list', { name: say('advice.why.label', { champion: 'Ahri' }) }).getByRole('listitem')
  const sentences = await reasons.allInnerTexts()
  expect(sentences.length).toBeGreaterThan(0)
  expect(sentences.length).toBeLessThanOrEqual(3)
  for (const sentence of sentences) expect(sentence).toMatch(/^[A-Z].*\.$/)
  const parts = row(page, 'MIDDLE').getByRole('list', { name: say('advice.why.numbers.label', { champion: 'Ahri' }) }).getByRole('listitem')
  await expect(parts).toHaveCount(0)
  if (process.env.LTP_SHOTS) await page.screenshot({ path: `${process.env.LTP_SHOTS}/why.png` })
  await row(page, 'MIDDLE').getByRole('button', { name: say('advice.why.numbers'), exact: true }).click()
  await expect(parts).toHaveCount(10)
  await expect(parts.nth(2)).toContainText(say('advice.why.against.one', { name: 'Granitkopf (Top)', first: 'Aatrox' }))
  await expect(parts.nth(4)).toContainText(say('advice.why.against', { champion: 'Viktor', role: 'Mid' }))
  const shown = await parts.evaluateAll((items) => items.map((item) => item.lastElementChild!.textContent!))
  expect(shown.filter((text) => text === say('advice.why.noNumber'))).toHaveLength(4)
  const numbers = shown.map((text) => Math.round(10 * (Number(text) || 0)))
  const [together = 0, others = 0, ahead = 0] = numbers.slice(7)
  expect(numbers.slice(0, 7).reduce((sum, part) => sum + part, 0)).toBe(together)
  expect(together - others).toBe(ahead)
  expect(ahead).toBe(Math.round(10 * Number(await row(page, 'MIDDLE').locator('.value').innerText())))
  await shoot(app, page, 'draft-why')
  await stop()
})

test('@spec DRAFT-013.S1 DRAFT-013.S2 DRAFT-013.S3 no advice instead of a bad one', async () => {
  const { page, stop } = await withSeed(async (folder, riot) => {
    await seedTeams(folder, riot, [ENEMY, OWN])
    await seedPublic(folder, PUBLIC)
    await seedMatches(folder, ENEMY.name, [
      {
        ...{ days: 7, fearless: false },
        games: [{ log: bans(null, SYLAS, null, LUX, null, null) }, { log: bans(null, SYLAS, null, LEONA, null, null) }, { log: [...bans(null, LEBLANC, null, null, null, null), ...picks('us', AATROX), ...picks('them', THRESH)], roles: { [THRESH]: 'UTILITY' } }],
      },
    ])
    // Eight games won, much mastery: Syndra would be far ahead for Steinbock.
    const opened = openStore(dataFile(folder), 'drizzle')
    if (!opened.ok) throw new Error(opened.problem)
    const { store } = opened
    const { accounts } = (await store.teams.list()).flatMap(({ players }) => players).find(({ name }) => name === 'Steinbock')!
    await store.saveMastery(accounts[0]!.id, [{ championId: SYNDRA, points: 40_000 }], Date.now())
    store.close()
  })
  await openMatch(page)
  const top = row(page, 'TOP')
  await expect(top).toContainText(/Too close to call/)
  await expect(top).toContainText('Aatrox')
  await expect(top).not.toContainText('Syndra')
  await expect(top.locator('.value')).toHaveCount(0)
  // Zimtstern plays nothing but Lux.
  await expect(row(page, 'JUNGLE')).toContainText(say('advice.missing.games', { name: 'Zimtstern' }))
  await openGame(page, 2)
  await expect(top).toContainText(say('advice.only', { champion: 'Aatrox', name: 'Steinbock' }))
  await expect(top).not.toContainText('Syndra')
  // No source has a number against the champion that their support has picked.
  await openGame(page, 3)
  await expect(row(page, 'UTILITY')).toContainText('Nunu & Willump')
  await expect(row(page, 'UTILITY')).toContainText(say('advice.noNumbers'))
  await stop()
})

test('@spec DRAFT-014.S1 DRAFT-014.S2 DRAFT-014.S3 DRAFT-015.S1 DRAFT-015.S2 what to ban, what they may take from us, and what they probably pick', async () => {
  const { app, page, stop } = await seedMatch([ENEMY, OWN], [
    {},
    { log: picks('them', VIKTOR) },
    { log: [...bans(VIKTOR, ZED), ...picks('them', JINX, LEBLANC)] },
    { log: bans(DARIUS) },
    { log: [...NO_BANS, ...picks('us', AHRI)] },
    { log: [...bans(VIKTOR, null, null, null, null, null), ...picks('us', AHRI)] },
  ])
  await openMatch(page)
  await expect(large(page).getByRole('heading')).toHaveText('Viktor')
  await expect(large(page)).toContainText(say('advice.ban.against', { name: 'Quarz (Mid)' }))
  await expect(large(page)).toContainText(`${say('advice.ban.likely', { share: '64%' })} · ${say('advice.record', { n: 30, share: '67%' })}`)
  const more = list(page, 'advice.ban.more').locator('.line')
  await expect(more.locator('b')).toHaveText(['Jinx', 'Leona'])
  // Darius is worth 1.3 points, under the 2 from which on a ban stands out.
  await expect(list(page, 'advice.ban.little').locator('.line').locator('b')).toHaveText(['Darius'])
  const values = (await more.locator('.value').allInnerTexts()).map(Number)
  expect(values).toEqual(values.toSorted((a, b) => b - a))
  // Jinx is also our advice for the bot lane, so a ban takes her from both.
  await expect(more.nth(0)).toContainText(say('advice.wanted'))
  await expect(large(page)).not.toContainText(say('advice.wanted'))
  await expect(more.nth(1)).not.toContainText(say('advice.wanted'))
  await openAnswer(page, 'ban')
  await expect(answerRow(page, /Jinx/)).toContainText(say('advice.wanted'))
  await shoot(app, page, 'draft-our-ban')

  // Their mid lane has picked, so nothing of Quarz is worth a ban any more.
  await openGame(page, 2)
  await expect(large(page).getByRole('heading')).toHaveText('Jinx')
  await expect(answerRow(page, /Quarz/)).toHaveCount(0)
  expect(await page.locator('.middle').innerText()).not.toContain('Quarz')

  await openGame(page, 3)
  await expect(large(page).getByRole('heading')).toHaveText(say('advice.ban.none'))
  await expect(list(page, 'advice.ban.little').locator('.line').locator('b')).toHaveText(['Darius'])
  for (const value of await list(page, 'advice.ban.little').locator('.value').allInnerTexts()) expect(Number(value)).toBeLessThan(2)

  // Their turn to ban: what we would miss most, each with plan B.
  await openGame(page, 4)
  const risk = list(page, 'advice.risk').locator('.line')
  await expect(risk.nth(0)).toContainText('Lux')
  await expect(risk.nth(0)).toContainText(say('advice.planB.none'))
  await expect(risk.nth(1)).toContainText('Jinx')
  await expect(risk.nth(1)).toContainText(say('advice.planB', { champion: 'Ahri' }))

  // The chances of a player with "something else" are always 100%.
  const guess = (role: Role) => list(page, 'advice.guess').locator(`[data-role=${role}]`).getByRole('listitem')
  await openGame(page, 5)
  await expect(guess('MIDDLE')).toHaveText([/Viktor 64% most played, \d+ games/, /Zed 26% \d+ games/, say('advice.guess.else', { share: '10%' })])
  await openGame(page, 6)
  await expect(guess('MIDDLE')).toHaveText([/Zed 71%/, say('advice.guess.else', { share: '29%' })])
  if (process.env.LTP_SHOTS) await page.screenshot({ path: `${process.env.LTP_SHOTS}/guess.png` })
  for (const role of ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'] as const) {
    const shares = (await guess(role).allInnerTexts()).map((text) => Number(/(\d+)%/.exec(text)![1]))
    expect(shares.reduce((sum, share) => sum + share, 0)).toBe(100)
  }
  await stop()
})

test('@spec DRAFT-015.S3 without a likely champion the most played ones stand there, with their games', async () => {
  // Fourteen champions, none of them with a tenth of the games.
  const many = [VIKTOR, ZED, AHRI, AATROX, DARIUS, WUKONG, JARVAN, LEBLANC, NUNU, JINX, LEE, YASUO, SYLAS, LUX].map((champion, i) => played(champion, i < 3 ? 4 : 3, 2))
  const { app, page, stop } = await seedMatch([{ ...ENEMY, together: [], players: [{ name: 'Quarz', role: 'MIDDLE', games: many }] }, OWN])
  await openMatch(page)
  await enterDraft(page, ['', '', '', '', '', '', 'Leona'])
  const mid = place(page, 'them', 'MIDDLE').and(page.locator('.still li'))
  await expect(mid).toContainText(/Quarz.*Plays most:.*4 games.*4 games.*4 games$/)
  for (const name of ['Viktor', 'Zed', 'Ahri']) await expect(mid).toContainText(name)
  const inAdvice = list(page, 'advice.guess').locator('[data-role=MIDDLE]')
  await expect(inAdvice).toContainText(say('advice.guess.most'))
  for (const each of [mid, inAdvice]) await expect(each).not.toContainText('%')
  await shoot(app, page, 'draft-most-played')
  await stop()
})

test('@spec DRAFT-015.S4 the most played champion stands beside the chances, also when it is hardly likely any more', async () => {
  const games = [played(VIKTOR, 30, 15, { daysAgo: 200 }), played(ZED, 24, 12)]
  const { app, page, stop } = await seedMatch([{ ...ENEMY, together: [], players: [{ name: 'Quarz', role: 'MIDDLE', games }] }, OWN])
  await openMatch(page)
  await enterDraft(page, ['', '', '', '', '', '', 'Leona'])
  const guess = list(page, 'advice.guess').locator('[data-role=MIDDLE]').getByRole('listitem')
  await expect(guess).toHaveText([/^ ?Zed \d+% 24 games$/, /^something else \d+%$/, /^ ?Viktor most played, 30 games$/])
  await shoot(app, page, 'draft-most-played-beside')
  await stop()
})

test('@spec DRAFT-016.S1 the kind of damage of both teams', async () => {
  const { page, stop } = await seedMatch([ENEMY, OWN], [{ log: [...picks('us', AHRI, LUX), ...picks('them', DARIUS, VIKTOR)] }, { log: [...picks('us', AHRI), ...picks('them', DARIUS)] }])
  await openMatch(page)
  // The stored games are counted in small steps after the start.
  await expect(async () => {
    await openGame(page, 2)
    await openGame(page, 1)
    await expect(five(page, 'us')).toContainText(say('match.damage', { physical: '5%', magic: '85%', real: '10%' }), { timeout: 500 })
  }).toPass({ timeout: 20_000 })
  await expect(five(page, 'us')).toContainText(say('match.damage.magic'))
  await expect(five(page, 'them')).toContainText(say('match.damage', { physical: '63%', magic: '31%', real: '6%' }))
  await expect(five(page, 'them')).not.toContainText(/Almost full/)
  // One pick says nothing about a team.
  await openGame(page, 2)
  await expect(five(page, 'us')).toContainText('Ahri')
  await expect(page.locator('.kind')).toHaveCount(0)
  await stop()
})

test('@spec DRAFT-001.S1 DRAFT-001.S2 DRAFT-001.S3 DRAFT-001.S5 DRAFT-002.S1 DRAFT-002.S2 DRAFT-002.S3 DRAFT-002.S4 DRAFT-002.S5 DRAFT-003.S1 DRAFT-003.S2 the questions, and how they follow the draft', async () => {
  const { app, page, stop } = await seedMatch([ENEMY, OWN])
  await openMatch(page)
  const questions = page.getByRole('region', { name: say('draft.questions') }).getByRole('listitem').locator('[data-ask]')
  const titles = (counter: string) => ['ban', 'pair.bot', 'counter', 'first', 'thin', 'lose', 'left'].map((ask, i) => new RegExp(`${i + 1}\\. ${say(`draft.ask.${ask}`, { name: counter }).replace('?', '\\?')}`))
  await expect(questions).toHaveText(titles('Viktor'))
  for (const question of await questions.all()) await expect(question).toHaveAttribute('aria-expanded', 'false')
  await expect(answerBox(page)).toHaveCount(0)
  await expect(shorts(page).nth(0)).toHaveText('Viktor, Jinx, Leona')
  await expect(ask(page, 'counter')).toContainText(say('draft.about.counter'))

  // As a pair: against what the two play most, which can be changed.
  await openAnswer(page, 'pair')
  const theirs = (role: string) => answerBox(page).getByLabel(say('draft.pair.foe', { role }))
  await expect(theirs('Bot').locator('option:checked')).toHaveText('Jinx')
  await expect(theirs('Support').locator('option:checked')).toHaveText('Leona')
  // Nobody can play Jinx against Jinx.
  await expect(answerRow(page, /Jinx/)).toHaveCount(0)
  await theirs('Bot').selectOption({ label: 'Lux' })
  await expect(answerRow(page, /Jinx \+? ?LeBlanc|Jinx.*LeBlanc/)).toContainText(say('draft.pair.record', { won: 9, n: 12 }))
  const pairs = (await cells(page)).map(([, own, lane, , total]) => ({ own: Number(own), lane: Number(lane), total: Number.parseFloat(total!), tie: total!.endsWith(say('draft.pair.tie')) }))
  expect(pairs.length).toBeGreaterThan(1)
  for (const { own, lane, total } of pairs) expect(Math.abs(own + lane - total)).toBeLessThan(0.11)
  expect(pairs.map(({ total }) => total)).toEqual(pairs.map(({ total }) => total).toSorted((a, b) => b - a))
  for (const { total, tie } of pairs.slice(1)) if (Math.abs(pairs[0]!.total - total - 2) > 0.1) expect(tie).toBe(pairs[0]!.total - total < 2)
  await answerBox(page).getByRole('button', { name: say('draft.pair.mid'), exact: true }).click()
  await expect(ask(page, 'pair')).toContainText(say('draft.ask.pair.mid'))
  await expect(answerRow(page, /Lux.*Ahri/)).toBeVisible()
  await answerBox(page).getByRole('button', { name: say('draft.pair.bot'), exact: true }).click()

  // The others met Viktor too. Those with fewer than five games against him are not listed.
  await openAnswer(page, 'counter')
  await expect(answerBox(page)).toHaveCount(1)
  await expect(answerRow(page, /^Ahri/).first()).toContainText('+2.7')
  const help = answerBox(page).getByRole('table', { name: say('draft.help') }).getByRole('row').filter({ has: page.getByRole('rowheader') })
  await expect(help).toHaveText([/Lux.*Zimtstern \(Jungle\).*8 of 10 won/, /Ahri.*Arve \(Bot\).*2 of 6 won/])
  await shoot(app, page, 'draft-counter')
  // Another champion can be chosen.
  await answerBox(page).getByLabel(say('draft.counter.choose')).selectOption({ label: 'Leona, Nebelhorn (Support)' })
  await expect(ask(page, 'counter')).toContainText(say('draft.ask.counter', { name: 'Leona' }))
  await expect(answerRow(page, /^LeBlanc/)).toBeVisible()

  // The one that was opened last stays open.
  await toList(page)
  await openButton(page, 'continue', ENEMY.name).click()
  await expect(ask(page, 'counter')).toHaveAttribute('aria-expanded', 'true')
  await ask(page, 'counter').click()
  await expect(answerBox(page)).toHaveCount(0)

  // Every answer follows the draft, and the first ban is always the one of the advice above.
  await enterDraft(page, ['Viktor'])
  await expect(ask(page, 'counter')).not.toContainText('Viktor')
  await expect(shorts(page).nth(0)).toHaveText('Jinx, Leona, Zed')
  await page.getByRole('button', { name: say('match.undo'), exact: true }).click()
  await expect(shorts(page).nth(0)).toHaveText(/^Viktor/)
  await expect(large(page).getByRole('heading')).toHaveText('Viktor')
  // They have picked, so the question is about this one.
  await nextPlace(page, 'them').click()
  await enterDraft(page, ['Leona'])
  await expect(ask(page, 'counter')).toContainText(say('draft.ask.counter', { name: 'Leona' }))
  await expect(ask(page, 'counter')).toContainText(say('draft.about.counter.picked'))
  // Another one counts until their next pick, also after one of ours.
  await openAnswer(page, 'counter')
  await answerBox(page).getByLabel(say('draft.counter.choose')).selectOption({ label: 'Darius, Granitkopf (Top)' })
  await expect(ask(page, 'counter')).toContainText(say('draft.ask.counter', { name: 'Darius' }))
  await nextPlace(page, 'us').click()
  await enterDraft(page, ['Jinx'])
  await expect(place(page, 'us', 'BOTTOM')).toContainText('Jinx')
  await expect(ask(page, 'counter')).toContainText(say('draft.ask.counter', { name: 'Darius' }))
  await nextPlace(page, 'them').click()
  await enterDraft(page, ['Viktor'])
  await expect(ask(page, 'counter')).toContainText(say('draft.ask.counter', { name: 'Viktor' }))
  await stop()
})

test('@spec DRAFT-001.S3 DRAFT-004.S1 DRAFT-004.S2 DRAFT-005.S1 DRAFT-006.S1 DRAFT-006.S2 DRAFT-007.S1 DRAFT-007.S2 first picks, thin players, losses, and what is left', async () => {
  const { page, stop } = await seedMatch([ENEMY, OWN], [{ log: NO_BANS }], true)
  await openMatch(page)
  await openAnswer(page, 'first')
  // The numbers of the advice above, with both parts.
  await expect(answerRow(page, /^Sylas/)).toContainText(await large(page).locator('strong').innerText())
  await expect(shorts(page).nth(3)).toHaveText(say('draft.short.of', { champion: 'Sylas', name: 'Steinbock (Top)' }))
  const ahead = (await cells(page)).map((row) => Number(row[3]))
  expect(ahead).toEqual(ahead.toSorted((a, b) => b - a))
  await answerBox(page).getByRole('button', { name: /^Show all/ }).click()
  await expect(answerRow(page, /^Leona/)).toContainText(`-4.5Darius${say('draft.first.hard', { n: 1, m: 3 })}`)

  // Two champions each. Firn and Quarz play one of them most.
  await openAnswer(page, 'thin')
  const bars = answerBox(page).getByRole('listitem')
  await expect(bars).toHaveCount(5)
  await expect(bars.nth(0)).toContainText('Firn (Bot)')
  await expect(bars.nth(0)).toContainText('72%')
  await expect(bars.nth(1)).toContainText('Quarz (Mid)')
  await expect(bars.nth(1)).toContainText(say('draft.thin.answered', { share: '71%' }))

  await openAnswer(page, 'lose')
  const losses = await cells(page)
  expect(losses[0]![0]).toContain('Lux')
  expect(losses[0]![3]).toBe(say('draft.none'))
  await expect(answerRow(page, /^Jinx/)).toContainText('Ahri')
  const values = losses.map((row) => Number(row[2]))
  expect(values).toEqual(values.toSorted((a, b) => a - b))

  await openAnswer(page, 'left')
  const bot = answerRow(page, /^Bot/)
  await expect(bot).toContainText('Jinx')
  await expect(ask(page, 'left')).toContainText(say('draft.short.left', { name: 'Zimtstern', n: 1 }))
  await enterDraft(page, ['Jinx'])
  await expect(answerBox(page)).toContainText(say('draft.left.gone', { names: 'Jinx' }))
  await expect(bot).not.toContainText('Jinx')
  // Whoever has nothing left has the fewest.
  await enterDraft(page, ['Lux'])
  await expect(ask(page, 'left')).toContainText(say('draft.short.left', { name: 'Zimtstern', n: 0 }))
  await expect(answerRow(page, /^Jungle/)).toContainText(say('draft.none'))
  await stop()
})

test('@spec DRAFT-001.S4 DRAFT-001.S6 DRAFT-004.S3 DRAFT-005.S2 DRAFT-005.S3 little is known about them, or nothing yet', async () => {
  const { riot, page, stop } = await seedMatch([LATER, OWN])
  await openMatch(page, LATER.name)
  // No source has a number against Sylas, so no answer to it is named.
  await expect(ask(page, 'counter')).toContainText(say('draft.ask.counter', { name: 'Sylas' }))
  await expect(ask(page, 'counter')).toContainText(say('draft.short.noNumbers'))
  await openAnswer(page, 'thin')
  const bars = answerBox(page).getByRole('listitem')
  await expect(bars).toHaveText([/Marder \(Jungle\)/, /Fossil \(Top\)/, /Dachs \(Bot\)/, /Kauz \(Mid\)/])
  // No source knows Sylas in the jungle, so nothing is said about our answers.
  await expect(bars.nth(0)).not.toContainText('good answers')
  await expect(bars.nth(1)).toContainText('good answers')
  await expect(bars.nth(2)).toContainText(say('draft.thin.never'))
  await expect(bars.nth(3)).toContainText(say('draft.thin.few'))
  // Nobody plays support, and Dachs has no game as bot: our champions of these roles are not in the list.
  await openAnswer(page, 'first')
  await expect(answerRow(page, /\(Top\)/).first()).toBeVisible()
  await expect(answerRow(page, /\((Bot|Support)\)/)).toHaveCount(0)
  await toList(page)

  // A team whose games are still to come.
  riot.offline = true
  await openTeamPage(page, 'Teams')
  await enterEnemy(page, 'Neulinge', ['Kiesel#EUW'])
  await openTeamPage(page, 'Matches')
  const form = page.getByRole('form', { name: say('matches.new'), exact: true })
  await form.getByRole('combobox', { name: say('matches.foe'), exact: true }).selectOption({ label: 'Neulinge' })
  await form.getByRole('button', { name: say('matches.new'), exact: true }).click()
  await expect(ask(page, 'ban')).toContainText(say('draft.missing.wait'))
  await openAnswer(page, 'ban')
  await expect(answerBox(page)).toContainText(say('draft.missing.wait.text'))
  await stop()
})

test('@spec DRAFT-001.S4 without an own team the draft can be entered, and the page leads to the teams', async () => {
  const { page, stop } = await seedMatch([ENEMY])
  await openMatch(page)
  await expect(shorts(page)).toHaveText(Array(7).fill(say('draft.missing.noOwn')))
  await openAnswer(page, 'ban')
  await expect(answerBox(page)).toContainText(say('draft.missing.noOwn.text'))
  await expect(page.getByText(say('advice.noOwn'))).toBeVisible()
  await enterDraft(page, ['Darius', 'Sylas'])
  await expect(phase(page)).toContainText(turn('ban', 'us', 2))
  await page.locator('.middle').getByRole('button', { name: say('matches.toTeams') }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Teams', exact: true })).toBeVisible()
  await stop()
})

test('@spec SCOUT-020.S3 DRAFT-001.S3 a substitute is kept with the match', async () => {
  const { page, stop } = await withSeed(async (folder, riot) => {
    await seedTeams(folder, riot, [ENEMY, OWN])
    await seedPublic(folder, PUBLIC)
    await seedMatches(folder, ENEMY.name, [{ days: 7, games: [{}] }, { days: 14, games: [{}] }])
  })
  await openTeamPage(page, 'Matches')
  const open = (n: number) => openButton(card(page, ENEMY.name).nth(n), 'continue', ENEMY.name).click()
  const jungle = place(page, 'them', 'JUNGLE')
  await open(0)
  await expect(jungle).toContainText('Lawine')
  await five(page, 'them').getByLabel(say('match.who.them', { role: 'Jungle' })).selectOption({ label: 'Murmel' })
  await expect(jungle).toContainText('Murmel')
  await expect(jungle).toContainText('Nunu & Willump')
  await openAnswer(page, 'thin')
  await expect(answerBox(page)).toContainText('Murmel (Jungle)')
  await expect(answerBox(page)).not.toContainText('Lawine')
  // The other match against the same team is as it was.
  await toList(page)
  await open(1)
  await expect(jungle).toContainText('Lawine')
  await toList(page)
  await open(0)
  await expect(jungle).toContainText('Murmel')
  await stop()
})

test('@spec SCOUT-020.S2 SET-013.S1 a table that is sorted by the name stays when a substitute takes over', async () => {
  const bench = OWN.players.map((player) => ({ ...player, name: `Sub ${player.name}`, substitute: true }))
  const { page, stop } = await seedMatch([ENEMY, { ...OWN, players: [...OWN.players, ...bench] }], [{}])
  await openMatch(page)
  await openAnswer(page, 'counter')
  const table = answerBox(page).getByRole('table').first()
  await table.locator('thead button.sort').first().click()
  await expect(table.locator('thead th').first()).toHaveAttribute('aria-sort', 'ascending')
  // Its heading names our player of the lane, such as "Steinbock (Top)".
  const [, role = ''] = /\((\w+)\)/.exec(await table.locator('thead th').first().innerText()) ?? []
  await five(page, 'us').getByLabel(say('match.who.us', { role })).selectOption({ index: 1 })
  await expect(table.locator('thead th').first()).toContainText('Sub ')
  await expect(table.locator('thead th').first()).toHaveAttribute('aria-sort', 'ascending')
  await stop()
})

test('@spec MATCH-005.S4 what cannot be stored stays, everything else goes on, and it is stored with the next try', async () => {
  const { app, page, stop } = await seedMatch([ENEMY, OWN], [{}, {}])
  await openMatch(page)
  await setStoring(app, false)
  await enterDraft(page, ['Viktor'])
  const problem = page.getByRole('alert').filter({ hasText: say('match.unsaved') })
  const ban = (side: Side, champion: string) => bansOf(page, side).getByRole('button', { name: say('match.ban.set', { champion }) })
  await expect(problem).toBeVisible()
  await expect(ban('us', 'Viktor')).toBeVisible()
  // The numbers of the games stay as they are, so that it cannot get into another one.
  const add = page.getByRole('button', { name: say('match.game.add'), exact: true })
  const remove = (n: number) => page.getByRole('button', { name: say('match.game.remove.label', { n }), exact: true })
  await expect(add).toBeDisabled()
  await expect(remove(1)).toBeDisabled()
  await shoot(app, page, 'draft-unsaved')

  // The other game shows its draft and its advice, and takes entries too.
  await openGame(page, 2)
  await expect(large(page).getByRole('heading')).toHaveText('Viktor')
  await enterDraft(page, ['', 'Jinx'])
  await expect(ban('us', 'Jinx').or(ban('them', 'Jinx'))).toHaveCount(1)
  await expect(ask(page, 'ban')).toBeVisible()
  await openGame(page, 1)
  await expect(ban('us', 'Viktor')).toBeVisible()
  await expect(ban('us', 'Jinx').or(ban('them', 'Jinx'))).toHaveCount(0)
  // A second try that fails changes nothing.
  await problem.getByRole('button', { name: say('match.unsaved.again') }).click()
  await expect(ban('us', 'Viktor')).toBeVisible()
  await expect(problem).toBeVisible()

  // Whoever leaves the match reads it in the list, and finds everything again.
  await toList(page)
  const left = page.getByRole('alert').filter({ hasText: dated('matches.unsaved', ENEMY.name, 7) })
  await expect(left).toBeVisible()
  await shoot(app, page, 'matches-unsaved')
  await openButton(page, 'continue', ENEMY.name).click()
  await expect(ban('us', 'Viktor')).toBeVisible()
  await expect(problem).toBeVisible()

  await setStoring(app, true)
  await problem.getByRole('button', { name: say('match.unsaved.again') }).click()
  await expect(problem).toHaveCount(0)
  await expect(add).toBeEnabled()
  await expect(remove(1)).toBeEnabled()
  const stored = await page.evaluate(async () => (await window.api.getFixtures()).fixtures[0]!.games.map(({ log }) => log.length))
  expect(stored).toEqual([1, 2])
  await toList(page)
  await expect(left).toHaveCount(0)
  await stop()
})

test('@spec MATCH-005.S4 an entry that fails only after the match was opened again is there all the same', async () => {
  const { app, page, stop } = await seedMatch([ENEMY, OWN], [{}])
  await openMatch(page)
  // Storing takes longer than leaving and coming back.
  await app.evaluate(({ ipcMain }) => {
    ipcMain.removeHandler('saveGame')
    ipcMain.handle('saveGame', () => new Promise((_, reject) => setTimeout(() => reject(new Error('The disk is full')), 1_500)))
  })
  await enterDraft(page, ['Viktor'])
  await toList(page)
  await openButton(page, 'continue', ENEMY.name).click()
  await expect(page.getByRole('alert').filter({ hasText: say('match.unsaved') })).toBeVisible()
  await expect(bansOf(page, 'us').getByRole('button', { name: say('match.ban.set', { champion: 'Viktor' }) })).toBeVisible()
  // The next entry comes on top of it.
  await enterDraft(page, ['Jinx'])
  await expect(bansOf(page, 'them').getByRole('button', { name: say('match.ban.set', { champion: 'Jinx' }) })).toBeVisible()
  await expect(bansOf(page, 'us').getByRole('button', { name: say('match.ban.set', { champion: 'Viktor' }) })).toBeVisible()
  await stop()
})

test('@spec SCOUT-026.S1 SCOUT-026.S3 SCOUT-026.S5 SCOUT-026.S8 SCOUT-026.S9 SCOUT-026.S10 SCOUT-026.S11 with the ten real picks the draft says how to win', async () => {
  // Their support is not known: there the champion stands for the player.
  const [ours, theirs] = [[LEONA, WUKONG, AHRI, JINX, THRESH], [YASUO, LEE, VIKTOR, LUX, NUNU]] as const
  const roles = Object.fromEntries([...ours, ...theirs].map((champion, i) => [champion, ROLES[i % 5]!]))
  const { app, page, stop } = await seedMatch([{ ...ENEMY, players: ENEMY.players.slice(0, 4), together: [] }, OWN], [{ log: [...NO_BANS, ...picks('us', ...ours), ...picks('them', ...theirs), ...bans(null, null, null, null)], roles }])
  await openMatch(page)
  const plans = page.getByRole('region', { name: say('plan.title') })
  const [we, they] = [plans.locator('.winBox.us'), plans.locator('.winBox.them')]
  await expect(we).toContainText(say('win.us'))
  await expect(we.getByRole('heading')).toHaveText('Scale and peel for Arve.')
  await expect(we.locator('.planWhy')).not.toBeEmpty()
  await expect(we.getByRole('listitem')).not.toHaveCount(0)
  await expect(we).toContainText(say('plan.otherwise'))
  await expect(they).toContainText(say('win.them'))
  await expect(they).toContainText(say('plan.stop'))
  await expect(plans).toContainText(say('plan.note'))
  await expect(plans).not.toContainText(/[{}]/)
  await shoot(app, page, 'draft-plans')

  // A pick that is taken back takes the plan with it, and it comes back with the pick.
  await five(page, 'them').getByRole('button', { name: say('match.pick.off', { champion: 'Nunu & Willump' }) }).click()
  await expect(plans).toHaveCount(0)
  await enterDraft(page, ['Nunu'])
  await expect(we.getByRole('heading')).toHaveText('Scale and peel for Arve.')
  // A name leads to the player.
  await we.getByRole('button', { name: 'Arve' }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: 'Arve (Bot)', exact: true })).toBeVisible()
  await stop()
})

/** The five of each side by role, and how their lanes usually go. */
const TEN = [[LEONA, WUKONG, AHRI, JINX, THRESH], [YASUO, LEE, VIKTOR, LUX, NUNU]] as const
const LANES_OF_TEN = [{ us: 5, them: 1, minions: 8 }, { us: 3, them: 2 }, { us: 1, them: 5, minions: -8 }, { us: 3, them: 3 }, { us: 3, them: 3 }]
const map = (page: Page) => page.getByRole('region', { name: say('laneMap.title') })
const jungle = (page: Page) => page.getByRole('region', { name: say('jungle.title') })

/** A match with its games, and stored matches in which these champions met in their lanes. */
const seedLanes = (games: SeedGame[]) =>
  withSeed(async (folder, riot) => {
    await seedTeams(folder, riot, [ENEMY, OWN])
    await seedPublic(folder, PUBLIC)
    await seedMatches(folder, ENEMY.name, [{ days: 7, games, fearless: false }])
    await seedLaneMatches(folder, riot, [...TEN[0]], [...TEN[1]], LANES_OF_TEN)
    await seedLaneMatches(folder, riot, [SYLAS, LUX, AHRI, JINX, LEBLANC], [DARIUS, LEE, VIKTOR, LUX, NUNU], LANES_OF_TEN)
  })

test('@spec SCOUT-042.S1 SCOUT-042.S5 SCOUT-042.S6 SCOUT-042.S9 SCOUT-042.S10 the map fills in with every pick, and the advice says the lane a pick completes', async () => {
  const { app, page, stop } = await seedLanes([{ log: [...NO_BANS, ...picks('us', THRESH), ...picks('them', DARIUS, LEE)], roles: { [THRESH]: 'UTILITY', [DARIUS]: 'TOP', [LEE]: 'JUNGLE' } }, { log: NO_BANS }])
  await openMatch(page)
  // Their top laner is there: the rows of the advice for the top say how that lane would go.
  await expect(map(page)).toContainText(say('laneMap.waiting'))
  await expect(map(page).locator('.at img')).not.toHaveCount(0)
  await expect(row(page, 'TOP').locator('.laneOfPick')).toHaveText(/\d+ : \d+/)
  await expect(row(page, 'MIDDLE').locator('.laneOfPick')).toHaveCount(0)
  await shoot(app, page, 'lanes-advice')

  await openGame(page, 2)
  await expect(map(page).locator('.call.wait')).toHaveCount(4)
  await expect(map(page)).toContainText(say('laneMap.open'))
  await expect(map(page)).toContainText(say('laneMap.fill'))
  await enterDraft(page, ['Leona', 'Yasuo'])
  // The lane that was completed stands in the line below the map, and its call colours the line.
  const top = map(page).getByRole('button', { name: new RegExp(`^${say('role.TOP')}, `) })
  await expect(top).toBeVisible()
  await expect(map(page).locator('.laneline')).toContainText(say('role.TOP'))
  await expect(map(page).locator('.rift > svg path[stroke="var(--us)"]')).toHaveCount(1)
  await expect(map(page).locator('.spot.us')).toContainText(/\d+%/)
  await enterDraft(page, ['Viktor', 'Wukong', 'Ahri'])
  await expect(map(page).locator('.laneline')).toContainText(say('role.MIDDLE'))
  await top.click()
  await expect(top).toHaveAttribute('aria-pressed', 'true')
  await expect(map(page).locator('.laneline')).toContainText(say('role.TOP'))
  await expect(map(page).locator('.laneline')).toContainText(say('laneMap.shoves.us'))

  // A pick that is taken back leaves its lane waiting.
  await five(page, 'them').getByRole('button', { name: say('match.pick.off', { champion: 'Viktor' }) }).click()
  await expect(map(page).getByRole('button', { name: new RegExp(`^${say('role.MIDDLE')}, `) })).toHaveCount(0)
  await shoot(app, page, 'lanes-draft')
  await stop()
})

test('@spec SCOUT-044.S7 SCOUT-043.S2 SCOUT-047.S1 SCOUT-047.S2 SCOUT-047.S3 with ten picks the two boxes, the map and the jungle gameplan are in sight', async () => {
  const roles = Object.fromEntries([...TEN[0], ...TEN[1]].map((champion, i) => [champion, ROLES[i % 5]!]))
  const { app, page, stop } = await seedLanes([{ log: [...NO_BANS, ...picks('us', ...TEN[0]), ...picks('them', ...TEN[1]), ...bans(null, null, null, null)], roles }])
  await openMatch(page)
  await resize(app, 1366, 768)
  await expect.poll(() => page.evaluate(() => innerWidth)).toBe(1366)
  await expect(jungle(page).getByRole('listitem')).toHaveCount(3)
  await expect(page.locator('.winBox')).toHaveCount(2)
  const outOfSight = await page.locator('main').evaluate((main) => {
    const end = main.getBoundingClientRect().bottom
    return [...main.querySelectorAll('.winBox, .laneMap, .junglePlan, .team .slot')].filter((element) => element.getBoundingClientRect().bottom > end).map((element) => `${element.className} ${Math.round(element.getBoundingClientRect().bottom - end)}`)
  })
  await shoot(app, page, 'lanes-ten')
  expect(outOfSight).toEqual([])
  expect(await cutOff(page)).toEqual([])

  // A player in a sentence: the symbol of the lane, which says it in words, and the champion behind the name.
  const we = page.locator('.winBox.us')
  const name = we.locator('button.inText.us').first()
  await expect(name.getByRole('img')).toHaveAccessibleName(/\S/)
  await expect(jungle(page)).toContainText('Zimtstern (Wukong)')
  const player = await name.innerText()
  await name.click()
  await expect(page.getByRole('navigation', { name: say('tabs.label') })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1, name: new RegExp(`^${player.trim()} `) })).toBeVisible()
  await stop()
})

test('@spec DRAFT-018.S1 DRAFT-018.S2 DRAFT-018.S3 DRAFT-018.S4 who picks early, and who waits', async () => {
  const { app, page, stop } = await seedMatch([ENEMY, OWN], [{ log: NO_BANS }])
  await openMatch(page)
  const tag = (role: Role, when: 'early' | 'answer' | 'wait') => row(page, role).locator(`.tag.${when}`)
  await expect(tag('MIDDLE', 'early')).toHaveText(say('advice.early.early'))
  await tag('MIDDLE', 'early').hover()
  await expect(page.getByRole('tooltip')).toHaveText(say('advice.early.meaning', { champion: 'Ahri', share: say('can.under', { share: '5%' }) }))
  await expect(list(page, 'advice.pick').locator('.tag.answer')).toHaveCount(0)
  await shoot(app, page, 'draft-early')
  await enterDraft(page, ['Jinx', 'Darius'])
  // The top can answer now, and the advice itself stays the same.
  await expect(tag('TOP', 'answer')).toHaveText(say('advice.early.answer', { champion: 'Darius' }))
  await expect(tag('TOP', 'early')).toHaveCount(0)
  await stop()
})

test('@spec MATCH-005 an entry is stored at once, also while an answer is being calculated', async () => {
  const { app, page, stop } = await seedMatch([LATER])
  await openMatch(page, LATER.name)
  await expect(draftField(page)).toBeFocused()
  // The answers wait until they are let go.
  await app.evaluate(({ ipcMain }) => {
    type Handler = (event: unknown, ...input: unknown[]) => unknown
    const answer = (ipcMain as unknown as { _invokeHandlers: Map<string, Handler> })._invokeHandlers.get('getDraft')!
    const free = new Promise<void>((letGo) => Object.assign(globalThis, { letGo }))
    ipcMain.removeHandler('getDraft')
    ipcMain.handle('getDraft', async (...input) => {
      await free
      return answer(...input)
    })
  })
  await enterDraft(page, ['Darius', 'Ahri'])
  await expect.poll(() => page.evaluate(async () => (await window.api.getFixtures()).fixtures[0]!.games[0]!.log.length)).toBe(2)
  await app.evaluate(() => (globalThis as unknown as { letGo(): void }).letGo())
  await expect(bansOf(page, 'them').getByRole('button', { name: say('match.ban.set', { champion: 'Ahri' }) })).toBeVisible()
  await stop()
})

test('@spec MATCH-008.S1 another date and league, and the draft stays', async () => {
  const { app, page, stop } = await seedMatch([ENEMY, OWN], [{ log: [...NO_BANS, ...picks('us', JINX)] }])
  await openMatch(page)
  const head = page.locator('main header.bar')
  const change = head.getByRole('button', { name: say('match.when'), exact: true })
  const form = head.getByRole('form', { name: say('match.when'), exact: true })
  const [date, league] = [form.getByLabel(say('matches.date'), { exact: true }), form.getByLabel(say('matches.league'), { exact: true })]
  await change.click()
  await expect(league).toBeFocused()
  await expect(date).toHaveValue(dayIn(7))
  // A year that is typed half is no date.
  for (const half of ['', '0002-01-16']) {
    await date.fill(half)
    await form.getByRole('button', { name: say('match.when.save'), exact: true }).click()
    await expect(form.getByRole('alert')).toHaveText(say('matches.problem.date'))
  }
  await shoot(app, page, 'draft-date')
  await form.getByRole('button', { name: say('match.when.cancel'), exact: true }).click()
  await expect(change).toBeFocused()
  await change.click()
  await expect(date).toHaveValue(dayIn(7))
  await date.fill(dayIn(9))
  await league.selectOption('prime')
  await form.getByRole('button', { name: say('match.when.save'), exact: true }).click()
  await expect(form).toHaveCount(0)
  await expect(change).toBeFocused()
  await expect(head).toContainText(say('match.league.prime'))
  await expect(said(page)).toHaveText(new RegExp(`^Now ${say('match.league.prime')}, \\w{3} ${Number(dayIn(9).slice(8))} `))
  await expect(place(page, 'us', 'BOTTOM')).toContainText('Jinx')

  await toList(page)
  await expect(card(page, ENEMY.name)).toContainText(new RegExp(`\\b${Number(dayIn(9).slice(8))} \\w{3}`))
  await expect(card(page, ENEMY.name)).toContainText(say('match.league.prime'))
  await openButton(page, 'continue', ENEMY.name).click()
  await expect(place(page, 'us', 'BOTTOM')).toContainText('Jinx')
  await expect(phase(page)).toContainText(turn('pick', 'them', 1))
  await stop()
})

test('@spec NFR-INTL-001 MATCH-006 DRAFT-012 DRAFT-014 DRAFT-001 everything fits, in English and in German', async () => {
  // The German screens are built first.
  test.setTimeout(60_000)
  const { app, page, stop } = await seedMatch([ENEMY, OWN], [{ result: 'won', log: [...NO_BANS, ...picks('us', JINX), ...picks('them', VIKTOR)] }, { log: NO_BANS }, {}, { log: bans(DARIUS) }, { log: [...NO_BANS, ...picks('us', AHRI, LUX), ...picks('them', NUNU, LEBLANC)] }])
  await openMatch(page)
  await resize(app, 960, 600)
  await expect.poll(() => page.evaluate(() => innerWidth)).toBe(960)

  for (const language of ['en', 'de'] as const) {
    const texts = TEXTS[language]
    if (language === 'de') {
      await showGerman(app, page)
      await page.locator('[role=group] button', { hasText: /^Team$/ }).first().click()
      await page.locator('nav button', { hasText: texts['nav.matches']! }).click()
      expect(await cutOff(page), 'the list').toEqual([])
      await page.locator('.history .end button').first().click()
    }
    for (const n of [1, 2, 3, 4, 5]) {
      const tab = page.locator('header.bar .tab > [aria-pressed]').nth(n - 1)
      await tab.click()
      await expect(tab).toHaveAttribute('aria-pressed', 'true')
      await expect(page.locator('.stage')).toBeVisible()
      const why = page.locator('.advice button[aria-expanded=false]').first()
      if (await why.isVisible()) await why.click()
      expect(await cutOff(page), `${language}, game ${n}`).toEqual([])
    }
    for (const question of ['ban', 'pair', 'counter', 'first', 'thin', 'lose', 'left'] as const) {
      if ((await ask(page, question).getAttribute('aria-expanded')) === 'false') await ask(page, question).click()
      await expect(page.locator('.questions .body')).toBeVisible()
      expect(await cutOff(page), `${language}, ${question}`).toEqual([])
    }
    await page.locator('header.bar .when button').click()
    await expect(page.locator('header.bar .when input')).toBeVisible()
    expect(await cutOff(page), `${language}, date and league`).toEqual([])
    await page.keyboard.press('Escape')
    // The name of a role is as long as it is in this language.
    const narrow = await page.locator('.slot select').evaluateAll((boxes) =>
      boxes.flatMap((box) => {
        const whole = box.cloneNode(true) as HTMLSelectElement
        whole.style.cssText = 'position: absolute; width: max-content'
        box.after(whole)
        const missing = whole.offsetWidth - (box as HTMLSelectElement).offsetWidth
        whole.remove()
        return missing > 1 ? [`${box.getAttribute('aria-label')}: ${missing} px`] : []
      }),
    )
    expect(narrow, `${language}, roles`).toEqual([])
    // No key stands in the place of a text.
    expect(await page.locator('main').innerText()).not.toMatch(/\b(match|matches|advice|draft|role)\.[a-z]+/)
  }
  await shoot(app, page, 'draft-german')
  await stop()
})

/** The pictures and the check that everything fits, in both languages and both window sizes. */
async function lookAt(app: ElectronApplication, page: Page, name: string) {
  for (const [width, height] of [[1366, 768], [960, 600]] as const) {
    await resize(app, width, height)
    await expect.poll(() => page.evaluate(() => innerWidth)).toBe(width)
    expect(await cutOff(page), `${name} at ${width}`).toEqual([])
    if (process.env.LTP_SHOTS) await page.screenshot({ path: `${process.env.LTP_SHOTS}/${name}-${width}.png` })
  }
  await resize(app, 1366, 768)
}

/** Their top and mid laner each have a champion that is far ahead of ours, and their mid is good into three others. */
const PHASES: PublicPairs = [
  ...PUBLIC.filter(([champion]) => champion !== SYLAS && champion !== AHRI),
  [SYLAS, 'TOP', { ...even, [DARIUS]: [-4, -4] }],
  [AHRI, 'MIDDLE', even],
  [AHRI, 'BOTTOM', even],
]
async function seedPhases(games: SeedGame[], patch = '16.24') {
  return withSeed(async (folder, riot) => {
    await seedTeams(folder, riot, [ENEMY, OWN])
    const played = { TOP: [DARIUS, AATROX, SYLAS, LEONA], JUNGLE: [LEE, WUKONG, JARVAN, LUX], MIDDLE: [VIKTOR, AHRI, ZED, SYNDRA], BOTTOM: [JINX, THRESH], UTILITY: [NUNU, LEBLANC] }
    await seedPublic(folder, PHASES, { patch, played, rates: { [VIKTOR]: 54, [DARIUS]: 53.5, [NUNU]: 53, [LEE]: 52.8, [JINX]: 52.6, [ZED]: 52.4 } })
    const opened = openStore(dataFile(folder), 'drizzle')
    if (!opened.ok) throw new Error(opened.problem)
    const at = Date.now()
    const into: [number, Role][] = [[LUX, 'JUNGLE'], [JINX, 'BOTTOM'], [LEBLANC, 'UTILITY']]
    const load = { askedAt: at, loadedAt: at, patch, games: 9_000, missing: false, newerSince: null }
    const ourMids = [AHRI, SYNDRA, ZED].map((id): [number, Role] => [id, 'MIDDLE'])
    const values = [...into, ...ourMids].map(([opponentId, opponentRole]) => ({ source: 'lolalytics' as const, championId: VIKTOR, role: 'MIDDLE' as const, opponentId, opponentRole, games: 9_000, edge: opponentRole === 'MIDDLE' ? 4.5 : 2 }))
    await opened.store.savePublic({ ...load, source: 'lolalytics', championId: VIKTOR, role: 'MIDDLE' }, { values }, at)
    opened.store.close()
    await seedMatches(folder, ENEMY.name, [{ days: 7, games, fearless: false }])
  })
}

/** Three bans and three picks each, then `more`. Who picks first is said by the game. */
const afterFirstPicks = (ours: number[], theirs: number[], more: Entry[] = []): Entry[] => [...NO_BANS, ...picks('us', ...ours), ...picks('them', ...theirs), ...more]
const blindRow = (page: Page) => page.locator('.blindRow')
const lane = (page: Page, role: Role) => blindRow(page).getByRole('button', { name: say(`role.${role}`), exact: true })
const listed = (page: Page, title: string) => page.getByRole('region', { name: title, exact: true })
const protecting = (page: Page, role: Role) => listed(page, say('advice.protect', { role: say(`role.${role}`) }))

test('@spec DRAFT-019.S1 DRAFT-019.S2 DRAFT-019.S3 DRAFT-014.S4 in the first three bans the strong champions of the patch, and what kind each ban is', async () => {
  test.setTimeout(60_000)
  const { app, page, stop } = await seedPhases([{}])
  await openMatch(page)
  const strong = listed(page, say('advice.strong'))
  await expect(strong.locator('.line b')).toHaveText(['Viktor', 'Darius', 'Nunu & Willump', 'Lee Sin', 'Jinx'])
  await expect(strong.locator('.line').first()).toContainText(new RegExp(`Mid.*${say('advice.strong.known.them')} Quarz.*53\\.6%`))
  await expect(strong).toContainText(say('advice.strong.about'))
  await expect(large(page).getByRole('heading')).toHaveText('Viktor')
  await expect(large(page).locator('.tag')).toContainText([say('advice.kind.target'), say('advice.kind.op')])
  await large(page).locator('.tag', { hasText: say('advice.kind.op') }).hover()
  await expect(page.getByRole('tooltip')).toHaveText(say('advice.kind.op.meaning'))
  await page.mouse.move(0, 0)
  await lookAt(app, page, 'first-ban-en')
  await showGerman(app, page)
  await page.locator('[role=group] button', { hasText: /^Team$/ }).first().click()
  await page.locator('nav button', { hasText: TEXTS.de['nav.matches']! }).click()
  await page.locator('.history .end button').first().click()
  await expect(page.locator('.blindRow')).toBeVisible()
  await lookAt(app, page, 'first-ban-de')
  // A banned one leaves its place to the next.
  await page.getByRole('textbox', { name: TEXTS.de['match.type']!, exact: true }).fill('Viktor')
  await page.keyboard.press('Enter')
  await page.keyboard.type('Yasuo')
  await page.keyboard.press('Enter')
  await expect(listed(page, TEXTS.de['advice.strong']!).locator('.line b')).toHaveText(['Darius', 'Nunu und Willump', 'Lee Sin', 'Jinx', 'Zed'].map((name) => new RegExp(name.replace(' und ', '.*'))))
  await stop()
})

test('@spec DRAFT-020.S1 DRAFT-020.S2 DRAFT-020.S4 DRAFT-021.S1 DRAFT-021.S2 DRAFT-021.S3 the blind lane, and what the last two bans are for', async () => {
  test.setTimeout(90_000)
  const second = { first: 'them' as const, log: afterFirstPicks([LUX, JINX, LEBLANC], [WUKONG, THRESH, NUNU]) }
  // We pick first: their fourth pick shows its role.
  const fourth = [...bans(null, null, null, null).map((entry) => ({ ...entry, side: entry.side === 'us' ? ('them' as const) : ('us' as const) })), ...picks('them', DARIUS)]
  const first = { log: afterFirstPicks([LUX, JINX, LEBLANC], [WUKONG, THRESH, NUNU], fourth) }
  const nothing = { first: 'them' as const, log: afterFirstPicks([SYLAS, AHRI, LEBLANC], [AATROX, VIKTOR, LEONA]) }
  const { app, page, stop } = await seedPhases([second, first, nothing])
  await openMatch(page)
  await expect(phase(page)).toContainText(turn('ban', 'us', 4))
  await expect(blindRow(page).getByRole('button')).toHaveText([say('role.TOP'), say('role.MIDDLE')])
  await expect(listed(page, say('advice.strong'))).toHaveCount(0)
  await lane(page, 'MIDDLE').click()
  await expect(lane(page, 'MIDDLE')).toHaveAttribute('aria-pressed', 'true')
  await expect(blindRow(page)).toContainText(say('advice.blind.chosen'))
  await expect(protecting(page, 'MIDDLE').locator('.line b')).toHaveText(['Viktor'])
  await expect(protecting(page, 'MIDDLE')).toContainText(new RegExp(say('advice.protect.about', { champion: '(Ahri|Syndra|Zed)' })))
  const comp = listed(page, say('advice.comp'))
  await expect(comp.locator('.line b')).toHaveText(['Viktor'])
  for (const name of ['LeBlanc', 'Lux', 'Jinx']) await expect(comp.locator('.line')).toContainText(name)
  // Another lane: the bans follow at once, and it stays with the game.
  await lane(page, 'TOP').focus()
  await page.keyboard.press('Enter')
  await expect(protecting(page, 'TOP').locator('.line b')).toHaveText(['Darius'])
  await expect(protecting(page, 'MIDDLE')).toHaveCount(0)
  await expect(blindRow(page)).toContainText(say('advice.blind.safest', { champion: 'Aatrox', share: say('can.under', { share: '5%' }) }))
  await openGame(page, 2)
  await openGame(page, 1)
  await expect(lane(page, 'TOP')).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => page.evaluate(async () => (await window.api.getFixtures()).fixtures[0]!.games[0]!.blind)).toBe('TOP')
  await lookAt(app, page, 'second-pick-ban4-en')

  await openGame(page, 2)
  await expect(phase(page)).toContainText(turn('pick', 'us', 4))
  await expect(blindRow(page).getByRole('button')).toHaveCount(0)
  await expect(blindRow(page)).toContainText(say('advice.blind.only', { role: say('role.TOP'), champion: 'Darius' }))
  await expect(blindRow(page).locator('.only')).toHaveText(say('role.MIDDLE'))
  await lookAt(app, page, 'first-pick-blind-en')

  await openGame(page, 3)
  await expect(blindRow(page).getByRole('button')).toHaveText([say('role.JUNGLE'), say('role.BOTTOM')])
  await expect(page.locator('.advice').first()).toContainText(say('advice.ban.none'))
  await expect(listed(page, say('advice.comp'))).toHaveCount(0)
  await lookAt(app, page, 'ban4-nothing-en')

  await showGerman(app, page)
  await page.locator('[role=group] button', { hasText: /^Team$/ }).first().click()
  await page.locator('nav button', { hasText: TEXTS.de['nav.matches']! }).click()
  await page.locator('.history .end button').first().click()
  for (const [game, name] of [[1, 'second-pick-ban4'], [2, 'first-pick-blind'], [3, 'ban4-nothing']] as const) {
    const tab = page.locator('header.bar .tab > [aria-pressed]').nth(game - 1)
    await tab.click()
    await expect(tab).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('.blindRow')).toBeVisible()
    await lookAt(app, page, `${name}-de`)
  }
  await stop()
})

test('@spec DRAFT-019.S1 numbers of an older patch say which patch they are of', async () => {
  const { page, stop } = await seedPhases([{}], '16.23')
  await openMatch(page)
  await expect(listed(page, say('advice.strong'))).toContainText(say('advice.strong.older', { patch: '16.23' }))
  await stop()
})

test('@spec MATCH-013 DRAFT-020.S1 DRAFT-020.S2 in a live match, with its higher head, the five picks stay in sight', async () => {
  const second = { first: 'them' as const, log: afterFirstPicks([LUX, JINX, LEBLANC], [WUKONG, THRESH, NUNU]) }
  const first = { log: afterFirstPicks([LUX, JINX, LEBLANC], [WUKONG, THRESH, NUNU], [...NO_BANS.slice(0, 4).map((entry) => ({ ...entry, side: entry.side === 'us' ? ('them' as const) : ('us' as const) })), ...picks('them', DARIUS)]) }
  const { app, page, stop } = await seedPhases([second, first])
  await openMatch(page)
  await page.locator('main header.bar').getByRole('button', { name: say('live.set'), exact: true }).click()
  await resize(app, 1366, 768)
  await expect.poll(() => page.evaluate(() => innerWidth)).toBe(1366)
  for (const [game, name] of [[1, 'live-ban4'], [2, 'live-pick4']] as const) {
    await openGame(page, game)
    await expect(page.locator('.blindRow')).toBeVisible()
    const hidden = await page.locator('main').evaluate((main) => {
      main.querySelector('.stage')!.closest('.page')?.scrollTo(0, 0)
      const end = main.getBoundingClientRect().bottom
      const below = (selector: string) => [...main.querySelectorAll(selector)].filter((element) => element.getBoundingClientRect().bottom > end).map((element) => element.textContent)
      return { picks: below('.team .slot'), advice: below('.chooser, .blindRow, .large, .advice .line') }
    })
    expect(await cutOff(page), name).toEqual([])
    if (process.env.LTP_SHOTS) await page.screenshot({ path: `${process.env.LTP_SHOTS}/${name}-1366.png` })
    expect(hidden.picks, name).toEqual([])
  }
  await stop()
})

test('@spec SYN-010.S4 SYN-011.S1 SYN-011.S2 how a pick goes with ours, and what would fit for them', async () => {
  const { app, page, stop } = await withSeed(async (folder, riot) => {
    await seedTeams(folder, riot, [ENEMY, OWN])
    await seedPublic(folder, PUBLIC)
    await seedMatches(folder, ENEMY.name, [{ days: 7, games: [{ log: [...NO_BANS, ...picks('us', JINX), ...picks('them', VIKTOR)] }] }])
    const opened = openStore(dataFile(folder), 'drizzle')
    if (!opened.ok) throw new Error(opened.problem)
    const now = Date.now()
    // Nebelhorn's Leona with their Viktor, and our LeBlanc with our Jinx.
    for (const [championId, role, partnerId, partnerRole] of [
      [LEONA, 'UTILITY', VIKTOR, 'MIDDLE'],
      [LEBLANC, 'UTILITY', JINX, 'BOTTOM'],
    ] as const) {
      const stat = { championId, role, partnerId, partnerRole, games: 8_000, wins: 4_480, patch: '16.24' }
      await opened.store.saveSynergy({ championId, role, partnerRole, askedAt: now, loadedAt: now, patch: '16.24', newerSince: null }, [stat], now)
    }
    opened.store.close()
  })
  await resize(app, 1366, 768)
  await openMatch(page)
  await expect(row(page, 'UTILITY')).toContainText(say('advice.pair', { champion: 'Jinx', points: '+' }))
  const theirs = list(page, 'advice.guess').locator('[data-role=UTILITY]')
  await expect(theirs).toContainText(say('advice.fit.with', { points: '+' }))
  await shoot(app, page, 'draft-synergy')
  for (const [width, height] of [[960, 600], [1366, 768]] as const) {
    await resize(app, width, height)
    await page.waitForTimeout(200)
    expect(await cutOff(page), `at ${width}`).toEqual([])
  }
  await showGerman(app, page)
  await page.getByRole('group', { name: TEXTS.de['nav.area'] }).getByRole('button', { name: TEXTS.de['nav.team'], exact: true }).click()
  await page.getByRole('navigation', { name: TEXTS.de['nav.label'] }).getByRole('button', { name: TEXTS.de['nav.matches'], exact: true }).click()
  await page.getByRole('main').getByRole('button', { name: new RegExp(`${ENEMY.name}`) }).filter({ hasText: TEXTS.de['matches.continue']! }).first().click()
  await expect(page.locator('main')).toContainText('mit Jinx +')
  await shoot(app, page, 'draft-synergy-de')
  await stop()
})

test('@spec SYN-010.S1 SYN-010.S2 SYN-010.S3 SYN-010.S7 SYN-010.S8 what a pick would bring that ours lack', async () => {
  const { app, page, stop } = await withSeed(async (folder, riot) => {
    await seedTeams(folder, riot, [ENEMY, OWN])
    await seedPublic(folder, PUBLIC)
    await seedMatches(folder, ENEMY.name, [{ days: 7, games: [{ log: [...NO_BANS, ...picks('us', JINX), ...picks('them', DARIUS)] }] }])
    const opened = openStore(dataFile(folder), 'drizzle')
    if (!opened.ok) throw new Error(opened.problem)
    await opened.store.saveAnswerRules([{ id: 'own-1', they: ['split'], we: ['fight'], deleted: false }], Date.now())
    opened.store.close()
  })
  await resize(app, 1366, 768)
  await openMatch(page)
  // LeBlanc and Nunu are close: Nunu starts fights and stands in front, and meets the team's own rule.
  const support = row(page, 'UTILITY')
  await expect(support).toContainText(say('advice.tooClose', { names: 'Nunu & Willump, LeBlanc' }))
  await expect(support).toContainText(say('advice.gap.starts'))
  await expect(support).toContainText(say('advice.gap.front'))
  await expect(support).toContainText(say('syn.rule.from.own'))
  // Sylas is clear and stays named, although Leona and Aatrox would fill gaps.
  const top = row(page, 'TOP')
  await expect(top.locator('b').first()).toContainText('Sylas')
  await expect(top).toContainText(/(Aatrox|Leona) would bring .+, but is [\d.]+ behind/)
  await shoot(app, page, 'draft-gaps')
  if (process.env.LTP_SHOTS) await list(page, 'advice.pick').screenshot({ path: `${process.env.LTP_SHOTS}/draft-gaps-list.png` })
  expect(await cutOff(page)).toEqual([])
  await stop()
})

test('@spec SYN-007.S1 SYN-007.S2 SYN-007.S3 SYN-007.S4 what our team lacks, as remarks in the draft', async () => {
  const { app, page, stop } = await withSeed(async (folder, riot) => {
    await seedTeams(folder, riot, [ENEMY, OWN])
    await seedPublic(folder, PUBLIC)
    // Four of ours with physical damage and without strong crowd control.
    await seedMatches(folder, ENEMY.name, [{ days: 7, games: [{ log: [...NO_BANS, ...picks('us', JINX, DARIUS, LEE, ZED)] }] }])
  })
  await resize(app, 1366, 768)
  await openMatch(page)
  const lacks = page.getByRole('region', { name: say('lacks.title'), exact: true })
  await expect(lacks).toContainText(say('lacks.noPoints'))
  await expect(lacks).toContainText(say('lacks.damage.physical', { count: 4, names: '' }).replace(/[.:]\s*$/, ''))
  await lacks.scrollIntoViewIfNeeded()
  await shoot(app, page, 'draft-lacks')
  expect(await cutOff(page)).toEqual([])

  // Switched off on SCR-synergies, a check is not made here either.
  const before = await lacks.locator('li').count()
  await openTeamPage(page, 'Synergies')
  await page.getByRole('group', { name: say('syn.parts') }).getByRole('button', { name: say('syn.part.rules'), exact: true }).click()
  await page.getByRole('region', { name: say('syn.checks'), exact: true }).getByRole('checkbox', { name: say('syn.check.damage') }).uncheck()
  await openMatch(page)
  await expect(lacks.locator('li')).toHaveCount(before - 1)
  await expect(lacks).not.toContainText('physical damage')
  await stop()
})

test('@spec DRAFT-022.S1 DRAFT-022.S3 DRAFT-022.S4 a champion I do not want is never named for me, and stands at the end with its label', async () => {
  const mine = [played(SYLAS, 30, 21), played(LEONA, 20, 8), played(AATROX, 15, 7)]
  const own: SeedTeam = { ...OWN, players: OWN.players.map((player) => (player.role === 'TOP' ? { ...player, me: true, games: [] } : player)) }
  const { app, page, stop } = await withSeed(async (folder, riot) => {
    await seedTeams(folder, riot, [ENEMY, own])
    await seedPublic(folder, PUBLIC)
    await seedMatches(folder, ENEMY.name, [{ days: 7, games: [{ log: NO_BANS }] }])
    // The games of the player of the app are those of the own account.
    const me = riot.player('Steinbock')
    let age = 0
    const ids = mine.flatMap(({ champion, games: count, wins }) =>
      Array.from({ length: count }, (_, n) => riot.play([me], { championId: champion, role: 'TOP', win: n < wins, against: { TOP: THRESH }, startedAt: Date.now() - ++age * 3_600_000 })),
    )
    await seed(folder, riot, [me], ids)
  })
  await openMatch(page)
  await expect(large(page)).toContainText('Sylas')
  await expect(row(page, 'TOP')).toContainText('Sylas')
  await openAnswer(page, 'first')
  await expect(shorts(page).nth(3)).toContainText('Sylas')
  const before = await answerRow(page, /^Sylas/).innerText()

  await openSolo(page, 'Champion pool')
  await page.getByLabel('Status of Sylas', { exact: true }).selectOption({ label: 'Bad at it' })
  await expect(page.getByLabel('Status of Sylas', { exact: true })).toHaveValue('bad')
  await openMatch(page)
  await expect(large(page)).not.toContainText('Sylas')
  await expect(row(page, 'TOP')).not.toContainText('Sylas')
  for (const short of await shorts(page).all()) await expect(short).not.toContainText('Sylas')
  await openAnswer(page, 'first')
  const all = answerBox(page).getByRole('button', { name: /^Show all/ })
  if (await all.count()) await all.click()
  const last = answerBox(page).locator('tbody tr').last()
  await expect(last).toContainText('Sylas')
  await expect(last.locator('.held')).toHaveText('Bad at it')
  // Its numbers are the same.
  expect((await last.innerText()).replace('Bad at it', '').match(/-?\d+\.\d/g)).toEqual(before.match(/-?\d+\.\d/g))
  await shoot(app, page, 'draft-bad-first-en')
  await openAnswer(page, 'counter')
  await answerBox(page).getByLabel(say('draft.counter.choose')).selectOption({ label: 'Darius, Granitkopf (Top)' })
  const answers = answerBox(page).getByRole('table').first().locator('tbody tr')
  await expect(answers.last()).toContainText('Sylas')
  await expect(answers.last().locator('.held')).toHaveText('Bad at it')
  await expect(ask(page, 'counter').locator('.shortly')).not.toContainText('Sylas')
  await shoot(app, page, 'draft-bad-counter-en')
  await openAnswer(page, 'left')
  await expect(answerRow(page, /^Top/).locator('.held')).toHaveText('Bad at it')
  await shoot(app, page, 'draft-bad-left-en')
  for (const [width, height] of [[960, 700], [1366, 768], [1920, 1080]] as const) {
    await resize(app, width, height)
    await expect.poll(() => page.evaluate(() => innerWidth)).toBe(width)
    expect(await cutOff(page), String(width)).toEqual([])
  }

  // Picked all the same, it is one like any other.
  await enterDraft(page, ['Sylas'])
  await expect(place(page, 'us', 'TOP')).toContainText('Sylas')
  await openAnswer(page, 'left')
  await expect(page.locator('main .held')).toHaveCount(0)
  await page.getByRole('button', { name: say('match.undo'), exact: true }).click()
  await expect(page.locator('main .held')).toHaveText('Bad at it')

  // With nothing else left the row says why nobody is named. In German, with the longest labels.
  await openSolo(page, 'Champion pool')
  const status = (name: string) => page.getByLabel(`Status of ${name}`, { exact: true })
  await status('Aatrox').selectOption({ label: 'Bad at it' })
  await expect(status('Aatrox')).toHaveValue('bad')
  await status('Leona').selectOption({ label: 'Parked' })
  await expect(status('Leona')).toHaveCount(0)
  await showGerman(app, page)
  await page.locator('[role=group] button', { hasText: /^Team$/ }).first().click()
  await page.locator('nav button', { hasText: TEXTS.de['nav.matches']! }).click()
  await page.locator('.history .end button').first().click()
  await expect(page.locator('main [data-role=TOP]').filter({ hasText: TEXTS.de['advice.missing.held']! })).toBeVisible()
  for (const question of ['counter', 'first', 'left'] as const) {
    if ((await ask(page, question).getAttribute('aria-expanded')) === 'false') await ask(page, question).click()
    await expect(ask(page, question)).toHaveAttribute('aria-expanded', 'true')
    if (question === 'counter') await page.locator('main .asking select').selectOption({ label: 'Darius, Granitkopf (Top)' })
    if (question === 'first') await page.getByRole('main').getByRole('button', { name: /^Alle \d+ zeigen/ }).click()
    await expect(page.locator('main .held').first()).toBeVisible()
    for (const [width, height] of [[960, 700], [1366, 768], [1920, 1080]] as const) {
      await resize(app, width, height)
      await expect.poll(() => page.evaluate(() => innerWidth)).toBe(width)
      expect(await cutOff(page), `${question} ${width}`).toEqual([])
    }
    await shoot(app, page, `draft-bad-${question}-de`)
  }
  await stop()
})
