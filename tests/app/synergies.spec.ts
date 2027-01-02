// What goes together (SCR-synergies).
import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import { ROLES, type Role } from '../../src/core/match'
import { openStore } from '../../src/data/store'
import { addAccount, connect, dataFile, launch, newFolder, startFakeRiot, type Running } from './helpers'
import { seed, seedPublic, type FakeRated } from './seed'
import { atTop, cutOff, openSolo, openTeamPage, resize, say, scrollDown, seedTeams, shoot, showGerman, TEXTS, withSeed, type SeedTeam } from './teamSeed'

const [AATROX, WUKONG, LEESIN, AHRI, LUX, JINX, THRESH, LEONA, ZED, YASUO, LEBLANC, DARIUS, NUNU, JARVAN, SYLAS, VIKTOR, SYNDRA] = [266, 62, 64, 103, 99, 222, 412, 89, 238, 157, 7, 122, 20, 59, 517, 112, 134]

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

/** What OP.GG rates in this patch and in the one before. */
const RATED: Partial<Record<Role, FakeRated[]>> = {
  TOP: [[AATROX, 1, 4, 9, 21], [DARIUS, 2, 1, 8, 30], [YASUO, 2, 3, 4, 12]],
  JUNGLE: [WUKONG, LEESIN, ZED, DARIUS, AATROX, YASUO, NUNU, JARVAN, SYLAS, VIKTOR, LUX, AHRI, JINX, THRESH, LEONA, LEBLANC, SYNDRA].map((id, i): FakeRated => [id, i < 3 ? 1 : 2, i % 4 === 0 ? i + 1 : 18 - i, 14 - Math.floor(i / 2), i % 5]),
  MIDDLE: [[AHRI, 0, 1, 11, 4], [VIKTOR, 1, 9, 7, 2], [SYLAS, 2, null, 6, 17], [LEBLANC, 2, 3, 0, 0], [SYNDRA, 2, 12, 5, 1], [YASUO, 2, 5, 9, 14]],
  BOTTOM: [[JINX, 1, 6, 21, 3], [LUX, 2, 2, 2, 1], [YASUO, 2, 1, 1, 14]],
  UTILITY: [[THRESH, 1, 2, 13, 9], [LEONA, 1, 1, 9, 6], [LUX, 2, 8, 8, 5], [NUNU, 2, 4, 0, 0], [DARIUS, 2, 11, 0, 1]],
}
const RATED_BEFORE: typeof RATED = { ...RATED, BOTTOM: [[YASUO, 1, 3, 2, 18], [LUX, 2, 5, 2, 1], [ZED, 2, 4, 1, 0]] }

/** As if everything had been loaded, so that the running app has nothing to ask. The app must be closed. */
async function seedPairs(folder: string, before = false) {
  if (before) await seedPublic(folder, [], { patch: '16.23', rated: RATED_BEFORE, ago: 20 * 24 * 3_600_000 })
  await seedPublic(
    folder,
    OURS.map(([champion, role]) => [champion, role, champion === THRESH ? { [LEONA]: [1, 1] } : { [ZED]: [2, 2] }] as [number, Role, Record<number, [number, number]>]),
    { across: { [JINX]: [[LEBLANC, 'UTILITY', 2]], [THRESH]: [[JINX, 'BOTTOM', -1]] }, rated: RATED },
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
  const old = { patch: '16.23', role: 'BOTTOM', partnerRole: 'UTILITY' } as const
  if (before) await opened.store.savePatchPairs([{ ...old, championId: YASUO, partnerId: LEONA, games: 5_000, wins: 2_750, together: 2.4 }, { ...old, championId: JINX, partnerId: THRESH, games: 7_000, wins: 3_640, together: 1.1 }], now)
  opened.store.close()
}

const seeded = (before = false) =>
  withSeed(async (folder, riot) => {
    await seedTeams(folder, riot, [TEAM])
    await seedPairs(folder, before)
  })

/** Nothing is cut off, in the small window and in the usual one. */
async function fits(app: ElectronApplication, page: Page) {
  for (const [width, height] of [[960, 600], [1366, 768]] as const) {
    await resize(app, width, height)
    await page.waitForTimeout(200)
    expect(await cutOff(page), `at ${width}`).toEqual([])
  }
}
const part = (page: Page, id: 'strong' | 'pairs' | 'answers' | 'rules' | 'players') => page.getByRole('group', { name: say('syn.parts') }).getByRole('button', { name: say(`syn.part.${id}`), exact: true })
const choose = (page: Page, group: string, button: string) => page.getByRole('group', { name: group }).getByRole('button', { name: button, exact: true }).click()
const region = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
const rows = (page: Page) => page.getByRole('main').locator('table.synTable tbody tr')
const bestPairs = (page: Page) => region(page, say('syn.pairs.best', { lane: 'Bot + Support' }))

test('@spec SYN-001.S1 SYN-001.S2 SYN-002.S1 SYN-002.S3 SYN-002.S4 SYN-002.S6 SYN-002.S7 SYN-002.S8 SYN-002.S9 the pairs, with the steps of the chosen one', async () => {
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
  // spec: SYN-002.S9 — before the filters, and filled.
  await expect(page.locator('.synFilters').getByRole('button').first()).toHaveText(say('syn.whose.all'))
  const ground = (name: string) => page.locator('.synFilters').getByRole('button', { name, exact: true }).evaluate((each) => getComputedStyle(each).backgroundColor)
  expect(await ground(say('syn.whose.ours'))).not.toBe(await ground('Bot + Support'))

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

/** A picture in one size, when somebody wants to look. */
async function picture(app: ElectronApplication, page: Page, name: string, sizes: [number, number][]) {
  if (!process.env.LTP_SHOTS) return
  for (const [width, height] of sizes) {
    await resize(app, width, height)
    await page.waitForTimeout(200)
    await page.screenshot({ path: `${process.env.LTP_SHOTS}/${name}-${width}x${height}.png` })
  }
}
const strongIn = (page: Page, role: string) => region(page, say('syn.strong.role', { role }))

test('@spec SYN-012.S1 SYN-012.S2 SYN-012.S3 SYN-012.S4 SYN-012.S5 SYN-012.S6 SYN-012.S8 SYN-013.S1 SCOUT-052.S2 SET-033.S3 what is strong in this patch', async () => {
  const { app, page, riot, stop } = await seeded()
  await resize(app, 1366, 768)
  await openTeamPage(page, 'Synergies')
  // It is the first part, and the page opens as before.
  await expect(page.getByRole('group', { name: say('syn.parts') }).getByRole('button').first()).toHaveText(say('syn.part.strong'))
  await expect(part(page, 'pairs')).toHaveAttribute('aria-pressed', 'true')
  expect(riot.sources.pairRequests).toEqual([])
  await part(page, 'strong').click()

  const bot = strongIn(page, 'Bot')
  await expect(bot.locator('tbody tr')).toHaveText([/^S\s*Jinx/, /^A\s*Lux/, /^A\s*Yasuo/, /^C\s*\w/, /^C\s*\w/])
  // 0 is above the 1 of OP.GG.
  await expect(strongIn(page, 'Mid').locator('tbody tr').first()).toHaveText(/^S\+\s*Ahri/)
  const jinx = bot.getByRole('row', { name: /Jinx/ })
  await expect(jinx).toContainText('▲5')
  await expect(jinx).toContainText(say('syn.strong.better', { count: 5, n: 5 }))
  await expect(jinx).toContainText('Delta')
  await expect(jinx.getByRole('cell')).toHaveText(['50.0', '21', '3'])
  await expect(bot.getByRole('row', { name: /Yasuo/ })).toContainText('▼2')
  await expect(bot.getByRole('row', { name: /Lux/ })).not.toContainText(/[▲▼]/)
  await expect(strongIn(page, 'Mid').getByRole('row', { name: /LeBlanc/ }).getByRole('cell')).toHaveText(['50.0', '<1', '<1'])
  // Not listed in the patch before.
  await expect(strongIn(page, 'Mid').getByRole('row', { name: /Sylas/ })).not.toContainText(/[▲▼]/)
  await expect(page.locator('.synergies .numbers').first().getByRole('button', { name: 'OP.GG', exact: true })).toBeVisible()
  await expect(page.locator('.synergies .numbers').first()).toContainText('patch 16.24, from ranked games')
  await expect(page.getByLabel(say('syn.strong.patch'), { exact: true })).toHaveCount(0)

  const best = region(page, say('syn.strong.pairs', { lane: 'Bot + Support' }))
  await expect(best.locator('tbody tr')).toHaveCount(10)
  await expect(best.locator('tbody tr').first()).toContainText('Jinx + Thresh')
  await expect(best.locator('tbody tr').first()).toContainText('Delta + Echo')
  await expect(best.locator('tbody tr').first()).toContainText("9'000")
  // spec: SYN-012.S6 — two of the most played are stored, the others come while the part is open.
  await expect(best.getByRole('status')).toContainText(/^\d+ of 15 loaded/)
  await expect.poll(() => riot.sources.pairRequests.length).toBeGreaterThan(1)
  expect(new Set(riot.sources.pairRequests.map(({ role, partnerRole }) => `${role} ${partnerRole}`))).toEqual(new Set(['BOTTOM UTILITY']))
  await picture(app, page, 'en-strong', [[960, 700], [1366, 1100], [1920, 1080]])
  await fits(app, page)
  await resize(app, 1366, 768)
  // spec: SYN-012.S4 — ours stand out as whole rows, in the lists and among the pairs.
  const played = page.locator('tr.played')
  await expect(bot.locator('tr.played')).toHaveText([/Jinx/, /Lux/])
  await expect(best.locator('tr.played').first()).toContainText('Jinx + Thresh')
  const ground = (row: Locator) => row.evaluate((each) => getComputedStyle(each.lastElementChild!).backgroundColor)
  expect(await ground(bot.getByRole('row', { name: /Jinx/ }))).not.toBe(await ground(bot.getByRole('row', { name: /Yasuo/ })))
  await scrollDown(page)
  await atTop(page, '.an-bar', '.synFilters')

  // Only what our team plays. Nothing has to stand out then.
  await page.getByRole('checkbox', { name: say('syn.strong.ours') }).check()
  await expect(bot.locator('tbody tr')).toHaveText([/^S\s*Jinx/, /^A\s*Lux/])
  await expect(best.locator('tbody tr')).toHaveCount(4)
  await expect(played).toHaveCount(0)
  await picture(app, page, 'en-strong-ours', [[1366, 768]])

  // The other parts do not follow, and nothing is asked once the part is left.
  await part(page, 'pairs').click()
  await expect(rows(page)).toHaveCount(10)
  // spec: SET-033.S3 — the headings of a table stay below its filters.
  await page.locator('.page').evaluate((frame) => frame.scrollTo({ top: 260 }))
  await atTop(page, '.an-bar', '.synFilters', '.synTable thead th')
  const asked = riot.sources.pairRequests.length
  await page.waitForTimeout(3_500)
  expect(riot.sources.pairRequests.length).toBeLessThanOrEqual(asked + 1)
  await part(page, 'strong').click()
  await expect(page.getByRole('checkbox', { name: say('syn.strong.ours') })).toBeChecked()

  // spec: SYN-012.S5 — with the keyboard. The page for counters wants an account.
  const own = riot.player('Rowan')
  for (let i = 0; i < 4; i++) riot.play([own], { startedAt: Date.now() - (i + 1) * 3_600_000, championId: LUX, role: 'BOTTOM' })
  await page.getByRole('group', { name: say('nav.area') }).getByRole('button', { name: say('nav.solo'), exact: true }).click()
  await addAccount(page, 'Rowan#EUW')
  await openTeamPage(page, 'Synergies')
  const open = bot.getByRole('button', { name: /Jinx/ })
  await open.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: say('nav.counter') })).toBeVisible()
  await expect(page.getByRole('button', { name: say('counter.tab.general'), exact: true })).toHaveAttribute('aria-pressed', 'true', { timeout: 20_000 })
  await expect(page.getByRole('main')).toContainText('Jinx')
  await picture(app, page, 'en-strong-counters', [[1366, 768]])
  // spec: SET-034.S3
  await page.getByRole('button', { name: say('nav.back') }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Synergies' })).toBeVisible()
  await expect(open).toBeFocused()
  await stop()
})

test('@spec POOL-012.S6 what I am bad at is no pair of ours, and says so where it is listed who plays it', async () => {
  test.setTimeout(120_000)
  const own: SeedTeam = { ...TEAM, players: TEAM.players.map((player) => (player.name === 'Delta' ? { ...player, me: true, games: [] } : player)), together: [] }
  const { app, page, stop } = await withSeed(async (folder, riot) => {
    await seedTeams(folder, riot, [own])
    await seedPairs(folder)
    // The games of the player of the app are those of the own account.
    const me = riot.player('Delta')
    const ids = [...Array.from({ length: 26 }, () => JINX), ...Array.from({ length: 11 }, () => LUX)].map((championId, n) =>
      riot.play([me], { championId, role: 'BOTTOM', win: n % 2 === 0, against: { BOTTOM: YASUO }, startedAt: Date.now() - (n + 1) * 3_600_000 }),
    )
    await seed(folder, riot, [me], ids)
  })
  const ours = () => choose(page, say('syn.whose'), say('syn.whose.ours'))
  const rows = page.locator('.pairsGrid .synTable tbody tr')
  const jinx = page.getByRole('region', { name: say('syn.strong.role', { role: 'Bot' }) }).getByRole('row', { name: /Jinx/ })
  await openTeamPage(page, 'Synergies')
  await part(page, 'strong').click()
  await expect(jinx.locator('.ours')).toContainText('Delta')
  await part(page, 'pairs').click()
  await choose(page, say('syn.lanes'), 'Bot + Support')
  await ours()
  await expect(rows.first()).toContainText('Jinx + Thresh')

  await openSolo(page, 'Champion pool')
  await page.getByLabel('Status of Jinx', { exact: true }).selectOption({ label: 'Bad at it' })
  await expect(page.getByLabel('Status of Jinx', { exact: true })).toHaveValue('bad')
  await openTeamPage(page, 'Synergies')
  await expect(rows.first()).toContainText('Lux')
  await expect(rows.filter({ hasText: 'Jinx' })).toHaveCount(0)
  await shoot(app, page, 'synergies-bad-ours-en')
  // Among all pairs it stays, and who plays it is told with the label.
  await choose(page, say('syn.whose'), say('syn.whose.all'))
  await page.getByRole('button', { name: 'Jinx + Thresh', exact: true }).click()
  const who = page.locator('.chosen li').filter({ hasText: 'Delta, Jinx' })
  await expect(who.locator('.held')).toHaveText('Bad at it')
  await expect(who).toContainText('26 games')
  await shoot(app, page, 'synergies-bad-who-en')
  await fits(app, page)
  await part(page, 'answers').click()
  await ours()
  const answers = page.getByRole('region', { name: say('syn.against') }).locator('tbody tr')
  await expect(answers.filter({ hasText: 'Lux + ' }).first()).toBeVisible()
  await expect(answers.locator('th', { hasText: 'Jinx' })).toHaveCount(0)
  await part(page, 'strong').click()
  await expect(jinx).toBeVisible()
  await expect(jinx.locator('.ours')).toHaveCount(0)
  await shoot(app, page, 'synergies-bad-strong-en')

  const de = TEXTS.de
  await showGerman(page)
  await page.getByRole('button', { name: de['nav.team']!, exact: true }).click()
  await page.getByRole('navigation').first().getByRole('button', { name: de['nav.synergies']!, exact: true }).click()
  await page.getByRole('group', { name: de['syn.parts']! }).getByRole('button', { name: de['syn.part.pairs']!, exact: true }).click()
  await page.getByRole('group', { name: de['syn.lanes']! }).getByRole('button', { name: /^Bot \+/ }).click()
  await page.getByRole('button', { name: 'Jinx + Thresh', exact: true }).click()
  await expect(page.locator('.chosen .held')).toHaveText('Liegt mir nicht')
  await shoot(app, page, 'synergies-bad-who-de')
  await fits(app, page)
  await stop()
})

test('@spec POOL-012.S7 where all of ours have a champion I am bad at the sentence says so, in both languages', async () => {
  test.setTimeout(120_000)
  const own: SeedTeam = { ...TEAM, players: TEAM.players.map((player) => (player.name === 'Delta' ? { ...player, me: true, games: [] } : player)), together: [] }
  const { app, page, stop } = await withSeed(async (folder, riot) => {
    await seedTeams(folder, riot, [own])
    await seedPairs(folder)
    const me = riot.player('Delta')
    await seed(folder, riot, [me], Array.from({ length: 26 }, (_, n) => riot.play([me], { championId: JINX, role: 'BOTTOM', win: n % 2 === 0, against: { BOTTOM: YASUO }, startedAt: Date.now() - (n + 1) * 3_600_000 })))
  })
  await openSolo(page, 'Champion pool')
  await page.getByLabel('Status of Jinx', { exact: true }).selectOption({ label: 'Bad at it' })
  await expect(page.getByLabel('Status of Jinx', { exact: true })).toHaveValue('bad')
  await openTeamPage(page, 'Synergies')

  /** Every sentence in place of a list, with the texts of a language. */
  async function look(language: 'en' | 'de') {
    const text = (key: string) => TEXTS[language][key]!
    const open = (id: 'strong' | 'pairs' | 'answers') => page.getByRole('group', { name: text('syn.parts') }).getByRole('button', { name: text(`syn.part.${id}`), exact: true }).click()
    const notes = page.locator('main .note')
    await open('pairs')
    await page.getByRole('group', { name: text('syn.lanes') }).getByRole('button', { name: /^Bot \+/ }).click()
    await page.getByRole('group', { name: text('syn.whose') }).getByRole('button', { name: text('syn.whose.ours'), exact: true }).click()
    await expect(notes).toHaveText(text('syn.empty.onlyBad'))
    await shoot(app, page, `synergies-onlybad-pairs-${language}`)
    await fits(app, page)
    await open('answers')
    // Their first pair is Jinx and Thresh themselves, and then ours are taken.
    await page.getByLabel(text('syn.theirs.role').replace('{{role}}', 'Bot'), { exact: true }).selectOption({ label: 'Yasuo' })
    await expect(notes).toHaveText(text('syn.empty.onlyBad'))
    await shoot(app, page, `synergies-onlybad-answers-${language}`)
    await fits(app, page)
    await open('strong')
    await page.getByRole('checkbox', { name: text('syn.strong.ours') }).check()
    const bot = page.getByRole('region', { name: text('syn.strong.role').replace('{{role}}', 'Bot'), exact: true })
    await expect(bot.locator('.note')).toHaveText(text('syn.strong.role.onlyBad'))
    await expect(page.locator('.strongPairs .note')).toHaveText(text('syn.empty.onlyBad'))
    await shoot(app, page, `synergies-onlybad-strong-${language}`)
    await fits(app, page)
  }
  await look('en')
  const de = TEXTS.de
  await showGerman(page)
  await page.getByRole('button', { name: de['nav.team']!, exact: true }).click()
  await page.getByRole('navigation').first().getByRole('button', { name: de['nav.synergies']!, exact: true }).click()
  await look('de')
  await stop()
})

test('@spec SYN-012.S7 SYN-013.S2 SYN-013.S3 an earlier patch can be chosen, and everything in German', async () => {
  const { app, page, stop } = await seeded(true)
  await resize(app, 1366, 1100)
  await openTeamPage(page, 'Synergies')
  await part(page, 'strong').click()
  const patch = page.getByLabel(say('syn.strong.patch'), { exact: true })
  await expect(patch.locator('option')).toHaveText(['Patch 16.24', 'Patch 16.23'])
  await expect(strongIn(page, 'Bot').locator('tbody tr').first()).toContainText('Jinx')
  await patch.selectOption({ label: 'Patch 16.23' })
  await expect(page.getByText(say('syn.strong.earlier', { patch: '16.23' }))).toBeVisible()
  await expect(strongIn(page, 'Bot').locator('tbody tr').first()).toContainText('Yasuo')
  const best = region(page, say('syn.strong.pairs', { lane: 'Bot + Support' }))
  await expect(best.locator('tbody tr')).toHaveText([/Yasuo \+ Leona/, /Jinx \+ Thresh/])
  await expect(best.getByRole('status')).toHaveCount(0)
  await picture(app, page, 'en-strong-earlier', [[1366, 900]])
  await fits(app, page)
  await choose(page, say('syn.lanes'), 'Top + Jungle')
  await expect(page.locator('.strongPairs')).toContainText(say('syn.strong.pairs.notKept'))
  await choose(page, say('syn.lanes'), 'Bot + Support')
  // Nothing else follows the choice.
  await part(page, 'pairs').click()
  await expect(bestPairs(page).locator('tbody tr').first()).toContainText('Jinx + Thresh')
  await expect(page.getByText(say('syn.patch', { patch: '16.24' }))).toBeVisible()

  await showGerman(page)
  await page.getByRole('group', { name: TEXTS.de['nav.area'] }).getByRole('button', { name: TEXTS.de['nav.team'], exact: true }).click()
  await page.getByRole('navigation', { name: TEXTS.de['nav.label'] }).getByRole('button', { name: TEXTS.de['nav.synergies'], exact: true }).click()
  await page.getByRole('group', { name: TEXTS.de['syn.parts'] }).getByRole('button', { name: TEXTS.de['syn.part.strong'], exact: true }).click()
  await expect(page.locator('.strongRoles')).toBeVisible()
  await picture(app, page, 'de-strong', [[960, 1300], [1366, 1100]])
  await fits(app, page)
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
  // One running text, not its pieces spread over the page.
  await expect(page.locator('.synergies > .foot')).toHaveCSS('display', 'block')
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

  await showGerman(page)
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
