// One game in detail (SCR-game), opened from a list of games. spec: GAME
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import Database from 'better-sqlite3'
import type { FakeRiot, GameOptions } from '../fakeRiot'
import { dataFile } from './helpers'
import { withGames } from './seed'
import { cardOf, choosePeriod, closesTab, cutOff, leaveTab, openSolo, openTeamPage, playersOf, resize, say, scrollDown, seedTeams, showGerman, teamRow, withSeed, type SeedTeam } from './teamSeed'

const [AHRI, ZED, DARIUS] = [103, 238, 122]

/** Numbers of all ten, the first player being the own one. */
const ten = (gold: number, damage = 1): Record<string, unknown>[] =>
  Array.from({ length: 10 }, (_, i) => ({
    ...{ goldEarned: i === 0 ? gold : 8_000 + i * 600, totalDamageDealtToChampions: damage * (i === 0 ? 24_000 : 9_000 + i * 2_100), damageDealtToTurrets: i * 900 },
    ...{ damageDealtToObjectives: i * 2_000 + 900, totalDamageTaken: 14_000 + i * 1_700, damageSelfMitigated: 9_000 + i * 2_000, timeCCingOthers: 8 + i * 3 },
    ...{ wardsPlaced: 9 + i, wardsKilled: i % 4, visionWardsBoughtInGame: i % 3, totalTimeSpentDead: 60 + i * 17, totalHealsOnTeammates: i * 400, totalDamageShieldedOnTeammates: i * 100 },
    challenges: { soloKills: i % 3, maxCsAdvantageOnLaneOpponent: 5 + i * 4 },
  }))
const mid = (gold: number, more: GameOptions = {}): GameOptions => ({
  ...{ championId: AHRI, role: 'MIDDLE', against: { MIDDLE: ZED }, minutes: 30, win: true, kills: 9, deaths: 2, assists: 8, cs: 231, vision: 24, more: ten(gold) },
  ...more,
})

const main = (page: Page) => page.getByRole('main')
const heading = (page: Page) => main(page).getByRole('heading', { level: 1 })
/** It has another title on the page of a champion. */
const list = (page: Page) => page.locator('section:has(.games.recent)').filter({ visible: true })
const rows = (page: Page) => list(page).locator('tbody tr')
const button = (page: Page, key: string, values = {}) => main(page).getByRole('button', { name: say(key, values), exact: true })
const back = (page: Page) => button(page, 'nav.back')
const tabs = (page: Page) => page.locator('.tabRow > span')
const against = (score: string) => `${say('game.tab', { name: 'Ahri', enemy: 'Zed' })} ${score}`
const teams = (page: Page) => page.getByRole('region', { name: say('game.view.teams'), exact: true })
const names = (page: Page) => teams(page).locator('tbody [data-column="champion"] .champion').allTextContents()
const result = (page: Page) => page.locator('.gd-result')
const sums = (page: Page) => page.getByRole('region', { name: say('game.summary'), exact: true })
const lineup = (page: Page) => page.getByRole('region', { name: say('game.lineup'), exact: true })
const graph = (page: Page) => page.locator('.gd-graph')
const bars = (page: Page) => graph(page).locator('.gd-row')
const mine = (page: Page) => graph(page).locator('.gd-me')
const about = (page: Page) => graph(page).locator('.gd-about')
const value = (page: Page, key: string) => page.locator('.gd-values label').filter({ has: page.getByText(say(key), { exact: true }) })
const scrolled = (page: Page) => main(page).evaluate((frame) => Math.round(frame.scrollTop))

async function fits(app: ElectronApplication, page: Page, name: string) {
  for (const [width, height] of [[960, 640], [1366, 768], [1920, 1080]] as const) {
    await resize(app, width, height)
    await page.waitForTimeout(150)
    expect.soft(await cutOff(page), `${name} at ${width}`).toEqual([])
    if (process.env.LTP_SHOTS) await page.screenshot({ path: `${process.env.LTP_SHOTS}/${name}-${width}.png` })
  }
}

test('@spec GAME-001.S1 GAME-001.S2 GAME-001.S3 GAME-001.S4 GAME-001.S7 a game opens from the last games and from a champion, and everything is there again afterwards', async () => {
  test.setTimeout(100_000)
  const { riot, app, page, stop } = await withGames([mid(10_000, { win: false, queue: 440 }), ...Array.from({ length: 11 }, () => mid(10_000)), mid(13_000)])
  await resize(app, 960, 600)
  const asked = riot.requests.length
  await scrollDown(page)
  await rows(page).first().scrollIntoViewIfNeeded()
  const before = await scrolled(page)
  expect(before).toBeGreaterThan(0)

  // Anywhere on the row.
  await rows(page).first().locator('[data-column="score"]').click()
  await expect(heading(page)).toHaveText(say('game.title.against', { name: 'Ahri', enemy: 'Zed' }))
  const line = page.locator('.gd-line')
  for (const text of [say('stat.win'), '9 / 2 / 8', say('queue.solo'), say('role.MIDDLE'), say('game.minutes', { n: 30 })]) await expect(line).toContainText(text)
  await expect(heading(page)).toBeFocused()
  expect(await scrolled(page)).toBe(0)

  // Through the same list, to its end.
  await expect(button(page, 'game.newer')).toHaveAttribute('aria-disabled', 'true')
  for (let i = 0; i < 12; i++) await button(page, 'game.older').click()
  await expect(line).toContainText(say('queue.flex'))
  await expect(line).toContainText(say('stat.loss'))
  await expect(button(page, 'game.older')).toHaveAttribute('aria-disabled', 'true')
  await button(page, 'game.newer').click()
  await expect(line).toContainText(say('queue.solo'))
  // In its tab, without a way back.
  await expect(tabs(page)).toHaveCount(1)
  await expect(back(page)).toHaveCount(0)
  await closesTab(page).click()
  await expect(rows(page)).toHaveCount(13)
  expect(await scrolled(page)).toBe(before)

  // By keyboard, from the page of a champion: back to it, and from there to the profile.
  await page.getByRole('region', { name: 'Champions', exact: true }).getByRole('button', { name: 'Ahri' }).click()
  await expect(heading(page)).toHaveText('Ahri')
  const first = rows(page).first().getByRole('button', { name: `${say('stat.win')}: ${say('game.open')}`, exact: true })
  await first.focus()
  const onChampion = await scrolled(page)
  await page.keyboard.press('Enter')
  await expect(heading(page)).toHaveText(say('game.title.against', { name: 'Ahri', enemy: 'Zed' }))
  await closesTab(page).click()
  await expect(heading(page)).toHaveText('Ahri')
  expect(await scrolled(page)).toBe(onChampion)
  await expect(first).toBeFocused()

  // The other area in between takes nothing away: neither the order of the list nor the place.
  await back(page).click()
  const byScore = list(page).getByRole('button', { name: say('stat.recent.result') })
  await byScore.click()
  const sorted = await rows(page).first().innerText()
  await rows(page).nth(1).scrollIntoViewIfNeeded()
  const onProfile = await scrolled(page)
  await rows(page).nth(1).locator('[data-column="score"]').click()
  const area = (name: string) => page.getByRole('group', { name: 'Area' }).getByRole('button', { name, exact: true }).click()
  await area('Team')
  await area('Solo')
  await expect(page.locator('.gd-line')).toBeVisible()
  await closesTab(page).click()
  await expect(rows(page)).toHaveCount(13)
  expect(await rows(page).first().innerText()).toBe(sorted)
  expect(await scrolled(page)).toBe(onProfile)

  // The sidebar leads to its page, and the tab stays.
  await rows(page).first().locator('[data-column="score"]').click()
  await openSolo(page, say('nav.strengths'))
  await openSolo(page, say('nav.overview'))
  await expect(rows(page)).toHaveCount(13)
  await expect(tabs(page)).toHaveText([/Ahri/])
  expect(riot.requests.length).toBe(asked)
  await stop()
})

test('@spec GAME-002.S1 GAME-002.S2 GAME-002.S5 GAME-002.S6 GAME-002.S7 GAME-002.S8 GAME-007.S3 both teams in a table, and sorted as one list', async () => {
  const { app, page, stop } = await withGames([mid(9_000, { win: false, more: ten(9_000, 0) }), mid(13_000)])
  await rows(page).first().click()
  const team = teams(page).locator('.gd-team')
  await expect(team).toHaveText([`${say('game.own')}${say('stat.win')}`, `${say('game.enemy')}${say('stat.loss')}`])
  await expect(result(page)).toHaveText(say('stat.win'))
  await expect(result(page)).toHaveClass(/gd-won/)
  await expect(teams(page).locator('tbody tr:not(.gd-team)')).toHaveCount(10)
  const own = teams(page).locator('tr.gd-me')
  await expect(own).toHaveCount(1)
  for (const [column, text] of Object.entries({ champion: 'Ahri', name: 'Birke', score: '9 / 2 / 8', gold: "13'000", cs: '231', damage: "24'000", vision: '24' })) {
    await expect(own.locator(`[data-column="${column}"]`)).toContainText(text)
  }
  // The highest number of each column, in the score the kills.
  const marks = (column: string) => teams(page).locator(`[data-column="${column}"] mark`)
  for (const column of ['score', 'kp', 'gold', 'cs', 'damage', 'vision']) {
    const all = await teams(page).locator(`tbody [data-column="${column}"]`).allTextContents()
    const number = (text: string) => parseFloat(text.replaceAll("'", ''))
    const most = Math.max(...all.map(number))
    expect((await marks(column).allTextContents()).map(number), column).toEqual(all.map(number).filter((each) => each === most))
  }
  // The gold stands on a bar: the highest one fills it.
  const filled = await teams(page).locator('.gd-bar').evaluateAll((all) => all.map((bar) => Math.round((100 * bar.querySelector('i')!.getBoundingClientRect().width) / bar.getBoundingClientRect().width)))
  expect(filled).toHaveLength(10)
  expect(Math.max(...filled)).toBe(100)
  expect(filled).toContain(Math.round((100 * 13_000) / 13_400))
  // Every second row is lighter, and the two teams differ.
  const grounds = await teams(page).locator('tbody tr:not(.gd-team, .gd-me) td:first-child').evaluateAll((all) => all.map((cell) => getComputedStyle(cell).backgroundColor))
  expect(new Set(grounds).size).toBe(4)
  await fits(app, page, 'game-teams')
  const inLanes = await names(page)
  const gold = teams(page).getByRole('button', { name: say('game.short.gold'), exact: true })
  await gold.click()
  await expect(team).toHaveCount(0)
  const sums = (await teams(page).locator('tbody [data-column="gold"]').allTextContents()).map((each) => Number(each.replace(/\D/g, '')))
  expect(sums).toEqual(sums.toSorted((a, b) => b - a))
  await expect(teams(page).locator('tbody tr').first().locator('[data-column="gold"] mark')).toHaveCount(1)
  await gold.click()
  await gold.click()
  await expect(team).toHaveCount(2)
  expect(await names(page)).toEqual(inLanes)
  // A lost game, in which nobody has done any damage.
  await button(page, 'game.older').click()
  await expect(result(page)).toHaveText(say('stat.loss'))
  await expect(result(page)).toHaveClass(/gd-lost/)
  await expect(team).toHaveText([`${say('game.own')}${say('stat.loss')}`, `${say('game.enemy')}${say('stat.win')}`])
  await expect(marks('damage')).toHaveCount(0)
  await showGerman(page)
  await page.locator('.games.recent tbody tr').first().click()
  await fits(app, page, 'game-teams-de')
  await stop()
})

test('@spec GAME-003.S1 GAME-003.S2 GAME-003.S3 GAME-003.S4 GAME-003.S5 GAME-003.S7 GAME-003.S8 GAME-004.S1 GAME-004.S6 one value as bars, with what is usual for me', async () => {
  test.setTimeout(100_000)
  const { app, page, stop } = await withGames([...Array.from({ length: 6 }, () => mid(10_000)), mid(13_000)])
  await rows(page).first().click()
  await button(page, 'game.view.bars').click()
  await expect(graph(page).getByRole('heading')).toHaveText(say('game.value.gold'))
  await expect(bars(page)).toHaveCount(10)
  await expect(mine(page)).toContainText("13'000")
  // One has more: the last one, with 13'400.
  await expect(value(page, 'game.value.gold').locator('.gd-place')).toHaveText('2')
  await expect(mine(page).locator('.gd-usual')).toHaveCount(1)
  await expect(about(page)).toContainText("10'000, this game +3'000")
  await expect(about(page)).toContainText(say('game.against', { name: 'Zed' }))
  // At first only my lane, everybody in the place their number has among all ten.
  const on = graph(page).locator('.gd-row[aria-pressed="true"]')
  await expect(on.locator('.gd-who > span')).toHaveText(['Ahri', 'Zed'])
  await expect(graph(page).locator('.gd-track > i:not(.gd-usual)')).toHaveCount(2)
  const lines = () =>
    bars(page).evaluateAll((all) => all.map((each) => [each.querySelector('.gd-who')!.textContent, Math.round(each.getBoundingClientRect().top - all[0]!.getBoundingClientRect().top)]))
  const places = await lines()
  await fits(app, page, 'game-bars')
  await resize(app, 1366, 768)

  // In another form.
  await button(page, 'game.form.minute').click()
  await expect(mine(page)).toContainText('433')
  await expect(about(page)).toContainText('333, this game +100')
  await button(page, 'game.form.share').click()
  await expect(mine(page)).toContainText('%')
  await button(page, 'game.form.total').click()

  // A bar comes and goes, and nobody changes the place. The sums are those of the whole teams.
  await resize(app, 960, 640)
  const atFirst = await lines()
  expect(atFirst.map(([name]) => name)).toEqual(places.map(([name]) => name))
  const sum = graph(page).locator('.gd-sum')
  const all = await sum.innerText()
  await graph(page).locator('.gd-row[aria-pressed="false"]').first().click()
  await expect(on).toHaveCount(3)
  expect(await lines()).toEqual(atFirst)
  await mine(page).click()
  await expect(on).toHaveCount(2)
  await expect(mine(page).locator('.gd-usual')).toHaveCount(0)
  expect(await lines()).toEqual(atFirst)
  await button(page, 'game.all').click()
  await expect(on).toHaveCount(10)
  expect(await lines()).toEqual(atFirst)
  expect(await sum.innerText()).toBe(all)
  await fits(app, page, 'game-all')
  await button(page, 'game.lane').click()
  await expect(on.locator('.gd-who > span')).toHaveText(['Ahri', 'Zed'])

  // Lane by lane.
  await button(page, 'game.order.lane').click()
  await expect(graph(page).locator('.gd-lane')).toHaveCount(5)
  await expect(graph(page).getByRole('group', { name: say('role.MIDDLE') }).locator('.gd-row')).toHaveCount(2)
  await fits(app, page, 'game-lanes')

  // No sum of something that cannot be added up. The choice stays for the next game.
  await value(page, 'game.value.kp').click()
  await expect(sum).toHaveCount(0)
  await expect(button(page, 'game.form.minute')).toHaveCount(0)
  await button(page, 'game.older').click()
  await expect(graph(page).getByRole('heading')).toHaveText(say('game.value.kp'))
  // The newest one is among the others of this game, so here it is less than usual: the mark stands before the number.
  await value(page, 'game.value.gold').click()
  // The bar slides to its length.
  await expect(async () => {
    const [line, number] = await Promise.all([mine(page).locator('.gd-usual').boundingBox(), mine(page).locator('.gd-track .mono').boundingBox()])
    expect(number!.x).toBeGreaterThan(line!.x + line!.width)
  }).toPass({ timeout: 3_000 })
  await value(page, 'game.value.kp').click()
  await expect(graph(page).locator('.gd-lane')).toHaveCount(5)
  await showGerman(page)
  await page.locator('.games.recent tbody tr').first().click()
  await main(page).getByRole('button', { name: 'Ein Wert' }).click()
  await fits(app, page, 'game-bars-de')
  await stop()
})

test('@spec GAME-001.S5 GAME-003.S3 GAME-003.S6 GAME-004.S2 GAME-004.S4 GAME-005.S2 GAME-007.S2 GAME-007.S3 GAME-008.S5 GAME-009.S2 GAME-010.S6 too few games, a mode without lanes, a copy with fewer numbers, and Arena', async () => {
  test.setTimeout(100_000)
  const less = ten(12_000).map(({ totalDamageTaken: _taken, damageSelfMitigated: _blocked, timeCCingOthers: _control, ...rest }, i) => ({ ...rest, riotIdGameName: '', ...(i === 7 && { goldEarned: undefined }) }))
  const { page, stop } = await withGames([
    mid(13_000),
    mid(12_000, { more: less }),
    { queue: 450, role: '', championId: DARIUS, more: ten(9_000) },
    { queue: 1700, role: '', championId: DARIUS, more: [{ placement: 2 }] },
  ])
  await page.getByRole('checkbox', { name: say('profile.normals'), exact: true }).check()
  await expect(rows(page)).toHaveCount(4)
  await expect(rows(page).first().locator('.gd-open')).toHaveCount(0)
  await expect(rows(page).nth(1).locator('.gd-open')).toHaveCount(1)
  await rows(page).first().locator('[data-column="score"]').click()
  await expect(list(page)).toBeVisible()

  await rows(page).nth(1).locator('[data-column="score"]').click()
  await expect(heading(page)).toHaveText('Darius')
  // The sums, but no lanes, and all ten without one.
  await expect(sums(page).locator('.gd-split')).toHaveCount(2)
  await expect(sums(page).locator('.rift, .gd-lanes, .gd-none')).toHaveCount(0)
  await expect(lineup(page).locator('.gd-one')).toHaveCount(10)
  await expect(lineup(page).locator('.gd-role')).toHaveCount(0)
  await button(page, 'game.view.bars').click()
  await expect(bars(page)).toHaveCount(10)
  await expect(graph(page).locator('.gd-row[aria-pressed="true"]')).toHaveCount(10)
  await expect(button(page, 'game.order.lane')).toHaveCount(0)
  await expect(page.locator('.gd-usual')).toHaveCount(0)
  await expect(about(page)).toHaveText(say('game.click'))
  // Nor is there a lane to compare over the minutes.
  await button(page, 'game.view.time').click()
  await expect(field(page)).toBeVisible()
  await expect(page.getByRole('group', { name: say('game.lead.value'), exact: true })).toBeVisible()
  await expect(page.getByRole('group', { name: say('game.lead.sides'), exact: true })).toHaveCount(0)
  await expect(reading(page)).toContainText(say('game.own'))
  await expect(page.locator('.dm-box, .dm-band, .dm-number')).toHaveCount(0)
  await button(page, 'game.view.bars').click()
  await value(page, 'game.value.taken').click()

  // The next one has no such value.
  await button(page, 'game.older').click()
  await expect(page.getByText(say('game.less'))).toBeVisible()
  await expect(value(page, 'game.value.taken').getByRole('radio')).toBeDisabled()
  await expect(graph(page).getByRole('heading')).toHaveText(say('game.value.gold'))
  await expect(about(page)).toContainText('No usual value yet: 1 other game on Ahri Mid, 5 are needed.')
  await button(page, 'game.view.teams').click()
  await expect(teams(page).getByText('Stranger')).toHaveCount(0)
  await expect(teams(page).locator('[data-column="gold"]').filter({ hasText: say('source.none') })).toHaveCount(1)
  // One of the ten has no gold in it, so there is no sum.
  await expect(sums(page).locator('.gd-split')).toHaveCount(1)
  await expect(sums(page).locator('.gd-total').last().locator('b')).toHaveText([/–$/, /–$/])
  await stop()
})

test('@spec GAME-001.S6 a stored game that cannot be read says so, and the way back works', async () => {
  const { folder, page, stop } = await withGames([mid(12_000), mid(13_000)])
  const db = new Database(dataFile(folder))
  db.prepare('update match_raw set body = ? where match_id = (select id from match order by started_at desc limit 1)').run(Buffer.from('broken'))
  db.close()
  await rows(page).first().locator('[data-column="score"]').click()
  await expect(page.getByText(say('game.unreadable'))).toBeVisible()
  await expect(heading(page)).toHaveText(say('game.title'))
  await button(page, 'game.older').click()
  await expect(teams(page)).toBeVisible()
  await button(page, 'game.newer').click()
  await closesTab(page).click()
  await expect(rows(page)).toHaveCount(2)
  await stop()
})

test('@spec GAME-001.S2 from the profile of a player in a tab, also after another tab', async () => {
  test.setTimeout(100_000)
  const OWN: SeedTeam = { kind: 'own', name: '', players: [{ name: 'Steinbock', role: 'TOP', games: [{ champion: DARIUS, games: 24, wins: 13 }] }] }
  const { app, page, stop } = await withSeed((folder, riot) => seedTeams(folder, riot, [OWN, { kind: 'enemy', name: 'Alpenfalken', inDays: 3, players: [{ name: 'Pfeffer', role: 'MIDDLE', games: [{ champion: AHRI, games: 24, wins: 13 }] }] }]))
  await resize(app, 960, 600)
  await openTeamPage(page, 'Teams')
  await teamRow(page, 'Alpenfalken').click()
  await cardOf(playersOf(page, 'Alpenfalken'), 'Pfeffer').getByRole('button', { name: 'Pfeffer', exact: true }).click()
  await expect(heading(page)).toHaveText('Pfeffer')
  await rows(page).nth(9).scrollIntoViewIfNeeded()
  const before = await scrolled(page)
  expect(before).toBeGreaterThan(0)
  await rows(page).nth(9).locator('[data-column="score"]').click()
  await expect(heading(page)).toContainText('Ahri')
  await expect(teams(page).locator('tr.gd-me')).toContainText('Pfeffer')
  await expect(page.locator('.gd-line')).toContainText('Pfeffer')
  await expect(tabs(page)).toHaveCount(2)
  await fits(app, page, 'game-of-player')
  await resize(app, 960, 600)
  // Back to the tab it was opened from.
  await closesTab(page).click()
  await expect(heading(page)).toHaveText('Pfeffer')
  await expect.poll(() => scrolled(page)).toBe(before)

  // The tab keeps the open game while another page is shown.
  await rows(page).nth(3).locator('[data-column="score"]').click()
  await openTeamPage(page, 'Teams')
  await tabs(page).nth(1).getByRole('button').first().click()
  await expect(teams(page)).toBeVisible()
  await closesTab(page).click()
  await expect(rows(page).first()).toBeVisible()

  // The same with the page of a champion between them.
  await page.getByRole('region', { name: 'Champions', exact: true }).filter({ visible: true }).getByRole('button', { name: 'Ahri' }).click()
  await expect(heading(page)).toHaveText('Ahri')
  await rows(page).nth(5).scrollIntoViewIfNeeded()
  const onChampion = await scrolled(page)
  expect(onChampion).toBeGreaterThan(0)
  await rows(page).nth(5).locator('[data-column="score"]').click()
  await expect(teams(page)).toBeVisible()
  await openTeamPage(page, 'Teams')
  await tabs(page).first().getByRole('button').first().click()
  await expect(heading(page)).toHaveText('Ahri')
  await expect.poll(() => scrolled(page)).toBe(onChampion)
  await closesTab(page).click()
  await expect(heading(page)).toHaveText('Teams')
  await expect(tabs(page)).toHaveCount(1)
  await stop()
})

test('@spec GAME-001.S3 GAME-001.S8 GAME-001.S9 SET-034.S5 SCOUT-023.S9 several games in tabs, each as it was left', async () => {
  test.setTimeout(100_000)
  const { app, page, stop } = await withGames(Array.from({ length: 6 }, (_, i) => mid(10_000, { kills: i })))
  // Behind the page, with Ctrl and with the middle button, and never twice.
  await rows(page).nth(0).locator('[data-column="score"]').click({ modifiers: ['Control'] })
  await rows(page).nth(1).getByRole('button').first().click({ button: 'middle' })
  await rows(page).nth(1).locator('[data-column="score"]').click({ button: 'middle' })
  await expect(tabs(page)).toHaveText([`${against('5/2/8')}×`, `${against('4/2/8')}×`])
  await expect(list(page)).toBeVisible()

  // One more bar in the first game, and the second one knows nothing of it.
  const open = (i: number) => tabs(page).nth(i).getByRole('button').first().click()
  await open(0)
  await button(page, 'game.view.bars').click()
  const shown = graph(page).filter({ visible: true }).locator('.gd-row[aria-pressed="true"]')
  await expect(shown).toHaveCount(2)
  await graph(page).filter({ visible: true }).locator('.gd-row[aria-pressed="false"]').first().click()
  await expect(shown).toHaveCount(3)
  await open(1)
  await expect(shown).toHaveCount(2)
  await open(0)
  await expect(shown).toHaveCount(3)

  // The tab has the name of the game that is in it.
  await button(page, 'game.older').click()
  await button(page, 'game.older').click()
  await expect(tabs(page).first()).toContainText(against('3/2/8'))

  // Five tabs with the page: the sixth takes the place of the last one.
  await leaveTab(page)
  for (const i of [3, 4]) await rows(page).nth(i).locator('[data-column="score"]').click({ modifiers: ['Control'] })
  await expect(tabs(page)).toHaveCount(4)
  await rows(page).nth(5).locator('[data-column="score"]').click()
  await expect(tabs(page)).toHaveCount(4)
  await expect(tabs(page).last()).toContainText(against('0/2/8'))
  await expect(page.locator('.tabGone')).toHaveText(say('tabs.room', { name: against('1/2/8') }))
  await fits(app, page, 'game-tabs')
  await stop()
})

/** Everybody earns the same, except me: 1'500 behind at 8 minutes, 4'200 ahead at 24, 3'100 at the end. Our top has 200 more. */
function shaped(riot: FakeRiot) {
  const written = riot.courseText
  const mine = (minute: number) => (minute <= 8 ? (-1_500 * minute) / 8 : minute <= 24 ? -1_500 + (5_700 * (minute - 8)) / 16 : 4_200 - (1_100 * (minute - 24)) / 6)
  riot.courseText = (id, key) => {
    const sent = JSON.parse(written(id, key)) as { info: { frames: { timestamp: number; participantFrames: Record<string, { participantId: number; totalGold: number }> }[] } }
    for (const { timestamp, participantFrames } of sent.info.frames) {
      const minute = Math.min(30, Math.floor(timestamp / 60_000))
      for (const frame of Object.values(participantFrames)) {
        const i = frame.participantId - 1
        frame.totalGold = Math.round(500 + minute * (330 + (i % 5) * 20) + (i === 0 ? mine(minute) : i === 1 && minute > 0 ? 200 : 0))
      }
    }
    return JSON.stringify(sent)
  }
}
const field = (page: Page) => page.getByRole('slider', { name: say('game.lead.minute') })
const title = (page: Page) => graph(page).getByRole('heading', { level: 2 })
const reading = (page: Page) => page.locator('.gd-read')
const pick = (page: Page, group: string, key: string) => page.getByRole('group', { name: say(group), exact: true }).getByRole('button', { name: say(key), exact: true }).click()

test('@spec GAME-005.S1 GAME-005.S2 GAME-005.S3 GAME-005.S4 GAME-005.S5 the lead over the minutes', async () => {
  test.setTimeout(100_000)
  const { riot, app, page, stop } = await withGames([mid(12_000, { minutes: 41 }), mid(13_000, { minutes: 30.5 })], undefined, { before: shaped })
  await resize(app, 1366, 768)
  const asked = riot.requests.length
  await rows(page).first().locator('[data-column="score"]').click()
  await pick(page, 'game.view', 'game.view.time')
  await expect(title(page)).toHaveText(say('game.lead.gold'))

  // Without a choice it is the end.
  await expect(reading(page)).toContainText(say('game.minutes', { n: 30 }))
  await expect(reading(page)).toContainText("+3'300")
  await expect(graph(page).locator('.gd-top.gd-us')).toHaveText("+4'400 at 24 min")
  await expect(graph(page).locator('.gd-top.gd-them')).toHaveText("-1'300 at 8 min")
  // Our lead above zero, theirs below, each in its colour.
  const middle = async (what: string) => {
    const { y, height } = (await graph(page).locator(what).boundingBox())!
    return y + height / 2
  }
  const zero = await middle('.gd-zero')
  expect(await middle('.gd-top.gd-us > i')).toBeLessThan(zero - 50)
  expect(await middle('.gd-top.gd-them > i')).toBeGreaterThan(zero + 10)
  const { y: top, height } = (await field(page).boundingBox())!
  const line = (100 * (zero - top)) / height
  const parts = await graph(page).locator('.gd-field svg svg').evaluateAll((all) => all.map((part) => ({ side: part.getAttribute('class'), from: Number(part.getAttribute('y')), height: Number(part.getAttribute('height')) })))
  expect(parts).toEqual([
    { side: 'gd-us', from: 0, height: expect.closeTo(line, 0) },
    { side: 'gd-them', from: expect.closeTo(line, 0), height: expect.closeTo(100 - line, 0) },
  ])
  const table = graph(page).locator('.gd-numbers')
  await expect(table.getByRole('columnheader')).toHaveText([say('game.lead.minute'), '5', '10', '15', '20', '25', say('game.lead.end', { n: 30 })])
  const leads = table.getByRole('row').last().getByRole('cell')
  await expect(leads).toHaveCount(6)
  await expect(leads.last()).toHaveText("+3'300")
  await expect(leads.first()).toHaveClass(/gd-them/)
  await expect(leads.last()).toHaveClass(/gd-us/)

  // With the mouse, and with the keys.
  const box = (await field(page).boundingBox())!
  await page.mouse.move(box.x + (box.width * 8.02) / 30.5, box.y + 20)
  await expect(reading(page)).toContainText(say('game.minutes', { n: 8 }))
  await expect(reading(page)).toContainText("-1'300")
  await page.mouse.move(box.x + 20, box.y - 80)
  await expect(reading(page)).toContainText(say('game.minutes', { n: 30 }))
  await field(page).focus()
  for (const key of ['Home', 'PageUp', 'ArrowRight', 'ArrowRight', 'ArrowRight']) await page.keyboard.press(key)
  await expect(reading(page)).toContainText(say('game.minutes', { n: 8 }))
  await expect(field(page)).toHaveAttribute('aria-valuetext', "8 min: Lead in gold -1'300")
  await page.keyboard.press('End')
  await expect(reading(page)).toContainText(say('game.minutes', { n: 30 }))

  // Only my lane, and another value.
  await pick(page, 'game.lead.sides', 'game.lead.sides.lane')
  await expect(reading(page)).toContainText('Ahri')
  await expect(reading(page)).toContainText("+3'100")
  await expect(graph(page).locator('.gd-top.gd-us')).toHaveText("+4'200 at 24 min")
  await pick(page, 'game.lead.value', 'game.lead.short.cs')
  await expect(title(page)).toHaveText(say('game.lead.cs'))

  // The next game keeps both.
  await button(page, 'game.older').click()
  await expect(title(page)).toHaveText(say('game.lead.cs'))
  await expect(reading(page)).toContainText('Zed')
  await expect(reading(page)).toContainText(say('game.minutes', { n: 41 }))
  await button(page, 'game.newer').click()
  await pick(page, 'game.lead.value', 'game.lead.short.gold')
  await pick(page, 'game.lead.sides', 'game.lead.sides.teams')
  expect(riot.requests.length).toBe(asked)
  await fits(app, page, 'time-en')
  await showGerman(page)
  await rows(page).first().locator('[data-column="score"]').click()
  await page.getByRole('button', { name: 'Verlauf', exact: true }).click()
  await expect(graph(page)).toBeVisible()
  await field(page).hover({ position: { x: 200, y: 60 } })
  await fits(app, page, 'time-de')
  await stop()
})

test('@spec GAME-007.S1 GAME-008.S1 GAME-008.S3 GAME-008.S4 GAME-009.S1 GAME-009.S3 GAME-009.S4 kills, gold and lanes of a game, and all ten at the left', async () => {
  test.setTimeout(100_000)
  const { app, page, stop } = await withGames([mid(12_000, { minutes: 12 }), mid(13_000, { minutes: 30.5 })], undefined, { before: shaped })
  await resize(app, 1366, 768)
  await rows(page).first().locator('[data-column="score"]').click()
  const [kills, gold] = [sums(page).locator('.gd-total').first(), sums(page).locator('.gd-total').last()]
  const all = async (column: string) => (await teams(page).locator(`tbody [data-column="${column}"]`).allTextContents()).map((text) => parseInt(text.replaceAll("'", ''), 10))
  for (const [line, column] of [[kills, 'score'], [gold, 'gold']] as const) {
    const each = await all(column)
    const [mine, theirs] = [each.slice(0, 5), each.slice(5)].map((some) => some.reduce((sum, n) => sum + n, 0)) as [number, number]
    const shown = (await line.locator('b').allTextContents()).map((text) => Number(text.replace(/\D/g, '')))
    expect(shown).toEqual([mine, theirs])
    const parts = await line.locator('.gd-split i').evaluateAll((both) => both.map((part) => part.getBoundingClientRect().width))
    expect(parts[0]! / (parts[0]! + parts[1]!)).toBeCloseTo(mine / (mine + theirs), 2)
    await expect(line.locator('.gd-gap')).toHaveText(new RegExp(`^[+-]?${Math.abs(mine - theirs).toLocaleString('de-CH').replace('’', "'")}$`))
  }

  // I am 994 ahead at 15 minutes, our top 200, and the others are even.
  const lanes = sums(page).locator('.gd-lanes')
  await expect(lanes.getByRole('columnheader').first()).toHaveText(say('game.lanes', { n: 15 }))
  const row = (role: string) => lanes.getByRole('row').filter({ has: page.getByRole('rowheader', { name: say(`role.${role}`), exact: true }) })
  await expect(row('MIDDLE')).toContainText(say('game.lanes.ahead'))
  await expect(row('MIDDLE')).toContainText('+994')
  for (const role of ['TOP', 'JUNGLE', 'BOTTOM']) await expect(row(role)).toContainText(say('game.lanes.even'))
  const map = sums(page).locator('.rift')
  await expect(map.locator('.call')).toHaveText(['+200', '0', '+994', '0'])
  await expect(map.locator('.call.us')).toHaveText(['+994'])
  await expect(map.locator('.spot img, .spot .portrait')).toHaveCount(10)

  // All ten beside every view, lane by lane.
  const one = lineup(page).locator('.gd-one')
  await expect(one).toHaveCount(10)
  await expect(lineup(page).getByRole('listitem').nth(2)).toContainText('Ahri')
  await expect(lineup(page).getByRole('listitem').nth(2)).toContainText('Zed')
  await expect(lineup(page).locator('.gd-me')).toContainText('9/2/8')
  await expect(lineup(page).locator('.gd-me')).toContainText(say('game.thousand', { n: '13.0' }))
  await resize(app, 1366, 600)
  const top = async () => Math.round((await lineup(page).boundingBox())!.y)
  const before = await top()
  await main(page).evaluate((frame) => frame.scrollTo({ top: 200 }))
  expect(await scrolled(page)).toBeGreaterThan(100)
  expect(Math.abs((await top()) - before)).toBeLessThan(60)
  expect(await top()).toBeGreaterThan(40)
  for (const view of ['game.view.bars', 'game.view.time']) {
    await pick(page, 'game.view', view)
    await expect(one).toHaveCount(10)
  }
  await pick(page, 'game.view', 'game.view.teams')
  await fits(app, page, 'game-summary')
  await resize(app, 960, 640)
  const [row1, view] = [(await lineup(page).boundingBox())!, (await sums(page).boundingBox())!]
  expect(row1.y + row1.height).toBeLessThan(view.y)
  expect(Math.round(row1.width)).toBe(Math.round(view.width))

  // A short game goes by its last minute.
  await button(page, 'game.older').click()
  await expect(lanes.getByRole('columnheader').first()).toHaveText(say('game.lanes', { n: 12 }))
  await showGerman(page)
  await rows(page).first().locator('[data-column="score"]').click()
  await expect(page.locator('.gd-lanes')).toBeVisible()
  await fits(app, page, 'game-summary-de')
  await stop()
})

const day = 24 * 3_600_000
/** Of last season, so that its minutes are not loaded beforehand. */
const older = (days: number) => mid(12_000, { patch: '15.20', startedAt: Date.now() - days * day })

test('@spec GAME-001.S7 GAME-006.S1 GAME-006.S2 GAME-006.S4 GAME-006.S5 GAME-006.S6 GAME-008.S6 the minutes of an older game come by themselves', async () => {
  test.setTimeout(100_000)
  const { riot, page, stop } = await withGames([older(104), older(103), older(102), older(100), mid(13_000, { minutes: 14 })], undefined, { withGold: false })
  await choosePeriod(page, 'all')
  await expect(rows(page)).toHaveCount(5)
  riot.fault = (_, path) => (path.endsWith('/timeline') ? { status: 500 } : undefined)
  await rows(page).nth(1).locator('[data-column="score"]').click()
  // Everything else is there meanwhile.
  await expect(sums(page).getByText(say('game.minutes.asking'))).toBeVisible()
  await expect(teams(page).locator('tr.gd-me')).toBeVisible()
  await expect(sums(page).getByText(say('game.minutes.failed'))).toBeVisible({ timeout: 20_000 })
  const before = riot.courseRequests().length
  await pick(page, 'game.view', 'game.view.time')
  await expect(page.getByText(say('game.minutes.failed'))).toBeVisible()
  await page.waitForTimeout(900)
  expect(riot.courseRequests().length).toBe(before)
  riot.fault = undefined
  await button(page, 'data.tryAgain').click()
  await expect(field(page)).toBeVisible()
  await expect(title(page)).toBeFocused()
  expect(riot.courseRequests().length).toBe(before + 1)

  // The next one is only passed by, and Riot has none of the one after it.
  riot.fault = (_, path) => (path.endsWith('/timeline') ? { status: 404 } : undefined)
  await button(page, 'game.older').click()
  await button(page, 'game.older').click()
  await expect(page.getByText(say('game.minutes.gone'))).toBeVisible()
  expect(riot.courseRequests().length).toBe(before + 2)
  await expect(button(page, 'data.tryAgain')).toHaveCount(0)
  // The first one is still there, without a request.
  await button(page, 'game.newer').click()
  await button(page, 'game.newer').click()
  await expect(field(page)).toBeVisible()
  await pick(page, 'game.view', 'game.view.teams')
  await expect(sums(page).locator('.rift')).toBeVisible()
  expect(riot.courseRequests().length).toBe(before + 2)
  // "One value" needs no minutes.
  await pick(page, 'game.view', 'game.view.bars')
  for (let i = 0; i < 3; i++) await button(page, 'game.older').click()
  await page.waitForTimeout(900)
  expect(riot.courseRequests().length).toBe(before + 2)
  await stop()
})

test('@spec GAME-006.S2 GAME-006.S5 the page is left before Riot answers, and a fault in the app itself', async () => {
  const { riot, app, page, stop } = await withGames([older(102), older(100), mid(13_000, { minutes: 14 })], undefined, { withGold: false })
  await choosePeriod(page, 'all')
  await expect(rows(page)).toHaveCount(3)
  riot.slow = 2_500
  await rows(page).nth(1).locator('[data-column="score"]').click()
  await expect.poll(() => riot.courseRequests().length).toBe(1)
  await leaveTab(page)
  await tabs(page).first().getByRole('button').first().click()
  // It comes by itself, without a second request.
  await expect(sums(page).locator('.rift')).toBeVisible({ timeout: 15_000 })
  expect(riot.courseRequests()).toHaveLength(1)

  riot.slow = 0
  await app.evaluate(({ ipcMain }) => {
    ipcMain.removeHandler('loadMinutes')
    ipcMain.handle('loadMinutes', () => {
      throw new Error('A fault made by the test')
    })
  })
  await button(page, 'game.older').click()
  await expect(page.getByText(say('game.minutes.failed'))).toBeVisible()
  await expect(button(page, 'data.tryAgain')).toBeEnabled()
  await stop()
})
