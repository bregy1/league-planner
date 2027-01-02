// The page Strengths: for me, and for a player of a team. spec: STAT-039 to STAT-044
import Database from 'better-sqlite3'
import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import { ALL_CHAMPIONS, type FakeRiot } from '../fakeRiot'
import { dataFile, launch } from './helpers'
import { laneGames, lanes, TOOK } from './laneSeed'
import { withGames } from './seed'
import { champions, choosePeriod, chosenQueue, cutOff, openSolo, openTeamPage, periodButton, queueTab, resize, say, seedTeams, showGerman, TEXTS, withSeed, leaveTab } from './teamSeed'

const DAY = 24 * 3_600_000
const [AHRI, VIKTOR, SYLAS, NUNU, ZED, YASUO, LUX, SYNDRA, DARIUS] = [103, 112, 517, 20, 238, 157, 99, 134, 122]
const FLEX = 440

const open = async (page: Page) => {
  await openSolo(page, say('nav.strengths'))
  await expect(page.getByRole('heading', { level: 1, name: say('nav.strengths'), exact: true })).toBeVisible()
}
const main = (page: Page) => page.getByRole('main')
const head = (page: Page) => main(page).locator('header').filter({ visible: true }).first()
const box = (page: Page, title: string) => main(page).getByRole('region', { name: title, exact: true })
const roles = (page: Page) => main(page).getByRole('group', { name: say('filter.role'), exact: true }).getByRole('button')
const role = (page: Page, name: string) => roles(page).filter({ hasText: name })
const measures = (page: Page) => box(page, say('strengths.title'))
/** The row of a measure in the table. */
const row = (page: Page, measure: string) => measures(page).getByRole('row').filter({ has: page.getByRole('button', { name: say(`strengths.${measure}`), exact: true }) })
const numbers = (text: RegExp | string) => (typeof text === 'string' ? new RegExp(text.replace(/[.+]/g, '\\$&')) : text)

/** Pictures of the whole page, when `LTP_SHOTS` names a folder. */
async function pictures(app: ElectronApplication, page: Page, name: string, widths: readonly number[] = [960, 1366, 1920]) {
  const folder = process.env.LTP_SHOTS
  for (const width of widths) {
    await resize(app, width, width === 1920 ? 1080 : width === 960 ? 700 : 768)
    await page.waitForTimeout(150)
    expect(await cutOff(page), `${name}, ${width}`).toEqual([])
    if (!folder) continue
    const frame = page.locator('main')
    const { step, parts } = await frame.evaluate((main) => ({ step: main.clientHeight - 60, parts: Math.ceil((main.scrollHeight - 60) / (main.clientHeight - 60)) }))
    for (let part = 0; part < Math.min(parts, 4); part++) {
      await frame.evaluate((main, top) => main.scrollTo(0, top), part * step)
      await page.screenshot({ path: `${folder}/${name}-${width}-${part + 1}.png` })
    }
    await frame.evaluate((main) => main.scrollTo(0, 0))
  }
}

/** CS at 10 and deaths clearly behind, vision ahead, and on Sylas no problem with the CS. */
const CLEAR = [
  ...laneGames(45, { championId: AHRI, against: { MIDDLE: ZED }, gold: -350 }, { cs10: 60, cs: 185, deaths: 6, vision: 30, solo: 1 }),
  ...laneGames(42, { championId: VIKTOR, against: { MIDDLE: YASUO }, gold: 120 }, { cs10: 62, cs: 188, deaths: 6, vision: 30, solo: 1 }),
  ...laneGames(41, { championId: SYLAS, against: { MIDDLE: LUX }, gold: 40 }, { cs10: 70, deaths: 6, vision: 30, solo: 1 }),
  ...laneGames(14, { championId: NUNU, against: { MIDDLE: SYNDRA }, gold: -2_400, win: false }, { cs10: 58, deaths: 7, vision: 30, solo: 1 }),
]

test('@spec STAT-039.S1 STAT-039.S2 STAT-007.S1 STAT-007.S4 STAT-007.S5 STAT-007.S6 one role at a time, and the filters stay while the app is open', async () => {
  const { page, stop } = await withGames([
    ...laneGames(2, { patch: '15.20', startedAt: Date.now() - 400 * DAY }),
    ...laneGames(3, { queue: FLEX, role: 'TOP', championId: DARIUS }),
    ...laneGames(1, { role: 'UTILITY' }),
    ...laneGames(1, { role: 'JUNGLE' }),
    ...laneGames(5),
    ...laneGames(1, { queue: FLEX }),
  ])
  await expect(head(page)).toContainText('11 games')
  await queueTab(page, 'Solo').click()
  await expect(head(page)).toContainText('7 games')

  await open(page)
  await expect(periodButton(page).filter({ visible: true })).toHaveText(/Season/)
  await expect(chosenQueue(page)).toHaveText('Solo 5')
  await expect(head(page)).toContainText('5 games as Mid')
  await expect(roles(page)).toHaveText([/Jungle.*1/, /Mid.*5/, /Support.*1/])
  await expect(role(page, 'Mid')).toHaveAttribute('aria-pressed', 'true')

  // The role stays, although another one has the most games in the flex queue.
  await queueTab(page, 'Flex').click()
  await expect(head(page)).toContainText('1 game as Mid')
  await expect(roles(page)).toHaveText([/Top.*3/, /Mid.*1/])
  await queueTab(page, 'All').click()
  await expect(head(page)).toContainText('6 games as Mid')
  await expect(measures(page)).toContainText('6 games as Mid')
  await choosePeriod(page, 'all')
  await expect(head(page)).toContainText('8 games as Mid')
  await role(page, 'Top').click()
  await expect(head(page)).toContainText('3 games as Top')
  await expect(chosenQueue(page)).toHaveText('All 3')

  // The role does not count on the profile, which does not show it.
  await openSolo(page, say('nav.overview'))
  await expect(head(page)).toContainText('13 games')
  await open(page)
  await expect(role(page, 'Top')).toHaveAttribute('aria-pressed', 'true')

  await queueTab(page, 'Solo').click()
  await expect(main(page).getByRole('heading', { name: say('stat.empty.filtered.title') })).toBeVisible()
  await expect(roles(page)).toHaveText([/Top.*0/, /Jungle.*1/, /Mid.*7/, /Support.*1/])
  await main(page).getByRole('button', { name: say('stat.empty.showAll') }).click()
  await expect(head(page)).toContainText('8 games as Mid')
  await expect(chosenQueue(page)).toHaveText('All 8')
  await stop()
})

test('@spec STAT-039.S6 without an account or a ticked one the page says so', async () => {
  const { page, stop } = await withGames(laneGames(2), ['Birke', 'Smurf'])
  await open(page)
  const ticks = page.getByRole('navigation').getByRole('checkbox')
  for (const tick of await ticks.all()) await tick.uncheck()
  await expect(main(page).getByRole('heading', { name: say('stat.empty.noneTicked.title') })).toBeVisible()
  await expect(roles(page)).toHaveCount(0)
  await stop()
})

test('@spec STAT-040.S6 STAT-040.S7 STAT-040.S9 STAT-041.S1 STAT-041.S2 STAT-043.S1 what to work on, and the proof below it', async () => {
  const { app, page, stop } = await withGames(CLEAR, ['Birke'], { withGold: true })
  await open(page)
  const first = box(page, say('strengths.first'))
  await expect(first).toContainText(say('strengths.worth'))
  const calls = first.getByRole('button')
  await expect(calls).toHaveCount(3)
  await expect(calls.first()).toHaveText(/^(Deaths|CS first 10|Solo kills|CS after 10): /)
  // The large number is the one of the first call, and a death too many is a plus.
  const deaths = first.getByRole('button', { name: /^Deaths: / })
  await expect(deaths).toHaveText(/^Deaths: 1\.\d more a game than your opponents$/)

  await expect(row(page, 'deaths')).toContainText(/6\.\d.*5\.\d.*-\d+\.\d.*Weakness/)
  await expect(row(page, 'vision')).toContainText(/1\.00.*0\.80.*\+\d\.\d.*Strength/)
  await expect(row(page, 'killShare')).toContainText(/50%.*50%.*even/)
  await expect(row(page, 'vision').getByRole('img')).toHaveAttribute('aria-label', /^Vision score\/min: 1\.00 against 0\.80\. Distance \+0\.\d\d of a usual swing\. Likely \+0\.\d\d to \+\d\.\d\d\.$/)
  await expect(row(page, 'soloKills')).toContainText(say('strengths.against.usual'))
  await expect(row(page, 'soloKills')).toContainText(/1\.0.*2\.1/)
  // Nothing says "opponents" about it.
  const solo = first.getByRole('listitem').filter({ hasText: 'Solo kills' })
  if (await solo.count()) await expect(solo).toContainText(say('strengths.usual'))

  // The large one has its number of games. What changed lately is only said of control wards. spec: STAT-040.S8
  const size = (call: Locator) => call.evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize))
  await expect(first.locator('.largest')).toContainText('142 games')
  for (const i of [1, 2]) expect(await size(calls.nth(i))).toBeLessThan(await size(calls.first()))
  await expect(first.getByRole('listitem').filter({ has: page.getByRole('button', { name: /^Deaths: / }) })).not.toContainText('Last 30')

  // From the call to its row, by keyboard.
  await deaths.focus()
  await page.keyboard.press('Enter')
  const name = row(page, 'deaths').getByRole('button')
  await expect(name).toBeFocused()
  await expect(name).toHaveAttribute('aria-pressed', 'true')
  await expect(name).toBeInViewport()
  const compared = box(page, say('strengths.champions'))
  await expect(compared).toContainText('Deaths: on every champion with 20 games: Ahri, Viktor, and Sylas')
  await row(page, 'cs10').getByRole('button').click()
  await expect(compared).toContainText('CS at 10: clear on Ahri and Viktor, not on Sylas')
  await pictures(app, page, 'clear')
  await stop()
})

test('@spec STAT-041.S3 nothing stands out', async () => {
  const { app, page, stop } = await withGames(laneGames(60, { role: 'TOP', championId: DARIUS, against: { TOP: ZED } }, { solo: 2.4 }))
  await open(page)
  const first = box(page, say('strengths.first.none'))
  await expect(first).toContainText(/No weakness holds over 60 games\./)
  await expect(first).toContainText(/Lowest: .+ [-+]?\d/)
  await expect(first).toContainText(say('strengths.first.luck'))
  await expect(measures(page).getByText(say('strengths.verdict.weakness'), { exact: true })).toHaveCount(0)
  await pictures(app, page, 'nothing', [960, 1366])
  await stop()
})

test('@spec STAT-041.S4 STAT-040.S5 STAT-042.S4 too few games, and where there are enough', async () => {
  const { app, page, stop } = await withGames([
    ...laneGames(40, { role: 'BOTTOM', patch: '15.20', startedAt: Date.now() - 300 * DAY }),
    ...laneGames(20, { role: 'TOP', championId: DARIUS }),
    ...[ZED, YASUO, LUX].flatMap((enemy) => laneGames(4, { role: 'BOTTOM', against: { BOTTOM: enemy } }, { deaths: 9 })),
  ])
  await open(page)
  await role(page, 'Bot').click()
  const first = box(page, say('strengths.first.few'))
  await expect(first).toContainText(/8\s*games missing/)
  await expect(first).toContainText('12 of 20 games as Bot')
  await expect(row(page, 'deaths')).toContainText(say('strengths.verdict.few'))
  await expect(row(page, 'deaths')).toContainText('–')
  await expect(box(page, say('strengths.against'))).toContainText(say('strengths.against.none'))
  await pictures(app, page, 'few', [960, 1366])

  await first.getByRole('button', { name: 'Top: 20 games' }).click()
  await expect(head(page)).toContainText('20 games as Top')
  await role(page, 'Bot').click()
  await first.getByRole('button', { name: 'All stored games: 52' }).click()
  await expect(head(page)).toContainText('52 games as Bot')
  await expect(periodButton(page).filter({ visible: true })).toHaveText(/All games/)
  await expect(first).toHaveCount(0)
  await stop()
})

test('@spec STAT-042.S1 STAT-042.S2 STAT-042.S3 SET-034.S3 who the player struggles against, and the way to the counter pick', async () => {
  const { page, stop } = await withGames(CLEAR)
  await open(page)
  const against = box(page, say('strengths.against'))
  const syndra = against.getByRole('row').filter({ hasText: 'Syndra' })
  await expect(syndra).toContainText(/0–14-27-1'5[23]0/)
  await expect(against).toContainText(say('strengths.against.best'))

  // Each of the two lists is sorted by what was pressed, and the third click brings the order of the page back. spec: SET-013.S1
  const best = against.locator('tbody').nth(1).getByRole('button')
  const order = await best.allTextContents()
  expect(order.length).toBeGreaterThan(1)
  const byName = order.toSorted((a, b) => a.localeCompare(b))
  const vs = against.getByRole('button', { name: say('strengths.against.vs'), exact: true })
  await vs.click()
  await expect(best).toHaveText(byName)
  await vs.click()
  await expect(best).toHaveText(byName.toReversed())
  await expect(against.locator('tbody').first()).toContainText('Syndra')
  await vs.click()
  await expect(best).toHaveText(order)
  await syndra.getByRole('button', { name: 'Syndra' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: say('nav.counter') })).toBeVisible()
  await expect(main(page)).toContainText('Syndra')
  await expect(main(page).getByLabel(say('filter.role'), { exact: true }).locator('option:checked')).toHaveText('Mid')

  // "Back" to the line that was clicked. By the sidebar there is none.
  const back = page.getByRole('button', { name: say('nav.back') })
  await back.click()
  await expect(page.getByRole('heading', { level: 1, name: say('nav.strengths') })).toBeVisible()
  await expect(syndra.getByRole('button', { name: 'Syndra' })).toBeFocused()
  await syndra.getByRole('button', { name: 'Syndra' }).click()
  await expect(back).toBeVisible()
  for (const key of ['nav.pool', 'nav.counter']) await page.getByRole('navigation', { name: say('nav.label') }).getByRole('button', { name: say(key), exact: true }).click()
  await expect(main(page)).toContainText('Syndra')
  await expect(back).toHaveCount(0)
  await stop()
})

test('@spec STAT-015.S2 STAT-015.S3 STAT-015.S4 STAT-043.S2 STAT-043.S3 STAT-043.S4 the champions side by side, and the page of one', async () => {
  const { page, stop } = await withGames(CLEAR)
  await open(page)
  const compared = box(page, say('strengths.champions'))
  const nunu = compared.getByRole('row').filter({ hasText: 'Nunu & Willump' })
  await expect(nunu).toHaveCount(0)
  await compared.getByRole('button', { name: say('strengths.champions.every'), exact: true }).click()
  // Too few games for a verdict, so there is no sign and no colour.
  await expect(nunu.getByRole('cell').first()).toHaveText('14')
  await expect(nunu).not.toContainText(/▲|▼/)
  const ahri = compared.getByRole('row').filter({ hasText: 'Ahri' })
  await expect(ahri.getByText(say('strengths.verdict.weakness'), { exact: true }).first()).toBeAttached()
  await expect(ahri).toContainText('▼')
  await expect(compared.getByRole('row').nth(1)).toContainText(/All\s*142/)

  // Sorted by what was pressed, with all games first. spec: SET-013.S1
  const names = compared.locator('tbody tr:not(.all) th')
  const before = await names.allTextContents()
  expect(before).toEqual(['Ahri', 'Viktor', 'Sylas', 'Nunu & Willump'])
  await compared.getByRole('button', { name: say('strengths.cs10.short'), exact: true }).click()
  await expect(names.first()).toHaveText('Sylas')
  await expect(compared.locator('.sums')).toContainText('CS at 10')
  await expect(compared.getByRole('row').nth(1)).toContainText('All')
  await compared.getByRole('button', { name: say('strengths.cs10.short'), exact: true }).click()
  await expect(names.last()).toHaveText('Sylas')
  await compared.getByRole('button', { name: say('strengths.cs10.short'), exact: true }).click()
  await expect(names).toHaveText(before)

  // In a narrow place the table moves sideways below the names.
  const moved = await compared.evaluate((section) => {
    section.style.width = '460px'
    const [frame, name] = [section.querySelector('.sideways')!, section.querySelector('tbody tr:last-child > th')!]
    const before = name.getBoundingClientRect().left
    frame.scrollLeft = 200
    const result = { by: frame.scrollLeft, name: name.getBoundingClientRect().left - before }
    section.style.width = ''
    return result
  })
  expect(moved).toEqual({ by: 200, name: 0 })

  await ahri.getByRole('button', { name: 'Ahri' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'Ahri' })).toBeVisible()
  await expect(head(page)).toContainText('45 games')
  await expect(page.getByLabel(say('filter.role'), { exact: true }).locator('option:checked')).toHaveText('Mid')
  await expect(page.getByRole('navigation', { name: say('nav.label') }).locator('[aria-current]')).toHaveText(say('nav.strengths'))
  await page.getByRole('button', { name: say('nav.back') }).click()
  await expect(ahri.getByRole('button', { name: 'Ahri' })).toBeFocused()
  await stop()
})

test('@spec STAT-043.S2 STAT-043.S5 STAT-043.S6 STAT-043.S7 the champions with few games are shown on request', async () => {
  const { app, page, stop } = await withGames([
    ...laneGames(20, { championId: AHRI }, { cs10: 55, deaths: 7 }),
    ...laneGames(19, { championId: VIKTOR }, { cs10: 55, deaths: 7 }),
    ...laneGames(1, { championId: SYNDRA }),
    ...laneGames(8, { championId: LUX, role: 'BOTTOM' }),
    ...laneGames(5, { championId: YASUO, role: 'BOTTOM' }),
    ...laneGames(20, { championId: DARIUS, role: 'TOP' }),
  ])
  await open(page)
  const compared = box(page, say('strengths.champions'))
  const choice = compared.getByRole('group', { name: say('strengths.champions.which'), exact: true })
  const [enough, every] = [choice.getByRole('button').nth(0), choice.getByRole('button').nth(1)]
  const names = compared.locator('tbody tr:not(.all) th')
  const row = (name: string) => compared.getByRole('row').filter({ has: page.getByRole('rowheader', { name, exact: true }) })

  await expect(choice.getByRole('button')).toHaveText(['From 20 games', 'All'])
  await expect(enough).toHaveAttribute('aria-pressed', 'true')
  await expect(every).toHaveAttribute('aria-pressed', 'false')
  await expect(names).toHaveText(['Ahri'])
  await pictures(app, page, 'champions-enough', [960, 1366])

  // By keyboard, and the line above stays: those with few games say nothing.
  const line = await compared.locator('.sums').innerText()
  await every.focus()
  await page.keyboard.press('Enter')
  await expect(every).toHaveAttribute('aria-pressed', 'true')
  await expect(enough).toHaveAttribute('aria-pressed', 'false')
  await expect(names).toHaveText(['Ahri', 'Viktor', 'Syndra'])
  await expect(compared.locator('.sums')).toHaveText(line)
  // The same numbers, with a verdict from 20 games on and without one from 19.
  await expect(row('Ahri').getByRole('cell').first()).toHaveText('20')
  await expect(row('Ahri').locator('.clear').first()).toContainText('▼')
  for (const [name, games] of [['Viktor', '19'], ['Syndra', '1']] as const) {
    await expect(row(name).getByRole('cell').first()).toHaveText(games)
    await expect(row(name).locator('.clear')).toHaveCount(0)
    await expect(row(name)).not.toContainText(/▲|▼/)
    await expect(row(name).getByRole('cell').nth(1)).toHaveAttribute('title', new RegExp(`${say('strengths.verdict.few')}$`))
  }
  await pictures(app, page, 'champions-every', [960, 1366])

  // No champion has enough games: the line says so, and the choice is the one from before.
  await role(page, 'Bot').click()
  await expect(head(page)).toContainText('13 games as Bot')
  await expect(compared.locator('.sums')).toContainText('No champion with 20 games yet')
  await expect(every).toHaveAttribute('aria-pressed', 'true')
  await expect(names).toHaveText(['Lux', 'Yasuo'])
  await enough.click()
  await expect(names).toHaveCount(0)
  await expect(compared.locator('tbody tr')).toHaveCount(1)
  await expect(choice).toBeVisible()

  // Every champion has enough, so the choice would change nothing.
  await role(page, 'Top').click()
  await expect(head(page)).toContainText('20 games as Top')
  await expect(names).toHaveText(['Darius'])
  await expect(choice).toHaveCount(0)

  // It stays until the page is left, also over a queue without games, which has no box.
  await role(page, 'Mid').click()
  await every.click()
  await queueTab(page, 'Flex').click()
  await expect(main(page).getByRole('heading', { name: say('stat.empty.filtered.title') })).toBeVisible()
  await expect(compared).toHaveCount(0)
  await queueTab(page, 'All').click()
  await expect(every).toHaveAttribute('aria-pressed', 'true')
  await expect(names).toHaveText(['Ahri', 'Viktor', 'Syndra'])
  await openSolo(page, say('nav.overview'))
  await open(page)
  await expect(enough).toHaveAttribute('aria-pressed', 'true')
  await expect(names).toHaveText(['Ahri'])

  await showGerman(page)
  await page.getByRole('navigation').getByRole('button', { name: 'Stärken', exact: true }).click()
  const german = main(page).getByRole('group', { name: 'Welche Champions', exact: true }).getByRole('button')
  await expect(german).toHaveText(['Ab 20 Spielen', 'Alle'])
  await german.nth(1).click()
  await pictures(app, page, 'champions-every-de', [960, 1366])
  await stop()
})

test('@spec STAT-043.S8 STAT-040.S3 STAT-040.S5 solo kills are judged from 40 games on', async () => {
  const behind = { cs10: 55, solo: 1 }
  const { app, page, stop } = await withGames([
    ...laneGames(41, { championId: AHRI }, behind),
    ...laneGames(40, { championId: VIKTOR }, behind),
    ...laneGames(39, { championId: SYLAS }, behind),
    ...laneGames(39, { championId: LUX, role: 'BOTTOM' }, { ...behind, solo: 0 }),
  ])
  await open(page)
  const compared = box(page, say('strengths.champions'))
  const line = compared.locator('.sums')
  const chosen = (name: string) => compared.getByRole('row').filter({ hasText: name }).locator('td.on')
  await compared.getByRole('button', { name: say('strengths.cs10.short'), exact: true }).click()
  await expect(line).toHaveText('CS at 10: on every champion with 20 games: Ahri, Viktor, and Sylas')
  await expect(chosen('Sylas')).toContainText('▼')
  await compared.getByRole('button', { name: say('strengths.soloKills.short'), exact: true }).click()
  await expect(line).toHaveText('Solo kills: on every champion with 40 games: Ahri and Viktor')
  for (const name of ['Ahri', 'Viktor']) await expect(chosen(name)).toContainText('▼')
  // The number stands there, without a sign and a colour.
  await expect(chosen('Sylas')).toHaveText(/^-\d\.\d$/)
  await expect(chosen('Sylas')).not.toHaveClass(/clear|good|bad/)
  await expect(chosen('Sylas')).toHaveAttribute('title', new RegExp(`${say('strengths.verdict.few')}$`))
  await pictures(app, page, 'solo', [960, 1366])

  await role(page, 'Bot').click()
  await expect(head(page)).toContainText('39 games as Bot')
  await expect(line).toHaveText('Solo kills: No champion with 40 games yet')
  await expect(row(page, 'soloKills')).toContainText(say('strengths.verdict.few'))
  await expect(row(page, 'cs10')).toContainText(say('strengths.verdict.weakness'))
  await expect(box(page, say('strengths.first'))).not.toContainText(say('strengths.soloKills'))
  await measures(page).getByText(say('strengths.how'), { exact: true }).click()
  await expect(measures(page)).toContainText('from 20 games on, solo kills from 40, if')
  await stop()
})

/** In each game the player is ganked once and dies alone once, and the opponent is solo killed in the middle of the map. */
function early(riot: FakeRiot) {
  const kill = (timestamp: number, killerId: number, victimId: number, x: number, y: number, assistingParticipantIds: number[] = []) => ({ type: 'CHAMPION_KILL' as const, timestamp, killerId, victimId, position: { x, y }, assistingParticipantIds })
  riot.kills.push(kill(430_000, 6, 1, 9_000, 9_000, [8]), kill(610_000, 6, 1, 5_500, 5_700), kill(500_000, 1, 6, 7_400, 7_400))
}

test('@spec STAT-044.S3 STAT-044.S4 STAT-044.S5 how often, when and where the player is ganked and solo killed', async () => {
  const { app, page, stop } = await withGames(laneGames(44, { more: undefined }), ['Birke'], { before: early })
  await open(page)
  const killed = box(page, say('strengths.killed'))
  await expect(killed).toContainText('44 of 44 games')
  await expect(killed).toContainText('Ganked: 1.00 a game, opponents 0.00')
  await expect(killed).toContainText(/more than the opponents.*44 deaths/)
  await expect(killed).toContainText('Solo killed: 1.00 a game, opponents 1.00')
  await expect(killed).toContainText('most at 6 to 8 min')
  await expect(killed).toContainText('100% in the enemy half, 0% in the own')
  await expect(killed.getByRole('img', { name: 'Map with the early deaths, newest 44 games' })).toBeVisible()
  await expect(killed.getByRole('button')).toHaveCount(0)
  // What it is worth is not known, so it is never what to work on first.
  await expect(main(page).locator('.workFirst')).not.toContainText(/gank/i)
  await pictures(app, page, 'killed', [960, 1366])
  await stop()
})

const inWords = (page: Page, title = say('strengths.said')) => box(page, title)
/** The sentence that begins like this, with its numbers and its tip. */
const sentence = (page: Page, text: string, title?: string) => inWords(page, title).getByRole('listitem').filter({ has: page.getByRole('button', { name: text, exact: true }) })

test('@spec STAT-046.S2 STAT-046.S4 STAT-046.S6 STAT-046.S9 STAT-046.S10 sentences with their numbers and a tip, above the table', async () => {
  const behind = { cs10: 58, cs: 200, solo: 1, vision: 16 }
  const { app, page, stop } = await withGames(
    [
      ...laneGames(45, { championId: AHRI, against: { MIDDLE: ZED }, more: undefined }),
      ...laneGames(44, { championId: SYLAS, against: { MIDDLE: LUX }, more: undefined }),
    ].map((game, n) => ({ ...game, more: lanes(n, { ...behind, ...(game.championId === SYLAS && { cs10: 70 }), wards: 4 }, { solo: 2 }) })),
    ['Birke'],
    { before: early },
  )
  await open(page)
  const list = inWords(page).getByRole('listitem')
  // The weaknesses, one strength beside them, and how the lanes are.
  const kinds = await list.locator('.call .hint').allTextContents()
  expect(kinds).toEqual(['Weakness', 'Weakness', 'Weakness', 'Strength', 'neither good nor bad'])
  const cs = sentence(page, 'You lose CS in lane')
  await expect(cs).toContainText(/You 6\d\.\d CS at 10, they \d\d\.\d\. Clear on Ahri, not on Sylas\./)
  await expect(cs).toContainText('Crash the wave before you recall or roam.')
  const solo = sentence(page, 'Your lane opponent gets more solo kills than you')
  await expect(solo).toContainText(/You 1\.\d a game, they 2\.0, on anybody\. Solo killed before 15: 1\.0 a game against 1\.0, most at \d+ to \d+ min\./)
  await expect(solo).toContainText('Skip the even all-in.')
  await expect(sentence(page, 'You place more control wards')).toContainText('You 4.0 a game, they 2.0. In won and lost games alike.')
  await expect(inWords(page)).toContainText('The tips are advice and not measured.')

  // To its row, by keyboard.
  await solo.getByRole('button').focus()
  await page.keyboard.press('Enter')
  const name = row(page, 'soloKills').getByRole('button')
  await expect(name).toBeFocused()
  await expect(name).toHaveAttribute('aria-pressed', 'true')
  await expect(name).toBeInViewport()
  await pictures(app, page, 'words')
  await showGerman(page)
  await page.getByRole('button', { name: TEXTS.de['nav.strengths']!, exact: true }).click()
  await expect(box(page, TEXTS.de['strengths.said']!)).toContainText('Dein Lane-Gegner holt mehr Solokills als du')
  await pictures(app, page, 'words-de', [960, 1366])
  await stop()
})

/** Three clear weaknesses and a probable one: CS at 10 that is a little behind and swings a lot. */
const TO_IMPROVE = Array.from({ length: 60 }, (_, n) => {
  const cs10 = 66.2 + (n % 4 < 2 ? 8 : -8)
  return { championId: AHRI, against: { MIDDLE: ZED }, role: 'MIDDLE', minutes: 30, win: n % 2 === 0, took: TOOK, more: lanes(n, { cs10, cs: Math.round(130 + cs10), drakes: 1, placed: 6, deaths: 6, wards: 4, cleared: 6 }, { drakes: 3 }) }
})

test('@spec STAT-046.S2 STAT-046.S13 STAT-046.S14 STAT-046.S16 STAT-047.S1 STAT-047.S6 what to improve: objectives, wards, and what is only probable', async () => {
  const { app, page, stop } = await withGames(TO_IMPROVE)
  await open(page)
  const list = inWords(page).getByRole('listitem')
  expect(await list.locator('.call .hint').allTextContents()).toEqual(['Weakness', 'Weakness', 'Weakness', 'Weakness', 'Strength'])
  await expect(list.nth(3)).toContainText('Probably: You lose CS in lane')
  await expect(inWords(page)).toContainText('“Probably” is less certain, and only said from 40 games on.')
  const objectives = sentence(page, 'Your team takes objectives without you')
  await expect(objectives).toContainText(/You 3\d% of the team’s drakes, grubs, heralds and Barons, they 5\d% of theirs\..*Tip Crash mid 45 seconds before the spawn/)
  await expect(sentence(page, 'You place fewer wards')).toContainText('You 6.0 a game, they 10.0.')
  await expect(inWords(page)).not.toContainText(/because/i)
  await expect(row(page, 'objectives')).toContainText(/3\d%.*5\d%.*-\d+\.\d.*Weakness/)
  await expect(row(page, 'wardsPlaced')).toContainText(/6\.0.*10\.0.*-\d+\.\d.*Weakness/)
  await objectives.getByRole('button').click()
  await expect(row(page, 'objectives').getByRole('button')).toHaveAttribute('aria-pressed', 'true')
  await pictures(app, page, 'improve', [960, 1366])
  await showGerman(page)
  await page.getByRole('button', { name: TEXTS.de['nav.strengths']!, exact: true }).click()
  const german = box(page, TEXTS.de['strengths.said']!)
  await expect(german).toContainText('Dein Team nimmt Objectives ohne dich')
  await expect(german).toContainText('Wahrscheinlich: Du verlierst CS in der Lane')
  await pictures(app, page, 'improve-de', [960, 1366])
  await stop()
})

test('@spec STAT-046.S15 STAT-041.S3 the lowest point when nothing is behind, the same one in both boxes', async () => {
  const { app, page, stop } = await withGames([
    ...laneGames(50, { role: 'BOTTOM', championId: LUX, against: { BOTTOM: ZED } }, { drakes: 1.9, solo: 2.4 }, { solo: 2.4 }),
    ...laneGames(29, { role: 'JUNGLE', championId: NUNU }),
  ])
  await open(page)
  const lowest = inWords(page).getByRole('listitem').first()
  await expect(lowest).toContainText(/^Your lowest point: /)
  await expect(lowest.locator('.hint')).toHaveText('not clearly behind')
  await expect(inWords(page)).toContainText('only a hint at where to look first')
  await expect(inWords(page)).not.toContainText('Weakness')
  const name = (await lowest.getByRole('button').innerText()).replace('Your lowest point: ', '')
  await expect(box(page, say('strengths.first.none'))).toContainText(`Lowest: ${name}`)
  await pictures(app, page, 'lowest', [960, 1366])
  await role(page, 'Jungle').click()
  await expect(inWords(page)).toContainText('29 of 30 games as Jungle.')
  await stop()
})

test('@spec STAT-046.S1 STAT-046.S7 STAT-046.S9 too few games for a sentence, and a tip for a support', async () => {
  const support = Array.from({ length: 64 }, (_, n) => ({ role: 'UTILITY' as const, championId: LUX, against: { UTILITY: ZED }, minutes: 30, win: n % 2 === 0, more: lanes(n, { deaths: 7, wards: n < 34 ? 0 : 1 }) }))
  const { app, page, stop } = await withGames([...laneGames(27, {}, { cs10: 50 }), ...support, ...laneGames(70, { role: 'TOP', championId: DARIUS, against: { TOP: ZED } }, { solo: 2.4 }, { solo: 2.4 })])
  await open(page)
  await expect(inWords(page).getByRole('listitem').first()).toContainText(/^Your lowest point: /)
  await role(page, 'Mid').click()
  await expect(inWords(page)).toContainText('27 of 30 games as Mid. With fewer, a sentence would be wrong too often.')
  await expect(inWords(page).getByRole('listitem')).toHaveCount(0)
  // The table and its call are as before.
  await expect(row(page, 'cs10')).toContainText(say('strengths.verdict.weakness'))
  await pictures(app, page, 'words-few', [960])
  await role(page, 'Support').click()
  await expect(sentence(page, 'You die more than your opponent')).toContainText('No ward is worth a death')
  await expect(sentence(page, 'You place too few control wards')).toContainText('In won and lost games alike. More lately: 1.0 in the last 30 games, 0.0 before.')
  // spec: STAT-040.S8
  await expect(page.getByText(/^Last 30 .*, before .*: better$/)).toHaveCount(1)
  await stop()
})

test('@spec STAT-046.S11 tips for a player of the own team, and none for an enemy', async () => {
  const { app, page, stop } = await withSeed((folder, riot) => seedTeams(folder, riot, [five('own', ''), five('enemy', 'Owls')]))
  const look = async (team: string) => {
    await openTeamPage(page, 'Teams')
    await main(page).locator('.teams-row', { hasText: team }).first().click()
    await main(page).locator('.teams-who', { hasText: /^Sturmwolkenahorn$/ }).first().click()
    await main(page).getByRole('group', { name: say('profile.view') }).getByRole('button', { name: say('nav.strengths'), exact: true }).click()
    await expect(inWords(page, 'What the games of Sturmwolkenahorn say')).toContainText('Dies more than the opponents')
  }
  await look(say('teams.own'))
  const title = 'What the games of Sturmwolkenahorn say'
  await expect(sentence(page, 'Dies more than the opponents', title)).toContainText(/Player 7\.\d a game, opponents 5\.\d\..*Tip Cross the river/)
  await pictures(app, page, 'words-player', [960])
  // A jungler has no wave to watch.
  await leaveTab(page)
  await main(page).locator('.teams-who', { hasText: /^Flechte$/ }).first().click()
  await main(page).getByRole('group', { name: say('profile.view') }).getByRole('button', { name: say('nav.strengths'), exact: true }).click()
  await expect(sentence(page, 'Dies more than the opponents', 'What the games of Flechte say')).toContainText('Enter their jungle only with prio')
  await leaveTab(page)
  await look('Owls')
  await expect(inWords(page, title)).not.toContainText(say('strengths.tip'))
  await expect(inWords(page, title)).not.toContainText('advice')
  await stop()
})

test('@spec STAT-044.S5 STAT-044.S6 STAT-044.S7 the kills of older games are loaded when the player asks for them', async () => {
  const old = { patch: '15.20', startedAt: Date.now() - 100 * DAY }
  const { riot, page, stop } = await withGames([...laneGames(12, old), ...laneGames(3, { ...old, startedAt: Date.now() - 500 * DAY }), ...laneGames(1, { role: 'TOP' })], ['Birke'], { before: early, withGold: false })
  await open(page)
  await choosePeriod(page, 'all')
  await role(page, 'Mid').click()
  const killed = box(page, say('strengths.killed'))
  const ask = killed.getByRole('button')
  await expect(ask).toHaveText('Ask Riot for 12 games')
  await expect(killed).toContainText(/About 1 min, once/)
  await expect(killed).toContainText('3 games have no usable course.')

  // Riot does not answer.
  riot.fault = (_host, path) => (path.endsWith('/timeline') ? { status: 503 } : undefined)
  await ask.click()
  await expect(killed).toContainText(say('profile.normals.failed'), { timeout: 30_000 })
  riot.fault = undefined
  await expect(ask).toHaveText(say('data.tryAgain'))
  await ask.click()
  await expect(killed).toContainText('12 of 15 games', { timeout: 30_000 })
  await expect(killed).toContainText('Ganked: 1.00 a game')
  await expect(ask).toHaveCount(0)
  await stop()
})

test('@spec STAT-044.S6 loading is shown and can be stopped, and needs a key', async () => {
  const old = { patch: '15.20', startedAt: Date.now() - 100 * DAY }
  const { riot, page, stop } = await withGames([...laneGames(90, old), ...laneGames(1, { role: 'TOP' })], ['Birke'], { before: early, withGold: false })
  await open(page)
  await choosePeriod(page, 'all')
  await role(page, 'Mid').click()
  const killed = box(page, say('strengths.killed'))
  const ask = killed.getByRole('button')
  await expect(ask).toHaveText('Ask Riot for 90 games')
  await ask.focus()
  await page.keyboard.press('Enter')
  await expect(ask).toHaveText(say('profile.normals.stop'))
  await expect(killed.getByRole('progressbar')).toBeVisible()
  await expect(killed).toContainText(/\d+ of 90 loaded, (about|less than) \d+ min left/, { timeout: 30_000 })
  await ask.click()
  await expect(ask).toHaveText(/^Ask Riot for \d+ games$/)

  riot.fault = (host) => (host === 'dragon' ? undefined : { status: 401 })
  await page.getByRole('contentinfo').getByRole('button', { name: say('sync.start') }).click()
  await expect(killed).toContainText(say('profile.normals.key'), { timeout: 30_000 })
  await expect(ask).toHaveCount(0)
  await stop()
})

test('@spec STAT-044.S2 a jungler is only solo killed', async () => {
  const { page, stop } = await withGames(laneGames(42, { role: 'JUNGLE', championId: NUNU, more: undefined }), ['Birke'], { before: early })
  await open(page)
  const killed = box(page, say('strengths.killed_jungle'))
  await expect(killed).toContainText('Solo killed')
  await expect(killed).not.toContainText('Ganked')
  // A jungler has no lane, and an opponent in the jungle.
  await expect(measures(page)).toContainText(say('strengths.group.lane_jungle'))
  await expect(measures(page)).toContainText(say('strengths.rival_jungle'))
  await expect(measures(page)).toContainText('Not measured as Jungle: Solo kills, Objective participation')
  await stop()
})

test('@spec STAT-039.S3 STAT-037.S8 several accounts carry the mark in every box', async () => {
  const { app, page, stop } = await withGames(CLEAR, ['Sturmwolkenahorn', 'Birke', 'Rowan'], { before: early })
  await open(page)
  await expect(head(page)).toContainText(/3 accounts, 142 games as Mid since/)
  const boxes = [say('strengths.first'), say('strengths.title'), say('strengths.against'), say('strengths.champions'), say('strengths.killed')]
  for (const title of boxes) await expect(box(page, title)).toContainText('Combined, 3 accounts')
  await pictures(app, page, 'three', [960, 1366, 1920])
  await showGerman(page)
  await page.getByRole('navigation').getByRole('button', { name: 'Stärken', exact: true }).click()
  await expect(main(page)).toContainText('Daran zuerst arbeiten')
  await pictures(app, page, 'three-de')
  await stop()
})

/** In the data file of a running app. */
function change(folder: string, sql: string) {
  const db = new Database(dataFile(folder))
  db.exec(sql)
  db.close()
}

/** No stored game is gone through until the test lets it. */
const HELD = ['create trigger held_match before update of measured on match', 'create trigger held_measure before insert on match_measure'].map((trigger) => `${trigger} begin select raise(ignore); end;`).join(' ')

test('@spec STAT-040.S10 STAT-044.S9 stored games that are still to be gone through are counted, and the numbers grow by themselves', async () => {
  const first = await withGames(laneGames(25, { more: undefined }), ['Birke'], { before: early })
  await first.stop({ keepRiot: true })
  // As a data file from before the page was there, in which the app gets nowhere until the test lets it.
  change(first.folder, `delete from match_measure; delete from match_kills; update match set measured = 0; ${HELD}`)
  const { page, stop } = await launch(first.folder, first.riot.url)
  await open(page)
  await expect(head(page)).toContainText('0 of 25 games as Mid')
  await expect(main(page)).toContainText('25 stored games are still to go through')
  await expect(box(page, say('strengths.first'))).toHaveCount(0)
  // The measures are there, and the stored courses not yet: nothing is offered or called gone.
  change(first.folder, "create trigger held_kills before insert on match_kills begin select raise(ignore); end; drop trigger held_match; drop trigger held_measure;")
  await expect(head(page)).toContainText('25 games as Mid', { timeout: 30_000 })
  const killed = box(page, say('strengths.killed'))
  await expect(killed).toContainText('Still counting 25 stored games.')
  await expect(killed).not.toContainText('usable')
  await expect(killed.getByRole('button')).toHaveCount(0)
  change(first.folder, 'drop trigger held_kills')
  await expect(killed).toContainText('25 of 25 games', { timeout: 30_000 })
  await expect(killed).not.toContainText('Still counting')
  await expect(main(page)).not.toContainText('still to go through')
  await stop()
  first.riot.close()
})

test('@spec STAT-039.S6 STAT-042.S5 nobody to compare with, and nobody who is worse or better in record and gold', async () => {
  const nobody = lanes(0).map((side, i) => (i === 5 ? { ...side, teamPosition: '' } : side))
  const { page, stop } = await withGames([...laneGames(10, { against: { MIDDLE: ZED } }), ...laneGames(2, { queue: FLEX, more: nobody })])
  await open(page)
  await expect(box(page, say('strengths.against'))).toContainText(say('strengths.against.nobody'))
  await queueTab(page, 'Flex').click()
  await expect(main(page).getByRole('heading', { name: say('stat.empty.noOpponent.title') })).toBeVisible()
  // It would change nothing.
  await expect(main(page).getByRole('button', { name: say('stat.empty.showAll') })).toHaveCount(0)
  await stop()
})

test('@spec SET-013.S3 SET-013.S5 more than 15 champions scroll inside, and the names and headings stay', async () => {
  const many = ALL_CHAMPIONS.slice(0, 16).flatMap(({ key }) => laneGames(20, { championId: Number(key), minutes: 14 }))
  const { app, page, stop } = await withGames(many)
  await open(page)
  const table = page.getByRole('group', { name: say('strengths.champions'), exact: true })
  await expect(table.locator('tbody tr')).toHaveCount(17)
  await table.focus()
  await page.keyboard.press('End')
  await expect(table.locator('tbody tr').last()).toBeInViewport({ ratio: 0.9 })
  await expect(table.getByRole('button', { name: say('stat.by.champion'), exact: true })).toBeInViewport({ ratio: 0.9 })
  const { shown, whole } = await table.evaluate((element) => ({ shown: element.clientHeight, whole: element.scrollHeight }))
  expect(shown).toBeLessThan(whole)
  await pictures(app, page, 'many', [960, 1366])
  await stop()
})

test('@spec STAT-039.S4 STAT-015.S3 a player of a team has the same page beside the profile', async () => {
  const { app, page, stop } = await withSeed((folder, riot) =>
    seedTeams(folder, riot, [
      {
        ...{ kind: 'enemy', name: 'Owls' },
        players: [
          {
            ...{ name: 'Sturmwolkenahorn', role: 'MIDDLE' as const },
            games: [
              { champion: AHRI, games: 30, wins: 10, against: { MIDDLE: ZED }, more: (n) => lanes(n, { cs10: 58, deaths: 7 }) },
              { champion: AHRI, games: 14, wins: 10, more: (n) => lanes(n, { cs10: 58, deaths: 7 }) },
              { champion: DARIUS, games: 6, wins: 3, role: 'TOP' as const },
            ],
            second: { name: 'Rowansmurf', level: 40, games: [{ champion: VIKTOR, games: 3, wins: 1 }] },
          },
          { name: 'Ann', role: 'TOP' as const, games: [] },
        ],
      },
    ]),
  )
  await openTeamPage(page, 'Teams')
  await main(page).locator('.teams-who', { hasText: /^Sturmwolkenahorn$/ }).first().click()
  const views = main(page).getByRole('group', { name: say('profile.view') }).getByRole('button')
  await expect(views).toHaveText(['Profile', 'All accounts', 'Strengths'])
  await views.nth(2).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Sturmwolkenahorn', exact: true })).toBeVisible()
  await expect(views.nth(2)).toHaveAttribute('aria-pressed', 'true')
  await expect(head(page)).toContainText(/2 accounts, 47 games as Mid/)
  await expect(box(page, say('strengths.first'))).toContainText(/Deaths: \d\.\d more a game than the opponents/)
  await expect(box(page, 'What Sturmwolkenahorn struggles against')).toBeVisible()
  await expect(measures(page)).toContainText(say('strengths.rival_profile'))
  await pictures(app, page, 'player')
  // The counter pick, and back to this tab. spec: SET-034.S3
  await box(page, 'What Sturmwolkenahorn struggles against').locator('tbody button').first().click()
  await expect(page.getByRole('heading', { level: 1, name: say('nav.counter') })).toBeVisible()
  await page.getByRole('button', { name: say('nav.back') }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Sturmwolkenahorn', exact: true })).toBeVisible()
  await expect(views.nth(2)).toHaveAttribute('aria-pressed', 'true')

  // With ticks, a queue and a role of its own.
  await page.getByRole('navigation').getByRole('checkbox', { name: /Rowansmurf/ }).uncheck()
  await expect(head(page)).toContainText(/1 account, 44 games as Mid/)
  await role(page, 'Top').click()
  await expect(head(page)).toContainText('6 games as Top')
  await role(page, 'Mid').click()

  const compared = box(page, 'Champions of Sturmwolkenahorn compared')
  await compared.getByRole('button', { name: 'Ahri' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Ahri' })).toBeVisible()
  await page.getByRole('button', { name: say('nav.back') }).click()
  await expect(views.nth(2)).toHaveAttribute('aria-pressed', 'true')
  await expect(head(page)).toContainText('44 games as Mid')
  await views.nth(0).click()
  await expect(champions(page)).toContainText('Ahri')
  await expect(views.nth(0)).toHaveAttribute('aria-pressed', 'true')
  await stop()
})

/** Three are behind with deaths and two with the CS, one has few games, and with one nothing stands out. */
const five = (kind: 'own' | 'enemy', name: string): Parameters<typeof seedTeams>[2][number] => ({
  ...{ kind, name },
  players: [
    { name: 'Granitkopf', role: 'TOP', games: [{ champion: DARIUS, games: 42, wins: 21, took: TOOK, more: (n) => lanes(n, { cs10: 58, deaths: 7, share: 0.3, cs: 140 }) }] },
    { name: 'Flechte', role: 'JUNGLE', games: [{ champion: AHRI, games: 41, wins: 20, took: TOOK, more: (n) => lanes(n, { deaths: 7, vision: 30, share: 0.3 }) }] },
    { name: 'Sturmwolkenahorn', role: 'MIDDLE', games: [{ champion: NUNU, games: 44, wins: 22, took: TOOK, more: (n) => lanes(n, { cs10: 58, deaths: 7, cs: 140 }) }] },
    { name: 'Firn', role: 'BOTTOM', games: [{ champion: LUX, games: 12, wins: 6, took: TOOK, more: (n) => lanes(n, { deaths: 9 }) }] },
    { name: 'Gemse', role: 'UTILITY', games: [{ champion: LUX, games: 45, wins: 22, took: TOOK, more: (n) => lanes(n) }] },
  ],
})

test('@spec SCOUT-050.S3 games that are still to go through are not called missing', async () => {
  let data = ''
  const { page, stop } = await withSeed(async (folder, riot) => {
    await seedTeams(folder, riot, [five('enemy', 'Owls')])
    data = folder
    change(folder, `delete from match_measure; update match set measured = 0; ${HELD}`)
  })
  await openTeamPage(page, 'Teams')
  await main(page).locator('.teams-list').getByRole('button', { name: /Owls/ }).click()
  await main(page).locator('.teams-open > header').getByRole('button', { name: say('nav.strengths'), exact: true }).click()
  const table = box(page, say('strengths.team'))
  await expect(table).toContainText('184 stored games still to go through')
  await expect(table.locator('.sums')).toHaveText(say('strengths.team.shared.waiting'))
  await expect(table.locator('td.last')).toHaveText(Array(5).fill(say('strengths.team.waiting')))
  await expect(table).not.toContainText('missing')
  // Everybody but the support, whose games are the last in the row: what is found by then is not the whole answer.
  const last = "in (select match_id from match_player where account_id is not null and role = 'UTILITY') begin select raise(ignore); end;"
  change(data, `create trigger held_last before insert on match_measure when new.match_id ${last} create trigger held_last_match before update of measured on match when new.id ${last} drop trigger held_match; drop trigger held_measure;`)
  await expect(table).toContainText('45 stored games still to go through', { timeout: 30_000 })
  await expect(table.locator('.sums')).toHaveText(/^Still counting\. So far behind in more than one role: Deaths \(Granitkopf/)
  await expect(table.locator('td.last').nth(3)).toHaveText('8 games missing')
  await expect(table.locator('td.last').nth(4)).toHaveText(say('strengths.team.waiting'))
  change(data, 'drop trigger held_last; drop trigger held_last_match')
  await expect(table.locator('.sums')).toHaveText(/^Behind in more than one role: Deaths \(Granitkopf/, { timeout: 30_000 })
  await expect(table.locator('td.last').nth(4)).toHaveText(say('strengths.team.nothing'), { timeout: 30_000 })
  await expect(table).not.toContainText('still')
  await stop()
})

test('@spec SCOUT-050.S1 SCOUT-050.S2 SCOUT-050.S3 SCOUT-050.S4 SCOUT-050.S5 SCOUT-050.S6 SET-013.S1 SET-013.S2 the five of a team side by side', async () => {
  test.setTimeout(120_000)
  const { app, page, stop } = await withSeed((folder, riot) =>
    seedTeams(folder, riot, [
      five('enemy', 'Owls'),
      { kind: 'own', name: '', players: [{ name: 'Ann', role: 'TOP', games: [{ champion: DARIUS, games: 3, wins: 1 }] }] },
    ]),
  )
  await openTeamPage(page, 'Teams')
  const team = (name: string) => main(page).locator('.teams-list').getByRole('button', { name: new RegExp(name) })
  await team('Owls').click()
  const opens = main(page).locator('.teams-open > header').getByRole('button', { name: say('nav.strengths'), exact: true })
  await expect(opens).toHaveAttribute('aria-expanded', 'false')
  await opens.focus()
  await page.keyboard.press('Enter')
  await expect(opens).toHaveAttribute('aria-expanded', 'true')
  const table = box(page, say('strengths.team'))
  const of = (name: string) => table.getByRole('row').filter({ has: page.getByRole('rowheader', { name: new RegExp(name) }) })
  await expect(table.getByRole('rowheader')).toHaveText([/Top.*Granitkopf/, /Jungle.*Flechte/, /Mid.*Sturmwolkenahorn/, /Bot.*Firn/, /Support.*Gemse/])
  await expect(of('Granitkopf').getByRole('cell').first()).toHaveText('42')
  // Every one of them, however many there are.
  const two = '(Granitkopf and Sturmwolkenahorn)'
  const line = (await table.locator('.sums').innerText()).replace('Behind in more than one role: ', '').split(' · ')
  expect(line[0]).toBe('Deaths (Granitkopf, Flechte, and Sturmwolkenahorn)')
  expect(line.slice(1).toSorted()).toEqual([`CS at 10 ${two}`, `CS/min after 10 ${two}`, 'Kill participation (Granitkopf and Flechte)'])
  // Too few games: no verdict, and how many are missing.
  await expect(of('Firn').locator('.clear')).toHaveCount(0)
  await expect(of('Firn')).toContainText('8 games missing')
  await expect(of('Gemse')).toContainText(say('strengths.team.nothing'))
  await expect(of('Gemse').locator('td', { hasText: '·' }).first()).toHaveAttribute('title', 'Not measured as Support')
  await expect(table.locator('.foot')).toContainText('not measured in this role')
  // By each column, and with the third click in the order of the roles again. spec: SET-013.S1, SET-013.S2
  const names = () => table.locator('tbody .name').allTextContents()
  const sorts = (name: string) => table.getByRole('columnheader').getByRole('button', { name, exact: true })
  const roles = ['Granitkopf', 'Flechte', 'Sturmwolkenahorn', 'Firn', 'Gemse']
  await sorts('Games').click()
  expect(await names()).toEqual(['Gemse', 'Sturmwolkenahorn', 'Granitkopf', 'Flechte', 'Firn'])
  await sorts('Games').click()
  expect(await names()).toEqual(['Firn', 'Flechte', 'Granitkopf', 'Sturmwolkenahorn', 'Gemse'])
  await sorts('Games').click()
  expect(await names()).toEqual(roles)
  // It is not measured for a support, who stays at the end in both directions.
  await sorts('CS at 10').click()
  expect(await names()).toEqual(['Flechte', 'Firn', 'Sturmwolkenahorn', 'Granitkopf', 'Gemse'])
  await sorts('CS at 10').click()
  expect(await names()).toEqual(['Granitkopf', 'Sturmwolkenahorn', 'Firn', 'Flechte', 'Gemse'])
  await sorts('CS at 10').click()
  expect(await names()).toEqual(roles)
  await sorts('Player').click()
  expect(await names()).toEqual(['Firn', 'Flechte', 'Gemse', 'Granitkopf', 'Sturmwolkenahorn'])
  // Whoever has nothing to work on stands at the end.
  await resize(app, 1366, 768)
  await sorts('Weak spot').click()
  expect((await names()).slice(3)).toEqual(['Firn', 'Gemse'])
  await sorts('Weak spot').click()
  expect((await names()).slice(3)).toEqual(['Firn', 'Gemse'])
  await sorts('Weak spot').click()
  expect(await names()).toEqual(roles)
  await resize(app, 1366, 768)
  // The last column, and in a small window the same words below the name.
  await expect(table.getByRole('columnheader').last()).toHaveText('Weak spot')
  await expect(of('Granitkopf').locator('.workOn')).toHaveCount(1)
  await expect(of('Granitkopf').getByRole('cell').last()).toContainText('CS/min after 10')
  await resize(app, 960, 700)
  await expect(table.getByRole('columnheader', { name: 'Weak spot' })).toBeHidden()
  await expect(of('Granitkopf').getByRole('rowheader')).toContainText('Weak spot: CS/min after 10')
  await pictures(app, page, 'team')

  // It stays open for the next team, and the own one has something to work on.
  await resize(app, 1366, 768)
  await team(say('teams.own')).click()
  await expect(table.getByRole('columnheader').last()).toHaveText('Work on first')
  await expect(table.getByRole('rowheader')).toHaveText([/Top.*Ann/, /Nobody plays Jungle/, /Nobody plays Mid/, /Nobody plays Bot/, /Nobody plays Support/])
  await expect(table.locator('.sums')).toHaveText('No measure is behind in more than one role.')
  // A role that nobody plays stands at the end in both directions.
  for (let click = 0; click < 2; click++) {
    await sorts('Games').click()
    await expect(table.getByRole('rowheader').first()).toContainText('Ann')
  }
  await sorts('Games').click()
  await pictures(app, page, 'team-own', [1366])

  // A name opens the strengths of this player in the role, also when the tab was there before.
  await team('Owls').click()
  await table.getByRole('button', { name: 'Granitkopf', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Granitkopf', exact: true })).toBeVisible()
  await expect(head(page)).toContainText('1 account, 42 games as Top')
  await main(page).getByRole('group', { name: say('profile.view') }).getByRole('button', { name: say('profile.view.profile') }).click()
  await expect(champions(page)).toBeVisible()
  await leaveTab(page)
  await expect(opens).toHaveAttribute('aria-expanded', 'true')
  await table.getByRole('button', { name: 'Granitkopf', exact: true }).click()
  await expect(head(page)).toContainText('1 account, 42 games as Top')
  await leaveTab(page)
  await opens.click()
  await expect(table).toHaveCount(0)

  await showGerman(page)
  await page.getByRole('group', { name: TEXTS.de['nav.area']! }).getByRole('button', { name: 'Team', exact: true }).click()
  await page.getByRole('navigation').getByRole('button', { name: 'Teams', exact: true }).click()
  await team('Owls').click()
  await main(page).locator('.teams-open > header').getByRole('button', { name: 'Stärken', exact: true }).click()
  await expect(main(page)).toContainText('Schwachstelle: CS/min nach 10')
  await pictures(app, page, 'team-de')
  await stop()
})
