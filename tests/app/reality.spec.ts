import { expect, test, type Page } from '@playwright/test'
import type { RealityNumber } from '../../src/core/reality'
import { openStore } from '../../src/data/store'
import type { GameOptions } from '../fakeRiot'
import { addAccount, connect, dataFile, launch, newFolder, startFakeRiot, updated, hoursPass } from './helpers'
import { seed, withGames } from './seed'
import { cutOff, resize, showGerman } from './teamSeed'

const shots = process.env.LTP_SHOTS

const open = (page: Page) => page.getByRole('navigation').getByRole('button', { name: 'Reality check' }).click()
const button = (page: Page) => page.getByRole('main').getByRole('button', { name: /^Work it out/ })
const time = (page: Page) => page.getByRole('region', { name: 'Time in the game' })
const others = (page: Page) => page.getByRole('region', { name: 'And what happened in it' })
/** The line of a number. */
const line = (page: Page, name: string) => others(page).locator('dl > div').filter({ has: page.locator('dt', { hasText: new RegExp(`^${name}$`) }) })
const jokes = (page: Page) => page.locator('.joke').allTextContents()

async function workOut(page: Page) {
  await button(page).click()
  await expect(page.getByRole('status').filter({ hasText: 'Worked out. Time in the game' })).toHaveCount(1)
  await expect(button(page)).toHaveAttribute('aria-disabled', 'false')
}

/** What Riot sends for a player, apart from what the stand-in always sends. */
const MORE = {
  ...{ totalTimeSpentDead: 150, doubleKills: 1, tripleKills: 0, quadraKills: 0, pentaKills: 0, turretKills: 2 },
  ...{ totalDamageDealtToChampions: 21_500, wardsPlaced: 12, visionWardsBoughtInGame: 3, objectivesStolen: 0, enemyMissingPings: 9, gameEndedInSurrender: false },
}
const game = (options: GameOptions = {}): GameOptions => ({ kills: 7, deaths: 6, assists: 8, more: [MORE], ...options })

test('@spec REAL-001.S1 REAL-001.S2 REAL-001.S3 REAL-001.S4 REAL-002.S1 REAL-003.S2 REAL-004.S1 from the first visit to new games', async () => {
  test.setTimeout(60_000)
  const day = 24 * 3_600_000
  const games = [game({ minutes: 45, startedAt: Date.now() - 40 * day }), game({ minutes: 30, startedAt: Date.now() - 2 * day })]
  const { riot, folder, players, page, stop } = await withGames(games, ['Birke', 'Buche'])
  await open(page)
  await expect(page.getByRole('main')).toContainText('The app adds up the stored ranked games of all your accounts')
  await expect(page.locator('.total, .sum')).toHaveCount(0)
  if (shots) await page.screenshot({ path: `${shots}/first.png` })
  await workOut(page)

  await expect(time(page).locator('.total')).toHaveText('1 hour 15 minutes')
  await expect(time(page)).toContainText('Longest game: 45 minutes')
  // Beside the time, and not at the end of the page.
  await expect(time(page)).toContainText('Only the loaded ranked games of all 2 accounts count. The real number is higher')
  const { locale } = await page.evaluate(() => window.api.getState())
  const since = new Intl.DateTimeFormat(locale, { dateStyle: 'short' }).format(games[0]!.startedAt)
  const hint = page.locator('.bar .hint')
  await expect(hint).toHaveText(new RegExp(`^Worked out .*\\d.* from 2 games since ${since.replaceAll('.', '\\.')}$`))
  await expect(line(page, 'Deaths')).toContainText('up to 6 in one game')
  await expect(line(page, 'Deaths').locator('.sum')).toHaveText('12')
  await expect(line(page, 'Double kills').locator('.most')).toBeEmpty()
  await expect(line(page, 'Time spent dead').locator('.sum')).toHaveText('5 minutes')
  const before = [await hint.textContent(), ...(await jokes(page))]
  expect(before).toHaveLength(19)
  await stop({ keepRiot: true })

  // Two more games are loaded, and nothing is worked out by itself.
  for (let i = 0; i < 2; i++) riot.play([players[0]!], game({ minutes: 20 }))
  hoursPass(folder, 3)
  const again = await launch(folder, riot.url)
  await expect(again.page.getByRole('contentinfo')).toContainText('4 matches stored', { timeout: 20_000 })
  await open(again.page)
  await expect(time(again.page)).toContainText('2 new games are not counted yet')
  expect([await again.page.locator('.bar .hint').textContent(), ...(await jokes(again.page))]).toEqual(before)
  await workOut(again.page)
  await expect(time(again.page).locator('.total')).toHaveText('1 hour 55 minutes')
  await expect(time(again.page)).not.toContainText('not counted yet')
  await again.stop()
  riot.close()
})

test('@spec REAL-001.S5 it says how far it is, and the other pages can be used meanwhile', async () => {
  test.setTimeout(90_000)
  const { page, stop } = await withGames(Array.from({ length: 500 }, () => game()))
  await open(page)
  const said: string[] = []
  await page.exposeFunction('heard', (text: string) => void said.push(text))
  await page.locator('.reality [role=status]').waitFor({ state: 'attached' })
  await page.evaluate(() => {
    const status = document.querySelector('.reality [role=status]')!
    const { heard } = window as unknown as { heard(text: string): void }
    new MutationObserver(() => heard(status.textContent!)).observe(status, { childList: true, characterData: true, subtree: true })
  })
  await button(page).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('progressbar', { name: /^\d+ of 500 games read$/ })).toBeVisible()
  if (shots) await page.screenshot({ path: `${shots}/working.png` })
  // The keyboard stays where it was, and a second click changes nothing.
  await expect(button(page)).toBeFocused()
  await expect(button(page)).toHaveAttribute('aria-disabled', 'true')
  await page.keyboard.press('Enter')
  await page.getByRole('navigation').getByRole('button', { name: 'Strengths' }).click()
  await expect(page.getByRole('region', { name: 'Strengths and weaknesses' })).toBeVisible()
  await open(page)
  await expect(page.getByRole('progressbar')).toBeVisible()
  await expect(time(page).locator('.total')).toHaveText('10 days 10 hours', { timeout: 30_000 })
  await expect(page.getByRole('progressbar')).toHaveCount(0)
  expect(said[0]).toBe('Working it out, 0%')
  // The last result stays while the next one is worked out.
  await button(page).click()
  await expect(page.getByRole('progressbar')).toBeVisible()
  await expect(time(page).locator('.total')).toHaveText('10 days 10 hours')
  await stop()
})

test('@spec REAL-001.S6 without a game it leads to the accounts', async () => {
  const riot = await startFakeRiot()
  const { page, stop } = await launch(newFolder(), riot.url)
  await connect(page)
  await open(page)
  await expect(page.getByRole('heading', { name: 'No games yet' })).toBeVisible()
  await expect(button(page)).toHaveCount(0)
  if (shots) await page.screenshot({ path: `${shots}/empty.png` })
  await page.getByRole('main').getByRole('button', { name: 'Add account' }).click()
  const player = riot.player('Birke')
  riot.play([player], game())
  await addAccount(page, 'Birke#EUW')
  await updated(page)
  await expect(button(page)).toBeVisible()
  await stop()
  riot.close()
})

test('@spec REAL-001.S7 it works without internet and with a key that has ended, and asks nobody', async () => {
  const { riot, page, stop } = await withGames([game(), game()])
  riot.keys.clear()
  await page.getByRole('button', { name: 'Update' }).click()
  await expect(page.getByText('No valid Riot key, only stored data')).toBeVisible()
  riot.offline = true
  const asked = riot.requests.length
  await open(page)
  await workOut(page)
  await expect(time(page).locator('.total')).toHaveText('1 hour')
  // With one own account it is just named.
  await expect(time(page)).toContainText('Only the loaded ranked games of Birke count.')
  expect(riot.requests.length).toBe(asked)
  await stop()
})

/** Ticks exactly these accounts in the sidebar, one box after the other. */
async function tick(page: Page, names: string[]) {
  await page.locator('.people header button').click()
  for (const name of ACCOUNTS.filter((each) => !names.includes(each))) await page.locator('.who').filter({ hasText: name }).getByRole('checkbox').uncheck()
}
const ACCOUNTS = ['Birke', 'Buche', 'Ahorn', 'Erle', 'Linde']

test('@spec REAL-001.S2 REAL-001.S9 REAL-002.S3 REAL-002.S6 REAL-002.S7 REAL-003.S2 REAL-004.S1 REAL-004.S2 the page follows the ticks and says whose numbers it shows', async () => {
  test.setTimeout(90_000)
  const riot = await startFakeRiot()
  const folder = newFolder()
  const first = await launch(folder, riot.url)
  await connect(first.page)
  await first.stop()
  const players = ACCOUNTS.map((name) => riot.player(name))
  // One game each, and none for the last account. The first two were in one game together.
  const ids = [30, 45, 60, 20].map((minutes, i) => riot.play([players[i]!], game({ minutes })))
  await seed(folder, riot, players, [...ids, riot.play([players[0]!, players[1]!], game({ minutes: 10 }))])
  const again = await launch(folder, riot.url)
  await updated(again.page)
  await open(again.page)
  await workOut(again.page)

  const main = again.page.getByRole('main')
  const total = again.page.locator('.life .total')
  const whose = (names: string) => expect(again.page.locator('.life')).toContainText(`Only the loaded ranked games of ${names} count. The real number is higher`)
  const from = (n: number) => expect(again.page.locator('.bar .hint')).toContainText(` from ${n} game`)
  await whose('all 5 accounts')
  await from(5)
  await expect(total).toHaveText('2 hours 45 minutes')
  const all = await jokes(again.page)

  for (const [names, said, time, n, deaths] of [
    [['Birke', 'Buche', 'Ahorn', 'Erle'], 'Birke, Buche, Ahorn and 1 more', '2 hours 45 minutes', 5, '34'],
    [['Birke', 'Buche'], 'Birke and Buche', '1 hour 25 minutes', 3, '22'],
    // The game of both with this one's own 4 deaths, not the 6 of the other.
    [['Buche'], 'Buche', '55 minutes', 2, '10'],
  ] as const) {
    await tick(again.page, [...names])
    await whose(said)
    await expect(total).toHaveText(time)
    await from(n)
    await expect(line(again.page, 'Deaths').locator('.sum')).toHaveText(deaths)
  }
  // Without a game it adds nothing, and alone there is no number.
  await tick(again.page, ['Buche', 'Linde'])
  await whose('Buche and Linde')
  await expect(total).toHaveText('55 minutes')
  await tick(again.page, ['Linde'])
  await expect(again.page.getByRole('main').locator('.what')).toHaveText('No ticked account has a game in this result.')
  await expect(again.page.locator('.total, .sum, .joke, .bar .hint')).toHaveCount(0)
  await expect(button(again.page)).toHaveText('Work it out again')
  await tick(again.page, [])
  await expect(again.page.getByRole('main').locator('.what')).toHaveText('Tick at least one account in the sidebar to see its numbers.')
  await expect(again.page.locator('.total, .sum')).toHaveCount(0)
  // The same ticks, the same sentences.
  await again.page.locator('.people header button').click()
  await expect(total).toHaveText('2 hours 45 minutes')
  expect(await jokes(again.page)).toEqual(all)
  await expect(main.getByRole('progressbar')).toHaveCount(0)

  for (const language of ['en', 'de']) {
    if (language === 'de') {
      await showGerman(again.page)
      await again.page.locator('nav button', { hasText: 'Realitätscheck' }).click()
    }
    for (const [state, names] of [['one', ['Buche']], ['some', ['Birke', 'Buche', 'Ahorn', 'Erle']], ['all', ACCOUNTS], ['nogame', ['Linde']], ['noneticked', []]] as const) {
      await tick(again.page, [...names])
      await expect(again.page.locator('.total')).toHaveCount(state === 'nogame' || state === 'noneticked' ? 0 : 1)
      if (language === 'de' && state === 'some') await expect(again.page.locator('.life')).toContainText('Ranked-Spiele von Birke, Buche, Ahorn und 1 weiterem.')
      if (language === 'de' && state === 'all') await expect(again.page.locator('.life')).toContainText('Ranked-Spiele von allen 5 Accounts.')
      for (const width of [1366, 960]) {
        await resize(again.app, width, 700)
        await expect.poll(() => again.page.evaluate(() => innerWidth)).toBe(width)
        expect(await cutOff(again.page), `${language} ${state} ${width}`).toEqual([])
        if (shots) await again.page.screenshot({ path: `${shots}/ticks-${language}-${state}-${width}.png` })
      }
    }
  }
  await again.stop()
  riot.close()
})

/** The sums of an invented player with many games, as if they had been worked out before. */
const LONG: [RealityNumber['name'], sum: number, most: number | null][] = [
  ...([['time', 2_417_000, 3_312], ['dead', 291_000, 634], ['deaths', 7_104, 19], ['kills', 8_322, 27], ['assists', 9_610, null]] as const),
  ...([['doubles', 742, null], ['triples', 96, null], ['quadras', 11, null], ['pentas', 2, null], ['turrets', 1_604, 9]] as const),
  ...([['gold', 14_812_350, 24_911], ['minions', 214_377, 402], ['damage', 27_455_901, 71_230], ['wards', 13_502, null]] as const),
  ...([['controlWards', 2_871, null], ['stolen', 37, null], ['pings', 6_113, 58], ['surrendered', 143, null]] as const),
].map(([name, sum, most]) => [name, sum, most])

/** Which sentence stands beside which number follows from this moment. */
const AT = Date.UTC(2026, 11, 20, 19, 30)

test('@spec REAL-003.S1 REAL-003.S2 REAL-003.S3 REAL-003.S5 long numbers and their sentences fit into every window, in both languages', async () => {
  test.setTimeout(60_000)
  const riot = await startFakeRiot()
  const folder = newFolder()
  const first = await launch(folder, riot.url)
  await connect(first.page)
  await first.stop()
  const player = riot.player('Birke')
  await seed(folder, riot, [player], [riot.play([player], game())])
  const opened = openStore(dataFile(folder), 'drizzle')
  if (!opened.ok) throw new Error(opened.problem)
  const numbers = LONG.map(([name, sum, most]) => ({ name, sum, most, games: name === 'pings' ? 1_180 : 1_286 }))
  const account = (await opened.store.accounts())[0]!.id
  const known = numbers.filter(({ name }) => name !== 'time').map((number) => ({ ...number, most: number.most ?? 0 }))
  const group = { games: 1_286, since: Date.UTC(2025, 0, 9), time: { sum: LONG[0]![1], most: LONG[0]![2]! }, players: [{ account, numbers: known }] }
  await opened.store.reality.save({ result: { at: AT, groups: [group] }, found: 0 })
  opened.store.close()

  const { app, page, stop } = await launch(folder, riot.url)
  await updated(page)
  await open(page)
  await expect(time(page).locator('.total')).toHaveText('27 days 23 hours')
  // 671 hours are 16 weeks of 40 hours, and 7,104 deaths are 2,131,200 gold.
  await expect(time(page).locator('.joke')).toContainText('That is 16 weeks in a 40-hour job.')
  await expect(line(page, 'Deaths').locator('.joke')).toContainText(/donated 2.131.200 gold to the other side/)
  await expect(line(page, '“Enemy missing” pings')).toContainText(/from 1.180 of 1.286 games/)
  const lists = page.locator('.reality dl > div')
  await expect(lists).toHaveCount(numbers.length - 1)

  for (const language of ['en', 'de']) {
    if (language === 'de') {
      await showGerman(page)
      await page.locator('nav button', { hasText: 'Realitätscheck' }).click()
      await expect(page.locator('.total')).toHaveText('27 Tage 23 Stunden')
      await expect(page.locator('.life .joke')).toContainText('Das sind 16 Wochen in einer 40-Stunden-Stelle.')
    }
    // No gap is left open.
    for (const joke of await jokes(page)) expect(joke).toMatch(/^[^{}]{10,}$/)
    for (const [name, width, height] of [['wide', 1280, 800], ['smallest', 960, 600]] as const) {
      await resize(app, width, height)
      await expect.poll(() => page.evaluate(() => innerWidth)).toBe(width)
      expect(await cutOff(page), `${language} ${name}`).toEqual([])
      const outside = await lists.evaluateAll((lines) =>
        lines.flatMap((line) => [...line.children].filter((cell) => cell.scrollWidth > cell.clientWidth + 1 || cell.getBoundingClientRect().right > line.getBoundingClientRect().right).map((cell) => cell.textContent)),
      )
      expect(outside, `${language} ${name}`).toEqual([])
      if (!shots) continue
      await page.screenshot({ path: `${shots}/result-${language}-${name}.png` })
      await page.locator('main').evaluate((main) => main.scrollTo(0, main.scrollHeight))
      await page.screenshot({ path: `${shots}/result-${language}-${name}-end.png` })
      await page.locator('main').evaluate((main) => main.scrollTo(0, 0))
    }
  }
  await stop()
  riot.close()
})
