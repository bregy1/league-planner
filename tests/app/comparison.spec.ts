// The Face-off of the team (SCR-facts) and the page of a player (SCR-player).
import { expect, test, type Locator, type Page } from '@playwright/test'
import { openStore } from '../../src/data/store'
import { ALL_CHAMPIONS } from '../fakeRiot'
import { connect, dataFile, launch, newFolder, startFakeRiot } from './helpers'
import { seedPublic, type PublicPairs } from './seed'
import { cutOff, deleteTeam, enterEnemy, openAnalysis, openPart, openTeamPage, resize, say, seedTeams, shoot, showGerman, teamLoaded, teamRow, TEXTS, withSeed, type SeedTeam, closesTab, leaveTab } from './teamSeed'

const [AATROX, AHRI, DARIUS, WUKONG, JARVAN, LEBLANC, NUNU, JINX, LEE, LEONA] = [266, 103, 122, 62, 59, 7, 20, 222, 64, 89] as const
const [SYNDRA, LUX, SYLAS, VIKTOR, YASUO, ZED, THRESH] = [134, 99, 517, 112, 157, 238, 412] as const

/** Worked out by hand below, so its numbers have to stay as they are. */
const ENEMY: SeedTeam = {
  kind: 'enemy',
  name: 'Alpenfalken',
  players: [
    {
      name: 'Granitkopf',
      role: 'TOP',
      rank: { tier: 'GOLD', rank: 'II', leaguePoints: 45 },
      games: [{ champion: DARIUS, games: 20, wins: 14 }, { champion: AATROX, games: 12, wins: 6 }, { champion: YASUO, games: 8, wins: 2 }],
    },
    { name: 'Lawine', role: 'JUNGLE', games: [{ champion: WUKONG, games: 12, wins: 11 }, { champion: JARVAN, games: 11, wins: 5 }, { champion: LEE, games: 7, wins: 3 }] },
    {
      name: 'Quarz',
      role: 'MIDDLE',
      games: [[VIKTOR, 42, 25], [ZED, 7, 3], [YASUO, 6, 3], [LEBLANC, 5, 2], [AHRI, 4, 2], [SYLAS, 3, 1], [LUX, 2, 1]].map(([champion, games, wins]) => ({ champion: champion!, games: games!, wins: wins! })),
    },
    { name: 'Nebelhorn', role: 'UTILITY', games: [{ champion: THRESH, games: 9, wins: 5 }, { champion: ZED, games: 5, wins: 3, role: 'MIDDLE', daysAgo: 40 }] },
    { name: 'Murmel', role: 'JUNGLE', substitute: true, games: [{ champion: NUNU, games: 20, wins: 14 }, { champion: AHRI, games: 10, wins: 4 }] },
  ],
}
const OWN: SeedTeam = {
  kind: 'own',
  name: 'own',
  players: [
    { name: 'Steinbock', role: 'TOP', rank: { tier: 'PLATINUM', rank: 'IV', leaguePoints: 3 }, games: [{ champion: LEONA, games: 20, wins: 12 }, { champion: SYLAS, games: 10, wins: 3 }] },
    { name: 'Zimtstern', role: 'JUNGLE', games: [{ champion: LUX, games: 30, wins: 18 }, { champion: AHRI, games: 5, wins: 5 }] },
    { name: 'Kiesel', role: 'TOP', substitute: true, games: [{ champion: SYNDRA, games: 30, wins: 18 }] },
  ],
}
/** The match after that one. One player is known, and nothing stands out. */
const LATER: SeedTeam = {
  kind: 'enemy',
  name: 'Bergwoelfe',
  inDays: 12,
  players: [{ name: 'Fossil', role: 'TOP', games: [AATROX, DARIUS, YASUO].map((champion) => ({ champion, games: 10, wins: 5 })) }],
}

/**
 * Both sources say the same with 9,000 games, so a matchup is 0.9 times these points (ADR-0005). Every champion wins half of
 * its games in general, so the general strength is 0.
 */
const even = Object.fromEntries([DARIUS, AATROX, YASUO, WUKONG, JARVAN, LEE, NUNU, AHRI, VIKTOR, ZED, JINX, LEBLANC, LUX, LEONA].map((id) => [id, [0, 0]])) as Record<number, [number, number]>
const PUBLIC: PublicPairs = [
  [LEONA, 'TOP', { ...even, [DARIUS]: [-5, -5], [AATROX]: [5, 5] }],
  [SYLAS, 'TOP', { ...even, [DARIUS]: [-5, -5] }],
  [SYNDRA, 'TOP', even],
  [LUX, 'JUNGLE', { ...even, [WUKONG]: [-3, -3] }],
  [AHRI, 'JUNGLE', even],
]
const seedMatch = (teams: SeedTeam[], pairs = PUBLIC) =>
  withSeed(async (folder, riot) => {
    await seedTeams(folder, riot, teams)
    await seedPublic(folder, pairs)
  })

/** The players of both teams, or of the only one. */
const board = (page: Page) => page.getByRole('region', { name: new RegExp(`^(${say('comparison.board')}|${say('comparison.board.alone')})$`) })
const lane = (page: Page, role: string) => board(page).getByRole('region', { name: role, exact: true })
const list = (page: Page, player: string, side: 'Their' | 'Our' = 'Their') => page.getByRole('list', { name: `${side} champions: ${player}` })
/** A champion on the overview; its name leads what is read out. */
const champion = (page: Page, player: string, name: string, side: 'Their' | 'Our' = 'Their') => list(page, player, side).getByRole('button', { name: new RegExp(`^${name}, `) })
/** Whether a champion of theirs is seen without scrolling in the list of the player. */
const seen = (page: Page, player: string, name: string) =>
  expect.poll(() =>
    champion(page, player, name).evaluate((each) => {
      const [row, box] = [each.getBoundingClientRect(), each.closest('ul')!.getBoundingClientRect()]
      return row.top >= box.top - 1 && row.bottom <= box.bottom + 1
    }),
  )
/** The head of a player on the overview. */
const head = (page: Page, player: string) => board(page).getByRole('button', { name: new RegExp(`^${player} `) })
/** All five roles, or one role with both players side by side. */
const role = (page: Page, name: string) => page.getByRole('group', { name: say('over.roles') }).getByRole('button', { name, exact: true })
const mark = (page: Page, name: 'all' | 'oneTrick' | 'many' | 'mastery' | 'both') => page.getByRole('group', { name: say('over.marks') }).getByRole('button', { name: say(`over.marks.${name}`) })
/** The part "Facts": the boxes with the questions, and what is said without one. */
const notes = (page: Page) => page.getByRole('main')
const note = (page: Page, text: string) => notes(page).getByRole('listitem').filter({ hasText: text })
/** The sentence of a fact as the page shows it. */
const fact = (key: string, values: Record<string, string | number>) => say(key, values).replaceAll(/<\/?b>/g, '')

const title = (page: Page, name: string) => page.getByRole('heading', { level: 1, name, exact: true })
/** The champion in the large picture of the page of a player. */
const chosen = (page: Page) => page.getByRole('main').getByRole('heading', { level: 2 }).first()
const table = (page: Page, player: string) => page.getByRole('table', { name: say('player.champions', { name: player }) })
const rows = (page: Page, player: string) => table(page, player).getByRole('row').filter({ has: page.getByRole('rowheader') })
const choose = (page: Page, player: string, name: string) => rows(page, player).getByRole('button', { name, exact: true }).click()
/** What stands beside that table. */
const part = (page: Page, name: string) => page.locator('section').filter({ has: page.getByRole('heading', { level: 3, name, exact: true }) })
const term = (page: Page, label: string) => part(page, say('comparison.takes')).locator(`dt:has-text("${label}") + dd`)
const answerRows = (page: Page, name: string) => part(page, name).getByRole('table').first().getByRole('row').filter({ has: page.getByRole('rowheader') })
const answers = (name: string) => say('comparison.answers', { name })
const back = (page: Page) => page.getByRole('button', { name: say('nav.back') })
const tabRow = (page: Page) => page.getByRole('navigation', { name: say('tabs.label') })

test('@spec SCOUT-012.S1 SCOUT-012.S2 SCOUT-012.S3 SCOUT-012.S4 SCOUT-012.S5 SCOUT-012.S6 SCOUT-012.S7 SCOUT-012.S9 SCOUT-012.S10 SCOUT-012.S11 SCOUT-012.S18 SCOUT-012.S19 ten players at a glance', async () => {
  const mastery: Record<string, Record<number, number>> = { Nebelhorn: { [ZED]: 250_000 }, Quarz: { [LUX]: 31_000 } }
  const withMastery = ENEMY.players.map((player) => ({ ...player, mastery: mastery[player.name] }))
  const { app, page, stop } = await seedMatch([LATER, { ...ENEMY, players: withMastery }, OWN])
  await openAnalysis(page, 'players', 'Alpenfalken')

  // With the day of the match and the way there.
  await expect(page.getByRole('main')).toContainText(/\w{3} \d+ \w{3}, in 7 days/)
  await expect(page.getByRole('button', { name: say('over.match') })).toBeVisible()

  // The champions by share, with games and win rate. The first is an OTP, and new champions are marked.
  await expect(list(page, 'Granitkopf').getByRole('button')).toHaveText([/^Darius\s*OTP\s*20 games · 70%/, /^Aatrox\s*12 games · 50%/, /^Yasuo\s*8 games · 25%/])
  await expect(champion(page, 'Granitkopf', 'Darius')).toHaveAccessibleName(/^Darius, one-trick, 20 games, 70% WR/)
  await expect(champion(page, 'Granitkopf', 'Darius')).toHaveAccessibleDescription(/50% of the games in this role\./)
  await expect(champion(page, 'Lawine', 'Wukong')).not.toContainText('OTP')
  // Before the last 14 days Nebelhorn played only Zed. Nothing is known from before about Granitkopf.
  await expect(champion(page, 'Nebelhorn', 'Thresh')).toContainText('new')
  await expect(champion(page, 'Granitkopf', 'Darius')).not.toContainText('new')
  await expect(champion(page, 'Granitkopf', 'Yasuo')).toHaveAccessibleDescription(/Few games: under 10\./)
  await expect(champion(page, 'Granitkopf', 'Aatrox')).not.toHaveAccessibleDescription(/Few games/)
  await expect(champion(page, 'Steinbock', 'Sylas', 'Our')).toHaveAccessibleDescription(/Both teams have played it, but one of them hardly\./)
  await expect(champion(page, 'Zimtstern', 'Lux', 'Our')).toHaveAccessibleDescription(/Both teams really play it: over 10 games or 30k mastery\./)
  await expect(champion(page, 'Steinbock', 'Leona', 'Our')).not.toHaveAccessibleDescription(/Both teams/)

  // Who plays, side by side and without a verdict.
  await expect(head(page, 'Granitkopf')).toHaveText(/Granitkopf\s*Gold II · 40 games$/)
  await expect(head(page, 'Steinbock')).toHaveText(/Steinbock\s*Platinum IV · 30 games$/)
  await expect(page.getByRole('main')).toContainText(say('over.winRate.legend'))
  await expect(lane(page, 'Support')).toContainText('also Mid: Zed')
  // The own team stands first, on top.
  await expect(lane(page, 'Top').getByRole('button', { name: /^(Steinbock|Granitkopf) / })).toHaveText([/^Steinbock/, /^Granitkopf/])
  for (const role of ['Mid', 'Support']) await expect(lane(page, role)).toContainText(say('comparison.nobody.text'))

  // The six most played are seen, and the seventh by scrolling in the list. The lists of the others are as high.
  await expect(list(page, 'Quarz').getByRole('button')).toHaveCount(7)
  await seen(page, 'Quarz', 'Sylas').toBe(true)
  await seen(page, 'Quarz', 'Lux').toBe(false)
  const high = await page.locator('main').evaluate((main) => main.scrollHeight)
  const height = (player: string) => list(page, player).evaluate((each) => each.clientHeight)
  expect(await height('Quarz')).toBe(await height('Granitkopf'))
  // With the keyboard: one stop for the list, the arrow keys inside, and the names stay.
  await champion(page, 'Quarz', 'Viktor').press('End')
  await expect(champion(page, 'Quarz', 'Lux')).toBeFocused()
  await seen(page, 'Quarz', 'Lux').toBe(true)
  await expect(head(page, 'Quarz')).toBeInViewport({ ratio: 1 })
  await expect(list(page, 'Quarz').locator('[tabindex="0"]')).toHaveCount(1)
  // Another order begins at its top.
  await page.getByRole('group', { name: say('only.order') }).getByRole('button', { name: say('only.order.mastery') }).click()
  await seen(page, 'Quarz', 'Viktor').toBe(true)
  await page.getByRole('group', { name: say('only.order') }).getByRole('button', { name: say('only.order.games') }).click()
  expect(await page.locator('main').evaluate((main) => main.scrollHeight)).toBe(high)

  // Many games are heavier than others.
  const weight = (player: string, name: string) => champion(page, player, name).getByText(/\d+ games/).last().evaluate((each) => getComputedStyle(each).fontWeight)
  expect(Number(await weight('Quarz', 'Viktor'))).toBeGreaterThan(Number(await weight('Granitkopf', 'Darius')))
  await shoot(app, page, 'overview')

  // Only what is looked for is there.
  const shown = () => board(page).getByRole('listitem').getByRole('button').evaluateAll((all) => all.map((each) => each.getAttribute('aria-label')!.split(',')[0]))
  const every = await shown()
  const place = async () => ((await head(page, 'Quarz').boundingBox())!.y - (await head(page, 'Granitkopf').boundingBox())!.y)
  const far = await place()
  await mark(page, 'many').click()
  await expect(mark(page, 'many')).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(shown).toEqual(['Viktor'])
  await expect(lane(page, 'Top')).toContainText(say('over.marks.nothing'))
  // The place of every player stays.
  expect(await place()).toBe(far)
  await mark(page, 'oneTrick').click()
  await expect.poll(shown).toEqual(['Leona', 'Darius', 'Lux', 'Viktor'])
  await mark(page, 'both').click()
  await expect.poll(shown).toEqual(['Sylas', 'Lux', 'Ahri', 'Lux', 'Ahri', 'Sylas'])
  // What one of them has hardly played stands below, paler and without the sign.
  await expect(list(page, 'Quarz').getByRole('button')).toHaveText([/⇄/, /^((?!⇄).)*$/, /^((?!⇄).)*$/])
  await expect(list(page, 'Quarz').locator('.pale')).toHaveCount(2)
  await shoot(app, page, 'overview-both')
  await mark(page, 'mastery').click()
  // Played in another role only: it is in no list without the filter.
  await expect.poll(shown).toEqual(['Zed'])
  await expect(champion(page, 'Nebelhorn', 'Zed')).toHaveText(/^Zed\s*5 games as Mid\s*◆ 250k$/)
  await champion(page, 'Nebelhorn', 'Zed').click()
  await expect(chosen(page)).toContainText('Zed')
  await expect(page.getByRole('main')).toContainText(say('only.elsewhere.meaning'))
  await closesTab(page).click()
  await mark(page, 'all').click()
  await expect.poll(shown).toEqual(every)

  // Another enemy team.
  await page.getByLabel(say('ana.second')).selectOption({ label: 'Bergwoelfe' })
  await expect(list(page, 'Fossil').getByRole('button')).toHaveCount(3)
  await expect(list(page, 'Granitkopf')).toHaveCount(0)
  await stop()
})

/** Seventeen champions, so more than fit: 40 games on the first one, and fewer on every one after it. */
const LONG = ALL_CHAMPIONS.map(({ key }, i) => ({ champion: Number(key), games: Math.max(1, 40 - 4 * i), wins: Math.max(1, 20 - 2 * i) }))

test('@spec SCOUT-012.S11 SCOUT-012.S15 SCOUT-012.S16 SCOUT-012.S17 NFR-ACC-001.S1 one role with both players side by side', async () => {
  test.setTimeout(60_000)
  const { app, page, stop } = await seedMatch([
    { ...ENEMY, players: [{ name: 'Granitkopf', role: 'TOP', games: LONG, mastery: { [LEONA]: 250_000 } }, ENEMY.players[1]!] },
    { ...OWN, players: [{ ...OWN.players[0]!, mastery: { [LEONA]: 300_000 } }, OWN.players[1]!] },
  ])
  await openAnalysis(page, 'players', 'Alpenfalken')
  const buttons = (player: string, side?: 'Our') => list(page, player, side).getByRole('button')

  // The heading opens the role, and the keyboard is not lost with it.
  await lane(page, 'Top').getByRole('heading', { name: 'Top' }).getByRole('button').press('Enter')
  await expect(role(page, 'Top')).toHaveAttribute('aria-pressed', 'true')
  await expect(role(page, 'Top')).toBeFocused()
  await expect(lane(page, 'Jungle')).toHaveCount(0)
  await expect(buttons('Granitkopf')).toHaveCount(ALL_CHAMPIONS.length)
  await role(page, say('over.roles.all')).click()
  await expect(buttons('Granitkopf')).toHaveCount(ALL_CHAMPIONS.length)
  // What is looked for stands alone, although it is the last one of the list.
  await seen(page, 'Granitkopf', 'Leona').toBe(false)
  await mark(page, 'mastery').click()
  await expect(buttons('Granitkopf')).toHaveText([/^Leona/])
  await mark(page, 'all').click()
  await seen(page, 'Granitkopf', 'Aatrox').toBe(true)
  await role(page, 'Top').click()

  // Games, win rate and mastery of every champion, and the share as a bar.
  await expect(buttons('Steinbock', 'Our')).toHaveText([/^Leona\s*OTP\s*⇄\s*20\s*60%\s*300k$/, /^Sylas\s*10\s*30%\s*–$/])
  await expect(champion(page, 'Steinbock', 'Leona', 'Our')).toHaveAccessibleName('Leona, one-trick, 20 games, 60% WR, mastery 300k')
  const box = async (each: Locator) => (await each.boundingBox())!
  const bar = async (player: string, name: string, side?: 'Our') => (await box(champion(page, player, name, side).locator('.ov-share > span'))).width
  // 20 of 30 games against 10, and 40 of 199 on the same scale.
  const leona = await bar('Steinbock', 'Leona', 'Our')
  expect(await bar('Steinbock', 'Sylas', 'Our')).toBeCloseTo(leona / 2, 0)
  const all = LONG.reduce((sum, { games }) => sum + games, 0)
  expect(await bar('Granitkopf', 'Aatrox')).toBeCloseTo((leona * (40 / all)) / (20 / 30), 0)

  // Beside each other, every line as low as the others, and the numbers below each other.
  const [left, right] = [await box(list(page, 'Steinbock', 'Our')), await box(list(page, 'Granitkopf'))]
  expect(left.y).toBe(right.y)
  expect(left.x + left.width).toBeLessThanOrEqual(right.x)
  const lines = await Promise.all((await buttons('Granitkopf').all()).slice(0, 8).map(box))
  expect(new Set(lines.map(({ height }) => height))).toEqual(new Set([28]))
  const bars = await Promise.all((await list(page, 'Granitkopf').locator('.ov-share').all()).slice(0, 8).map(box))
  expect(new Set(bars.map(({ x }) => x)).size).toBe(1)

  // The same champion on the other side stands out, for the pointer and for the keyboard, and is seen also in a long list.
  const twins = page.locator('.ov-use.twin')
  await champion(page, 'Steinbock', 'Sylas', 'Our').hover()
  await expect(twins).toHaveAccessibleName(/^Sylas, /)
  await expect(list(page, 'Granitkopf').locator('.twin')).toBeInViewport({ ratio: 1 })
  await shoot(app, page, 'overview-role')
  await page.getByRole('heading', { level: 1 }).hover()
  await expect(twins).toHaveCount(0)
  await champion(page, 'Granitkopf', 'Aatrox').press('End')
  await expect(champion(page, 'Granitkopf', 'Leona')).toBeFocused()
  await expect(twins).toHaveAccessibleName(/^Leona, /)
  await expect(list(page, 'Steinbock', 'Our').locator('.twin')).toHaveCount(1)
  // Nobody of us plays Aatrox.
  await page.keyboard.press('Home')
  await expect(champion(page, 'Granitkopf', 'Aatrox')).toBeFocused()
  await expect(twins).toHaveCount(0)

  // Both lists scroll inside, and the page does not: the names stay.
  const scrolls = (each: Locator) => each.evaluate((element) => element.scrollHeight - element.clientHeight)
  await resize(app, 1366, 640)
  await expect.poll(() => scrolls(list(page, 'Granitkopf'))).toBeGreaterThan(100)
  expect(await scrolls(page.locator('main'))).toBe(0)
  await buttons('Granitkopf').last().scrollIntoViewIfNeeded()
  await expect(buttons('Granitkopf').last()).toBeInViewport({ ratio: 1 })
  for (const name of ['Steinbock', 'Granitkopf']) await expect(head(page, name)).toBeInViewport({ ratio: 1 })

  // Back from the details to the same line, and the role stays chosen.
  await buttons('Granitkopf').last().click()
  await expect(chosen(page)).toContainText('Leona')
  await closesTab(page).click()
  await expect(role(page, 'Top')).toHaveAttribute('aria-pressed', 'true')
  await expect(champion(page, 'Granitkopf', 'Leona')).toBeFocused()
  await expect(champion(page, 'Granitkopf', 'Leona')).toBeInViewport()

  // In a small window as well, with one team alone, and with nobody in the role.
  await resize(app, 720, 600)
  expect(await cutOff(page)).toEqual([])
  await resize(app, 1366, 768)
  await page.getByRole('button', { name: say('ana.remove.label', { name: 'Alpenfalken' }) }).click()
  await expect(list(page, 'Granitkopf')).toHaveCount(0)
  await expect(buttons('Steinbock', 'Our')).toHaveCount(2)
  await role(page, 'Support').click()
  await expect(lane(page, 'Support')).toContainText(say('comparison.nobody.text'))
  await stop()
})

test('@spec SCOUT-014.S5 SCOUT-015.S1 SCOUT-016.S1 SCOUT-016.S2 SCOUT-016.S3 SCOUT-017.S1 SCOUT-023.S1 SCOUT-023.S2 SCOUT-023.S4 the page of a player shows the numbers worked out from the games', async () => {
  const { app, page, stop } = await seedMatch([ENEMY, OWN])
  await openAnalysis(page, 'players', 'Alpenfalken')
  await champion(page, 'Granitkopf', 'Darius').click()

  /*
   * Granitkopf: 40 games, 22 won (55%). Darius 20/14, Aatrox 12/6, Yasuo 8/2. Estimates (POOL-002): 56.1, 53.8, 52.3.
   * Steinbock answers (own estimate + matchup): vs Darius Leona 50.6 - 4.5 = 46.1, Sylas 47.9 - 4.5 = 43.4;
   * vs Aatrox Leona 50.6 + 4.5 = 55.1; vs Yasuo Leona 50.6.
   * Darius: share 50%. Better 56.1 - (12 x 53.8 + 8 x 52.3) / 20 = 2.9. Harder (12 x 55.1 + 8 x 50.6) / 20 - 46.1 = 7.2.
   * Value 0.5 x (2.9 + 7.2) = 5.0, range 5.0 -+ 8 x 0.5 = 1.0 to 9.0: shown +5, worth.
   */
  await expect(title(page, 'Granitkopf (Top)')).toBeFocused()
  await expect(chosen(page)).toContainText('Darius')
  await expect(page.getByRole('main')).toContainText('20 of 40 games · 70% WR')
  await expect(rows(page, 'Granitkopf')).toHaveText([/^Darius\s*OTP\s*20\s*50%\s*70%\s*\+\d[.,]\d\s*–\s*20\s*today$/, /^Aatrox\s*12\s*30%\s*50%/, /^Yasuo\s*8\s*20%\s*25%/])
  await expect(part(page, say('comparison.takes'))).toContainText(say('comparison.worth'))
  await expect(term(page, 'Share of their games')).toHaveText('50%')
  await expect(term(page, 'Better on it than on their other champions')).toHaveText(/^\+2[.,]9$/)
  await expect(term(page, 'Harder for Steinbock')).toHaveText(/^\+7[.,]2$/)
  await expect(term(page, 'Ban value: share')).toHaveText('+5')
  await expect(term(page, 'Likely between')).toHaveText('+1 and +9')
  await expect(answerRows(page, answers('Steinbock'))).toHaveText([/^Leona\s*20 games, best\s*50[.,]6\s*[-−]4[.,]5\s*46[.,]1$/, /^Sylas\s*10 games\s*47[.,]9\s*[-−]4[.,]5\s*43[.,]4$/])
  await expect(page.getByRole('main')).toContainText(/Granitkopf#EUW\s*Gold II/)
  await shoot(app, page, 'player')

  // Another champion of the same player, with too few games for a ban value.
  await choose(page, 'Granitkopf', 'Yasuo')
  await expect(chosen(page)).toContainText('Yasuo')
  await expect(part(page, say('comparison.takes'))).toContainText(say('comparison.tooFew'))
  // Every column sorts, in both directions, and the third click brings the first order back. spec: SET-013.S1
  const order = await rows(page, 'Granitkopf').allTextContents()
  const won = table(page, 'Granitkopf').getByRole('columnheader', { name: 'Won' })
  await won.getByRole('button').click()
  await expect(won).toHaveAttribute('aria-sort', 'descending')
  await won.getByRole('button').click()
  await expect(rows(page, 'Granitkopf').first()).toContainText('Yasuo')
  await won.getByRole('button').click()
  await expect(won).not.toHaveAttribute('aria-sort')
  await expect(rows(page, 'Granitkopf')).toHaveText(order)

  // Back to what was clicked, with everything as it was left.
  await closesTab(page).click()
  await expect(title(page, 'Face-off')).toBeVisible()
  await expect(champion(page, 'Granitkopf', 'Darius')).toBeFocused()

  // The name opens the most played champion. An answer with few games stands after the others, although its total is higher.
  await mark(page, 'both').click()
  await head(page, 'Lawine').press('Enter')
  await expect(title(page, 'Lawine (Jungle)')).toBeFocused()
  await expect(chosen(page)).toContainText('Wukong')
  /*
   * Lawine: 30 games, 19 won. Wukong 12/11 (40%), Jarvan IV 11/5 (37%), Lee Sin 7/3. Estimates 64.0, 61.4, 60.8.
   * Lux answers: 64.9 - 2.7 = 62.2 vs Wukong, 64.9 vs the others. Better 64.0 - (11 x 61.4 + 7 x 60.8) / 18 = 2.9,
   * harder 2.7. Value 0.4 x (2.9 + 2.7) = 2.2, range -1.0 to 5.4: shown +2, probably.
   */
  await expect(part(page, say('comparison.takes'))).toContainText(say('comparison.probably'))
  await expect(term(page, 'Ban value: share')).toHaveText('+2')
  await expect(answerRows(page, answers('Zimtstern'))).toHaveText([/^Lux\s*30 games, best.*62[.,]2$/, /^Ahri\s*5 games, few.*64[.,]1$/])
  await closesTab(page).click()
  await expect(head(page, 'Lawine')).toBeFocused()
  await expect(mark(page, 'both')).toHaveAttribute('aria-pressed', 'true')
  await expect(list(page, 'Quarz').getByRole('button')).toHaveCount(3)
  await mark(page, 'all').click()
  await expect(list(page, 'Quarz').getByRole('button')).toHaveCount(7)

  // Our own champion: good against the one opponent whose matchup is +2 or more.
  await champion(page, 'Steinbock', 'Leona', 'Our').click()
  await expect(title(page, 'Steinbock (Top)')).toBeVisible()
  await expect(page.getByRole('main')).toContainText('Good into 1 of 3 champions of Granitkopf')
  await expect(answerRows(page, say('comparison.versus', { name: 'Granitkopf' }))).toHaveText([
    /^Aatrox\s*\+4[.,]5\s*55[.,]1\s*\+ good$/,
    /^Yasuo\s*0[.,]0\s*50[.,]6\s*even$/,
    /^Darius\s*[-−]4[.,]5\s*46[.,]1\s*- hard$/,
  ])
  await expect(page.getByRole('main')).toContainText(/Steinbock#EUW\s*Platinum IV/)
  await shoot(app, page, 'player-own')
  await stop()
})

test('@spec SCOUT-023.S3 players stay open in tabs until they are closed by hand', async () => {
  const { app, page, stop } = await seedMatch([ENEMY, OWN])
  await openAnalysis(page, 'players', 'Alpenfalken')
  await expect(tabRow(page)).toHaveCount(0)

  // Behind the page, and nobody twice.
  await champion(page, 'Granitkopf', 'Darius').click({ modifiers: ['Control'] })
  await expect(title(page, 'Face-off')).toBeVisible()
  await head(page, 'Lawine').click({ button: 'middle' })
  await champion(page, 'Granitkopf', 'Aatrox').click({ modifiers: ['Control'] })
  const names = tabRow(page).getByRole('button', { name: /^(?!Close)/ })
  await expect(names).toHaveText(['Face-off', 'Granitkopf (Top)', 'Lawine (Jungle)'])
  await expect(names.first()).toHaveAttribute('aria-current', 'page')

  // A click shows it at once.
  await head(page, 'Steinbock').click()
  await choose(page, 'Steinbock', 'Sylas')
  await expect(names).toHaveText(['Face-off', 'Granitkopf (Top)', 'Lawine (Jungle)', 'Steinbock (Top)'])
  await expect(names.last()).toHaveAttribute('aria-current', 'page')
  await expect(chosen(page)).toContainText('Sylas')
  await shoot(app, page, 'player-tab')
  // The first tab is the page, and the tab keeps what was chosen in it.
  await leaveTab(page)
  await expect(title(page, 'Face-off')).toBeVisible()
  await names.last().click()
  await expect(chosen(page)).toContainText('Sylas')

  // They stay above every page of the area, and choosing a page shows this page.
  await openTeamPage(page, 'Teams')
  await expect(names).toHaveText(['Teams', 'Granitkopf (Top)', 'Lawine (Jungle)', 'Steinbock (Top)'])
  await names.nth(1).click()
  await expect(title(page, 'Granitkopf (Top)')).toBeVisible()
  await expect(chosen(page)).toContainText('Aatrox')
  await openTeamPage(page, 'Face-off')
  await expect(names).toHaveCount(4)

  // Closed by the X in the tab.
  await tabRow(page).getByRole('button', { name: say('tabs.close', { name: 'Lawine (Jungle)' }) }).click()
  await expect(names).toHaveText(['Face-off', 'Granitkopf (Top)', 'Steinbock (Top)'])
  await names.last().click()
  await closesTab(page).click()
  await expect(title(page, 'Face-off')).toBeVisible()
  await tabRow(page).getByRole('button', { name: say('tabs.close', { name: 'Granitkopf (Top)' }) }).click()
  await expect(tabRow(page)).toHaveCount(0)
  // The keyboard is not lost with the button that closed it.
  await expect(page.locator('body')).not.toBeFocused()
  await stop()
})

test('@spec SCOUT-023.S3 NFR-ACC-001.S1 a tab with the keyboard, and the ways out of it', async () => {
  // Without an own team the page of a player leads to the page Teams.
  const { page, stop } = await seedMatch([ENEMY])
  await openTeamPage(page, 'Face-off')
  await page.getByLabel(say('ana.first')).selectOption({ label: 'Alpenfalken' })
  await openPart(page, 'players')
  const names = tabRow(page).getByRole('button', { name: /^(?!Close)/ })
  const entry = page.locator('nav.side').getByRole('button', { name: 'Face-off', exact: true })

  await champion(page, 'Granitkopf', 'Aatrox').press('Enter')
  await expect(names).toHaveText(['Face-off', 'Granitkopf (Top)'])
  await names.first().press('Enter')
  await expect(title(page, 'Face-off')).toBeVisible()
  await expect(entry).toHaveAttribute('aria-current', 'page')

  // While the tab is open it is the place, and no entry of the sidebar.
  await names.last().press('Enter')
  await expect(chosen(page)).toContainText('Aatrox')
  await expect(entry).not.toHaveAttribute('aria-current')
  await names.first().press('Enter')
  await expect(title(page, 'Face-off')).toBeVisible()
  await expect(entry).toHaveAttribute('aria-current', 'page')

  // A button inside the tab opens its page, and the tab stays.
  await names.last().click()
  await page.getByRole('button', { name: say('comparison.toTeams') }).click()
  await expect(title(page, 'Teams')).toBeVisible()
  await expect(names).toHaveText(['Teams', 'Granitkopf (Top)'])
  await stop()
})

test('@spec SCOUT-020.S1 SCOUT-020.S2 SCOUT-014 DRAFT-008.S3 playing with a substitute, theirs and ours', async () => {
  const { app, page, stop } = await seedMatch([ENEMY, OWN])
  await openAnalysis(page, 'players', 'Alpenfalken')
  const play = (role: string, name: string) => lane(page, role).getByRole('button', { name: say('comparison.substitute.play', { name }) }).click()

  /*
   * Murmel: 30 games, 18 won. Nunu 20/14, Ahri 10/4. 67% on one champion with 30 games costs the other one 3 x 0.83 x 0.5 = 1.25:
   * Ahri 56.7, Nunu 60.6. Value 0.67 x (60.6 - 56.7) = 2.6: shown +3 (without the one-trick rule it would be +2).
   */
  await play('Jungle', 'Murmel')
  await expect(champion(page, 'Murmel', 'Nunu & Willump')).toHaveAccessibleName(/20 games, 70% WR/)
  await expect(list(page, 'Lawine')).toHaveCount(0)
  await expect(head(page, 'Murmel')).toContainText('substitute')
  // Murmel and Zimtstern both play Ahri.
  await expect(champion(page, 'Murmel', 'Ahri')).toHaveAccessibleDescription(/Both teams have played it/)
  await openPart(page, 'facts')
  await expect(note(page, 'If Lawine (Jungle) plays instead of Murmel (Jungle), expect')).toHaveCount(1)
  // Whoever does not play has a page all the same. spec: DRAFT-008.S3
  await note(page, 'If Lawine (Jungle) plays instead of Murmel (Jungle), expect').locator('.ov-open').click()
  await expect(title(page, 'Lawine (Jungle)')).toBeVisible()
  await expect(chosen(page)).toContainText('Wukong')
  await closesTab(page).click()
  await openPart(page, 'players')
  await expect(head(page, 'Murmel')).toBeVisible()
  await champion(page, 'Murmel', 'Nunu & Willump').click()
  await expect(part(page, say('comparison.takes'))).toContainText(say('comparison.probably'))
  await expect(term(page, 'Ban value: share')).toHaveText('+3')
  await expect(term(page, 'Likely between')).toHaveText(/^[-−]3 and \+8$/)
  await closesTab(page).click()

  // Our substitute: Syndra answers, with the same total against all, so Darius is only as much worth as they are better on it.
  await play('Top', 'Kiesel')
  await expect(list(page, 'Kiesel', 'Our')).toBeVisible()
  await shoot(app, page, 'overview-substitutes')
  await champion(page, 'Granitkopf', 'Darius').click()
  await expect(answerRows(page, answers('Kiesel'))).toHaveText([/^Syndra\s*30 games, best/])
  await expect(term(page, 'Harder for Kiesel')).toHaveText(/^0[.,]0$/)
  await expect(term(page, 'Ban value: share')).toHaveText('+1')
  await closesTab(page).click()

  // The first line-up again.
  await play('Top', 'Steinbock')
  await play('Jungle', 'Lawine')
  await expect(list(page, 'Lawine')).toBeVisible()
  await champion(page, 'Granitkopf', 'Darius').click()
  await expect(term(page, 'Ban value: share')).toHaveText('+5')
  await stop()
})

test('@spec SCOUT-006.S2 SCOUT-013.S1 SCOUT-013.S2 DRAFT-008.S2 DRAFT-008.S4 mastery first, then the games and the ban values', async () => {
  test.setTimeout(90_000)
  const riot = await startFakeRiot()
  const player = riot.player('Quarz')
  player.mastery = { [DARIUS]: 700_000, [AATROX]: 600_000, [YASUO]: 500_000, [ZED]: 400_000, [LUX]: 300_000, [AHRI]: 200_000, [LEE]: 100_000 }
  for (let i = 25; i > 0; i--) riot.play([player], { championId: DARIUS, role: 'TOP', win: i % 5 > 1, startedAt: Date.now() - i * 3_600_000 })
  const { app, page, stop } = await launch(newFolder(), riot.url)
  await connect(page)
  await openTeamPage(page, 'Teams')
  riot.slow = 1_500
  await enterEnemy(page, 'Bergwoelfe', ['Quarz#EUW'])
  await openTeamPage(page, 'Face-off')
  await page.getByLabel(say('ana.first')).selectOption({ label: 'Bergwoelfe' })
  await openPart(page, 'facts')

  // No game is there yet, so no role: the page names the player and says that more follows.
  await expect(notes(page)).toContainText(say('over.facts.wait'))
  await expect(page.getByRole('main')).toContainText('not placed yet: Quarz')
  // With the first games the player has a role, and the champions stand by mastery.
  await openPart(page, 'players')
  await expect(list(page, 'Quarz').getByRole('button')).toHaveText([/^Darius\s*◆ 700k$/, /^Aatrox/, /^Yasuo/, /^Zed/, /^Lux/, /^Ahri/], { timeout: 40_000 })
  await expect(champion(page, 'Quarz', 'Darius')).toHaveAccessibleName('Darius, mastery 700k')
  await expect(head(page, 'Quarz')).toContainText(say('comparison.games.follow'))
  await champion(page, 'Quarz', 'Aatrox').click()
  await expect(page.getByRole('main')).toContainText(say('player.follow'))
  await expect(part(page, say('comparison.takes'))).toContainText(say('player.ban.follows'))
  await expect(part(page, say('comparison.takes')).locator('dl')).toHaveCount(0)
  await shoot(app, page, 'player-mastery')

  // The games take the place of the points while the page is open.
  riot.slow = 0
  await expect(rows(page, 'Quarz').first()).toHaveText(/^Darius\s*OTP\s*25\s*100%/, { timeout: 30_000 })
  // The chosen champion stays, and now it is one without a ranked game. spec: SCOUT-012.S14
  await expect(chosen(page)).toContainText('Aatrox')
  await expect(page.getByRole('main')).toContainText(say('only.meaning'))
  await expect(part(page, say('comparison.takes')).locator('dl')).toHaveCount(0)
  await choose(page, 'Quarz', 'Darius')
  await expect(term(page, 'Share of their games')).toHaveText('100%')
  await closesTab(page).click()
  await expect(champion(page, 'Quarz', 'Darius')).toHaveAccessibleName(/^Darius, one-trick, 25 games, .*mastery 700k$/)
  // The role is the one the app has found.
  await openPart(page, 'facts')
  await expect(note(page, fact('facts.unknown', { name: 'Quarz (Top)', n: 25 }))).toHaveCount(1, { timeout: 30_000 })
  await openTeamPage(page, 'Teams')
  await teamLoaded(page, 'Bergwoelfe', 1)
  await stop()
  riot.close()
})

/** Two full teams, with something to say about most of them. */
const FULL: SeedTeam = {
  kind: 'enemy',
  name: 'Alpenfalken',
  players: [
    { name: 'Granitkopf', role: 'TOP', games: [{ champion: DARIUS, games: 20, wins: 14 }, { champion: AATROX, games: 12, wins: 6 }, { champion: YASUO, games: 8, wins: 2 }] },
    { name: 'Lawine', role: 'JUNGLE', games: [{ champion: WUKONG, games: 12, wins: 6 }, { champion: JARVAN, games: 11, wins: 5 }, { champion: LEE, games: 7, wins: 3 }] },
    { name: 'Quarz', role: 'MIDDLE', games: [{ champion: VIKTOR, games: 30, wins: 20 }, { champion: ZED, games: 6, wins: 2 }] },
    { name: 'Firn', role: 'BOTTOM', games: [{ champion: JINX, games: 16, wins: 9 }, { champion: LUX, games: 10, wins: 5 }] },
    { name: 'Nebelhorn', role: 'UTILITY', games: [{ champion: LEONA, games: 15, wins: 8 }, { champion: LEBLANC, games: 10, wins: 5 }] },
    { name: 'Murmel', role: 'JUNGLE', substitute: true, games: [{ champion: NUNU, games: 20, wins: 14 }, { champion: AHRI, games: 10, wins: 4 }] },
  ],
  together: [{ players: ['Firn', 'Nebelhorn'], champions: [JINX, LEONA], games: 10, wins: 7 }],
}
const FULL_OWN: SeedTeam = {
  kind: 'own',
  name: 'own',
  players: [
    { name: 'Steinbock', role: 'TOP', games: [{ champion: SYLAS, games: 20, wins: 12 }, { champion: LEONA, games: 10, wins: 3 }] },
    { name: 'Zimtstern', role: 'JUNGLE', games: [{ champion: LUX, games: 20, wins: 10 }, { champion: LUX, games: 10, wins: 8, against: { MIDDLE: VIKTOR } }] },
    { name: 'Halm', role: 'MIDDLE', games: [{ champion: AHRI, games: 20, wins: 12 }, { champion: SYNDRA, games: 15, wins: 8 }] },
    { name: 'Arve', role: 'BOTTOM', games: [{ champion: JINX, games: 20, wins: 12 }, { champion: AHRI, games: 12, wins: 6 }] },
    { name: 'Moos', role: 'UTILITY', games: [{ champion: LEBLANC, games: 20, wins: 11 }, { champion: NUNU, games: 12, wins: 6 }] },
  ],
  together: [{ players: ['Arve', 'Moos'], champions: [JINX, LEBLANC], games: 12, wins: 9 }],
}
/** Against Darius and against Lux we are so much better off that banning Darius and Jinx is worth it for sure (SCOUT-015). */
const FULL_PUBLIC: PublicPairs = [
  [SYLAS, 'TOP', { ...even, [DARIUS]: [-8, -8] }],
  [LEONA, 'TOP', { ...even, [DARIUS]: [-8, -8] }],
  [LUX, 'JUNGLE', even],
  [AHRI, 'MIDDLE', { ...even, [VIKTOR]: [3, 3] }],
  [SYNDRA, 'MIDDLE', even],
  [JINX, 'BOTTOM', { ...even, [LUX]: [6, 6] }],
  [AHRI, 'BOTTOM', even],
  [LEBLANC, 'UTILITY', even],
  [NUNU, 'UTILITY', even],
]

/** Two champions are banned in the first game of the next match. */
async function banInDraft(folder: string, champions: number[]) {
  const opened = openStore(dataFile(folder), 'drizzle')
  if (!opened.ok) throw new Error(opened.problem)
  const { fixtures } = opened.store
  const [match] = (await fixtures.list()).filter(({ team }) => team.name === 'Alpenfalken')
  await fixtures.saveGame(match!.id, { ...match!.games[0]!, log: champions.map((champion) => ({ kind: 'ban' as const, side: 'us' as const, champion })) }, Date.now())
  opened.store.close()
}

test('@spec SCOUT-047.S1 SCOUT-047.S2 DRAFT-008.S1 DRAFT-008.S2 DRAFT-008.S3 DRAFT-008.S5 DRAFT-008.S7 DRAFT-008.S8 DRAFT-008.S9 facts to read, each with a way to the player it is about', async () => {
  const { app, page, stop } = await withSeed(async (folder, riot) => {
    await seedTeams(folder, riot, [FULL, LATER, FULL_OWN])
    await seedPublic(folder, FULL_PUBLIC)
    await banInDraft(folder, [DARIUS, VIKTOR])
  })
  await openAnalysis(page, 'facts', 'Alpenfalken')
  const one = (name: string, champion: string, share: string) => fact('facts.one', { name, champion, share })
  const viktor = one('Quarz (Mid)', 'Viktor', '83%')
  const noAnswer = fact('facts.noAnswer', { name: 'Steinbock (Top)', champion: 'Darius', share: '50%', other: 'Granitkopf (Top)' })
  const practised = fact('facts.practised', { name: 'Arve (Bot)', other: 'Moos (Support)', champion: 'Jinx', second: 'LeBlanc', n: 9, m: 12 })
  const together = fact('facts.duo', { name: 'Firn (Bot)', other: 'Nebelhorn (Support)', n: 10 })

  // Of those with one champion, the ones worth a ban for sure come first. Viktor is only probably worth one, so he comes after them although his share is higher.
  const all = notes(page).getByRole('listitem')
  await expect(all.nth(0)).toContainText(one('Firn (Bot)', 'Jinx', '72%'))
  await expect(all.nth(1)).toContainText(one('Granitkopf (Top)', 'Darius', '50%'))
  await expect(all.nth(1)).toContainText(`Them · ${fact('facts.one.why.ban', { name: 'Granitkopf (Top)', champion: 'Darius' })}`)
  await expect(all.nth(2)).toContainText(viktor)
  // It claims no more than its numbers. Both champions are banned in the draft of this match, which changes nothing here.
  await expect(note(page, viktor)).toContainText(`Them · ${say('facts.one.why.maybeBan')}`)
  const depends = fact('facts.lose', { name: 'Zimtstern (Jungle)', champion: 'Lux', share: '100%' })
  // Under the question it helps with, and a question without a fact is left out.
  const questions = notes(page).getByRole('heading', { level: 2 })
  await expect(questions).toHaveText([say('ask.ban'), say('ask.watch'), say('ask.surprise')])
  const under = (question: string, text: string) => page.getByRole('region', { name: say(question) }).getByRole('listitem').filter({ hasText: text })
  for (const text of [viktor, noAnswer]) await expect(under('ask.ban', text)).toHaveCount(1)
  // Not more than five: what both teams play would be the sixth.
  await expect(under('ask.ban', '')).toHaveCount(5)
  await expect(note(page, 'Both teams play')).toHaveCount(0)
  for (const text of [depends, together]) await expect(under('ask.watch', text)).toHaveCount(1)
  await expect(under('ask.surprise', 'If Murmel (Jungle) plays instead of Lawine (Jungle), expect')).toHaveCount(1)
  await expect(note(page, 'If Murmel (Jungle) plays instead of Lawine (Jungle), expect')).toContainText('Nunu & Willump')

  // Whom it is about, in a word and in the colour of the team.
  const colour = (text: string) => note(page, text).locator('.ov-note').evaluate((each) => getComputedStyle(each).borderInlineStartColor)
  await expect(note(page, depends)).toContainText('Us · ')
  await expect(note(page, noAnswer)).toContainText('Both · ')
  expect(new Set([await colour(viktor), await colour(depends), await colour(noAnswer)]).size).toBe(3)
  expect(await colour(together)).toBe(await colour(viktor))
  await shoot(app, page, 'overview-facts')

  // To the player with this champion, and back to the fact.
  await note(page, viktor).locator('.ov-open').click()
  await expect(title(page, 'Quarz (Mid)')).toBeVisible()
  await expect(chosen(page)).toContainText('Viktor')
  await expect(part(page, say('draft.help'))).toContainText(/Lux\s*Zimtstern, Jungle\s*8 of 10 won/)
  await closesTab(page).click()
  await expect(note(page, viktor).locator('.ov-open')).toBeFocused()
  await note(page, depends).locator('.ov-open').click()
  await expect(title(page, 'Zimtstern (Jungle)')).toBeVisible()
  await expect(chosen(page)).toContainText('Lux')
  await closesTab(page).click()

  // A name in the sentence has the symbol of its lane, and leads to that player. spec: SCOUT-047.S1, SCOUT-047.S2
  const named = note(page, noAnswer).locator('button.inText.them')
  await expect(named).toHaveText('Granitkopf')
  await expect(named.getByRole('img')).toHaveAccessibleName(say('role.TOP'))
  await named.click()
  await expect(title(page, 'Granitkopf (Top)')).toBeVisible()
  await closesTab(page).click()
  await expect(named).toBeFocused()

  // Another player in the role changes what there is to say, and so does another enemy team.
  await openPart(page, 'players')
  await lane(page, 'Jungle').getByRole('button', { name: say('comparison.substitute.play', { name: 'Murmel' }) }).click()
  await openPart(page, 'facts')
  await expect(note(page, 'If Lawine (Jungle) plays instead of Murmel (Jungle), expect')).toHaveCount(1)
  await expect(note(page, viktor)).toHaveCount(1)
  await page.getByLabel(say('ana.second')).selectOption({ label: 'Bergwoelfe' })
  await expect(note(page, 'Quarz')).toHaveCount(0)

  // The own team alone has questions of its own. spec: DRAFT-008.S9
  await page.getByRole('button', { name: say('ana.remove.label', { name: 'Bergwoelfe' }) }).click()
  await expect(questions).toHaveText([say('ask.count'), say('ask.practise')])
  await expect(under('ask.count', practised)).toHaveCount(1)
  await expect(under('ask.practise', depends)).toHaveCount(1)
  await stop()
})

test('@spec DRAFT-008.S4 SCOUT-025.S5 without games of theirs, without an own team, and without any team', async () => {
  const quiet: SeedTeam = { ...LATER, name: 'Silberdisteln', inDays: 2, players: [{ name: 'Steinpilz', role: 'TOP', games: [] }] }
  const { app, page, stop } = await seedMatch([quiet, LATER])
  await openTeamPage(page, 'Face-off')
  const main = page.getByRole('main')
  // Nothing is chosen by itself, because there is no own team.
  await expect(main).toContainText(say('comparison.noOwn.title'))
  const first = page.getByLabel(say('ana.first'))
  await expect(first.locator('option:checked')).toHaveText(say('ana.choose'))
  await expect(page.getByRole('group', { name: say('ana.parts') })).toHaveCount(0)

  // No game of theirs is known.
  await first.selectOption({ label: 'Silberdisteln' })
  await openPart(page, 'facts')
  await expect(main).toContainText(say('ana.facts.unknown', { name: 'Silberdisteln' }))
  await expect(main).not.toContainText(say('over.facts.wait'))

  // Games, but nothing that stands out.
  await first.selectOption({ label: 'Bergwoelfe' })
  await expect(main).toContainText(say('ana.facts.none'))
  await expect(main.getByRole('listitem')).toHaveCount(0)
  await openPart(page, 'players')
  await head(page, 'Fossil').click()
  await expect(main).toContainText(say('comparison.answers.noOwn'))
  await shoot(app, page, 'overview-no-own')
  await closesTab(page).click()
  await main.getByRole('button', { name: say('comparison.toTeams') }).first().click()
  await expect(title(page, 'Teams')).toBeVisible()

  for (const name of ['Silberdisteln', 'Bergwoelfe']) {
    await deleteTeam(page, name)
  }
  await openTeamPage(page, 'Face-off')
  await expect(main).toContainText(say('comparison.noOwn.title'))
  await expect(first).toHaveCount(0)
  await stop()
})

test('@spec DRAFT-008.S4 SCOUT-023.S3 nothing stands out, and a player who is gone', async () => {
  const usual: SeedTeam = { ...OWN, players: [{ name: 'Steinbock', role: 'TOP', games: [LEONA, SYLAS, SYNDRA].map((champion) => ({ champion, games: 10, wins: 5 })) }] }
  const { page, stop } = await seedMatch([LATER, usual])
  await openAnalysis(page, 'facts', 'Bergwoelfe')
  await expect(notes(page)).toContainText(say('over.facts.none'))
  await expect(notes(page).getByRole('listitem')).toHaveCount(0)
  await openPart(page, 'players')
  await head(page, 'Fossil').click()
  await openTeamPage(page, 'Teams')
  await deleteTeam(page, 'Bergwoelfe')
  // The tab stays, says what happened, and can be closed.
  await tabRow(page).getByRole('button', { name: 'Fossil (Top)', exact: true }).click()
  await expect(page.getByRole('main')).toContainText(say('player.gone'))
  await page.getByRole('main').locator('.panel').getByRole('button', { name: say('player.close') }).click()
  await expect(tabRow(page)).toHaveCount(0)
  await expect(title(page, 'Teams')).toBeVisible()
  await stop()
})

test('@spec NFR-INTL-001 SCOUT-012 SCOUT-021 SCOUT-023 DRAFT-008 in German no text is missing and nothing is cut off at 960 x 600', async () => {
  test.setTimeout(90_000)
  const { app, page, stop } = await seedMatch([FULL, LATER, FULL_OWN], FULL_PUBLIC)
  const de = TEXTS.de
  await showGerman(page)
  await resize(app, 960, 600)
  await page.getByRole('button', { name: de['nav.team']!, exact: true }).click()

  async function check(name: string) {
    await page.waitForTimeout(200)
    const shown = await page.evaluate(() => {
      const names = [...document.querySelectorAll('[aria-label], [placeholder], [title]')].flatMap((each) =>
        ['aria-label', 'placeholder', 'title'].map((attribute) => each.getAttribute(attribute) ?? ''),
      )
      return [document.body.textContent, ...names].join('\n')
    })
    expect(shown.match(/\b(nav|teams|comparison|over|player|tabs|facts|draft|role|rank|source|stat|sync|time|day|ana|plan|alone|lanes|brings|can|pairs|ask|only|advice)\.[a-zA-Z]+[.a-zA-Z]*|\{\{.*?\}\}/g), `${name}: keys instead of text`).toBeNull()
    await shoot(app, page, `german-${name}`)
    await resize(app, 960, 600)
    // Soft, so that the pages after this one are checked as well.
    expect.soft(await cutOff(page), `${name}: cut off`).toEqual([])
  }

  const nav = page.getByRole('navigation').first()
  await nav.getByRole('button', { name: de['nav.teams']!, exact: true }).click()
  await expect(title(page, de['nav.teams']!)).toBeVisible()
  await expect(page.getByRole('region', { name: de['teams.own']! })).toContainText('Steinbock')
  await check('teams')
  await teamRow(page, FULL.name).click()
  await check('teams-enemy')
  await page.getByRole('button', { name: de['teams.add']! }).click()
  await page.getByRole('region', { name: de['teams.new']! }).getByRole('button', { name: de['teams.form.save']! }).click()
  await check('form')

  await nav.getByRole('button', { name: de['nav.facts']!, exact: true }).click()
  const parts = page.getByRole('group', { name: de['ana.parts']! }).getByRole('button')
  await expect(parts).toHaveCount(6)
  await check('alone')
  await page.locator('#an-second').selectOption({ label: 'Alpenfalken' })
  await expect(page.getByLabel(de['ana.second']!)).toBeVisible()
  for (const [i, name] of ['players', 'plan', 'pool', 'facts'].entries()) {
    await parts.nth(i).click()
    await check(`overview-${name}`)
  }
  await parts.first().click()
  await page.getByRole('button', { name: de['over.marks.both']! }).click()
  await check('overview-both')
  await page.getByRole('button', { name: /^Granitkopf / }).first().click()
  await expect(title(page, `Granitkopf (${de['role.TOP']})`)).toBeVisible()
  await check('player')
  await nav.getByRole('button', { name: de['nav.facts']!, exact: true }).click()
  await page.getByRole('button', { name: /^Halm / }).first().click()
  await check('player-own')
  await stop()
})
