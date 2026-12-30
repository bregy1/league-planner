// The team analysis before the draft (SCR-facts): one team or two, the plan, the lanes and the champions of every player.
import { expect, test, type Page } from '@playwright/test'
import { ALL_CHAMPIONS } from '../fakeRiot'
import { seedPublic, type PublicPairs } from './seed'
import { deleteTeam, openAnalysis, openPart, openTeamPage, say, seedKits, seedTeams, teamRow, withSeed, type SeedTeam } from './teamSeed'

const [AATROX, AHRI, DARIUS, WUKONG, JARVAN, LEBLANC, NUNU, JINX, LEE, LEONA] = [266, 103, 122, 62, 59, 7, 20, 222, 64, 89] as const
const [SYNDRA, LUX, SYLAS, VIKTOR, YASUO, ZED, THRESH] = [134, 99, 517, 112, 157, 238, 412] as const

const g = (champion: number, games: number, wins: number) => ({ champion, games, wins })
const THEIRS: SeedTeam = {
  kind: 'enemy',
  name: 'Alpenfalken',
  players: [
    { name: 'Granitkopf', role: 'TOP', games: [g(DARIUS, 20, 14), g(AATROX, 12, 6), g(YASUO, 8, 2)], mastery: { [WUKONG]: 150_000, [LEE]: 60_000, [ZED]: 70_000, [NUNU]: 49_000, [DARIUS]: 90_000 } },
    { name: 'Lawine', role: 'JUNGLE', games: [g(WUKONG, 12, 6), g(JARVAN, 11, 5), g(LEE, 7, 3)] },
    { name: 'Quarz', role: 'MIDDLE', games: [g(VIKTOR, 30, 20), g(ZED, 6, 2)] },
    { name: 'Firn', role: 'BOTTOM', games: [g(JINX, 26, 16), g(LUX, 10, 5)] },
    { name: 'Nebelhorn', role: 'UTILITY', games: [g(LEONA, 15, 8), g(LEBLANC, 10, 5)] },
  ],
}
const OURS: SeedTeam = {
  kind: 'own',
  name: 'own',
  players: [
    { name: 'Steinbock', role: 'TOP', games: [g(SYLAS, 20, 12), g(AATROX, 14, 8), g(LEONA, 10, 3)] },
    { name: 'Zimtstern', role: 'JUNGLE', games: [g(LUX, 20, 10), g(WUKONG, 14, 8)] },
    { name: 'Halm', role: 'MIDDLE', games: [g(AHRI, 20, 12), g(SYNDRA, 15, 8)] },
    { name: 'Arve', role: 'BOTTOM', games: [g(JINX, 20, 12), g(AHRI, 12, 6)] },
    { name: 'Moos', role: 'UTILITY', games: [g(LEBLANC, 20, 11), g(NUNU, 12, 6), g(LEONA, 9, 5)] },
  ],
  together: [{ players: ['Arve', 'Moos'], champions: [JINX, LEBLANC], games: 12, wins: 9 }],
}
const LATER: SeedTeam = { kind: 'enemy', name: 'Bergwoelfe', inDays: 12, players: [{ name: 'Fossil', role: 'TOP', games: [g(YASUO, 12, 6)] }] }

const even = Object.fromEntries([DARIUS, AATROX, YASUO, WUKONG, JARVAN, LEE, NUNU, AHRI, VIKTOR, ZED, JINX, LEBLANC, LUX, LEONA, SYLAS, SYNDRA].map((id) => [id, [0, 0]])) as Record<number, [number, number]>
const PUBLIC: PublicPairs = [
  [SYLAS, 'TOP', { ...even, [DARIUS]: [-5, -5], [AATROX]: [4, 4] }],
  [LEONA, 'TOP', even],
  [AATROX, 'TOP', { ...even, [DARIUS]: [6, 6] }],
  [LUX, 'JUNGLE', even],
  [WUKONG, 'JUNGLE', { ...even, [LEE]: [4, 4] }],
  [AHRI, 'MIDDLE', { ...even, [VIKTOR]: [7, 7] }],
  [SYNDRA, 'MIDDLE', even],
  [JINX, 'BOTTOM', { ...even, [LUX]: [2, 2] }],
  [AHRI, 'BOTTOM', even],
  [LEBLANC, 'UTILITY', { ...even, [LEONA]: [-6, -6] }],
  [NUNU, 'UTILITY', even],
  [LEONA, 'UTILITY', even],
]
const start = (teams = [LATER, THEIRS, OURS]) =>
  withSeed(async (folder, riot) => {
    await seedTeams(folder, riot, teams)
    await seedKits(folder)
    await seedPublic(folder, PUBLIC)
  })

const main = (page: Page) => page.getByRole('main')
const first = (page: Page) => page.getByLabel(say('ana.first'))
const second = (page: Page) => page.getByLabel(say('ana.second'), { exact: true })
const chosen = (page: Page) => page.getByRole('group', { name: say('ana.teams') }).locator('select option:checked')
const box = (page: Page, name: string) => page.getByRole('region', { name: say(name) })
/** The champions of one player in the part "Champions". */
const listed = (page: Page, player: string) => page.getByRole('list', { name: say('can.list', { name: player }) })
const shownIn = (page: Page, player: string) => listed(page, player).locator('> li > button b')
const title = (page: Page, name: string) => page.getByRole('heading', { level: 1, name, exact: true })

test('@spec SCOUT-025.S1 SCOUT-025.S2 SCOUT-025.S3 SCOUT-025.S4 one team first, a second one to compare, and the ways to it', async () => {
  const { page, stop } = await start()
  await openTeamPage(page, 'Overview')
  await expect(chosen(page)).toHaveText([say('ana.own'), say('ana.compare')])
  const parts = page.getByRole('group', { name: say('ana.parts') }).getByRole('button')
  await expect(parts).toHaveText([say('ana.part.plan.alone'), say('ana.part.pool'), say('ana.part.facts'), say('ana.part.players')])

  // The team of the next match with one click, although another one was entered before it.
  await page.getByRole('button', { name: /^Alpenfalken, next match / }).click()
  await expect(chosen(page)).toHaveText([say('ana.own'), 'Alpenfalken'])
  await expect(parts.first()).toHaveText(say('ana.part.plan'))
  await expect(main(page)).toContainText(/Next match: \S+, in 7 days/)

  // Either of them can be another one. Without the own team both are called by their names.
  await first(page).selectOption({ label: 'Bergwoelfe' })
  await expect(chosen(page)).toHaveText(['Bergwoelfe', 'Alpenfalken'])
  await expect(parts.first()).toHaveText(say('ana.part.plan.theirs'))
  await expect(box(page, 'lanes.title')).not.toContainText(/\bWe\b/)
  await openPart(page, 'players')
  await expect(page.getByRole('list', { name: /^Their champions: (Fossil|Granitkopf)$/ })).toHaveCount(2)
  await expect(page.getByRole('list', { name: /^Our champions/ })).toHaveCount(0)
  await openPart(page, 'plan')
  // The own team always stands first.
  await second(page).selectOption({ label: say('ana.own') })
  await expect(chosen(page)).toHaveText([say('ana.own'), 'Bergwoelfe'])

  // The choice stays, also when the page was left.
  await openTeamPage(page, 'Matches')
  await openTeamPage(page, 'Overview')
  await expect(chosen(page)).toHaveText([say('ana.own'), 'Bergwoelfe'])
  await page.getByRole('button', { name: say('ana.remove.label', { name: 'Bergwoelfe' }) }).click()
  await expect(chosen(page)).toHaveText([say('ana.own'), say('ana.compare')])

  // From a match, and from a team.
  await openTeamPage(page, 'Matches')
  await page.getByRole('button', { name: /: match against Alpenfalken$/ }).click()
  await main(page).getByRole('button', { name: say('nav.facts'), exact: true }).click()
  await expect(title(page, say('nav.facts'))).toBeVisible()
  await expect(chosen(page)).toHaveText([say('ana.own'), 'Alpenfalken'])
  await openTeamPage(page, 'Teams')
  await teamRow(page, 'Bergwoelfe').click()
  await main(page).getByRole('button', { name: say('teams.compare'), exact: true }).click()
  await expect(chosen(page)).toHaveText([say('ana.own'), 'Bergwoelfe'])
  await stop()
})

test('@spec SCOUT-026.S1 SCOUT-026.S5 SCOUT-026.S6 SCOUT-026.S7 SCOUT-026.S8 SCOUT-027.S1 SCOUT-027.S2 SCOUT-027.S3 SCOUT-028.S1 SCOUT-028.S3 how we win, where to play and what each team brings', async () => {
  const { page, stop } = await start()
  await openAnalysis(page, 'plan', 'Alpenfalken')
  const plans = page.locator('.an-plan')

  // Lux, Ahri, Jinx and LeBlanc catch people, and nobody of theirs protects the carry.
  await expect(plans.nth(0)).toContainText(say('plan.ours'))
  await expect(plans.nth(0).getByRole('heading')).toHaveText(say('plan.catch'))
  await expect(plans.nth(0).getByRole('listitem')).toHaveText(['Zimtstern, Halm, Arve, and Moos catch people.', say('plan.reason.nobody.protect', { Other: 'Alpenfalken' })])
  await expect(plans.nth(0)).toContainText(say('plan.otherwise'))
  // Jinx in 72% of the games, so the ban is what stops them.
  await expect(plans.nth(1).getByRole('heading')).toHaveText('Firn wins on Jinx.')
  await expect(plans.nth(1)).toContainText('26 games on it, 72% of all, and 62% won.')
  await expect(plans.nth(1)).toContainText('Ban Jinx. The next best, Lux, won 50% of 10 games.')
  await expect(main(page)).toContainText(say('plan.note'))
  // No text is left with a place that nobody filled.
  await expect(main(page)).not.toContainText(/[{}]/)

  const lanes = box(page, 'lanes.title').locator('section')
  await expect(lanes).toHaveCount(5)
  await expect(lanes.filter({ hasText: say('lanes.play') })).toHaveText(/^Mid.*We are ahead/)
  await expect(lanes.filter({ hasText: say('lanes.hold') })).toHaveText(/^Support.*Alpenfalken are ahead\D*\d+\.\d points/)
  await expect(lanes.nth(1)).toHaveText(/^Jungle\s*Even/)

  const brings = box(page, 'brings.title')
  const row = (trait: string) => brings.getByRole('row').filter({ has: page.getByRole('rowheader', { name: say(`brings.${trait}`), exact: true }) })
  await expect(row('catch').getByRole('button')).toHaveText([/^4/, /^2/])
  await expect(row('catch')).toContainText(say('brings.say.catch', { other: 'Alpenfalken' }))
  await expect(row('catch').getByRole('button').first()).toHaveAccessibleName(/4, Zimtstern \(Jungle\), Halm \(Mid\), Arve \(Bot\),? and Moos \(Support\)$/)
  // As many on both sides: nothing follows from it.
  await expect(row('front').getByRole('cell').last()).toHaveText('')

  // Every name leads to its player, and back to where it was.
  const halm = lanes.nth(2).getByRole('button', { name: 'Halm' })
  await halm.click()
  await expect(title(page, 'Halm (Mid)')).toBeVisible()
  await page.getByRole('button', { name: say('nav.back') }).click()
  await expect(halm).toBeFocused()

  // A team of whom only one player is known: no lane is guessed.
  await second(page).selectOption({ label: 'Bergwoelfe' })
  await expect(main(page)).toContainText(say('plan.few'))
  await expect(plans).toHaveCount(0)
  await expect(lanes.filter({ hasText: say('lanes.unknown') })).toHaveCount(4)
  await expect(lanes.nth(1)).toContainText(say('lanes.unknown.text'))

  // Alone: what most of us bring, what nobody brings, and who knows few champions.
  await page.getByRole('button', { name: say('ana.remove.label', { name: 'Bergwoelfe' }) }).click()
  await expect(plans.nth(0).getByRole('heading')).toHaveText(say('alone.most.catch'))
  await expect(plans.nth(1)).toContainText(say('alone.nobody.protect'))
  await expect(plans.nth(1)).toContainText('Halm has only 2 well known champions.')
  await expect(plans.nth(1)).not.toContainText('Steinbock')
  await expect(box(page, 'lanes.title')).toHaveCount(0)
  await stop()
})

/** A team of three with one champion each. */
const three = (team: SeedTeam, champions: [top: number, jungle: number, third: number], third: 'MIDDLE' | 'UTILITY' = 'MIDDLE'): SeedTeam => ({
  ...team,
  together: [],
  players: (['TOP', 'JUNGLE', third] as const).map((role, i) => ({ name: team.players.find((player) => player.role === role)!.name, role, games: [g(champions[i]!, 20, 10)] })),
})

test('@spec SCOUT-026.S3 a team without any sign of a plan', async () => {
  // They start fights, stand in front and protect. Of ours nobody does anything two others do too.
  const { page, stop } = await start([three(THEIRS, [LEONA, NUNU, THRESH], 'UTILITY'), three(OURS, [YASUO, ZED, VIKTOR])])
  await openAnalysis(page, 'plan', 'Alpenfalken')
  const ours = page.locator('.an-plan').first()
  await expect(ours.getByRole('heading')).toHaveText(say('plan.none'))
  await expect(ours).toContainText(say('plan.none.text'))
  await expect(ours).not.toContainText(say('plan.unclear'))
  await expect(main(page)).not.toContainText(/[{}]/)
  await stop()
})

test('@spec SCOUT-026.S4 SCOUT-028.S5 champions nobody knows anything about: nothing is judged', async () => {
  // The source has no file about them, as right after a new champion came out.
  const unknown: [number, number, number] = [LEONA, WUKONG, LUX]
  const { page, stop } = await withSeed(async (folder, riot) => {
    riot.sources.kitFault = (id) => (unknown.includes(id) ? { status: 404 } : undefined)
    await seedTeams(folder, riot, [three(THEIRS, unknown), three(OURS, [YASUO, ZED, VIKTOR])])
    await seedKits(folder, unknown)
    await seedPublic(folder, PUBLIC)
  })
  await openAnalysis(page, 'plan', 'Alpenfalken')
  await expect(main(page)).toContainText(say('plan.few'))
  await expect(page.locator('.an-plan')).toHaveCount(0)
  const brings = box(page, 'brings.title')
  await expect(brings).toContainText(say('brings.unknown'))
  await page.getByRole('button', { name: say('ana.remove.label', { name: 'Alpenfalken' }) }).click()
  await first(page).selectOption({ label: 'Alpenfalken' })
  await expect(chosen(page)).toHaveText(['Alpenfalken', say('ana.compare')])
  await expect(main(page)).toContainText(say('alone.few'))
  await stop()
})

test('@spec SCOUT-023.S7 one of us has one tab against every enemy, and it stays without them', async () => {
  const { page, stop } = await start()
  const tabs = page.getByRole('navigation', { name: say('tabs.label') })
  const steinbock = main(page).locator('.ov-who').filter({ hasText: 'Steinbock' })
  await openAnalysis(page, 'players', 'Alpenfalken')
  await steinbock.click({ modifiers: ['Control'] })
  await expect(tabs).toContainText('Steinbock (Top)')
  await second(page).selectOption({ label: 'Bergwoelfe' })
  await expect(page.getByRole('list', { name: 'Their champions: Fossil' })).toBeVisible()
  await steinbock.click({ modifiers: ['Control'] })
  const tab = tabs.getByRole('button', { name: 'Steinbock (Top)', exact: true })
  await expect(tab).toHaveCount(1)
  await tab.click()
  await expect(page.locator('.pl-head')).toContainText('against Bergwoelfe')
  await openTeamPage(page, 'Teams')
  await deleteTeam(page, 'Bergwoelfe')
  await expect(teamRow(page, 'Bergwoelfe')).toHaveCount(0)
  await tab.click()
  await expect(title(page, 'Steinbock (Top)')).toBeVisible()
  await expect(page.locator('.pl-head')).not.toContainText('against')
  await expect(page.getByRole('table', { name: say('player.champions', { name: 'Steinbock' }) })).toContainText('Sylas')
  await stop()
})

test('@spec SCOUT-028.S4 without the source the page says so, and the rest works', async () => {
  const { riot, page, stop } = await withSeed(async (folder, riot) => {
    riot.sources.kitFault = () => ({ status: 503 })
    await seedTeams(folder, riot, [THEIRS, OURS])
    // The matchups come first, so they have to be there.
    await seedPublic(folder, PUBLIC)
  })
  await openAnalysis(page, 'plan', 'Alpenfalken')
  await expect(main(page)).toContainText(say('plan.unknown'))
  await expect(main(page)).toContainText(say('plan.unknown.missing'), { timeout: 15_000 })
  expect(riot.sources.kitRequests.length).toBeGreaterThan(0)
  await expect(page.locator('.an-plan')).toHaveCount(0)
  await expect(box(page, 'brings.title')).toHaveCount(0)
  await expect(box(page, 'lanes.title')).toBeVisible()
  await openPart(page, 'pool')
  await expect(shownIn(page, 'Halm')).toHaveCount(2)
  await stop()
})

test('@spec SCOUT-029.S1 SCOUT-029.S2 SCOUT-029.S3 SCOUT-029.S4 SCOUT-029.S5 SCOUT-029.S6 SCOUT-030.S1 SCOUT-030.S2 the champions of every player, and the pairs', async () => {
  const { page, stop } = await start()
  await openAnalysis(page, 'pool', 'Alpenfalken')
  // Best against what they probably take, and few games at the end.
  await expect(shownIn(page, 'Steinbock')).toHaveText(['Aatrox', 'Sylas', 'Leona'])
  await expect(shownIn(page, 'Moos').last()).toHaveText('Leona')
  const one = (player: string, champion: string) => listed(page, player).locator('> li').filter({ has: page.locator('> button b', { hasText: new RegExp(`^${champion}$`) }) })
  await expect(one('Moos', 'Leona')).toContainText(say('can.few'))
  await expect(one('Steinbock', 'Aatrox')).toContainText(say('can.first'))
  await expect(one('Steinbock', 'Sylas')).toContainText(say('can.late'))

  // Why, in at most three sentences, among them what it loses to.
  await one('Steinbock', 'Sylas').getByRole('button').click()
  const reasons = one('Steinbock', 'Sylas').getByRole('listitem')
  await expect(reasons.filter({ hasText: 'Darius' })).toHaveCount(1)
  expect(await reasons.count()).toBeLessThanOrEqual(3)

  await page.getByRole('button', { name: say('can.filter.safe') }).click()
  await expect(shownIn(page, 'Steinbock')).toHaveText(['Aatrox', 'Leona'])
  await page.getByRole('button', { name: say('can.filter.all') }).click()

  // The same for them, seen from them.
  await page.getByRole('button', { name: say('can.side.team', { name: 'Alpenfalken' }) }).click()
  await expect(shownIn(page, 'Granitkopf')).toHaveCount(3)
  await expect(main(page)).toContainText(say('can.order.us'))
  await expect(box(page, 'pairs.title')).toContainText(say('pairs.none'))
  await page.getByRole('button', { name: say('can.side.us') }).click()
  await expect(box(page, 'pairs.title').getByRole('listitem')).toHaveText([/Jinx \+ LeBlanc\s*Arve \+ Moos · 12 games, 75% won/])

  // Alone neither "safe first" nor "pick late", and another order.
  await page.getByRole('button', { name: say('ana.remove.label', { name: 'Alpenfalken' }) }).click()
  await expect(shownIn(page, 'Steinbock')).toHaveText(['Sylas', 'Aatrox', 'Leona'])
  await expect(main(page).locator('.an-pick')).toHaveCount(0)
  await stop()
})

test('@spec SCOUT-029.S7 more than eight champions scroll inside their list', async () => {
  const many = ALL_CHAMPIONS.slice(0, 11).map(({ key }) => g(Number(key), 10, 5))
  const { page, stop } = await start([{ ...OURS, together: [], players: [{ name: 'Steinbock', role: 'TOP', games: many }, { name: 'Halm', role: 'MIDDLE', games: many.slice(0, 8) }] }])
  await openTeamPage(page, 'Overview')
  await openPart(page, 'pool')
  await expect(shownIn(page, 'Steinbock')).toHaveCount(11)
  const heights = (player: string) => listed(page, player).evaluate((list) => ({ all: list.scrollHeight, seen: list.clientHeight }))
  const { all, seen } = await heights('Steinbock')
  expect(all).toBeGreaterThan(seen)
  // Eight of them are seen without scrolling.
  const eight = await heights('Halm')
  expect(eight.all).toBe(eight.seen)
  expect(seen).toBeGreaterThanOrEqual(eight.seen)
  await listed(page, 'Steinbock').getByRole('button').last().focus()
  await expect(listed(page, 'Steinbock').getByRole('button').last()).toBeInViewport()
  await stop()
})

test('@spec SCOUT-012.S12 SCOUT-012.S13 SCOUT-012.S14 SCOUT-023.S2 SCOUT-023.S5 SCOUT-023.S6 champions with much mastery and no ranked game', async () => {
  const { page, stop } = await start()
  await openAnalysis(page, 'players', 'Alpenfalken')
  const theirs = page.getByRole('list', { name: 'Their champions: Granitkopf' }).getByRole('button')
  // After the played ones, the most points first. Nunu has fewer than 50,000 points.
  const played = [/^Darius/, /^Aatrox/, /^Yasuo/]
  await expect(theirs).toHaveText([...played, /^Wukong\s*no ranked games\s*◆ 150k$/, /^Zed\s*no ranked games\s*◆ 70k$/, /^Lee Sin/])
  await expect(main(page)).toContainText('The role is not known.')
  // In the view of the role as well, without games, share and win rate.
  await page.getByRole('group', { name: say('over.roles') }).getByRole('button', { name: 'Top' }).click()
  await expect(theirs).toHaveText([...played, /^Wukong\s*no ranked games\s*150k$/, /^Zed/, /^Lee Sin/])

  const order = page.getByRole('group', { name: say('only.order') })
  await expect(order.getByRole('button', { name: say('only.order.games') })).toHaveAttribute('aria-pressed', 'true')
  await order.getByRole('button', { name: say('only.order.mastery') }).click()
  await expect(theirs).toHaveText([/^Wukong/, /^Darius/, /^Zed/, /^Lee Sin/, /^Aatrox/, /^Yasuo/])
  // They are in no other part of the page.
  await openPart(page, 'pool')
  await page.getByRole('button', { name: say('can.side.team', { name: 'Alpenfalken' }) }).click()
  await expect(shownIn(page, 'Granitkopf')).toHaveCount(3)

  // The page of the player: at the end of the list, and first by mastery.
  await openPart(page, 'players')
  await page.getByRole('button', { name: /^Granitkopf / }).click()
  const rows = page.getByRole('table', { name: say('player.champions', { name: 'Granitkopf' }) }).locator('tbody tr')
  await expect(rows).toHaveText([...played, /^Wukong\s*no ranked games\s*150k$/, /^Zed/, /^Lee Sin/])
  await page.getByRole('columnheader', { name: say('player.mastery') }).getByRole('button').click()
  await expect(rows.first()).toHaveText(/^Wukong/)
  await rows.first().getByRole('button').click()
  await expect(main(page)).toContainText(say('only.meaning'))

  // Whose it is: the name, the team and the role in large letters, and the own team looks different without colour as well.
  const head = page.locator('.pl-head')
  const looks = () => head.evaluate((each) => ({ size: parseFloat(getComputedStyle(each.querySelector('.pl-name')!).fontSize), frame: getComputedStyle(each).borderTopWidth }))
  await expect(head).toContainText(/Granitkopf\s*Alpenfalken\s*Top/)
  const enemy = await looks()
  expect(enemy.size).toBeGreaterThanOrEqual(28)
  await head.getByRole('button', { name: say('player.close') }).click()
  await expect(page.getByRole('button', { name: /^Granitkopf / })).toBeFocused()
  await page.getByRole('button', { name: /^Steinbock / }).click()
  await expect(head).toContainText(/Steinbock\s*Our team\s*Top\s*against Alpenfalken/)
  expect((await looks()).frame).not.toBe(enemy.frame)
  await stop()
})

test('@spec SCOUT-023.S1 SCOUT-023.S2 SCOUT-023.S3 a name in a match opens the player, and back leads to the match', async () => {
  const { page, stop } = await start()
  await openTeamPage(page, 'Matches')
  await page.getByRole('button', { name: /: match against Alpenfalken$/ }).click()
  const name = main(page).getByRole('button', { name: /^Granitkopf/ }).first()
  await name.click()
  await expect(title(page, 'Granitkopf (Top)')).toBeVisible()
  await page.locator('.pl-close').click()
  await expect(title(page, say('match.title', { name: 'Alpenfalken' }))).toBeVisible()
  await expect(name).toBeFocused()
  await name.click({ modifiers: ['Control'] })
  await expect(page.getByRole('navigation', { name: say('tabs.label') })).toContainText('Granitkopf (Top)')
  await expect(title(page, say('match.title', { name: 'Alpenfalken' }))).toBeVisible()
  await stop()
})
