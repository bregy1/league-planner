import { expect, test, type Page } from '@playwright/test'
import { createSums, type PlayedGame, type PlayMode } from '../../src/core/reality'
import { openStore } from '../../src/data/store'
import type { GameOptions } from '../fakeRiot'
import { addAccount, connect, dataFile, hoursPass, launch, newFolder, startFakeRiot, updated } from './helpers'
import { seed, withGames } from './seed'
import { closesTab, cutOff, resize, showGerman } from './teamSeed'

const shots = process.env.LTP_SHOTS

const open = (page: Page) => page.getByRole('navigation').getByRole('button', { name: 'Reality check' }).click()
const button = (page: Page) => page.getByRole('main').getByRole('button', { name: /^Work it out/ })
const list = (page: Page) => page.getByRole('navigation', { name: 'Chapters' }).getByRole('button')
const heading = (page: Page) => page.locator('.rc-chapter h2')
const next = (page: Page) => page.locator('.rc-next')
const hint = (page: Page) => page.locator('.bar .hint')
/** Opens a chapter in the list. */
const chapter = (page: Page, name: string) => list(page).filter({ hasText: name }).click()
/** The line of a number in the chapter "Everything". */
const line = (page: Page, name: string) => page.locator('.rc-everything > div').filter({ has: page.locator('dt', { hasText: new RegExp(`^${name}$`) }) })
const jokes = (page: Page) => page.locator('.rc-everything .joke').allTextContents()
const fact = (page: Page, text: string) => page.locator('.rc-facts > div').filter({ hasText: text }).locator('dd')

/** Nothing moves, so that a test need not wait for it. */
const still = (page: Page) => page.emulateMedia({ reducedMotion: 'reduce' })

async function workOut(page: Page) {
  await button(page).click()
  await expect(page.getByRole('status').filter({ hasText: 'Worked out. Time in the game' })).toHaveCount(1)
  await expect(button(page)).toHaveAttribute('aria-disabled', 'false')
}

/** What Riot sends for a player, apart from what the stand-in always sends. */
const MORE = {
  ...{ totalTimeSpentDead: 150, doubleKills: 1, tripleKills: 0, quadraKills: 0, pentaKills: 0, turretKills: 2 },
  ...{ totalDamageDealtToChampions: 21_500, wardsPlaced: 12, visionWardsBoughtInGame: 3, objectivesStolen: 0, enemyMissingPings: 9, gameEndedInSurrender: false },
  ...{ spell1Casts: 90, spell2Casts: 60, spell3Casts: 50, spell4Casts: 10, summoner1Id: 4, summoner1Casts: 3, summoner2Id: 14, summoner2Casts: 5 },
}
const game = (options: GameOptions = {}): GameOptions => ({ kills: 7, deaths: 6, assists: 8, more: [MORE], ...options })

test('@spec REAL-001.S1 REAL-001.S2 REAL-001.S3 REAL-001.S4 REAL-002.S1 REAL-003.S2 REAL-004.S1 from the first visit to new games', async () => {
  test.setTimeout(60_000)
  const day = 24 * 3_600_000
  const games = [game({ minutes: 45, startedAt: Date.now() - 40 * day }), game({ minutes: 30, startedAt: Date.now() - 2 * day })]
  const { riot, folder, players, page, stop } = await withGames(games, ['Birke', 'Buche'])
  await still(page)
  await open(page)
  await expect(page.getByRole('main')).toContainText('Every stored game of your accounts, in eleven chapters')
  await expect(page.locator('.rc-chapter, .bar .hint')).toHaveCount(0)
  if (shots) await page.screenshot({ path: `${shots}/first.png` })
  await workOut(page)

  await expect(heading(page)).toHaveText('1 hour 15 minutes')
  const { locale } = await page.evaluate(() => window.api.getState())
  const since = new Intl.DateTimeFormat(locale, { dateStyle: 'short' }).format(games[0]!.startedAt)
  await expect(hint(page)).toHaveText(`2 games of all 2 accounts since ${since}`)
  await expect(hint(page)).toHaveAttribute('title', /^Worked out .*\d/)
  await chapter(page, 'Everything')
  await expect(hint(page)).toHaveText(`2 games of all 2 accounts since ${since}`)
  await expect(line(page, 'Deaths')).toContainText('up to 6 in one game')
  await expect(line(page, 'Deaths').locator('.sum')).toHaveText('12')
  await expect(line(page, 'Double kills').locator('.most')).toBeEmpty()
  await expect(line(page, 'Time spent dead').locator('.sum')).toHaveText('5 minutes')
  const before = [await hint(page).textContent(), ...(await jokes(page))]
  expect(before).toHaveLength(21)
  await stop({ keepRiot: true })

  // Two more games are loaded, and nothing is worked out by itself.
  for (let i = 0; i < 2; i++) riot.play([players[0]!], game({ minutes: 20 }))
  hoursPass(folder, 3)
  const again = await launch(folder, riot.url)
  await still(again.page)
  await expect(again.page.getByRole('contentinfo')).toContainText('4 matches stored', { timeout: 20_000 })
  await open(again.page)
  await expect(again.page.locator('.bar')).toContainText('2 new games are not counted yet')
  await expect(heading(again.page)).toHaveText('1 hour 15 minutes')
  await chapter(again.page, 'Everything')
  expect([await hint(again.page).textContent(), ...(await jokes(again.page))]).toEqual(before)
  await workOut(again.page)
  // A new result begins with its first chapter.
  await expect(heading(again.page)).toHaveText('1 hour 55 minutes')
  await expect(again.page.locator('.bar')).not.toContainText('not counted yet')
  await again.stop()
  riot.close()
})

test('@spec REAL-001.S5 it says how far it is, and the other pages can be used meanwhile', async () => {
  test.setTimeout(90_000)
  const { page, stop } = await withGames(Array.from({ length: 500 }, () => game()))
  await still(page)
  await open(page)
  const said: string[] = []
  await page.exposeFunction('heard', (text: string) => void said.push(text))
  await page.locator('.rc-before + .said').waitFor({ state: 'attached' })
  await page.evaluate(() => {
    const status = document.querySelector('.rc-before + .said')!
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
  await expect(heading(page)).toHaveText('10 days 10 hours', { timeout: 30_000 })
  await expect(page.getByRole('progressbar', { name: /games read$/ })).toHaveCount(0)
  // The last result stays while the next one is worked out.
  await button(page).click()
  await expect(page.getByRole('progressbar', { name: /games read$/ })).toBeVisible()
  await expect(heading(page)).toHaveText('10 days 10 hours')
  expect(said[0]).toBe('Working it out, 0%')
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

test('@spec REAL-001.S7 REAL-012.S4 it works without internet and with a key that has ended, and asks nobody', async () => {
  const { riot, page, stop } = await withGames([game(), game()])
  riot.keys.clear()
  await page.getByRole('button', { name: 'Update' }).click()
  await expect(page.getByText('No valid Riot key, only stored data')).toBeVisible()
  riot.offline = true
  const asked = riot.requests.length
  await still(page)
  await open(page)
  await workOut(page)
  await expect(heading(page)).toHaveText('1 hour')
  // With one own account it is just named.
  await expect(hint(page)).toContainText('2 games of Birke since ')
  await expect(page.locator('.rc-more')).toContainText('A valid Riot key is needed.')
  await expect(page.locator('.rc-more button')).toHaveCount(0)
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
  const { app, page, stop } = await launch(folder, riot.url)
  await still(page)
  await updated(page)
  await open(page)
  await workOut(page)

  const total = list(page).first().locator('.mono')
  const whose = (games: string, names: string) => expect(hint(page)).toContainText(`${games} of ${names} since `)
  await whose('5 games', 'all 5 accounts')
  await expect(heading(page)).toHaveText('2 hours 45 minutes')
  await chapter(page, 'Everything')
  const all = await jokes(page)

  for (const [names, said, time, games, deaths] of [
    [['Birke', 'Buche', 'Ahorn', 'Erle'], 'Birke, Buche, Ahorn and 1 more', '2 hours', '5 games', '34'],
    [['Birke', 'Buche'], 'Birke and Buche', '1 hour', '3 games', '22'],
    // The game of both with this one's own 4 deaths, not the 6 of the other.
    [['Buche'], 'Buche', '55 minutes', '2 games', '10'],
  ] as const) {
    await tick(page, [...names])
    await whose(games, said)
    await expect(total).toHaveText(time)
    // The chapter stays open.
    await expect(line(page, 'Deaths').locator('.sum')).toHaveText(deaths)
  }
  // Without a game it adds nothing, and alone there is no number.
  await tick(page, ['Buche', 'Linde'])
  await whose('2 games', 'Buche and Linde')
  await tick(page, ['Linde'])
  await expect(page.locator('.rc-before p')).toHaveText('No ticked account has a game in this result.')
  await expect(page.locator('.rc-chapter, .bar .hint')).toHaveCount(0)
  await expect(button(page)).toHaveText('Work it out again')
  await tick(page, [])
  await expect(page.locator('.rc-before p')).toHaveText('Tick at least one account in the sidebar to see its numbers.')
  await expect(page.locator('.rc-chapter')).toHaveCount(0)
  // The same ticks, the same sentences.
  await page.locator('.people header button').click()
  await expect(total).toHaveText('2 hours')
  expect(await jokes(page)).toEqual(all)

  await showGerman(page)
  await page.locator('nav button', { hasText: 'Realitätscheck' }).click()
  for (const [state, names, said] of [
    ['one', ['Buche'], '2 Spiele von Buche seit '],
    ['some', ['Birke', 'Buche', 'Ahorn', 'Erle'], '5 Spiele von Birke, Buche, Ahorn und 1 weiterem seit '],
    ['all', ACCOUNTS, '5 Spiele von allen 5 Accounts seit '],
    ['nogame', ['Linde'], null],
    ['noneticked', [], null],
  ] as const) {
    await tick(page, [...names])
    await expect(hint(page)).toHaveCount(said ? 1 : 0)
    if (said) await expect(hint(page)).toContainText(said)
    for (const width of [1366, 960]) {
      await resize(app, width, 700)
      await expect.poll(() => page.evaluate(() => innerWidth)).toBe(width)
      expect(await cutOff(page), `${state} ${width}`).toEqual([])
      if (shots) await page.screenshot({ path: `${shots}/ticks-${state}-${width}.png` })
    }
  }
  await stop()
  riot.close()
})

/** Which sentence stands beside which number follows from this moment. */
const AT = Date.UTC(2026, 11, 20, 19, 30)
const MODES: PlayMode[] = ['solo', 'solo', 'solo', 'flex', 'flex', 'aram', 'arena', 'normal', 'team', 'other']
const CHAMPIONS = [[266, 'Aatrox'], [103, 'Ahri'], [122, 'Darius'], [62, 'Wukong'], [59, 'Jarvan IV'], [7, 'LeBlanc'], [20, 'Nunu & Willump'], [222, 'Jinx'], [412, 'Thresh'], [64, 'Lee Sin'], [157, 'Yasuo'], [238, 'Zed']] as const

/** An invented player with many games, as if they had been counted before. */
function longHistory(account: string, games: number, match: string, points: number) {
  const sums = createSums()
  const begin = new Date(2025, 0, 9, 20).getTime()
  for (let i = 0; i < games; i++) {
    const [id, name] = CHAMPIONS[Math.floor(CHAMPIONS.length * ((i * 7919) % 1_000) ** 2 / 1_000_000)]!
    const big = i === 400
    const played: PlayedGame = {
      ...{ id: big ? match : `EUW1_${i}`, mode: MODES[i % MODES.length]!, startedAt: begin + Math.floor(i / 4) * 86_400_000 + (i % 4) * 2_700_000 },
      seconds: big ? 3_312 : 1_500 + ((i * 37) % 900),
      people: Array.from({ length: 9 }, (_, j) => (j === 0 && i % 5 === 0 ? 'friend' : `p${(i * 9 + j) % (games * 8)}`)),
      players: [
        {
          ...{ account, champion: { id, name }, win: true },
          ...{ dead: 190 + (i % 120), deaths: i % 12, kills: big ? 31 : i % 14, assists: i % 17, doubles: i % 2, triples: Number(i % 14 === 0), quadras: Number(i % 120 === 0), pentas: Number(i % 400 === 0) },
          ...{ soloKills: i % 4, turrets: i % 4, gold: 9_000 + (i % 60) * 110, minions: big ? 402 : 90 + (i % 200), damage: big ? 71_230 : 14_000 + (i % 90) * 200 },
          ...{ q: 120 + (i % 60), w: 70 + (i % 20), e: 60 + (i % 20), r: 20 + (i % 9), d: 3, f: 2, casts: big ? 612 : 300 + (i % 90), flash: 3, dodged: 40 + (i % 9), hit: 50 + (i % 9) },
          ...{ outnumbered: i % 3, narrow: Number(i % 20 === 0), wards: 9, controlWards: 2, stolen: Number(i % 40 === 0), pings: big ? 58 : i % 7, onMyWay: 5, getBack: i % 3, assistMe: i % 2, surrendered: Number(i % 11 === 0) },
        },
      ],
    }
    sums.add(played)
  }
  return { result: sums.result(AT, { [account]: points })!, found: games }
}

/** The app with the account Birke, and this invented history as its last result. */
async function withHistory(games: number, points = 6_400_000) {
  const riot = await startFakeRiot()
  const folder = newFolder()
  const first = await launch(folder, riot.url)
  await connect(first.page)
  await first.stop()
  const player = riot.player('Birke')
  const id = riot.play([player], game())
  await seed(folder, riot, [player], [id])
  const opened = openStore(dataFile(folder), 'drizzle')
  if (!opened.ok) throw new Error(opened.problem)
  await opened.store.reality.save(longHistory((await opened.store.accounts())[0]!.id, games, id, points))
  opened.store.close()
  const running = await launch(folder, riot.url)
  await updated(running.page)
  const stop = async () => {
    await running.stop()
    riot.close()
  }
  return { ...running, riot, stop }
}

const NAMES = ['Your time', 'Your champions', 'Kills', 'Your hands', 'Gold', 'People', 'Question marks', 'Your hour', 'Everything', 'Best of', 'Since the beginning']

test('@spec REAL-005.S1 REAL-005.S2 REAL-005.S3 REAL-005.S4 REAL-005.S6 REAL-011.S4 the chapters are a book: a question mark until one is opened, and a button to the next', async () => {
  test.setTimeout(60_000)
  const { page, stop } = await withHistory(1_200)
  await open(page)
  await expect(list(page).locator('b')).toHaveText(NAMES)
  const results = () => list(page).locator('.mono').allTextContents()
  // It counts up once, and says the whole number to a screen reader from the start.
  const whole = (await heading(page).getAttribute('aria-label'))!
  expect(whole).toMatch(/^\d+ days \d+ hours?$/)
  await expect(page.locator('.rc-chapter')).toHaveAttribute('data-fresh', 'true')
  await expect(heading(page)).toHaveText(whole)
  expect((await results()).slice(1)).toEqual(Array(10).fill('?'))
  await expect(page.getByText('1 of 11')).toBeVisible()
  // The head stays in every chapter, and the keyboard goes along.
  for (const name of NAMES.slice(1)) {
    await expect(next(page)).toHaveText(`${name} →`)
    await next(page).focus()
    await page.keyboard.press('Enter')
    await expect(heading(page)).toBeFocused()
    await expect(list(page).filter({ has: page.locator('b', { hasText: new RegExp(`^${name}$`) }) })).toHaveAttribute('aria-current', 'page')
    await expect(hint(page)).toContainText(/^1.200 games of Birke since /)
  }
  // The counted hours are there first, and then the picture moves away.
  expect(await page.locator('.rc-zoom').evaluate((svg) => getComputedStyle(svg).animationName)).toBe('rc-zoom')
  await expect(heading(page)).toHaveText(/^≈ \d+ days$/, { timeout: 10_000 })
  expect(await results()).not.toContain('?')
  await expect(next(page)).toHaveText('Once more')
  await next(page).click()
  await expect(heading(page)).toHaveText(whole)
  // Only the first time.
  await expect(page.locator('.rc-chapter')).not.toHaveAttribute('data-fresh')
  await stop()
})

test('@spec REAL-003.S1 REAL-003.S3 REAL-003.S5 REAL-003.S6 REAL-005.S4 REAL-005.S6 REAL-005.S7 REAL-006.S3 REAL-006.S4 REAL-007 REAL-007.S3 REAL-008.S3 REAL-009.S3 REAL-011.S2 every chapter fits into every window, in both languages', async () => {
  test.setTimeout(100_000)
  const { app, page, stop } = await withHistory(1_200)
  await still(page)
  for (const language of ['en', 'de']) {
    if (language === 'de') await showGerman(page)
    await page.locator('nav button', { hasText: language === 'de' ? 'Realitätscheck' : 'Reality check' }).click()
    const chapters = page.locator('.rc-book > nav button')
    await expect(chapters).toHaveCount(11)
    for (let i = 0; i < 11; i++) {
      await chapters.nth(i).click()
      // With less motion everything stands there at once.
      expect(await heading(page).innerText()).toBe(((await heading(page).getAttribute('aria-label')) ?? '').trim())
      expect(await page.evaluate(() => document.getAnimations().filter((each) => each instanceof CSSAnimation && (each.effect as KeyframeEffect).target?.closest('.rc-chapter')).length)).toBe(0)
      for (const svg of await page.locator('.rc-chapter [role=img]').all()) expect(await svg.getAttribute('aria-label')).toMatch(/^[^{}]{6,}$/)
      const said = await page.locator('.rc-chapter').innerText()
      expect(said).not.toMatch(/[{}]|NaN|undefined|Infinity/)
      expect(await page.locator('.rc-chapter .joke').first().innerText()).toMatch(/^.{8,}$/)
      // Each key as full as its share of the one pressed most. spec: REAL-007.S3
      const keys = await page.locator('.rc-keys li').evaluateAll((all) => all.map((key) => ({ name: (key as HTMLElement).dataset.key, pressed: Number(key.querySelector('.mono')!.textContent!.replace(/\D/g, '')), high: parseFloat((key as HTMLElement).style.getPropertyValue('--h')) })))
      if ((await page.locator('.rc-chapter').getAttribute('data-chapter')) === 'hands') expect(keys.map(({ name }) => name)).toEqual(['q', 'w', 'e', 'r', 'd', 'f'])
      for (const { pressed, high } of keys) expect(high).toBeCloseTo((100 * pressed) / Math.max(...keys.map((key) => key.pressed)), 3)
      // Nobody is named. spec: REAL-009.S3
      expect(said).not.toContain('friend')
      for (const [name, width, height] of [['full', 1920, 1040], ['wide', 1366, 768], ['smallest', 960, 600]] as const) {
        await resize(app, width, height)
        await expect.poll(() => page.evaluate(() => innerWidth)).toBe(width)
        const id = await page.locator('.rc-chapter').getAttribute('data-chapter')
        // All of them are told at once.
        expect.soft(await cutOff(page), `${language} ${id} ${name}`).toEqual([])
        const problems = await page.evaluate(() => {
          const stage = document.querySelector('.rc-stage')!
          const frame = stage.getBoundingClientRect()
          const button = document.querySelector('.rc-next')!.getBoundingClientRect()
          const found = stage.scrollWidth > stage.clientWidth ? [`${stage.scrollWidth - stage.clientWidth} px too wide`] : []
          if (button.bottom > innerHeight || button.bottom > frame.bottom || button.right > frame.right) found.push('the next button is not visible')
          for (const text of stage.querySelectorAll('h2, .rc-facts dd, .rc-facts dt, .rc-mark, .rc-height, .rc-caption, .rc-modes span, .rc-keys span, .rc-week span')) {
            const { left, right } = text.getBoundingClientRect()
            if (right > frame.right + 1 || left < frame.left - 1) found.push(`outside: ${text.textContent}`)
          }
          return found
        })
        expect.soft(problems, `${language} ${id} ${name}`).toEqual([])
        if (shots) await page.screenshot({ path: `${shots}/${language}-${String(i + 1).padStart(2, '0')}-${id}-${name}.png` })
      }
    }
  }
  await stop()
})

test('@spec REAL-005.S5 REAL-007.S2 REAL-008.S2 REAL-010 REAL-010.S1 REAL-010.S2 REAL-011.S3 after a few games: no penta, no pings, no guess, and the best games open in a tab', async () => {
  const less = { ...MORE, enemyMissingPings: undefined }
  const { page, stop } = await withGames([game({ more: [less], minutes: 41, championId: 103, win: true }), game({ more: [less], queue: 1700, minutes: 18, kills: 19, championId: 222 })])
  await still(page)
  await open(page)
  await workOut(page)
  await expect(list(page).locator('b')).toHaveText(NAMES.filter((name) => name !== 'Question marks'))
  await expect(page.locator('.rc-modes li')).toHaveText([/^Ranked solo.*41 minutes.*1 game$/, /^Arena.*18 minutes.*1 game$/])
  await expect(page.locator('.rc-caption').first()).toHaveText('One square is ten minutes.')
  await chapter(page, 'Kills')
  await expect(page.locator('.rc-empty')).toHaveText('Reserved for your first penta')
  await expect(page.locator('.rc-pyramid ol li')).toHaveText(['2 Double kills'])
  await chapter(page, 'Your hour')
  await expect(page.locator('.rc-week > div').first().locator('i')).toHaveCount(4)
  await expect(fact(page, 'with at least one game')).toHaveText(/^[12] days?$/)
  await chapter(page, 'Since the beginning')
  await expect(heading(page)).toHaveText('59 minutes')
  await expect(page.locator('.rc-chapter')).toContainText('Your story is only just starting')
  await expect(page.locator('.rc-chapter')).not.toContainText('≈')
  await chapter(page, 'Best of')
  const cards = page.locator('.rc-cards li')
  await expect(cards.filter({ hasText: 'question marks' })).toHaveCount(0)
  // Arena has no two teams, so there is no page of it.
  await expect(cards.filter({ hasText: 'kills in one game' })).toContainText(/19.*Jinx, Arena, /)
  await expect(cards.filter({ hasText: 'kills in one game' }).getByRole('button')).toHaveCount(0)
  await cards.filter({ hasText: 'longest game' }).getByRole('button').click()
  await expect(page.locator('.tabRow')).toContainText('Ahri')
  await closesTab(page).click()
  await expect(cards.first()).toBeVisible()
  await stop()
})

test('@spec REAL-012.S1 REAL-012.S2 REAL-012.S3 REAL-002.S8 "Get them all" loads every other game, and they count after the next click', async () => {
  test.setTimeout(60_000)
  const { riot, players, page, stop } = await withGames([game({ minutes: 30 })], ['Birke'])
  for (let i = 0; i < 12; i++) riot.play([players[0]!], game({ queue: 450, role: '', minutes: 20, startedAt: Date.now() - (30 + i) * 3_600_000 }))
  await still(page)
  await open(page)
  await workOut(page)
  const more = page.locator('.rc-more')
  await expect(more).toContainText('Riot has about two years of your games.')
  await chapter(page, 'Gold')
  await expect(more).toHaveCount(0)
  await chapter(page, 'Since the beginning')
  await more.getByRole('button', { name: 'Get them all' }).click()
  await expect(page.locator('.bar')).toContainText('12 new games are not counted yet', { timeout: 20_000 })
  // Nothing is left to be offered.
  await expect(more).toHaveCount(0)
  await workOut(page)
  await expect(heading(page)).toHaveText('4 hours 30 minutes')
  await expect(page.locator('.rc-modes li')).toHaveText([/^Ranked solo/, /^ARAM.*4 hours.*12 games$/])
  // Still in no other statistic.
  await page.getByRole('navigation').getByRole('button', { name: 'Profile', exact: true }).click()
  await expect(page.locator('.record').filter({ visible: true })).toContainText(/^1 win/)
  await stop()
})
