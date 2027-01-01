// The page Strengths: for me, and for a player of a team. spec: STAT-039 to STAT-044
import Database from 'better-sqlite3'
import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import type { FakeRiot } from '../fakeRiot'
import { dataFile, launch } from './helpers'
import { laneGames, lanes } from './laneSeed'
import { withGames } from './seed'
import { champions, choosePeriod, chosenQueue, cutOff, openSolo, openTeamPage, periodButton, queueTab, resize, say, seedTeams, showGerman, TEXTS, withSeed } from './teamSeed'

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
  ...laneGames(24, { championId: NUNU, against: { MIDDLE: SYNDRA }, gold: -2_400, win: false }, { cs10: 58, deaths: 7, vision: 30, solo: 1 }),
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

  // From the call to its row, by keyboard.
  await deaths.focus()
  await page.keyboard.press('Enter')
  const name = row(page, 'deaths').getByRole('button')
  await expect(name).toBeFocused()
  await expect(name).toHaveAttribute('aria-pressed', 'true')
  await expect(name).toBeInViewport()
  const compared = box(page, say('strengths.champions'))
  await expect(compared).toContainText('Deaths: on every champion with 40 games: Ahri, Viktor, and Sylas')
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
    ...laneGames(41, { role: 'TOP', championId: DARIUS }),
    ...[ZED, YASUO, LUX].flatMap((enemy) => laneGames(4, { role: 'BOTTOM', against: { BOTTOM: enemy } }, { deaths: 9 })),
  ])
  await open(page)
  await role(page, 'Bot').click()
  const first = box(page, say('strengths.first.few'))
  await expect(first).toContainText(/28\s*games missing/)
  await expect(first).toContainText('12 of 40 games as Bot')
  await expect(row(page, 'deaths')).toContainText(say('strengths.verdict.few'))
  await expect(row(page, 'deaths')).toContainText('–')
  await expect(box(page, say('strengths.against'))).toContainText(say('strengths.against.none'))
  await pictures(app, page, 'few', [960, 1366])

  await first.getByRole('button', { name: 'Top: 41 games' }).click()
  await expect(head(page)).toContainText('41 games as Top')
  await role(page, 'Bot').click()
  await first.getByRole('button', { name: 'All stored games: 52' }).click()
  await expect(head(page)).toContainText('52 games as Bot')
  await expect(periodButton(page).filter({ visible: true })).toHaveText(/All games/)
  await expect(first).toHaveCount(0)
  await stop()
})

test('@spec STAT-042.S1 STAT-042.S2 STAT-042.S3 who the player struggles against, and the way to the counter pick', async () => {
  const { page, stop } = await withGames(CLEAR)
  await open(page)
  const against = box(page, say('strengths.against'))
  const syndra = against.getByRole('row').filter({ hasText: 'Syndra' })
  await expect(syndra).toContainText(/0–24-30-1'820/)
  await expect(against).toContainText(say('strengths.against.best'))
  await syndra.getByRole('button', { name: 'Syndra' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: say('nav.counter') })).toBeVisible()
  await expect(main(page)).toContainText('Syndra')
  await expect(main(page).getByLabel(say('filter.role'), { exact: true }).locator('option:checked')).toHaveText('Mid')
  await stop()
})

test('@spec STAT-015.S2 STAT-015.S3 STAT-015.S4 STAT-043.S2 STAT-043.S3 STAT-043.S4 the champions side by side, and the page of one', async () => {
  const { page, stop } = await withGames(CLEAR)
  await open(page)
  const compared = box(page, say('strengths.champions'))
  const nunu = compared.getByRole('row').filter({ hasText: 'Nunu & Willump' })
  // Too few games for a verdict, so there is no sign and no colour.
  await expect(nunu).toContainText('24')
  await expect(nunu).not.toContainText(/▲|▼/)
  const ahri = compared.getByRole('row').filter({ hasText: 'Ahri' })
  await expect(ahri.getByText(say('strengths.verdict.weakness'), { exact: true }).first()).toBeAttached()
  await expect(ahri).toContainText('▼')
  await expect(compared.getByRole('row').nth(1)).toContainText(/All\s*152/)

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
  await expect(killed).toContainText('Riot no longer has the course of 3 games.')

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
  await expect(measures(page)).toContainText('Not measured as Jungle: Solo kills')
  await stop()
})

test('@spec STAT-039.S3 STAT-037.S8 several accounts carry the mark in every box', async () => {
  const { app, page, stop } = await withGames(CLEAR, ['Sturmwolkenahorn', 'Birke', 'Rowan'], { before: early })
  await open(page)
  await expect(head(page)).toContainText(/3 accounts, 152 games as Mid since/)
  const boxes = [say('strengths.first'), say('strengths.title'), say('strengths.against'), say('strengths.champions'), say('strengths.killed')]
  for (const title of boxes) await expect(box(page, title)).toContainText('Combined, 3 accounts')
  await pictures(app, page, 'three', [960, 1366, 1920])
  await showGerman(app, page)
  await page.getByRole('navigation').getByRole('button', { name: 'Stärken', exact: true }).click()
  await expect(main(page)).toContainText('Daran zuerst arbeiten')
  await pictures(app, page, 'three-de')
  await stop()
})

test('@spec STAT-040.S10 stored games that are still to be gone through are counted, and the numbers grow by themselves', async () => {
  const first = await withGames([...laneGames(260, { minutes: 20 }), ...laneGames(1)])
  await first.stop({ keepRiot: true })
  // As a data file from before the page was there.
  const db = new Database(dataFile(first.folder))
  db.exec('delete from match_measure; update match set measured = 0')
  db.close()
  const { page, stop } = await launch(first.folder, first.riot.url)
  await open(page)
  await expect(main(page)).toContainText(/\d+ stored games? still to go through|are still to go through/)
  await expect(head(page)).toContainText('261 games as Mid', { timeout: 60_000 })
  await expect(main(page)).not.toContainText('still to go through')
  await stop()
  first.riot.close()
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
              { champion: AHRI, games: 44, wins: 20, more: (n) => lanes(n, { cs10: 58, deaths: 7 }) },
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
  const views = main(page).getByRole('group', { name: say('strengths.pages') }).getByRole('button')
  await expect(views).toHaveText(['Profile', 'Strengths'])
  await views.nth(1).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Sturmwolkenahorn', exact: true })).toBeVisible()
  await expect(views.nth(1)).toHaveAttribute('aria-pressed', 'true')
  await expect(head(page)).toContainText(/2 accounts, 47 games as Mid/)
  await expect(box(page, say('strengths.first'))).toContainText(/Deaths: \d\.\d more a game than the opponents/)
  await expect(box(page, 'What Sturmwolkenahorn struggles against')).toBeVisible()
  await expect(measures(page)).toContainText(say('strengths.rival_profile'))
  await pictures(app, page, 'player')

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
  await expect(views.nth(1)).toHaveAttribute('aria-pressed', 'true')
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
    { name: 'Granitkopf', role: 'TOP', games: [{ champion: DARIUS, games: 42, wins: 21, more: (n) => lanes(n, { cs10: 58, deaths: 7 }) }] },
    { name: 'Flechte', role: 'JUNGLE', games: [{ champion: AHRI, games: 41, wins: 20, more: (n) => lanes(n, { deaths: 7, vision: 30 }) }] },
    { name: 'Sturmwolkenahorn', role: 'MIDDLE', games: [{ champion: NUNU, games: 44, wins: 22, more: (n) => lanes(n, { cs10: 58, deaths: 7 }) }] },
    { name: 'Firn', role: 'BOTTOM', games: [{ champion: LUX, games: 12, wins: 6, more: (n) => lanes(n, { deaths: 9 }) }] },
    { name: 'Gemse', role: 'UTILITY', games: [{ champion: LUX, games: 45, wins: 22, more: (n) => lanes(n) }] },
  ],
})

test('@spec SCOUT-050.S1 SCOUT-050.S2 SCOUT-050.S3 SCOUT-050.S4 SCOUT-050.S5 SCOUT-050.S6 the five of a team side by side', async () => {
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
  await expect(table.locator('.sums')).toHaveText(/^Behind in more than one role: Deaths \(Granitkopf, Flechte, and Sturmwolkenahorn\) · CS at 10 \(Granitkopf and Sturmwolkenahorn\)$/)
  // Too few games: no verdict, and how many are missing.
  await expect(of('Firn').locator('.clear')).toHaveCount(0)
  await expect(of('Firn')).toContainText('28 games missing')
  await expect(of('Gemse')).toContainText(say('strengths.team.nothing'))
  await expect(of('Gemse').locator('td', { hasText: '·' }).first()).toHaveAttribute('title', 'Not measured as Support')
  await expect(table.locator('.foot')).toContainText('not measured in this role')
  await resize(app, 1366, 768)
  // The last column, and in a small window the same words below the name.
  await expect(table.getByRole('columnheader').last()).toHaveText('Weak spot')
  await expect(of('Granitkopf').locator('.workOn')).toHaveCount(1)
  await expect(of('Granitkopf').getByRole('cell').last()).toContainText('CS at 10')
  await resize(app, 960, 700)
  await expect(table.getByRole('columnheader', { name: 'Weak spot' })).toBeHidden()
  await expect(of('Granitkopf').getByRole('rowheader')).toContainText('Weak spot: CS at 10')
  await pictures(app, page, 'team')

  // It stays open for the next team, and the own one has something to work on.
  await resize(app, 1366, 768)
  await team(say('teams.own')).click()
  await expect(table.getByRole('columnheader').last()).toHaveText('Work on first')
  await expect(table.getByRole('rowheader')).toHaveText([/Top.*Ann/, /Nobody plays Jungle/, /Nobody plays Mid/, /Nobody plays Bot/, /Nobody plays Support/])
  await expect(table.locator('.sums')).toHaveText('No measure is behind in more than one role.')
  await pictures(app, page, 'team-own', [1366])

  // A name opens the strengths of this player in the role, also when the tab was there before.
  await team('Owls').click()
  await table.getByRole('button', { name: 'Granitkopf', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Granitkopf', exact: true })).toBeVisible()
  await expect(head(page)).toContainText('1 account, 42 games as Top')
  await main(page).getByRole('group', { name: say('strengths.pages') }).getByRole('button', { name: say('strengths.view.profile') }).click()
  await expect(champions(page)).toBeVisible()
  await page.getByRole('button', { name: say('nav.back') }).click()
  await expect(opens).toHaveAttribute('aria-expanded', 'true')
  await table.getByRole('button', { name: 'Granitkopf', exact: true }).click()
  await expect(head(page)).toContainText('1 account, 42 games as Top')
  await page.getByRole('button', { name: say('nav.back') }).click()
  await opens.click()
  await expect(table).toHaveCount(0)

  await showGerman(app, page)
  await page.getByRole('group', { name: TEXTS.de['nav.area']! }).getByRole('button', { name: 'Team', exact: true }).click()
  await page.getByRole('navigation').getByRole('button', { name: 'Teams', exact: true }).click()
  await team('Owls').click()
  await main(page).locator('.teams-open > header').getByRole('button', { name: 'Stärken', exact: true }).click()
  await expect(main(page)).toContainText('Schwachstelle: CS bei 10')
  await pictures(app, page, 'team-de')
  await stop()
})
