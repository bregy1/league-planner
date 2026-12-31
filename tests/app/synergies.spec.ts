// What goes together (SCR-synergies).
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { ROLES, type Role } from '../../src/core/match'
import { openStore } from '../../src/data/store'
import { connect, dataFile, launch, newFolder, startFakeRiot, type Running } from './helpers'
import { seedPublic } from './seed'
import { cutOff, openTeamPage, resize, say, seedTeams, shoot, showGerman, TEXTS, withSeed, type SeedTeam } from './teamSeed'

const [AATROX, WUKONG, LEESIN, AHRI, LUX, JINX, THRESH, LEONA, ZED, YASUO, LEBLANC, DARIUS] = [266, 62, 64, 103, 99, 222, 412, 89, 238, 157, 7, 122]

const TEAM: SeedTeam = {
  kind: 'own',
  name: '',
  players: [
    { name: 'Alpha', role: 'TOP', games: [{ champion: AATROX, games: 24, wins: 13 }] },
    { name: 'Bravo', role: 'JUNGLE', games: [{ champion: LEESIN, games: 20, wins: 11 }, { champion: WUKONG, games: 12, wins: 5 }] },
    { name: 'Charlie', role: 'MIDDLE', games: [{ champion: AHRI, games: 30, wins: 18 }] },
    { name: 'Delta', role: 'BOTTOM', games: [{ champion: JINX, games: 26, wins: 14 }, { champion: LUX, games: 11, wins: 6 }] },
    { name: 'Echo', role: 'UTILITY', games: [{ champion: THRESH, games: 22, wins: 12 }, { champion: LEONA, games: 14, wins: 8 }] },
  ],
  together: [
    { players: ['Delta', 'Echo'], champions: [JINX, THRESH], games: 40, wins: 33 },
    { players: ['Bravo', 'Charlie'], champions: [LEESIN, AHRI], games: 16, wins: 8 },
    { players: ['Alpha', 'Bravo'], champions: [AATROX, LEESIN], games: 6, wins: 4 },
    // Three of us in one game.
    { players: ['Alpha', 'Charlie', 'Echo'], champions: [AATROX, AHRI, LEONA], games: 3, wins: 2 },
  ],
}
/** Ours, and what was answered for them: the partner, its role, the win rate and the games. */
const OURS: [champion: number, role: Role, partners: [number, Role, number, number][]][] = [
  [AATROX, 'TOP', [[LEESIN, 'JUNGLE', 51, 3_000], [WUKONG, 'JUNGLE', 51, 3_000]]],
  [LEESIN, 'JUNGLE', [[AHRI, 'MIDDLE', 53, 5_000]]],
  [WUKONG, 'JUNGLE', []],
  [AHRI, 'MIDDLE', []],
  [
    JINX,
    'BOTTOM',
    [
      [THRESH, 'UTILITY', 54, 9_000],
      [LEONA, 'UTILITY', 53, 6_000],
      [LUX, 'UTILITY', 49, 4_000],
      [ZED, 'UTILITY', 46, 2_500],
      [DARIUS, 'UTILITY', 45, 900],
    ],
  ],
  [LUX, 'BOTTOM', [[THRESH, 'UTILITY', 50, 700], [LEONA, 'UTILITY', 55, 60]]],
  [
    THRESH,
    'UTILITY',
    [
      [YASUO, 'BOTTOM', 47, 3_000],
      [LEBLANC, 'BOTTOM', 52, 1_200],
      [AHRI, 'BOTTOM', 51, 300],
      [AATROX, 'BOTTOM', 58, 40],
      [ZED, 'BOTTOM', 50, 2_000],
    ],
  ],
  [LEONA, 'UTILITY', [[YASUO, 'BOTTOM', 48, 2_000]]],
]

/** As if everything had been loaded, so that the running app has nothing to ask. The app must be closed. */
async function seedPairs(folder: string) {
  await seedPublic(
    folder,
    OURS.map(([champion, role]) => [champion, role, champion === THRESH ? { [LEONA]: [1, 1] } : { [ZED]: [2, 2] }] as [number, Role, Record<number, [number, number]>]),
    { across: { [JINX]: [[LEBLANC, 'UTILITY', 2]], [THRESH]: [[JINX, 'BOTTOM', -1]] } },
  )
  const opened = openStore(dataFile(folder), 'drizzle')
  if (!opened.ok) throw new Error(opened.problem)
  const now = Date.now()
  for (const [championId, role, partners] of OURS) {
    for (const partnerRole of ROLES.filter((each) => each !== role)) {
      const stats = partners
        .filter(([, theirs]) => theirs === partnerRole)
        .map(([partnerId, , rate, games]) => ({ championId, role, partnerId, partnerRole, games, wins: Math.round((games * rate) / 100), patch: '16.24' }))
      await opened.store.saveSynergy({ championId, role, partnerRole, askedAt: now, loadedAt: now, patch: '16.24', newerSince: null }, stats, now)
    }
  }
  opened.store.close()
}

const seeded = () =>
  withSeed(async (folder, riot) => {
    await seedTeams(folder, riot, [TEAM])
    await seedPairs(folder)
  })

/** Nothing is cut off, in the small window and in the usual one. */
async function fits(app: ElectronApplication, page: Page) {
  for (const [width, height] of [[960, 600], [1366, 768]] as const) {
    await resize(app, width, height)
    await page.waitForTimeout(200)
    expect(await cutOff(page), `at ${width}`).toEqual([])
  }
}
const part = (page: Page, id: 'pairs' | 'answers' | 'rules' | 'players') => page.getByRole('group', { name: say('syn.parts') }).getByRole('button', { name: say(`syn.part.${id}`), exact: true })
const choose = (page: Page, group: string, button: string) => page.getByRole('group', { name: group }).getByRole('button', { name: button, exact: true }).click()
const region = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
const rows = (page: Page) => page.getByRole('main').locator('table.synTable tbody tr')
const bestPairs = (page: Page) => region(page, say('syn.pairs.best', { lane: 'Bot + Support' }))

test('@spec SYN-001.S1 SYN-001.S2 SYN-002.S1 SYN-002.S3 SYN-002.S4 SYN-002.S6 SYN-002.S7 SYN-002.S8 the pairs, with the steps of the chosen one', async () => {
  const { app, page, stop } = await seeded()
  await resize(app, 1366, 768)
  await openTeamPage(page, 'Synergies')
  const sidebar = await page.getByRole('navigation', { name: say('nav.label') }).getByRole('button').allTextContents()
  expect(sidebar.indexOf('Synergies')).toBe(sidebar.indexOf('Face-off') + 1)
  await expect(rows(page)).toHaveCount(10)
  const first = bestPairs(page).locator('tbody tr').first()
  await expect(first).toContainText('Jinx + Thresh')
  await expect(first).toContainText('solid')
  await expect(first).toContainText("9'000")
  await expect(first.getByRole('list', { name: say('labels.of', { champion: 'Thresh' }) })).toContainText(say('label.fight'))
  await expect(page.locator('.pairsGrid .chosen h2')).toHaveText('Jinx + Thresh')
  await expect(page.locator('.chosen')).toContainText('Delta, Jinx')
  await expect(page.getByText(say('syn.patch', { patch: '16.24' }))).toBeVisible()
  // spec: SYN-002.S7, SYN-002.S8
  await expect(page.getByText(say('syn.listed'))).toBeVisible()
  await expect(page.locator('.synergies p.luck')).toContainText('Across all 13 pairs of these roles')
  await expect(bestPairs(page).locator('thead')).toContainText(say('syn.column.together.meaning'))
  await shoot(app, page, 'en-pairs')
  await fits(app, page)

  await page.getByRole('button', { name: say('syn.more'), exact: true }).click()
  await expect(rows(page)).toHaveCount(13)
  await choose(page, say('syn.order'), say('syn.order.worst'))
  await expect(page.locator('table.synTable tbody tr').first()).toContainText('Jinx + Zed')
  await choose(page, say('syn.order'), say('syn.order.best'))
  await page.getByLabel(say('syn.with'), { exact: true }).selectOption({ label: 'With Leona' })
  await expect(rows(page)).toHaveCount(3)
  await page.getByLabel(say('syn.with'), { exact: true }).selectOption({ label: say('syn.with.any') })
  await choose(page, say('syn.whose'), say('syn.whose.ours'))
  await expect(rows(page)).toHaveCount(4)

  await choose(page, say('syn.whose'), say('syn.whose.all'))
  // spec: SYN-002.S5 — two pairs that lie no further apart than luck would put them.
  await choose(page, say('syn.lanes'), 'Top + Jungle')
  await expect(page.locator('.synergies p.luck')).toHaveText(say('syn.luck.none', { count: 2 }))
  await choose(page, say('syn.lanes'), 'Bot + Support')
  await choose(page, say('syn.whose'), say('syn.whose.ours'))

  // Left and opened again, it is as before.
  await openTeamPage(page, 'Face-off')
  await openTeamPage(page, 'Synergies')
  await expect(page.getByRole('group', { name: say('syn.whose') }).getByRole('button', { name: say('syn.whose.ours'), exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(rows(page)).toHaveCount(4)
  await choose(page, say('syn.lanes'), 'Top + Bot')
  await expect(page.getByText(say('syn.empty.ours'))).toBeVisible()
  await stop()
})

test('@spec SYN-004.S1 SYN-004.S2 SYN-004.S7 SYN-005.S1 SYN-005.S2 SYN-005.S4 SYN-007.S3 SYN-007.S4 answers, rules and checks', async () => {
  const { app, page, stop } = await seeded()
  await resize(app, 1366, 768)
  await openTeamPage(page, 'Synergies')
  await part(page, 'answers').click()
  await page.getByLabel(say('syn.theirs.role', { role: 'Support' }), { exact: true }).selectOption({ label: 'LeBlanc' })
  await page.getByLabel(say('syn.theirs.role', { role: 'Bot' }), { exact: true }).selectOption({ label: 'Lux' })
  await expect(rows(page).first()).toContainText(say('syn.into.missing'))
  await expect(rows(page)).not.toHaveCount(0)
  // spec: SYN-004.S7
  await expect(page.getByText(say('syn.strength'))).toBeVisible()
  await expect(page.locator('.synergies').getByRole('button', { name: 'OP.GG', exact: true })).toBeVisible()
  await shoot(app, page, 'en-answers')
  await fits(app, page)

  await part(page, 'rules').click()
  const rules = region(page, say('syn.rules')).locator('ul.rules > li')
  await expect(rules).toHaveCount(2)
  await expect(rules.first()).toContainText(say('syn.rule.from.guides'))
  await expect(rules.first()).toContainText(say('syn.rule.said.engage-answers-range'))
  await page.getByLabel(say('syn.rule.they.0'), { exact: true }).selectOption({ label: say('label.late') })
  await page.getByLabel(say('syn.rule.we.0'), { exact: true }).selectOption({ label: say('label.fight') })
  await page.getByLabel(say('syn.rule.we.1'), { exact: true }).selectOption({ label: say('label.front') })
  await page.getByRole('button', { name: say('syn.rule.add'), exact: true }).click()
  await expect(rules).toHaveCount(3)
  await expect(rules.last()).toContainText(say('syn.rule.from.own'))
  await rules.first().getByRole('button', { name: new RegExp(`^${say('syn.rule.remove')}:`) }).click()
  await expect(rules).toHaveCount(2)
  await region(page, say('syn.checks')).getByRole('checkbox', { name: say('syn.check.front') }).uncheck()
  await expect(page.getByText(say('syn.checks.points'))).toBeVisible()
  await shoot(app, page, 'en-rules')
  await fits(app, page)
  await page.getByRole('button', { name: say('syn.rule.restore'), exact: true }).click()
  await expect(rules).toHaveCount(3)
  await openTeamPage(page, 'Teams')
  await openTeamPage(page, 'Synergies')
  await expect(region(page, say('syn.checks')).getByRole('checkbox', { name: say('syn.check.front') })).not.toBeChecked()
  await stop()
})

test('@spec SYN-008.S1 SYN-008.S2 SYN-008.S4 SYN-008.S5 SYN-008.S6 SYN-008.S7 our players together, and everything in German', async () => {
  test.setTimeout(90_000)
  const { app, page, stop } = await seeded()
  await resize(app, 1366, 768)
  await openTeamPage(page, 'Synergies')
  await part(page, 'players').click()
  await page.getByRole('button', { name: say('syn.matrix.pair', { a: 'Delta', b: 'Echo', n: 40 }).replace('{{count}}', '40') }).first().click()
  const duo = region(page, say('syn.duo', { a: 'Delta', b: 'Echo' }))
  await expect(duo).toContainText(say('syn.duo.stands'))
  await expect(duo).toContainText('40 games')
  await expect(page.getByText(say('syn.players.noAdvice'))).toBeVisible()
  // spec: SYN-008.S7 — everything is loaded, so nothing says otherwise.
  await expect(region(page, say('syn.matrix'))).toContainText('this season')
  await expect(page.getByText(say('syn.players.loading'))).toHaveCount(0)
  // spec: SYN-008.S4 — a field with 6 games has no colour, one with 40 has.
  const field = (a: string, b: string, n: number) => page.getByRole('button', { name: say('syn.matrix.pair', { a, b, n }).replace('{{count}}', String(n)), exact: true }).first()
  await expect(field('Delta', 'Echo', 40).locator('.rate')).toHaveCount(1)
  await expect(field('Alpha', 'Bravo', 6).locator('.rate')).toHaveCount(0)
  // spec: SYN-008.S5
  await expect(region(page, say('syn.groups'))).toContainText('Alpha, Charlie, Echo')
  await shoot(app, page, 'en-players')
  await fits(app, page)
  await choose(page, say('syn.queue'), say('syn.queue.flex'))
  await expect(duo).toContainText(TEXTS.en['syn.duo.none']!)

  await showGerman(app, page)
  // The app begins anew with the German texts.
  await page.getByRole('group', { name: TEXTS.de['nav.area'] }).getByRole('button', { name: TEXTS.de['nav.team'], exact: true }).click()
  await page.getByRole('navigation', { name: TEXTS.de['nav.label'] }).getByRole('button', { name: TEXTS.de['nav.synergies'], exact: true }).click()
  await page.getByRole('group', { name: TEXTS.de['syn.parts'] }).getByRole('button', { name: TEXTS.de['syn.part.players'], exact: true }).click()
  await choose(page, TEXTS.de['syn.queue']!, TEXTS.de['syn.queue.all']!)
  for (const id of ['players', 'pairs', 'answers', 'rules'] as const) {
    await page.getByRole('group', { name: TEXTS.de['syn.parts'] }).getByRole('button', { name: TEXTS.de[`syn.part.${id}`]!, exact: true }).click()
    await expect(page.locator('.synergies > *').first()).toBeVisible()
    await shoot(app, page, `de-${id}`)
    await fits(app, page)
  }
  await stop()
})

test('@spec SYN-001.S3 without an own team the pairs, answers and rules are there, and the players say what is missing', async () => {
  const riot = await startFakeRiot()
  const running: Running = await launch(newFolder(), riot.url)
  const { app, page } = running
  await connect(page)
  await resize(app, 1366, 768)
  await openTeamPage(page, 'Synergies')
  await expect(page.getByText(say('syn.empty.nobody'))).toBeVisible()
  await part(page, 'rules').click()
  await expect(region(page, say('syn.rules')).locator('ul.rules > li')).toHaveCount(2)
  await part(page, 'players').click()
  await expect(page.getByText(say('syn.players.noTeam'))).toBeVisible()
  await page.getByRole('button', { name: say('syn.players.toTeams'), exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Teams' })).toBeVisible()
  await running.stop()
  riot.close()
})
