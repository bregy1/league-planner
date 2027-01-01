// The team analysis before the draft (SCR-facts): one team or two, the lanes and the champions of every player.
import { expect, test, type Page } from '@playwright/test'
import { openStore } from '../../src/data/store'
import { readMatch } from '../../src/sources/riot'
import type { PoolFilter } from '../../src/ui/teams'
import { ALL_CHAMPIONS, type FakePlayer } from '../fakeRiot'
import { dataFile, GOOD_KEY } from './helpers'
import { seed, seedPublic, type PublicPairs } from './seed'
import { cutOff, deleteTeam, openAnalysis, openPart, openSolo, openTeamPage, resize, say, seedKits, seedTeams, shoot, showGerman, teamRow, TEXTS, withSeed, type SeedTeam } from './teamSeed'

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

test('@spec SCOUT-025.S1 SCOUT-025.S2 SCOUT-025.S3 SCOUT-025.S4 SCOUT-048.S1 SCOUT-048.S2 SCOUT-048.S3 one team first, a second one to compare, and the ways to it', async () => {
  const { page, stop } = await start()
  await openTeamPage(page, 'Face-off')
  await expect(chosen(page)).toHaveText([say('teams.own'), say('ana.compare')])
  const parts = page.getByRole('group', { name: say('ana.parts') }).getByRole('button')
  await expect(parts).toHaveText([say('ana.part.players'), say('ana.part.lanes.alone'), say('ana.part.pool'), say('ana.part.facts'), say('ana.part.prep'), say('ana.part.ai')])
  await expect(parts.first()).toHaveAttribute('aria-pressed', 'true')
  await openPart(page, 'lanes')

  // The team of the next match with one click, although another one was entered before it.
  await page.getByRole('button', { name: /^Alpenfalken, next match / }).click()
  await expect(chosen(page)).toHaveText([say('teams.own'), 'Alpenfalken'])
  await expect(parts.nth(1)).toHaveText(say('ana.part.lanes'))
  await expect(main(page)).toContainText(/\w{3} \d+ \w{3}, in 7 days/)

  // Either of them can be another one. Without the own team both are called by their names.
  await first(page).selectOption({ label: 'Bergwoelfe' })
  await expect(chosen(page)).toHaveText(['Bergwoelfe', 'Alpenfalken'])
  await expect(box(page, 'lanes.title')).not.toContainText(/\bWe\b/)
  await openPart(page, 'players')
  await expect(page.getByRole('list', { name: /^Their champions: (Fossil|Granitkopf)$/ })).toHaveCount(2)
  await expect(page.getByRole('list', { name: /^Our champions/ })).toHaveCount(0)
  await openPart(page, 'lanes')
  // The own team always stands first.
  await second(page).selectOption({ label: say('teams.own') })
  await expect(chosen(page)).toHaveText([say('teams.own'), 'Bergwoelfe'])

  // The choice stays, also when the page was left, and so does the part.
  await openTeamPage(page, 'Matches')
  await openTeamPage(page, 'Face-off')
  await expect(parts.nth(1)).toHaveAttribute('aria-pressed', 'true')
  await expect(chosen(page)).toHaveText([say('teams.own'), 'Bergwoelfe'])
  await page.getByRole('button', { name: say('ana.remove.label', { name: 'Bergwoelfe' }) }).click()
  await expect(chosen(page)).toHaveText([say('teams.own'), say('ana.compare')])

  // From a match, and from a team.
  await openTeamPage(page, 'Matches')
  await page.getByRole('button', { name: /^(?!Set live).*: match against Alpenfalken$/ }).click()
  await main(page).getByRole('button', { name: say('nav.facts'), exact: true }).click()
  await expect(title(page, say('nav.facts'))).toBeVisible()
  await expect(chosen(page)).toHaveText([say('teams.own'), 'Alpenfalken'])
  await expect(parts.nth(1)).toHaveAttribute('aria-pressed', 'true')
  await openTeamPage(page, 'Teams')
  await teamRow(page, 'Bergwoelfe').click()
  await main(page).getByRole('button', { name: say('nav.facts'), exact: true }).click()
  await expect(chosen(page)).toHaveText([say('teams.own'), 'Bergwoelfe'])
  await stop()
})

test('@spec SCOUT-025.S6 both boxes keep their place and size, whatever team is in them', async () => {
  const long: SeedTeam = { ...LATER, name: 'Die sehr langen Namen vom hinteren Tal', players: [{ ...LATER.players[0]!, name: 'Kristall' }], inDays: 20 }
  const { app, page, stop } = await start([LATER, THEIRS, OURS, long])
  await openTeamPage(page, 'Face-off')
  const boxes = page.locator('.an-team')
  const sizes = () => boxes.evaluateAll((all) => all.map((each) => (({ x, y, width, height }) => [x, y, width, height].map(Math.round))(each.getBoundingClientRect())))
  for (const [width, height] of [[1366, 768], [960, 600]] as const) {
    await resize(app, width, height)
    const alone = await sizes()
    expect(alone).toHaveLength(2)
    for (const name of ['Alpenfalken', 'Bergwoelfe', long.name]) {
      await page.locator('#an-second').selectOption({ label: name })
      await expect(chosen(page).last()).toHaveText(name)
      await expect(boxes.last().getByRole('button', { name: say('over.match') })).toBeVisible()
      expect(await sizes(), `${name} at ${width}`).toEqual(alone)
      // Nothing is cut away without a sign.
      expect(await boxes.evaluateAll((all) => all.flatMap((each) => [...each.children]).filter((part) => part.getBoundingClientRect().right > part.parentElement!.getBoundingClientRect().right + 1).length)).toBe(0)
    }
    await page.getByRole('button', { name: say('ana.remove.label', { name: long.name }) }).click()
  }
  await stop()
})

test('@spec SCOUT-025.S7 one of the two teams can be hidden and shown again', async () => {
  const { page, stop } = await start()
  await openAnalysis(page, 'pool', 'Alpenfalken')
  const button = (what: 'hide' | 'show', name: string) => page.getByRole('button', { name: say(`ana.${what}.label`, { name }), exact: true })
  await button('hide', say('teams.own')).click()
  // The page is theirs alone, and our team waits in its box.
  await expect(shownIn(page, 'Granitkopf')).toHaveCount(3)
  await expect(page.getByRole('list', { name: say('can.list', { name: 'Steinbock' }) })).toHaveCount(0)
  await expect(chosen(page)).toHaveText([say('teams.own'), 'Alpenfalken'])
  await expect(button('show', say('teams.own'))).toBeFocused()
  await expect(button('hide', 'Alpenfalken')).toBeDisabled()
  await openPart(page, 'players')
  await expect(page.getByRole('list', { name: /^Their champions/ })).toHaveCount(5)
  await expect(page.getByRole('list', { name: /^Our champions/ })).toHaveCount(0)
  // It stays like this when the page was left.
  await openTeamPage(page, 'Matches')
  await openTeamPage(page, 'Face-off')
  await button('show', say('teams.own')).click()
  await expect(page.getByRole('list', { name: /^Our champions/ })).toHaveCount(5)
  await button('hide', 'Alpenfalken').click()
  await expect(page.getByRole('list', { name: /^Their champions/ })).toHaveCount(0)
  // Another team in its place is shown.
  await second(page).selectOption({ label: 'Bergwoelfe' })
  await expect(page.getByRole('list', { name: 'Their champions: Fossil' })).toHaveCount(1)
  await stop()
})

test('@spec SCOUT-033.S1 SCOUT-033.S2 SCOUT-033.S3 SCOUT-033.S4 games that are still to come are seen at once, with the reason', async () => {
  const { riot, page, stop } = await withSeed(async (folder, riot) => {
    const known = riot.player('Quarz')
    await seedTeams(folder, riot, [{ ...THEIRS, players: THEIRS.players.map((player) => (player.name === 'Quarz' ? { ...player, known } : player)) }, OURS])
    await seedPublic(folder, PUBLIC)
    const more = Array.from({ length: 12 }, (_, i) => riot.play([known], { championId: VIKTOR, role: 'MIDDLE', startedAt: Date.now() - (i + 2) * 24 * 60 * 60_000 }))
    const opened = openStore(dataFile(folder), 'drizzle')
    if (!opened.ok) throw new Error(opened.problem)
    const quarz = (await opened.store.teams.followed()).find(({ name }) => name === 'Quarz')!
    await opened.store.addJobs(quarz.id, more, Date.now())
    opened.store.close()
    riot.slow = 1_500
  })
  await openAnalysis(page, 'pool', 'Alpenfalken')
  const loading = page.getByRole('region', { name: say('loading.title') })
  await expect(loading).toContainText(say('loading.team', { name: 'Alpenfalken' }))
  await expect(loading).toContainText(/\d+ of 179 games · (about \d+ min|less than 1 min)/)
  await expect(loading).toContainText(say('loading.why'))
  await expect(loading.getByRole('progressbar', { name: say('loading.team', { name: 'Alpenfalken' }) })).toHaveJSProperty('max', 179)
  const turns = () => loading.locator('.turning').evaluate((sign) => getComputedStyle(sign).animationName !== 'none')
  expect(await turns()).toBe(true)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(await turns()).toBe(false)
  await page.emulateMedia({ reducedMotion: null })
  // The page works meanwhile.
  await expect(shownIn(page, 'Steinbock')).toHaveCount(3)
  // Riot stops answering.
  riot.fault = (_, path) => (/\/matches\/EUW1_\d+$/.test(path) ? { status: 503 } : undefined)
  riot.slow = 0
  await expect(loading).toContainText(say('teams.wait.riot'), { timeout: 15_000 })
  expect(await turns()).toBe(false)
  await stop()
})

test('@spec SCOUT-027.S1 SCOUT-027.S2 SCOUT-027.S3 SCOUT-028.S1 SCOUT-028.S3 SCOUT-028.S6 where to play and what each team brings', async () => {
  // Their support wins 12 of 15 on Leona, so that lane is clearly theirs although few games count less (POOL-002).
  const strong = { ...THEIRS, players: THEIRS.players.map((each) => (each.name === 'Nebelhorn' ? { ...each, games: [g(LEONA, 15, 12), g(LEBLANC, 10, 5)] } : each)) }
  const { page, stop } = await start([LATER, strong, OURS])
  await openAnalysis(page, 'lanes', 'Alpenfalken')
  // No text is left with a place that nobody filled.
  await expect(box(page, 'lanes.title')).toBeVisible()
  await expect(main(page)).not.toContainText(/[{}]/)
  // How to win is a question for the finished draft.
  await expect(page.locator('.an-plan')).toHaveCount(0)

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
  await expect(lanes.filter({ hasText: say('lanes.unknown') })).toHaveCount(4)
  await expect(lanes.nth(1)).toContainText(say('lanes.unknown.text'))

  // Alone: what most of us bring, what nobody brings, and who knows few champions.
  const plans = page.locator('.an-plan')
  await page.getByRole('button', { name: say('ana.remove.label', { name: 'Bergwoelfe' }) }).click()
  await expect(plans.nth(0).getByRole('heading')).toHaveText(say('alone.most.catch'))
  await expect(plans.nth(1)).toContainText(say('alone.nobody.protect'))
  await expect(plans.nth(1)).toContainText('Halm has only 2 practised champions.')
  await expect(plans.nth(1)).not.toContainText('Steinbock')
  await expect(box(page, 'lanes.title')).toHaveCount(0)
  await stop()
})

test('@spec SCOUT-028.S5 too few known players: nothing is judged', async () => {
  const two = (team: SeedTeam): SeedTeam => ({ ...team, together: [], players: team.players.slice(0, 2) })
  const { page, stop } = await start([two(THEIRS), OURS])
  await openAnalysis(page, 'lanes', 'Alpenfalken')
  await expect(box(page, 'brings.title')).toContainText(say('brings.unknown'))
  await page.getByRole('button', { name: say('ana.hide.label', { name: say('teams.own') }) }).click()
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

test('@spec SCOUT-028.S4 what champions can do is there without the source', async () => {
  const { riot, page, stop } = await withSeed(async (folder, riot) => {
    riot.sources.kitFault = () => ({ status: 503 })
    await seedTeams(folder, riot, [THEIRS, OURS])
    await seedPublic(folder, PUBLIC)
  })
  await openAnalysis(page, 'lanes', 'Alpenfalken')
  const row = box(page, 'brings.title').getByRole('row').filter({ has: page.getByRole('rowheader', { name: say('brings.fight'), exact: true }) })
  await expect(row.getByRole('button').first()).toBeVisible()
  // For this patch nobody had to be asked.
  expect(riot.sources.kitRequests).toEqual([])
  await stop()
})

test('@spec SCOUT-029.S1 SCOUT-029.S2 SCOUT-029.S3 SCOUT-029.S4 SCOUT-029.S5 SCOUT-029.S6 SCOUT-029.S8 SCOUT-029.S9 SCOUT-035.S1 SCOUT-035.S2 SCOUT-035.S4 SCOUT-035.S5 SCOUT-030.S1 SCOUT-030.S2 the champions of every player, and the pairs', async () => {
  const { page, stop } = await start()
  await openAnalysis(page, 'pool', 'Alpenfalken')
  // Best against what they probably take, and few games at the end.
  await expect(shownIn(page, 'Steinbock')).toHaveText(['Aatrox', 'Sylas', 'Leona'])
  await expect(shownIn(page, 'Moos').last()).toHaveText('Leona')
  const one = (player: string, champion: string) => listed(page, player).locator('> li').filter({ has: page.locator('> button b', { hasText: new RegExp(`^${champion}$`) }) })
  await expect(one('Moos', 'Leona')).toContainText(/few games: \d+/)
  // spec: SCOUT-029.S10 — how often it was played.
  await expect(one('Steinbock', 'Aatrox')).toContainText(/Aatrox\d+ games/)
  await expect(one('Steinbock', 'Aatrox')).toContainText(say('can.blind'))
  // Darius beats it nearly for sure.
  await expect(one('Steinbock', 'Sylas')).toContainText(new RegExp(`${say('can.wait')}.*${say('can.chance.said')} ${say('can.over', { share: '95%' })}`))
  await expect(one('Moos', 'Leona')).not.toContainText('%')

  // Why, in at most three sentences, among them what it loses to.
  await one('Steinbock', 'Sylas').getByRole('button').click()
  const reasons = one('Steinbock', 'Sylas').getByRole('listitem')
  await expect(reasons.filter({ hasText: 'Darius' })).toHaveCount(1)
  expect(await reasons.count()).toBeLessThanOrEqual(3)
  await expect(one('Steinbock', 'Sylas').locator('.why p')).toHaveText(/^Blind, it gets countered (over )?\d+% of the time in general, and over 95% by the pool of Granitkopf\. From 144\D?000 public games\.$/)

  const filter = (each: PoolFilter) => page.getByRole('button', { name: say(`can.filter.${each}`), exact: true })
  await filter('blind').click()
  await expect(shownIn(page, 'Steinbock')).toHaveText(['Aatrox', 'Leona'])
  await expect(shownIn(page, 'Moos')).toHaveText(['Nunu & Willump'])
  // Good against what the opponent knows, and against whom.
  await filter('answer').click()
  await expect(shownIn(page, 'Steinbock')).toHaveText(['Aatrox', 'Sylas'])
  await expect(one('Steinbock', 'Aatrox')).toContainText(`${say('can.answers')} Darius`)
  await expect(one('Steinbock', 'Sylas')).toContainText(`${say('can.answers')} Aatrox`)
  await expect(page.locator('.an-none').last()).toHaveText(say('can.none.answer', { name: 'Nebelhorn' }))
  await filter('all').click()

  // In numbers, best blind pick first; the numbers of everybody do not know the players' results.
  const numbers = box(page, 'blind.title')
  const cells = (champion: string) => numbers.getByRole('row').filter({ has: page.getByRole('rowheader', { name: champion, exact: true }) }).first().getByRole('cell')
  await expect(cells('Sylas')).toHaveText([/^Top\s*Steinbock$/, /^\d\d\.\d%$/, /^\d\d\.\d%$/, /^\d\d\.\d%$/, /^\d\d\.\d%$/, 'over 95%', /^\d/])
  await expect(numbers.getByRole('columnheader', { name: say('blind.foe', { name: 'Alpenfalken' }) })).toBeVisible()
  const share = async (champion: string) => (await cells(champion).allTextContents()).slice(1, 5).map(parseFloat)
  const [usual, blind, answer, against] = await share('Sylas')
  expect(blind).toBeLessThan(usual!)
  expect(answer).toBeGreaterThan(usual!)
  expect(against).toBeLessThan(blind!)
  // Best blind pick first. spec: SCOUT-035.S4
  const inOrder = (await numbers.locator('td.blind').allTextContents()).map(parseFloat).filter((each) => !Number.isNaN(each))
  expect(inOrder.length).toBeGreaterThan(5)
  expect(inOrder).toEqual(inOrder.toSorted((a, b) => b - a))
  await expect(numbers).toContainText(say('blind.about'))
  await numbers.getByRole('button', { name: say('blind.name'), exact: true }).click()
  await expect(numbers.locator('tbody th').first()).toHaveText('Aatrox')

  // The same for them, seen from them.
  await page.getByRole('button', { name: say('can.side.team', { name: 'Alpenfalken' }) }).click()
  await expect(shownIn(page, 'Granitkopf')).toHaveCount(3)
  await expect(main(page)).toContainText(say('can.order.us'))
  await expect(box(page, 'pairs.title')).toContainText(say('pairs.none'))
  await page.getByRole('button', { name: say('can.side.us') }).click()
  await expect(box(page, 'pairs.title').getByRole('listitem')).toHaveText([/Jinx \+ LeBlanc\s*Arve \+ Moos · 12 games, 75% WR/])

  // Alone the chance is the general one, and the order is another one.
  await page.getByRole('button', { name: say('ana.remove.label', { name: 'Alpenfalken' }) }).click()
  await expect(shownIn(page, 'Steinbock')).toHaveText(['Sylas', 'Aatrox', 'Leona'])
  await expect(main(page)).toContainText(say('can.legend.alone'))
  await one('Steinbock', 'Leona').getByRole('button').click()
  await expect(one('Steinbock', 'Leona').locator('.why p')).toHaveText(/^Blind, it gets countered under 5% of the time in general\. From 144\D?000 public games\.$/)
  await filter('answer').click()
  await expect(page.locator('.an-none').first()).toHaveText(say('can.none.wait', { name: 'Steinbock' }))
  await stop()
})

test('@spec POOL-012.S6 a champion I am bad at stays in the lists with its label, and nothing on Face-off names it as mine to take', async () => {
  test.setTimeout(120_000)
  const mine = [g(AATROX, 24, 15), g(SYLAS, 20, 11), g(LEONA, 10, 3)]
  const own: SeedTeam = { ...OURS, players: OURS.players.map((player) => (player.role === 'TOP' ? { ...player, me: true, games: [] } : player)) }
  const { app, page, stop } = await withSeed(async (folder, riot) => {
    await seedTeams(folder, riot, [THEIRS, own])
    await seedKits(folder)
    await seedPublic(folder, PUBLIC)
    // The games of the player of the app are those of the own account.
    const me = riot.player('Steinbock')
    let age = 0
    const ids = mine.flatMap(({ champion, games: count, wins }) =>
      Array.from({ length: count }, (_, n) => riot.play([me], { championId: champion, role: 'TOP', win: n < wins, against: { TOP: THRESH }, startedAt: Date.now() - ++age * 3_600_000 })),
    )
    await seed(folder, riot, [me], ids)
  })
  const lane = page.locator('.an-lane[data-role=TOP] .an-of.us')
  const blind = page.getByRole('region', { name: say('blind.title'), exact: true })
  /** What the facts say with one of our champions in it. */
  const facts = () => page.locator('.an-facts li').allInnerTexts()
  await openAnalysis(page, 'lanes', 'Alpenfalken')
  await expect(lane).toContainText('Aatrox')
  await openPart(page, 'facts')
  const before = (await facts()).filter((text) => text.includes('Aatrox'))
  expect(before.length).toBeGreaterThan(0)
  await openPart(page, 'pool')
  await expect(shownIn(page, 'Steinbock')).toHaveText(['Aatrox', 'Sylas', 'Leona'])
  const value = await listed(page, 'Steinbock').locator('> li').first().locator('.value').innerText()
  await expect(page.locator('main .held')).toHaveCount(0)

  await openSolo(page, 'Champion pool')
  await page.getByLabel('Status of Aatrox', { exact: true }).selectOption({ label: 'Bad at it' })
  await expect(page.getByLabel('Status of Aatrox', { exact: true })).toHaveValue('bad')
  await openTeamPage(page, 'Face-off')
  // The list of what I can play: last, with the label and the same numbers.
  await expect(shownIn(page, 'Steinbock')).toHaveText(['Sylas', 'Leona', 'Aatrox'])
  const last = listed(page, 'Steinbock').locator('> li').last()
  await expect(last.locator('.held')).toHaveText('Bad at it')
  await expect(last.locator('.an-pick')).toHaveCount(0)
  expect(await last.locator('.value').innerText()).toBe(value)
  await last.getByRole('button').click()
  await expect(last.locator('.why li:not(.care)')).toHaveCount(0)
  await expect(last.locator('.why')).toContainText('24 games')
  await expect(blind.locator('tbody tr').last()).toContainText('Aatrox')
  await expect(blind.locator('tbody tr').last().locator('.held')).toHaveText('Bad at it')
  await shoot(app, page, 'faceoff-bad-pool-en')
  for (const filter of ['blind', 'answer'] as const) {
    await page.getByRole('button', { name: say(`can.filter.${filter}`), exact: true }).click()
    await expect(shownIn(page, 'Steinbock').filter({ hasText: 'Aatrox' })).toHaveCount(0)
  }
  await page.getByRole('button', { name: say('can.filter.all'), exact: true }).click()

  await openPart(page, 'lanes')
  await expect(lane).toContainText('Sylas')
  await shoot(app, page, 'faceoff-bad-lanes-en')
  await openPart(page, 'facts')
  // What is left about it is about their player alone.
  for (const text of await facts()) expect(text).not.toMatch(/(Steinbock|answer|Both teams|safe early).*Aatrox/s)
  await shoot(app, page, 'faceoff-bad-facts-en')

  // The lists of all champions of a player keep it where its games put it.
  await openPart(page, 'players')
  const lists = page.getByRole('list', { name: say('comparison.list.us', { name: 'Steinbock' }) })
  await expect(lists.getByRole('listitem').first()).toContainText('Aatrox')
  await expect(lists.getByRole('listitem').first().locator('.held')).toHaveText('Bad at it')
  await expect(lists.getByRole('button', { name: /^Aatrox, Bad at it, / })).toBeVisible()
  await expect(page.locator('main .held')).toHaveCount(1)
  await shoot(app, page, 'faceoff-bad-players-en')
  const roles = page.getByRole('group', { name: say('over.roles'), exact: true })
  await roles.getByRole('button', { name: 'Top', exact: true }).click()
  await expect(lists.getByRole('listitem').first().locator('.held')).toHaveText('Bad at it')
  await shoot(app, page, 'faceoff-bad-role-en')
  for (const [width, height] of [[960, 700], [1366, 768]] as const) {
    await resize(app, width, height)
    expect(await cutOff(page), String(width)).toEqual([])
  }

  // Their player: our answers, where the best one is another one.
  await page.getByRole('button', { name: /^Darius, / }).first().click()
  const answers = page.getByRole('table').filter({ hasText: say('comparison.answers.ours') }).locator('tbody tr')
  await expect(answers.last()).toContainText('Aatrox')
  await expect(answers.last().locator('.held')).toHaveText('Bad at it')
  await expect(answers.first()).toContainText('best')
  await expect(answers.last()).not.toContainText('best')
  await shoot(app, page, 'player-bad-answers-en')

  const de = TEXTS.de
  await showGerman(page)
  await page.getByRole('button', { name: de['nav.team']!, exact: true }).click()
  await page.getByRole('navigation').first().getByRole('button', { name: de['nav.facts']!, exact: true }).click()
  await page.locator('#an-second').selectOption({ label: 'Alpenfalken' })
  const parts = page.getByRole('group', { name: de['ana.parts']! }).getByRole('button')
  for (const [i, name] of [[0, 'players'], [2, 'pool']] as const) {
    await parts.nth(i).click()
    await expect(page.locator('main .held').first()).toHaveText('Liegt mir nicht')
    await shoot(app, page, `faceoff-bad-${name}-de`)
    for (const [width, height] of [[960, 700], [1366, 768]] as const) {
      await resize(app, width, height)
      expect(await cutOff(page), `${name} ${width}`).toEqual([])
    }
  }
  await parts.first().click()
  await page.getByRole('group', { name: de['over.roles']!, exact: true }).getByRole('button', { name: de['role.TOP']!, exact: true }).click()
  await shoot(app, page, 'faceoff-bad-role-de')
  await resize(app, 960, 700)
  expect(await cutOff(page)).toEqual([])
  await stop()
})

test('@spec POOL-012.S6 POOL-012.S7 where only what I am bad at would fit the sentence says so, and mastery alone has the label as well', async () => {
  test.setTimeout(120_000)
  const own = (mate: FakePlayer): SeedTeam => ({
    ...OURS,
    players: OURS.players.map((player) => (player.role === 'TOP' ? { ...player, me: true, games: [] } : player.role === 'JUNGLE' ? { ...player, known: mate } : player)),
    together: [],
  })
  const { app, page, stop } = await withSeed(async (folder, riot) => {
    const [me, mate] = [riot.player('Steinbock'), riot.player('Zimtstern')]
    me.mastery = { [WUKONG]: 210_000, [LEE]: 120_000 }
    await seedTeams(folder, riot, [THEIRS, own(mate)])
    await seedKits(folder)
    await seedPublic(folder, PUBLIC)
    const at = (n: number) => ({ win: n % 3 > 0, startedAt: Date.now() - (n + 1) * 3_600_000 })
    await seed(folder, riot, [me], Array.from({ length: 12 }, (_, n) => riot.play([me], { championId: AATROX, role: 'TOP', against: { TOP: THRESH }, ...at(n) })))
    const opened = openStore(dataFile(folder), 'drizzle')
    if (!opened.ok) throw new Error(opened.problem)
    const { store } = opened
    const mine = (await store.accounts())[0]!.id
    const theirs = (await store.teams.list()).find(({ kind }) => kind === 'own')!.players.find(({ name }) => name === 'Zimtstern')!.accounts[0]!.id
    // Twelve more with the jungler of the team.
    for (let n = 12; n < 24; n++) {
      const text = riot.matchText(riot.play([me, mate], { champions: [AATROX, LUX], roles: ['TOP', 'JUNGLE'], against: { TOP: THRESH, JUNGLE: THRESH }, ...at(n) }), GOOD_KEY)
      const match = readMatch(text)
      const links = match.players.flatMap(({ puuid, number }) => (puuid === riot.puuid(me, GOOD_KEY) ? [{ accountId: mine, number }] : puuid === riot.puuid(mate, GOOD_KEY) ? [{ accountId: theirs, number }] : []))
      await store.saveMatch(match, text, links, Date.now())
    }
    await store.setPoolStatus(WUKONG, 'bad', Date.now())
    store.close()
  })
  const pairs = box(page, 'pairs.title')
  const empty = main(page).locator('section[data-role=TOP] .an-none')
  const lane = page.locator('.an-lane[data-role=TOP]')
  const filter = (name: PoolFilter) => page.getByRole('button', { name: say(`can.filter.${name}`), exact: true }).click()
  await openAnalysis(page, 'pool', 'Alpenfalken')
  await expect(pairs).toContainText('Aatrox + Lux')
  await openSolo(page, 'Champion pool')
  await page.getByLabel('Status of Aatrox', { exact: true }).selectOption({ label: 'Bad at it' })
  await expect(page.getByLabel('Status of Aatrox', { exact: true })).toHaveValue('bad')

  await openTeamPage(page, 'Face-off')
  await expect(pairs.locator('.an-none')).toHaveText(say('pairs.onlyBad'))
  // The frame says which one to pick first, and that is none of mine now.
  const frame = (player: string) => listed(page, player).locator('> li').first().locator('.portrait').evaluate((each) => getComputedStyle(each).outlineStyle)
  expect([await frame('Steinbock'), await frame('Halm')]).toEqual(['none', 'solid'])
  await shoot(app, page, 'faceoff-onlybad-pairs-en')
  for (const name of ['blind', 'answer'] as const) {
    await filter(name)
    await expect(empty).toHaveText(say('can.none.onlyBad'))
  }
  await shoot(app, page, 'faceoff-onlybad-filter-en')
  await filter('all')
  await openPart(page, 'lanes')
  await expect(lane.locator('.word')).toContainText(say('lanes.unknown.onlyBad'))
  await shoot(app, page, 'faceoff-onlybad-lane-en')

  // No ranked game and much mastery: the label is there as well, in the list and on the page of the player.
  await openPart(page, 'players')
  const wukong = page.getByRole('list', { name: say('comparison.list.us', { name: 'Steinbock' }) }).getByRole('listitem').filter({ hasText: 'Wukong' })
  await expect(wukong.locator('.held')).toHaveText('Bad at it')
  await expect(wukong.getByRole('button', { name: /^Wukong, Bad at it, / })).toBeVisible()
  await shoot(app, page, 'faceoff-onlybad-players-en')
  await wukong.getByRole('button').click()
  await expect(page.locator('.pl-shot .held')).toHaveText('Bad at it')
  const only = page.getByRole('table', { name: say('player.champions', { name: 'Steinbock' }) }).locator('tr[data-only]')
  await expect(only.filter({ hasText: 'Wukong' }).locator('.held')).toHaveText('Bad at it')
  await expect(only.filter({ hasText: 'Lee Sin' }).locator('.held')).toHaveCount(0)
  await shoot(app, page, 'player-onlybad-mastery-en')
  for (const [width, height] of [[960, 700], [1366, 768]] as const) {
    await resize(app, width, height)
    expect(await cutOff(page), String(width)).toEqual([])
  }

  const de = TEXTS.de
  await showGerman(page)
  await page.getByRole('button', { name: de['nav.team']!, exact: true }).click()
  await page.getByRole('navigation').first().getByRole('button', { name: de['nav.facts']!, exact: true }).click()
  await page.locator('#an-second').selectOption({ label: 'Alpenfalken' })
  const parts = page.getByRole('group', { name: de['ana.parts']! }).getByRole('button')
  await parts.nth(1).click()
  await expect(lane.locator('.word')).toContainText(de['lanes.unknown.onlyBad']!)
  await shoot(app, page, 'faceoff-onlybad-lane-de')
  await resize(app, 960, 700)
  expect(await cutOff(page)).toEqual([])
  await parts.nth(2).click()
  await expect(page.getByRole('region', { name: de['pairs.title']! }).locator('.an-none')).toHaveText(de['pairs.onlyBad']!)
  await page.getByRole('button', { name: de['can.filter.blind']!, exact: true }).click()
  await expect(empty).toHaveText(de['can.none.onlyBad']!)
  await shoot(app, page, 'faceoff-onlybad-pool-de')
  await resize(app, 960, 700)
  expect(await cutOff(page)).toEqual([])
  await stop()
})

test('@spec SCOUT-034.S1 SCOUT-034.S2 SCOUT-034.S3 SCOUT-034.S4 the results of the players can be left out, here and in the draft', async () => {
  const { page, stop } = await start()
  await openAnalysis(page, 'pool', 'Alpenfalken')
  const tick = page.getByRole('checkbox', { name: say('ana.ownResults') })
  await expect(tick).toBeChecked()
  await listed(page, 'Steinbock').getByRole('button', { name: /^Leona/ }).click()
  await expect(listed(page, 'Steinbock')).toContainText("Not one of Steinbock's best champions")
  await tick.uncheck()
  await expect(listed(page, 'Steinbock')).not.toContainText("Not one of Steinbock's best champions")
  await expect(shownIn(page, 'Steinbock')).toHaveCount(3)
  for (const part of ['facts', 'players'] as const) {
    await openPart(page, part)
    await expect(tick).toHaveCount(0)
  }
  await openTeamPage(page, 'Matches')
  await page.getByRole('button', { name: /^(?!Set live).*: match against Alpenfalken$/ }).click()
  await expect(tick).not.toBeChecked()
  await tick.check()
  await openTeamPage(page, 'Face-off')
  await openPart(page, 'pool')
  await expect(tick).toBeChecked()
  await stop()
})

test('@spec SCOUT-029.S7 more than eight champions scroll inside their list', async () => {
  const many = ALL_CHAMPIONS.slice(0, 11).map(({ key }) => g(Number(key), 10, 5))
  const { page, stop } = await start([{ ...OURS, together: [], players: [{ name: 'Steinbock', role: 'TOP', games: many }, { name: 'Halm', role: 'MIDDLE', games: many.slice(0, 8) }] }])
  await openTeamPage(page, 'Face-off')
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
  await page.getByRole('button', { name: /^(?!Set live).*: match against Alpenfalken$/ }).click()
  const name = main(page).getByRole('button', { name: /^Granitkopf/ }).first()
  await name.click()
  await expect(title(page, 'Granitkopf (Top)')).toBeVisible()
  await page.locator('.pl-close').click()
  await expect(title(page, say('match.title', { us: say('teams.own'), name: 'Alpenfalken' }))).toBeVisible()
  await expect(name).toBeFocused()
  await name.click({ modifiers: ['Control'] })
  await expect(page.getByRole('navigation', { name: say('tabs.label') })).toContainText('Granitkopf (Top)')
  await expect(title(page, say('match.title', { us: say('teams.own'), name: 'Alpenfalken' }))).toBeVisible()
  await stop()
})
