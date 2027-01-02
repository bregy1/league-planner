// The page of the guests and their profiles (LOOK-001 to LOOK-006). What is stored and loaded is in tests/logic/guests.test.ts.
import { expect, test, type Page } from '@playwright/test'
import { GUEST_DAYS } from '../../src/core/guest'
import { addDays, dayOf } from '../../src/core/team'
import { openStore } from '../../src/data/store'
import { readMatch } from '../../src/sources/riot'
import { matchDay } from '../../src/ui/matches/words'
import type { FakePlayer, GameOptions } from '../fakeRiot'
import { lowContrast } from './contrast'
import { dataFile, enterKey, GOOD_KEY, launch, newFolder, startFakeRiot, updated, type Running } from './helpers'
import { seed } from './seed'
import { champions, choosePeriod, closesTab, cutOff, leaveTab, openSolo, periodButton, queueTab, record, resize, say, shoot, showGerman, TEXTS, wonLost } from './teamSeed'

const [AATROX, AHRI, DARIUS, LEE, JINX, THRESH, SYNDRA, YASUO] = [266, 103, 122, 64, 222, 412, 134, 157]
const HOUR = 3_600_000
const DAY = 24 * HOUR

let riot: Awaited<ReturnType<typeof startFakeRiot>>
let folder: string
let running: Running[]
let me: FakePlayer

test.beforeEach(async () => {
  riot = await startFakeRiot()
  folder = newFolder()
  running = []
  me = Object.assign(riot.player('Birke'), { rank: { tier: 'DIAMOND', rank: 'II', leaguePoints: 54, wins: 96, losses: 84 }, mastery: { [AHRI]: 412_000 } })
})
test.afterEach(async () => {
  expect(riot.overLimit).toBe(0)
  for (const { stop } of running) await stop()
  riot.close()
})

interface Friend {
  name: string
  more?: Partial<FakePlayer>
  /** Champion, games and wins, the most played one last. */
  played: [champion: number, role: string, games: number, wins: number, more?: GameOptions][]
}
/** Somebody that Riot knows, with these games, the newest one an hour or `ago` hours old. */
function friend({ name, more, played }: Friend, ago = 1) {
  const player = Object.assign(riot.player(name), { rank: { tier: 'EMERALD', rank: 'I', leaguePoints: 61, wins: 40, losses: 31 }, mastery: { [AHRI]: 90_000 }, ...more })
  const games = played.flatMap(([championId, role, count, wins, each]) => Array.from({ length: count }, (_, i): GameOptions => ({ championId, role, win: i < wins, ...each })))
  const ids = games.map((game, i) => riot.play([player], { startedAt: Date.now() - (games.length - i - 1 + ago) * HOUR, ...game }))
  return { player, ids }
}
interface Stored {
  who: ReturnType<typeof friend>
  second?: ReturnType<typeof friend>
  kept?: boolean
  /** Opened so many days ago. */
  days?: number
}
/** These guests are on this PC already, with their games. */
async function seedGuests(guests: Stored[]) {
  const opened = openStore(dataFile(folder), 'drizzle')
  if (!opened.ok) throw new Error(opened.problem)
  const { store } = opened
  for (const { who, second, kept = false, days = 0 } of guests) {
    const at = Date.now() - days * DAY
    const as = ({ name, tag, player }: { name: string; tag: string; player: FakePlayer }) => ({ name, tag, puuid: riot.puuid(player, GOOD_KEY) })
    const { id } = await store.guests.add(as({ ...who.player, player: who.player }), 'euw1', kept, at)
    if (second) await store.guests.addAccount(id, as({ ...second.player, player: second.player }), 'euw1', at)
    const accounts = new Map((await store.guests.list()).find((guest) => guest.id === id)!.accounts.map((account) => [account.puuid, account.id]))
    for (const matchId of [...who.ids, ...(second?.ids ?? [])]) {
      const text = riot.matchText(matchId, GOOD_KEY)
      const match = readMatch(text)
      const links = match.players.flatMap(({ puuid, number }) => (accounts.has(puuid) ? [{ accountId: accounts.get(puuid)!, number }] : []))
      await store.saveMatch(match, text, links, at)
    }
  }
  store.close()
}

/** The app on the page of the guests. */
async function start(mine: GameOptions[] = [{ win: true }, { win: false }]) {
  const ids = mine.map((each, i) => riot.play([me], { role: 'MIDDLE', championId: AHRI, startedAt: Date.now() - (i + 2) * HOUR, ...each }))
  await seed(folder, riot, [me], ids)
  const started = await launch(folder, riot.url)
  running.push(started)
  const { page, app } = started
  await app.evaluate(({ shell }) => {
    const opened: string[] = []
    Object.assign(globalThis, { opened })
    shell.openExternal = async (url) => void opened.push(url)
  })
  await enterKey(page, GOOD_KEY)
  await updated(page)
  await openSolo(page, say('nav.guests'))
  return { ...started, opened: () => app.evaluate(() => (globalThis as unknown as { opened: string[] }).opened) }
}

const field = (page: Page) => page.getByRole('textbox', { name: say('account.add.riotId'), exact: true }).filter({ visible: true })
async function lookUp(page: Page, riotId: string) {
  await field(page).fill(riotId)
  await page.getByRole('button', { name: say('guests.lookUp.submit'), exact: true }).click()
}
const list = (page: Page) => page.getByRole('region', { name: say('nav.guests'), exact: true })
const row = (page: Page, name: string) => list(page).locator('tbody tr').filter({ has: page.getByRole('button', { name, exact: true }) })
const tab = (page: Page, name: string) => page.locator('.tabRow').getByRole('button', { name: say('profile.tab', { name }), exact: true })
const bar = (page: Page) => page.getByRole('region', { name: say('guests.bar') }).filter({ visible: true })
const keep = (page: Page, name: string) => page.getByRole('checkbox', { name: say('guests.keep.of', { name }) }).filter({ visible: true })
const sidebar = (page: Page) => page.getByRole('navigation', { name: say('nav.label') })
const item = (page: Page, text: string) => page.locator('.menu:popover-open').getByRole('button', { name: text, exact: true })
const goesIn = (days: number, language = 'en') => matchDay(language, addDays(dayOf(Date.now()), days))
const goes = (days: number) => say('guests.goes', { date: goesIn(days), left: say('guests.left_other', { n: days }) })
const loaded = (page: Page) => expect(page.locator('.gu-load')).toHaveCount(0, { timeout: 30_000 })

test('@spec LOOK-001.S1 LOOK-002.S1 LOOK-002.S3 LOOK-003.S1 LOOK-004.S1 somebody looked up opens in a tab with the whole profile, and mine stays as it was', async () => {
  friend({ name: 'Kiesel', played: [[YASUO, 'TOP', 3, 1, { queue: 440 }], [SYNDRA, 'MIDDLE', 5, 4]] })
  const { page } = await start()
  await expect(page.getByText(say('guests.nobody'))).toBeVisible()
  // Nothing of mine filters anything here.
  await expect(sidebar(page).getByRole('region')).toHaveCount(0)
  await expect(page.getByRole('radio', { name: say('guests.lookUp.days', { n: GUEST_DAYS }) })).toBeChecked()

  await lookUp(page, 'Kiesel#EUW')
  await expect(tab(page, 'Kiesel')).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('heading', { name: 'Kiesel', level: 1 })).toBeVisible()
  // In a tab, so without a way back.
  await expect(page.getByRole('button', { name: say('nav.back') })).toHaveCount(0)
  await expect(bar(page)).toContainText(say('guests.guest'))
  await expect(bar(page)).toContainText(say('guests.notCounted'))
  await expect(bar(page)).toContainText(goes(GUEST_DAYS))
  await loaded(page)
  await expect(record(page)).toContainText(wonLost(5, 3))
  await expect(champions(page).locator('tbody tr')).toHaveCount(2)
  await expect(champions(page).locator('tbody tr').first()).toContainText('Syndra')
  await expect(page.getByRole('region', { name: say('profile.rankAndRecord') }).filter({ visible: true })).toContainText('Emerald I')

  // Queue, period and ticks are those of the guest alone.
  await choosePeriod(page, 'all')
  await queueTab(page, 'Flex').click()
  await expect(record(page)).toContainText(wonLost(1, 2))
  const accounts = sidebar(page).getByRole('region', { name: say('guests.account.list') })
  await expect(accounts.getByRole('listitem')).toHaveCount(1)
  await expect(accounts).toContainText('Kiesel')
  await accounts.getByRole('checkbox').uncheck()
  await expect(record(page)).toHaveCount(0)
  await accounts.getByRole('checkbox').check()

  await page.getByRole('main').getByRole('button', { name: say('nav.strengths'), exact: true }).filter({ visible: true }).click()
  await expect(bar(page)).toBeVisible()

  await openSolo(page, say('nav.overview'))
  await expect(record(page)).toContainText(wonLost(1, 1))
  await expect(page.getByRole('tab', { selected: true }).filter({ visible: true })).toContainText(say('profile.all'))
  await expect(periodButton(page.getByRole('main')).filter({ visible: true })).toContainText('Season')
  await expect(sidebar(page).getByRole('region', { name: say('account.list'), exact: true }).getByRole('checkbox')).toBeChecked()
  // The tab is still there, and looks like the page of the guests wherever it is opened.
  await tab(page, 'Kiesel').click()
  await expect(page.getByRole('main')).toHaveAttribute('data-page', 'guests')
})

test('@spec LOOK-001.S2 LOOK-001.S3 LOOK-001.S5 a wrong Riot ID, no connection, an own account and somebody who is there already', async () => {
  await seedGuests([{ who: friend({ name: 'Kiesel', played: [[SYNDRA, 'MIDDLE', 2, 1]] }), kept: true }])
  const { page } = await start()
  const said = page.locator('.gu-said')
  await lookUp(page, 'Kiesel')
  await expect(said).toHaveText(say('account.add.format'))
  await expect(field(page)).toHaveValue('Kiesel')
  await lookUp(page, 'Nobody#EUW')
  await expect(said).toHaveText(say('account.add.notFound'))
  await expect(field(page)).toHaveAttribute('aria-invalid', 'true')
  await expect(field(page)).toHaveValue('Nobody#EUW')
  riot.fault = () => ({ status: 503 })
  await lookUp(page, 'Kiesel#EUW')
  await expect(said).toHaveText(say('source.fault'), { timeout: 15_000 })
  riot.fault = undefined
  await expect(field(page)).toHaveValue('Kiesel#EUW')

  await lookUp(page, 'birke#euw')
  await expect(said).toContainText(say('guests.mine', { name: 'Birke' }))
  await expect(list(page).locator('tbody tr')).toHaveCount(1)
  await said.getByRole('button', { name: say('guests.mine.open') }).click()
  await expect(page.getByRole('heading', { name: say('nav.overview'), level: 1 })).toBeVisible()

  await openSolo(page, say('nav.guests'))
  await lookUp(page, 'Kiesel#EUW')
  await expect(tab(page, 'Kiesel')).toHaveAttribute('aria-current', 'page')
  // Kept before, and a look does not change that.
  await expect(keep(page, 'Kiesel')).toBeChecked()
  await leaveTab(page)
  await expect(list(page).locator('tbody tr')).toHaveCount(1)
})

test('@spec LOOK-002.S2 LOOK-002.S4 LOOK-002.S5 a champion and a game lead back to the guest, the gold comes on a click, and the menu has the links', async () => {
  friend({ name: 'Kiesel', played: [[YASUO, 'TOP', 2, 1, { gold: -300 }], [SYNDRA, 'MIDDLE', 4, 3, { gold: 250 }]] })
  const { page, app, opened } = await start()
  await resize(app, 960, 600)
  await lookUp(page, 'Kiesel#EUW')
  await loaded(page)
  const games = page.locator('.gameList').filter({ visible: true })
  const gold = games.locator('tbody td[data-column=gold]')
  await expect(gold).toHaveText(Array(6).fill(say('source.none')))
  expect(riot.courseRequests()).toHaveLength(0)
  const load = page.getByRole('button', { name: say('guests.gold', { games: say('stat.games_other', { n: 6 }), time: say('guests.minutes.under') }), exact: true })
  const frame = page.getByRole('main')
  await load.waitFor()
  await frame.evaluate((main) => main.scrollTo(0, 120))
  const scrolled = await frame.evaluate((main) => main.scrollTop)
  expect(scrolled).toBeGreaterThan(50)
  await load.click()
  await expect(gold.first()).toHaveText('+250', { timeout: 20_000 })
  await expect(gold).toHaveText(['+250', '+250', '+250', '+250', '-300', '-300'], { timeout: 20_000 })
  await expect(page.locator('.gu-gold')).toHaveCount(0)
  expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('H1')
  expect(await frame.evaluate((main) => main.scrollTop)).toBe(scrolled)

  await champions(page).getByRole('button', { name: 'Syndra' }).click()
  await expect(page.getByRole('heading', { name: 'Syndra', level: 1 })).toBeVisible()
  await expect(page.locator('.pageName').filter({ visible: true })).toContainText('Kiesel')
  await expect(page.getByRole('main')).toContainText(say('stat.games_other', { n: 4 }))
  await page.getByRole('button', { name: say('nav.back') }).click()
  await expect(bar(page)).toBeVisible()

  // Behind a game nobody looks at the guest, so the days go on.
  await app.evaluate(({ ipcMain }) => {
    ipcMain.removeHandler('showing')
    ipcMain.handle('showing', (_, __, players: string[]) => void Object.assign(globalThis, { players }))
  })
  const looksAt = () => app.evaluate(() => (globalThis as unknown as { players?: string[] }).players?.length)
  await games.locator('.gd-open').first().click()
  await expect(page.locator('.tabRow > span')).toHaveCount(2)
  await expect.poll(looksAt).toBe(0)
  await expect(page.getByRole('main')).toContainText('Kiesel')
  await closesTab(page).click()
  await expect(tab(page, 'Kiesel')).toHaveAttribute('aria-current', 'page')
  await expect.poll(looksAt).toBe(1)

  await sidebar(page).getByRole('button', { name: say('account.menu', { name: 'Kiesel' }) }).click()
  await item(page, say('links.opgg')).click()
  await expect.poll(opened).toHaveLength(1)
  expect((await opened())[0]).toContain('Kiesel')
})

test('@spec LOOK-004.S1 LOOK-004.S2 LOOK-004.S3 LOOK-004.S5 the list says how long each one stays, who went, and asks before it deletes', async () => {
  const few: Friend['played'] = [[SYNDRA, 'MIDDLE', 2, 1]]
  await seedGuests([
    { who: friend({ name: 'Kiesel', played: few }), days: 12 },
    { who: friend({ name: 'Quitte', played: few }), kept: true, days: 40 },
    { who: friend({ name: 'Marmelade', played: few }), days: GUEST_DAYS + 3 },
    { who: friend({ name: 'Schwalbe', played: few }), days: 5 },
  ])
  const { page } = await start()
  const gone = page.getByRole('region', { name: say('guests.gone.list') })
  await expect(gone.getByRole('listitem')).toHaveCount(1)
  await expect(gone).toContainText('Marmelade')
  await expect(list(page).locator('tbody tr').locator('.gu-name button')).toHaveText(['Schwalbe', 'Kiesel', 'Quitte'])
  const stays = (name: string) => row(page, name).locator('[data-column=stay]')
  await expect(stays('Kiesel')).toContainText(say('guests.until', { date: goesIn(2) }))
  await expect(stays('Kiesel')).toContainText(say('guests.left_other', { n: 2 }))
  await expect(stays('Kiesel').locator('.gu-soon')).toHaveCount(1)
  await expect(stays('Schwalbe').locator('.gu-soon')).toHaveCount(0)
  await expect(keep(page, 'Quitte')).toBeChecked()

  // Opening starts the days anew. The list knows it too.
  await row(page, 'Kiesel').getByRole('button', { name: 'Kiesel', exact: true }).click()
  await expect(bar(page)).toContainText(goes(GUEST_DAYS))
  await keep(page, 'Kiesel').check()
  await expect(bar(page)).toContainText(say('guests.stays'))
  await leaveTab(page)
  await expect(keep(page, 'Kiesel')).toBeChecked()
  await keep(page, 'Kiesel').uncheck()
  await expect(stays('Kiesel')).toContainText(say('guests.left_other', { n: GUEST_DAYS }))

  await gone.getByRole('button', { name: say('guests.gone.again.of', { name: 'Marmelade' }) }).click()
  await expect(tab(page, 'Marmelade')).toHaveAttribute('aria-current', 'page')
  await leaveTab(page)
  await expect(gone).toHaveCount(0)
  await expect(list(page).locator('tbody tr')).toHaveCount(4)

  // From the list: its tab goes as well.
  const dialog = page.getByRole('dialog')
  await row(page, 'Marmelade').getByRole('button', { name: say('account.menu', { name: 'Marmelade' }) }).click()
  await item(page, say('guests.remove')).click()
  await expect(dialog).toContainText(say('guests.remove.text', { name: 'Marmelade' }))
  await dialog.getByRole('button', { name: say('account.cancel') }).click()
  await expect(list(page).locator('tbody tr')).toHaveCount(4)
  await row(page, 'Marmelade').getByRole('button', { name: say('account.menu', { name: 'Marmelade' }) }).click()
  await item(page, say('guests.remove')).click()
  await dialog.getByRole('button', { name: say('guests.remove.yes'), exact: true }).click()
  await expect(list(page).locator('tbody tr')).toHaveCount(3)
  await expect(tab(page, 'Marmelade')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: say('nav.guests'), level: 1 })).toBeFocused()
  // And from the profile.
  await tab(page, 'Kiesel').click()
  await bar(page).getByRole('button', { name: say('guests.remove') }).click()
  await dialog.getByRole('button', { name: say('guests.remove.yes'), exact: true }).click()
  await expect(list(page).locator('tbody tr')).toHaveCount(2)
  await expect(page.locator('.tabRow')).toHaveCount(0)
})

test('@spec LOOK-001.S1 LOOK-005.S3 it says how far the games are, and whoever goes somewhere else meanwhile stays there', async () => {
  friend({ name: 'Kiesel', played: [[SYNDRA, 'MIDDLE', 95, 50]] })
  await seedGuests([{ who: friend({ name: 'Quitte', played: [[DARIUS, 'TOP', 2, 1]] }), kept: true }])
  const { page } = await start()
  // Riot answers slowly.
  riot.slow = 2_500
  await lookUp(page, 'Kiesel#EUW')
  await expect(page.getByRole('button', { name: say('account.add.busy') })).toBeVisible()
  await row(page, 'Quitte').getByRole('button', { name: 'Quitte', exact: true }).click()
  await expect(bar(page)).toBeVisible()
  await expect(tab(page, 'Kiesel')).toHaveCount(0)
  riot.slow = 0
  // Both tabs are there, and the one that was open still is.
  await expect(tab(page, 'Kiesel')).toBeVisible()
  await expect(tab(page, 'Quitte')).toHaveAttribute('aria-current', 'page')

  // More games than Riot gives away at once.
  await tab(page, 'Kiesel').click()
  const load = page.locator('.gu-load')
  await expect(load).toContainText(/[1-9]\d of 95 games loaded/, { timeout: 30_000 })
  await expect(load).toContainText(say('guests.loading.limit'))
  await expect(load.getByRole('progressbar', { name: say('guests.loading.label') })).toHaveAttribute('max', '95')
  await expect(page.getByRole('region', { name: say('profile.rankAndRecord') }).filter({ visible: true })).toContainText('Emerald I')
})

test('@spec LOOK-004.S3 the line about who is gone stays until it is closed', async () => {
  await seedGuests([{ who: friend({ name: 'Marmelade', played: [[SYNDRA, 'MIDDLE', 1, 1]] }), days: GUEST_DAYS + 3 }])
  const { page } = await start()
  const gone = page.getByRole('region', { name: say('guests.gone.list') })
  await openSolo(page, say('nav.pool'))
  await openSolo(page, say('nav.guests'))
  await gone.getByRole('button', { name: say('guests.gone.close'), exact: true }).click()
  await expect(gone).toHaveCount(0)
  await expect(page.getByRole('heading', { name: say('nav.guests'), level: 1 })).toBeFocused()
  expect(riot.requests.some(({ path }) => path.includes('Marmelade'))).toBe(false)
})

test('@spec LOOK-006.S1 LOOK-006.S2 a second account counts with the first one, and can be taken out again', async () => {
  friend({ name: 'Kiesel', played: [[SYNDRA, 'MIDDLE', 4, 3]] })
  friend({ name: 'Kleiner Kiesel', played: [[DARIUS, 'TOP', 2, 0]] }, 20)
  const { page } = await start()
  await lookUp(page, 'Kiesel#EUW')
  await loaded(page)
  const accounts = sidebar(page).getByRole('region', { name: say('guests.account.list') })
  await accounts.getByRole('button', { name: say('account.add') }).click()
  const dialog = page.getByRole('dialog', { name: say('guests.account.add.title', { name: 'Kiesel' }) })
  const add = async (riotId: string) => {
    await dialog.getByRole('textbox', { name: say('account.add.riotId') }).fill(riotId)
    await dialog.getByRole('button', { name: say('account.add.submit'), exact: true }).click()
  }
  await add('Birke#EUW')
  await expect(dialog.getByRole('alert')).toHaveText(say('guests.mine', { name: 'Birke' }))
  await add('Kiesel#EUW')
  await expect(dialog.getByRole('alert')).toHaveText(say('guests.account.existed'))
  await add('Kleiner Kiesel#EUW')
  await expect(dialog).toHaveCount(0)
  await expect(accounts.getByRole('listitem')).toHaveCount(2)
  await expect(record(page)).toContainText(wonLost(3, 3), { timeout: 20_000 })
  await expect(page.locator('.combined').filter({ visible: true }).first()).toBeVisible()

  await accounts.getByRole('button', { name: say('account.menu', { name: 'Kleiner Kiesel' }) }).click()
  await item(page, say('guests.account.remove')).click()
  await expect(accounts.getByRole('listitem')).toHaveCount(1)
  await expect(accounts.getByRole('button', { name: say('account.add') })).toBeFocused()
  await expect(record(page)).toContainText(wonLost(3, 1))
  // The last one cannot be taken out.
  await accounts.getByRole('button', { name: say('account.menu', { name: 'Kiesel' }) }).click()
  await expect(item(page, say('guests.account.remove'))).toHaveCount(0)
})

test('@spec LOOK-002.S1 LOOK-004.S2 the page and a profile fit at every size, in both languages', async () => {
  test.setTimeout(150_000)
  // No Riot ID is longer than 16 characters.
  const master = { rank: { tier: 'GRANDMASTER', rank: 'I', leaguePoints: 612, wins: 201, losses: 166 }, otherRanks: { RANKED_FLEX_SR: { tier: 'DIAMOND', rank: 'III', leaguePoints: 20, wins: 20, losses: 20 } } } as Partial<FakePlayer>
  await seedGuests([
    { who: friend({ name: 'Fünf Minuten Tee', more: master, played: [[LEE, 'JUNGLE', 3, 1], [AATROX, 'TOP', 4, 2], [THRESH, 'UTILITY', 12, 8]] }), days: 12 },
    { who: friend({ name: 'Quitte', played: [[JINX, 'BOTTOM', 9, 3]] }, 60), second: friend({ name: 'Kleine Quitte', played: [[AHRI, 'MIDDLE', 5, 4]] }, 90), kept: true, days: 3 },
    { who: friend({ name: 'Marmelade', played: [[SYNDRA, 'MIDDLE', 1, 1]] }), days: GUEST_DAYS + 3 },
    { who: friend({ name: 'Moos', more: { rank: undefined }, played: [] }), days: 1 },
  ])
  const { page, app } = await start()
  for (const language of ['en', 'de'] as const) {
    const text = TEXTS[language]
    if (language === 'de') {
      await showGerman(page)
      await page.getByRole('button', { name: text['nav.guests']!, exact: true }).click()
    }
    await expect(page.locator('.gu-list tbody tr')).toHaveCount(3)
    await expect(page.locator('.gu-list')).toContainText(language === 'en' ? 'Grandmaster' : 'Großmeister')
    const views = [
      ['list', async () => {}],
      ['profile', () => page.getByRole('button', { name: 'Fünf Minuten Tee', exact: true }).click()],
    ] as const
    for (const [view, open] of views) {
      await open()
      if (view === 'profile') await expect(page.locator('.record').filter({ visible: true })).toBeVisible()
      await shoot(app, page, `${view}-${language}`)
      for (const [width, height] of [[960, 600], [1366, 768], [1920, 1040]] as const) {
        await resize(app, width, height)
        await page.waitForTimeout(150)
        expect(await cutOff(page), `${view} ${language} ${width}`).toEqual([])
        if (width === 1920 && process.env.LTP_SHOTS) await page.screenshot({ path: `${process.env.LTP_SHOTS}/${view}-${language}-1920.png` })
      }
      expect((await lowContrast(page)).low, `${view} ${language}`).toEqual([])
    }
  }
})
