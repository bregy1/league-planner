import { expect, test, type Page } from '@playwright/test'
import { existsSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { addAccount, connect, enterKey, firstKey, GOOD_KEY, launch, newFolder, SECOND_KEY, startFakeRiot, updated, type Running, hoursPass } from './helpers'
import { seed } from './seed'
import { TOURNAMENT } from '../fakeRiot'
import { champions, cutOff, queueTab, record, shoot, showGerman, wonLost } from './teamSeed'

const HOUR = 3_600_000

let riot: Awaited<ReturnType<typeof startFakeRiot>>
let folder: string
let running: Running[]

test.beforeEach(async () => {
  riot = await startFakeRiot()
  folder = newFolder()
  running = []
})
test.afterEach(async () => {
  for (const { stop } of running) await stop()
  riot.close()
  expect(riot.overLimit).toBe(0)
})

async function start() {
  const started = await launch(folder, riot.url)
  running.push(started)
  return started
}

/** An app with these accounts, where nothing is left to load. */
async function startWith(names: string[], gamesEach = 0) {
  const players = names.map((name) => riot.player(name))
  const ids = players.flatMap((player, p) =>
    Array.from({ length: gamesEach }, (_, i) =>
      // Every account has its own win rate: 100%, 50%, 33%, …
      riot.play([player], { startedAt: Date.now() - ((gamesEach - i) * names.length + p) * HOUR, win: i % (p + 1) === 0 }),
    ),
  )
  const first = await start()
  await connect(first.page)
  await expect(footer(first.page)).toContainText('Patch 16.24')
  await first.app.close()
  await seed(folder, riot, players, ids)
  const { app, page, output } = await start()
  await updated(page)
  return { app, page, output, players }
}

const side = (page: Page) => page.getByRole('navigation')
const recent = (page: Page) => page.locator('.recent')
const boxes = (page: Page) => side(page).getByRole('listitem')
const names = (page: Page) => side(page).locator('.name').allTextContents()
const footer = (page: Page) => page.getByRole('contentinfo')
/** On the page of a champion. */
const number = (page: Page, term: string) => page.getByRole('region', { name: 'Key numbers' }).getByRole('button', { name: term })

test('@spec SET-002.S1 ACC-001.S1 ACC-001.S6 ACC-007.S1 ACC-007.S2 from the first key to the first numbers', async () => {
  const ranked = riot.player('Birke', 'EUW', 'euw1', { tier: 'GOLD', rank: 'II', leaguePoints: 45 })
  const high = riot.player('High', 'EUW', 'euw1', { tier: 'MASTER', rank: 'I', leaguePoints: 120 })
  riot.player('Unranked')
  riot.play([ranked, high], { win: true })
  riot.play([ranked], { win: false, startedAt: Date.now() - 30 * HOUR })
  const { page } = await start()
  await enterKey(page, GOOD_KEY)

  const dialog = page.getByRole('dialog', { name: 'Add account' })
  await expect(dialog.getByLabel('Riot ID')).toBeFocused()
  await expect(dialog.getByLabel('Region')).toHaveValue('euw1')
  expect(await dialog.getByRole('option').allTextContents()).toEqual(
    ['EUW', 'EUNE', 'TR', 'RU', 'ME', 'NA', 'BR', 'LAN', 'LAS', 'KR', 'JP', 'OCE', 'SG', 'TW', 'VN'],
  )
  await addAccount(page, 'birke#euw')
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole('checkbox', { name: 'Count Birke' })).toBeChecked()
  await expect(record(page)).toHaveText(wonLost(1, 1))
  await expect(page.getByRole('main')).toContainText('1 account, 2 games since')

  await addAccount(page, 'High#EUW')
  await expect(dialog).toHaveCount(0)
  await addAccount(page, 'Unranked#EUW')
  await expect(boxes(page)).toHaveCount(3)
  await updated(page)
  await expect(boxes(page).nth(0)).toContainText('G2')
  await expect(boxes(page).nth(1)).toContainText(/M(?!a)/)
  await expect(boxes(page).nth(2)).toContainText('–')
  await side(page).getByRole('button', { name: 'Birke', exact: true }).focus()
  await expect(page.getByRole('tooltip')).toHaveText('Birke#EUW, EUW. Gold II, 45 LP in Solo. A click shows only this account.')
  await side(page).getByRole('button', { name: 'High', exact: true }).focus()
  await expect(page.getByRole('tooltip')).toContainText('Master, 120 LP')
})

test('@spec STAT-024.S1 STAT-024.S2 STAT-035.S5 the highest rank of the ticked accounts stands on the overview', async () => {
  const gold = riot.player('Rowan', 'EUW', 'euw1', { tier: 'GOLD', rank: 'II', leaguePoints: 45 })
  const emerald = riot.player('Pinewood', 'EUW', 'euw1', { tier: 'EMERALD', rank: 'IV', leaguePoints: 34 })
  const more = riot.player('Larch', 'EUW', 'euw1', { tier: 'EMERALD', rank: 'IV', leaguePoints: 71 })
  const unranked = riot.player('Thistle')
  riot.play([gold, emerald, more, unranked], { win: true })
  const { page } = await start()
  await firstKey(page)
  const highest = page.locator('.bestRank, .highestRanks > li')
  const only = (name: string) => side(page).getByRole('button', { name, exact: true }).click()

  await addAccount(page, 'Thistle#EUW')
  await updated(page)
  await expect(record(page)).toHaveText(wonLost(1, 0))
  await expect(highest).toHaveCount(0)
  await expect(page.getByRole('main')).toContainText('No rank yet')

  await addAccount(page, 'Rowan#EUW')
  await expect(highest).toHaveText('Gold II45 LPSolo, Rowan')
  await addAccount(page, 'Pinewood#EUW')
  await expect(highest).toHaveText('Emerald IV34 LPSolo, Pinewood')
  // The emblem of Riot, and it comes from the app itself.
  const crest = highest.locator('img')
  await expect(crest).toHaveAttribute('src', /^\/?[^:]*emerald[^:]*\.webp$/)
  await expect(crest).toHaveAttribute('alt', '')
  await expect.poll(() => crest.evaluate((emblem: HTMLImageElement) => emblem.naturalWidth)).toBe(128)
  // The same division, but more points.
  await addAccount(page, 'Larch#EUW')
  await expect(highest).toHaveText('Emerald IV71 LPSolo, Larch')
  await expect(crest).toHaveAttribute('src', /emerald/)

  // Only ticked accounts count.
  await only('Rowan')
  await expect(highest).toContainText('SoloGold II45 LP')
  await expect(crest).toHaveAttribute('src', /gold/)
  await only('Thistle')
  await expect(record(page)).toHaveText(wonLost(1, 0))
  await expect(highest).toHaveCount(0)
})

test('@spec ACC-007.S4 STAT-024.S4 STAT-024.S5 STAT-024.S6 STAT-002.S4 the rank follows the queue, and the filter names the queues there are', async () => {
  const rowan = riot.player('Rowan', 'EUW', 'euw1', { tier: 'GOLD', rank: 'II', leaguePoints: 45 })
  rowan.otherRanks = { RANKED_FLEX_SR: { tier: 'PLATINUM', rank: 'IV', leaguePoints: 10 } }
  const birke = riot.player('Birke')
  birke.otherRanks = { RANKED_PREMADE_5x5: { tier: 'SILVER', rank: 'I', leaguePoints: 7 } }
  riot.play([rowan], { queue: 420, win: true })
  riot.play([rowan], { queue: 440, win: false, startedAt: Date.now() - 2 * HOUR })
  riot.play([birke], { queue: 710, startedAt: Date.now() - 3 * HOUR })
  riot.play([birke], { queue: TOURNAMENT, startedAt: Date.now() - 4 * HOUR })
  const { app, page } = await start()
  await firstKey(page)
  await addAccount(page, 'Rowan#EUW')
  await updated(page)
  const queues = page.getByRole('tab')
  const highest = page.locator('.bestRank, .highestRanks > li')
  const box = boxes(page).nth(0).locator('.mono')
  await expect(queues).toHaveText(['All 2', 'Solo 1', 'Flex 1'])
  await expect(highest).toContainText('FlexPlatinum IV10 LP')
  await expect(box).toHaveText('P4')
  await queueTab(page, 'Solo').click()
  await expect(highest).toContainText('SoloGold II45 LP')
  await expect(box).toHaveText('G2')
  await queueTab(page, 'Flex').click()
  await expect(highest).toContainText('Platinum IV')
  await expect(box).toHaveText('P4')
  await side(page).getByRole('button', { name: 'Rowan', exact: true }).focus()
  await expect(page.getByRole('tooltip')).toHaveText('Rowan#EUW, EUW. Gold II, 45 LP in Solo · Platinum IV, 10 LP in Flex. A click shows only this account.')

  await queueTab(page, 'All').click()
  await addAccount(page, 'Birke#EUW')
  await updated(page)
  await expect(queues).toHaveText(['All 4', 'Solo 1', 'Flex 1', 'Ranked 5s 1', 'Tournament 1'])
  await expect(record(page)).toBeVisible()
  await expect(page.getByRole('main')).toContainText('2 accounts, 4 games since')
  await queueTab(page, 'Ranked 5s').click()
  await expect(highest).toHaveText('Silver I7 LPRanked 5s, Birke')
  await expect(boxes(page).nth(0).locator('.mono')).toHaveText('–')
  await expect(boxes(page).nth(1).locator('.mono')).toHaveText('S1')
  await queueTab(page, 'Tournament').click()
  await expect(highest).toHaveText('Platinum IV10 LPFlex, Rowan')
  // A page without the queue filter shows the highest of any queue.
  await queueTab(page, 'Solo').click()
  await page.locator('nav button[data-page=pool]').click()
  await expect(box).toHaveText('P4')
  await page.locator('nav button[data-page=overview]').click()
  await expect(box).toHaveText('G2')
  await queueTab(page, 'All').click()
  await expect(highest).toHaveText(['Gold II45 LPSolo, Rowan', 'Platinum IV10 LPFlex, Rowan', 'Silver I7 LPRanked 5s, Birke'])
  await shoot(app, page, 'queues-overview-en')
  expect(await cutOff(page)).toEqual([])
  await showGerman(page)
  await expect(highest.nth(1)).toHaveText('Platin IV10 LPFlex, Rowan')
  await expect(queues).toHaveText(['Alle 4', 'Solo 1', 'Flex 1', 'Ranked 5s 1', 'Turnier 1'])
  await shoot(app, page, 'queues-overview-de')
  expect(await cutOff(page)).toEqual([])
})

test('@spec ACC-001.S2 ACC-001.S3 ACC-001.S4 ACC-001.S5 the dialog explains what is wrong and keeps the input', async () => {
  const { page } = await startWith(['Birke'])
  const dialog = page.getByRole('dialog', { name: 'Add account' })
  const problem = dialog.getByRole('alert')
  const sent = riot.requests.length
  await addAccount(page, 'Birke')
  await expect(problem).toContainText('A Riot ID has a name and a tag with #')
  await expect(dialog.getByLabel('Riot ID')).toHaveValue('Birke')
  expect(riot.requests.length).toBe(sent)

  await addAccount(page, 'Nobody#EUW')
  await expect(problem).toContainText('Riot does not know this Riot ID')
  await expect(dialog.getByLabel('Riot ID')).toHaveValue('Nobody#EUW')

  riot.down = true
  await addAccount(page, 'Birke#EUW')
  await expect(problem).toContainText('Riot does not give a proper answer')
  riot.down = false
  riot.offline = true
  await addAccount(page, 'Birke#EUW')
  await expect(problem).toContainText('Riot cannot be reached')
  await expect(dialog.getByLabel('Riot ID')).toHaveValue('Birke#EUW')
  riot.offline = false

  await addAccount(page, 'BIRKE#euw')
  await expect(dialog).toHaveCount(0)
  await expect(boxes(page)).toHaveCount(1)
  await expect(side(page).getByRole('status')).toHaveText('Birke is already in the list.')
  await expect(boxes(page).first()).toHaveAttribute('data-highlighted')
})

test('@spec ACC-004.S1 ACC-004.S2 ACC-005.S1 ACC-005.S2 ACC-006.S1 ACC-006.S2 STAT-006.S2 the ticks decide what counts', async () => {
  const { app, page } = await startWith(['A', 'B', 'C'], 6)
  const main = page.getByRole('main')
  await expect(record(page)).toHaveText(wonLost(11, 7))
  await expect(recent(page).getByRole('row')).toHaveCount(1 + 18)
  await page.getByRole('checkbox', { name: 'Count C' }).uncheck()
  await expect(record(page)).toHaveText(wonLost(9, 3))
  await expect(record(page)).toContainText('75.0%')
  await expect(main).toContainText('2 accounts, 12 games')
  await expect(recent(page).getByRole('row')).toHaveCount(1 + 12)

  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: 'Profile' }).click()
  await expect(record(page)).toHaveText(wonLost(9, 3))
  await app.close()
  const { page: again } = await start()
  await expect(record(again)).toHaveText(wonLost(9, 3))
  await expect(again.getByRole('checkbox', { name: 'Count C' })).not.toBeChecked()

  await side(again).getByRole('button', { name: 'B', exact: true }).click()
  await expect(record(again)).toHaveText(wonLost(3, 3))
  await expect(again.getByRole('checkbox', { checked: true })).toHaveCount(1)
  await again.getByRole('checkbox', { name: 'Count B' }).uncheck()
  await expect(again.getByRole('heading', { name: 'No account ticked' })).toBeVisible()
  await expect(again.locator('.panel')).toHaveCount(1)
  await expect(again.locator('.panel')).not.toContainText('0')
  await again.getByRole('button', { name: 'Tick all' }).click()
  await expect(record(again)).toHaveText(wonLost(11, 7))
  await side(again).getByRole('button', { name: 'A', exact: true }).click()
  await expect(record(again)).toHaveText(wonLost(6, 0))
  await side(again).getByRole('button', { name: 'All', exact: true }).click()
  await expect(record(again)).toHaveText(wonLost(11, 7))
})

test('@spec ACC-002.S1 ACC-002.S2 ACC-002.S3 an account can be removed and added again', async () => {
  const { page } = await startWith(['A', 'B', 'C'], 4)
  const more = page.getByRole('button', { name: 'Menu for B' })
  const question = page.getByRole('dialog', { name: 'Remove B?' })
  await more.click()
  await page.getByRole('button', { name: 'Remove', exact: true }).click()
  await expect(question).toContainText('Its matches stay on this PC')
  await expect(question.getByRole('heading')).toHaveCSS('font-size', '15px')
  await question.getByRole('button', { name: 'Cancel' }).click()
  await expect(more).toBeFocused()
  await expect(boxes(page)).toHaveCount(3)

  await more.click()
  await page.getByRole('button', { name: 'Remove', exact: true }).click()
  await question.getByRole('button', { name: 'Remove', exact: true }).click()
  await expect(boxes(page)).toHaveCount(2)
  await expect(page.getByRole('main')).toContainText('2 accounts, 8 games')
  await expect(footer(page)).toContainText('12 matches stored')

  await addAccount(page, 'B#EUW')
  await expect(page.getByRole('main')).toContainText('3 accounts, 12 games')
  await updated(page)
  expect(riot.matchRequests()).toEqual([])
})

test('@spec ACC-003.S1 ACC-003.S2 accounts can be moved with the mouse and with the keyboard', async () => {
  const { app, page } = await startWith(['A', 'B', 'C'])
  await boxes(page).nth(2).dragTo(boxes(page).nth(0))
  await expect.poll(() => names(page)).toEqual(['C', 'A', 'B'])
  await app.close()
  const { page: again } = await start()
  await expect.poll(() => names(again)).toEqual(['C', 'A', 'B'])

  const more = again.getByRole('button', { name: 'Menu for B' })
  for (const expected of [['C', 'B', 'A'], ['B', 'C', 'A']]) {
    await more.focus()
    await again.keyboard.press('Enter')
    // The four links stand above.
    for (let tab = 0; tab < 5; tab++) await again.keyboard.press('Tab')
    await expect(again.getByRole('button', { name: 'Move up' })).toBeFocused()
    await again.keyboard.press('Enter')
    await expect.poll(() => names(again)).toEqual(expected)
    await expect(more).toBeFocused()
  }
  await more.click()
  await expect(again.getByRole('button', { name: 'Move up' })).toBeDisabled()
  await again.getByRole('button', { name: 'Move down' }).click()
  await expect.poll(() => names(again)).toEqual(['C', 'B', 'A'])
})

test('@spec SET-003.S1 SET-003.S2 SET-003.S3 an ended key is one entry in the status bar and quickly replaced', async () => {
  const { page, players } = await startWith(['A'], 3)
  riot.play(players, { win: true })
  riot.keys.delete(GOOD_KEY)
  await page.getByRole('button', { name: 'Update' }).click()
  const bar = page.getByRole('contentinfo', { name: 'Status' })
  const hint = bar.getByRole('button', { name: 'No valid Riot key, only stored data' })
  await expect(hint).toBeVisible()
  await expect(bar.getByText(/^Riot/)).toHaveCount(0)
  await expect(record(page)).toHaveText(wonLost(3, 0))
  await expect(page.getByLabel('Riot key')).toHaveCount(0)
  const sent = riot.requests.length
  await page.getByRole('button', { name: 'Update' }).click()
  await page.waitForTimeout(500)
  expect(riot.requests.length).toBe(sent)

  await hint.click()
  await expect(page.getByLabel('Riot key', { exact: true })).toBeFocused()
  await expect(page.getByText('Your Riot key has ended')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Replace' })).toHaveCount(0)
  await enterKey(page, SECOND_KEY)
  await expect(hint).toHaveCount(0)
  await expect(page.getByText('The new key works and is saved.')).toBeVisible()
  await page.getByRole('button', { name: 'Profile' }).click()
  await expect(record(page)).toHaveText(wonLost(4, 0))
})

test('@spec SET-030.S1 SET-030.S2 SET-030.S3 SET-030.S4 who wants it is asked for an ended key on every page', async () => {
  const { app, page } = await startWith(['A'], 3)
  riot.keys.delete(GOOD_KEY)
  await page.getByRole('button', { name: 'Update' }).click()
  const hint = page.getByRole('button', { name: 'No valid Riot key, only stored data' })
  await hint.click()
  await shoot(app, page, 'key-ended-settings')
  const always = page.getByRole('checkbox', { name: 'Always ask me for the Riot key' })
  await expect(always).not.toBeChecked()
  await always.click()
  await expect(always).toBeChecked()
  const notice = page.getByText('Your Riot key has ended')
  await expect(notice).toHaveCount(1)
  await expect(page.getByLabel('Riot key', { exact: true })).toHaveCount(1)
  await expect(hint).toHaveCount(0)
  await page.getByRole('button', { name: 'Strengths' }).click()
  await expect(notice).toBeVisible()

  await app.close()
  const again = await start()
  await updated(again.page)
  await expect(again.page.getByText('Your Riot key has ended')).toHaveCount(1)
})

test('@spec SET-005.S2 SET-005.S4 the last error of a source is gone as soon as it answers again', async () => {
  const { page } = await startWith(['A'], 2)
  await page.getByRole('button', { name: 'Settings' }).click()
  const riotRow = page.getByRole('row', { name: /^Riot / })
  const update = page.getByRole('button', { name: 'Update' })
  riot.down = true
  await update.click()
  // The stand-in is also Data Dragon.
  await expect(footer(page)).toContainText(/Riot.* not working/)
  await expect(riotRow).toContainText('fault at the source')
  riot.down = false
  await expect(update).toBeEnabled()
  await update.click()
  await expect(footer(page)).toContainText('Sources okay')
  await expect(footer(page)).not.toContainText('not working')
  await expect(riotRow.getByRole('cell').nth(2)).toHaveText('–')
  await expect(riotRow.getByRole('cell').nth(3)).toHaveText('–')
})

test('@spec SET-014.S1 SET-014.S2 failures are in the log, without the key and without a Riot ID, and the button shows its folder', async () => {
  const { app, page, output } = await startWith(['Rowan'], 2)
  const log = join(folder, 'planner.log')
  const lines = () => (existsSync(log) ? readFileSync(log, 'utf8').split('\n').slice(0, -1) : [])
  // Nothing has failed yet.
  expect(lines().filter((line) => / {2}(riot|app|page|call \w+) {2}(?!start|opened|answering)/.test(line) && !line.endsWith('app  end'))).toEqual([])
  riot.down = true
  await addAccount(page, 'Secret Name#EUW')
  await expect(page.getByRole('dialog', { name: 'Add account' }).getByRole('alert')).toBeVisible()
  await expect.poll(() => lines().filter((line) => /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d  riot  server$/.test(line))).toHaveLength(1)
  riot.down = false
  await page.keyboard.press('Escape')

  // Errors of the pages and of the main process, with a secret in each message. The app would show a window for the last one.
  await app.evaluate((_electron, secret) => {
    process.once('uncaughtException', () => {})
    setTimeout(() => {
      throw new RangeError(secret)
    })
    void Promise.reject(new SyntaxError(secret))
  }, GOOD_KEY + ' Rowan#EUW')
  await page.evaluate((secret) => {
    setTimeout(() => {
      throw new TypeError(secret)
    })
    void Promise.reject(new ReferenceError(secret))
    void window.api.openGuide(999_999, 'TOP')
  }, GOOD_KEY + ' Rowan#EUW')
  // Whether an error that is thrown in between has a place in the app depends on what the app was doing.
  await expect.poll(() => lines().map((line) => line.slice(21).replace(/ \w+:\d+:\d+$/, '')).sort()).toEqual(
    expect.arrayContaining(['app  SyntaxError', 'app  crash RangeError', 'call openGuide  Error', 'page  Error', 'page  ReferenceError', 'page  TypeError', 'riot  server']),
  )
  expect(readFileSync(log, 'utf8')).toMatch(/call openGuide {2}Error main:\d+:\d+\n/)
  expect(readFileSync(log, 'utf8')).not.toMatch(/RGAPI|1111|Rowan|Secret|EUW|http/i)

  await app.evaluate(({ shell }) => {
    shell.showItemInFolder = (path) => void ((globalThis as { shown?: string }).shown = path)
  })
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: 'Open log folder' }).click()
  await expect.poll(() => app.evaluate(() => (globalThis as { shown?: string }).shown)).toBe(log)
  await shoot(app, page, 'settings')
  // The errors above were meant to happen.
  expect(output.filter((line) => line.startsWith('PAGE ERROR'))).toHaveLength(3)
  output.length = 0
})

test('@spec SET-004.S2 an account that is not found asks for its current Riot ID', async () => {
  const { page, players } = await startWith(['Old', 'Other'], 3)
  players[0]!.name = 'New'
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: 'Replace' }).click()
  await enterKey(page, SECOND_KEY)
  await page.getByRole('button', { name: 'Profile' }).click()
  const field = page.getByLabel('Riot does not find Old#EUW any more')
  await expect(field).toBeVisible()
  await expect(page.getByRole('main')).toContainText('2 accounts, 6 games')
  await field.fill('Other#EUW')
  await page.keyboard.press('Enter')
  await expect(boxes(page).first().getByRole('alert')).toHaveText('This account is already in the list.')
  await field.fill('New#EUW')
  await page.getByRole('button', { name: 'Connect' }).click()
  await expect(field).toHaveCount(0)
  await expect.poll(() => names(page)).toEqual(['New', 'Other'])
  await expect(page.getByRole('main')).toContainText('2 accounts, 6 games')
})

test('@spec ACC-008.S1 ACC-008.S2 new games appear by themselves after the start', async () => {
  const { app, page, players } = await startWith(['A'], 2)
  await expect(footer(page)).toContainText('Updated just now')
  await app.close()
  for (let i = 0; i < 3; i++) riot.play(players)
  hoursPass(folder, 3)
  const { page: again } = await start()
  await expect(again.getByRole('main')).toContainText('1 account, 5 games')
  await updated(again)
})

test('@spec ACC-009.S1 ACC-009.S2 ACC-011.S2 progress and waiting are visible on every page', async () => {
  const player = riot.player('A')
  for (let i = 60; i > 0; i--) riot.play([player], { startedAt: Date.now() - i * HOUR, minutes: 14 })
  let refuse = true
  riot.fault = (_host, path) => {
    if (!refuse || !/EUW1_/.test(path) || riot.matchRequests().length < 25) return
    refuse = false
    return { status: 429, headers: { 'retry-after': '3' } }
  }
  const { page } = await start()
  await firstKey(page)
  await addAccount(page, 'A#EUW')
  await expect(footer(page)).toContainText(/\d+ of 60 loaded, less than 1 min left/)
  await expect(page.getByRole('main')).toContainText(/\d+ of 60 loaded/)
  await expect(footer(page)).toContainText(/Waiting for Riot, [23] s/)
  await page.getByRole('button', { name: 'Settings' }).click()
  await expect(footer(page)).toContainText(/Waiting for Riot, \d s.*of 60 loaded/)
  await updated(page)
  await expect(footer(page)).not.toContainText(/Waiting|loaded/)
  await expect(footer(page)).toContainText('60 matches stored')
})

test('@spec ACC-012.S1 ACC-012.S2 the status bar tells about missing matches', async () => {
  const { page, players } = await startWith(['A'], 2)
  const bad = riot.play(players)
  riot.play(players)
  riot.fault = (_host, path) => (path.endsWith(bad) ? { status: 200, body: '{}' } : undefined)
  const update = page.getByRole('button', { name: 'Update' })
  await update.click()
  await expect(footer(page)).toContainText('1 match missing, tried again with the next update')
  await update.click()
  await expect.poll(() => riot.matchRequests().filter((id) => id === bad).length).toBe(2)
  await expect(update).toBeEnabled()
  await update.click()
  await expect(footer(page)).toContainText('1 match not available')
  await expect(footer(page)).not.toContainText('missing')
})

test('@spec STAT-003.S4 STAT-009.S2 key numbers explain themselves', async () => {
  const { page } = await startWith(['A'], 39)
  await champions(page).getByRole('button', { name: 'Ahri' }).click()
  await expect(number(page, 'Win rate')).toContainText('100.0%')
  for (const [term, meaning] of [
    ['Record', 'Wins and losses'],
    ['Win rate', 'Share of the counted games'],
    ['KDA', '(K + A) / D'],
    ['CS/min', 'Minions and monsters'],
    ['Vision/min', 'vision score per minute'],
  ] as const) {
    await number(page, term).focus()
    await expect(page.getByRole('tooltip')).toContainText(meaning)
    await number(page, term).blur()
    await expect(page.getByRole('tooltip')).toHaveCount(0)
    await number(page, term).hover()
    await expect(page.getByRole('tooltip')).toContainText(meaning)
    await page.mouse.move(400, 500)
    await expect(page.getByRole('tooltip')).toHaveCount(0)
  }
})

test('@spec STAT-005.S1 STAT-005.S2 STAT-005.S3 recent games, 20 at a time', async () => {
  const { page, players } = await startWith(['A'], 45)
  riot.play(players, { role: '', kills: 3, deaths: 0, assists: 4, cs: 210, vision: 45, minutes: 30, win: false, queue: 440, startedAt: Date.now() - 1_000 })
  await page.getByRole('button', { name: 'Update' }).click()
  await expect(page.getByRole('main')).toContainText('46 games')
  const rows = recent(page).getByRole('row')
  await expect(rows).toHaveCount(1 + 20)
  expect(await rows.nth(0).getByRole('columnheader').allTextContents()).toEqual(
    ['Result', 'Champion', 'Opponent', 'Role', 'K / D / A', 'KDA', 'CS/min', 'GD@15', 'Vision/min', 'Queue', 'When'],
  )
  const cells = await rows.nth(1).getByRole('cell').allTextContents()
  expect([cells[0], ...cells.slice(2)]).toEqual(['L', '–', '–', '3 / 0 / 4', '7.00', '7.0', '–', '1.50', 'Flex', 'today'])
  const more = page.getByRole('button', { name: 'Show 20 more' })
  await more.click()
  await expect(rows).toHaveCount(1 + 40)
  await more.click()
  await expect(rows).toHaveCount(1 + 46)
  await expect(more).toHaveCount(0)
})

test('@spec STAT-006.S1 STAT-006.S3 STAT-006.S4 every empty page names the next step', async () => {
  const { page } = await start()
  await connect(page)
  await expect(page.getByRole('heading', { name: 'Whose games?' })).toBeVisible()
  await page.getByRole('main').getByRole('button', { name: 'Add account' }).click()
  riot.player('Empty')
  await addAccount(page, 'Empty#EUW')
  await expect(page.getByRole('main')).toContainText('Riot has no finished ranked games for the ticked accounts')
  await expect(page.getByRole('main')).toContainText('check the region')

  const player = riot.player('B')
  riot.play([player])
  riot.play([player])
  riot.fault = (_host, path) => (/EUW1_/.test(path) ? { status: 429, headers: { 'retry-after': '2' } } : undefined)
  await addAccount(page, 'B#EUW')
  await expect(page.getByRole('main')).toContainText('The numbers appear as soon as the first game is stored. 0 of 2 loaded')
  riot.fault = undefined
  await expect(record(page)).toBeVisible({ timeout: 10_000 })
})

test('@spec NFR-OFFL-001.S1 NFR-OFFL-001.S2 everything stored works without internet', async () => {
  const { app, page } = await startWith(['A'], 8)
  const picture = page.locator('img.portrait').first()
  await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
  await updated(page)
  await page.waitForTimeout(500)
  // Every picture has to be stored before the app closes.
  await expect.poll(() => page.locator('img.portrait').evaluateAll((all) => (all as HTMLImageElement[]).filter((img) => !img.complete || img.naturalWidth === 0).length)).toBe(0)
  const before = await page.locator('.profile').textContent()
  await app.close()

  hoursPass(folder, 3)
  riot.offline = true
  const again = await start()
  await expect(footer(again.page)).toContainText('Riot not working')
  expect(await again.page.locator('.profile').textContent()).toBe(before)
  await expect(again.page.locator('span.portrait')).toHaveCount(0)
  await again.page.getByRole('button', { name: 'Settings' }).click()
  await expect(again.page.getByRole('heading', { name: 'Sources' })).toBeVisible()
  await expect(again.page.getByRole('row', { name: /^Riot / })).toContainText('cannot be reached')
  await again.app.close()

  rmSync(join(folder, 'pictures'), { recursive: true })
  const { page: bare } = await start()
  await expect(recent(bare).locator('span.portrait')).toHaveCount(16)
  await expect(bare.locator('.champion', { hasText: 'Jarvan IV' }).first().locator('.portrait')).toHaveText('JI')
  await expect(bare.locator('.champion', { hasText: 'Ahri' }).first().locator('.portrait')).toHaveText('Ah')
  riot.offline = false
  await bare.getByRole('button', { name: 'Update' }).click()
  await expect(recent(bare).locator('img.portrait')).toHaveCount(16)
  await expect(bare.locator('span.portrait')).toHaveCount(0)
})

test('every champion picture is fetched only once', async () => {
  const { app, page } = await startWith(['A'], 20)
  await expect(recent(page).locator('img.portrait')).toHaveCount(40)
  // One that is still on its way when the app closes would rightly be asked for again.
  const arrived = (img: HTMLImageElement) => img.complete && img.naturalWidth > 0
  for (const picture of await page.locator('img.portrait, img.artwork').all()) await expect.poll(() => picture.evaluate(arrived)).toBe(true)
  await updated(page)
  await app.close()
  const { page: again } = await start()
  await expect(recent(again).locator('img.portrait')).toHaveCount(40)
  await updated(again)
  const pictures = riot.dragonRequests.filter((path) => path.includes('/img/'))
  expect(pictures.length).toBe(new Set(pictures).size)
})

test('only the list of accounts scrolls when there are many', async () => {
  const { page } = await startWith(Array.from({ length: 24 }, (_, i) => `Account ${i}`))
  await expect(boxes(page)).toHaveCount(24)
  await expect(side(page).getByRole('button', { name: 'Add account' })).toBeInViewport()
  await expect(side(page).getByRole('button', { name: 'Profile' })).toBeInViewport()
  await boxes(page).nth(23).scrollIntoViewIfNeeded()
  await expect(boxes(page).nth(23)).toBeInViewport()
  await expect(side(page).getByRole('button', { name: 'Profile' })).toBeInViewport()
})
