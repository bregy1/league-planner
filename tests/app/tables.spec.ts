// Every table can be sorted, and a long one scrolls inside.
import { expect, test, type Locator, type Page } from '@playwright/test'
import { ALL_CHAMPIONS, type GameOptions } from '../fakeRiot'
import { enterKey, GOOD_KEY, launch, newFolder, startFakeRiot, updated } from './helpers'
import { seed, seedPublic } from './seed'
import { answerBox, ask, cutOff, openAnalysis, openTeamPage, resize, say, seedTeams, withSeed } from './teamSeed'

const [AHRI, ZED] = [103, 238]
const HOUR = 3_600_000
const KEYS = ALL_CHAMPIONS.map(({ key }) => Number(key))

/** 17 champions in mid. Ahri met all the others. Every third of them has only games that ended before minute 15, so no gold. */
async function longTables() {
  const riot = await startFakeRiot()
  const folder = newFolder()
  const player = riot.player('Rowan')
  const game = (championId: number, enemy: number, win: boolean, more: GameOptions = {}): GameOptions => ({ championId, role: 'MIDDLE', win, against: { MIDDLE: enemy }, ...more })
  const games = [
    ...KEYS.filter((key) => key !== AHRI).flatMap((enemy, i) => [game(AHRI, enemy, i % 3 > 0), game(AHRI, enemy, i % 2 > 0)]),
    ...KEYS.filter((key) => key !== AHRI).flatMap((key, i) => Array.from({ length: 5 + (i % 7) }, (_, n) => game(key, key === ZED ? AHRI : ZED, n % 2 > 0, { gold: 40 * i - 200, minutes: i % 3 ? 30 : 14 }))),
  ]
  const ids = games.map((each, i) => riot.play([player], { startedAt: Date.now() - (i + 1) * HOUR, ...each }))
  await seed(folder, riot, [player], ids)
  await seedPublic(folder, KEYS.filter((key) => key !== ZED).map((key, i) => [key, 'MIDDLE', { [ZED]: [i % 5, i % 4] }]))
  const { app, page, stop } = await launch(folder, riot.url)
  await enterKey(page, GOOD_KEY)
  await updated(page)
  return {
    ...{ app, page },
    async stop() {
      await stop()
      riot.close()
    },
  }
}

const go = (page: Page, name: string) => page.getByRole('navigation').getByRole('button', { name, exact: true }).click()
const region = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
/** While its tip is open, that belongs to its name. */
const heading = (table: Locator, name: string) => table.getByRole('columnheader', { name: new RegExp(`^${name}`) })
const column = (table: Locator, n: number) => table.locator(`tbody tr:not(.divider) > :nth-child(${n})`).allTextContents()
const numbers = (texts: string[]) => texts.map((text) => (text.trim() === '–' ? null : Number(text.replace('%', ''))))
/** From the highest to the lowest, with what is missing at the end. */
const down = (values: (number | null)[]) => values.toSorted((a, b) => (b ?? -Infinity) - (a ?? -Infinity))
const up = (values: (number | null)[]) => values.toSorted((a, b) => (a ?? Infinity) - (b ?? Infinity))
/**
 * The headings of all tables on the page that sort nothing, without scales such as "0%50%100%", and without the table
 * "Strengths and weaknesses", which is read in its groups.
 */
const still = async (page: Page) =>
  (await page.locator('main table:not(.measures *) thead > tr > :not(:has(button.sort))').allTextContents()).filter((text) => text.replaceAll(/\d+%/g, '') !== '')
/** The box a table scrolls in. */
const box = (table: Locator) => table.locator('xpath=..')
const scrolled = (element: Locator) => element.evaluate(({ scrollTop }) => Math.round(scrollTop))

/** The box is not longer than about 15 rows and holds more than it shows. */
async function expectBox(table: Locator) {
  const sizes = await box(table).evaluate((element) => ({ shown: element.clientHeight, whole: element.scrollHeight, row: element.querySelector('tbody tr:nth-child(3)')!.clientHeight }))
  expect(sizes.whole).toBeGreaterThan(sizes.shown)
  expect(sizes.shown).toBeLessThan(18 * sizes.row)
}

test('@spec SET-013.S1 SET-013.S2 SET-013.S6 every table is sorted by its headings, with what is missing last', async () => {
  const { page, stop } = await longTables()

  // A table that stands by one of its columns.
  const most = region(page, 'Champions').getByRole('table')
  await expect(heading(most, 'Games')).toHaveAttribute('aria-sort', 'descending')
  const first = await column(most, 1)
  await heading(most, 'Champion').getByRole('button').click()
  expect(await column(most, 1)).toEqual(first.toSorted((a, b) => a.localeCompare(b)))
  await heading(most, 'Champion').getByRole('button').click()
  expect(await column(most, 1)).toEqual(first.toSorted((a, b) => b.localeCompare(a)))
  await expect(heading(most, 'Champion')).toHaveAttribute('aria-sort', 'descending')
  await expect(heading(most, 'Games')).not.toHaveAttribute('aria-sort')
  await heading(most, 'Champion').getByRole('button').click()
  expect(await column(most, 1)).toEqual(first)
  await expect(heading(most, 'Champion')).not.toHaveAttribute('aria-sort')
  // The heading the table stands by: the other way round, and back.
  for (const order of ['ascending', 'descending', 'ascending', 'descending']) {
    await heading(most, 'Games').getByRole('button').click()
    await expect(heading(most, 'Games')).toHaveAttribute('aria-sort', order)
  }
  expect(await column(most, 1)).toEqual(first)

  // Few games have no gold.
  await region(page, 'Champions').getByRole('button', { name: 'All 17' }).click()
  await expect(most.locator('tbody tr')).toHaveCount(17)
  for (const order of [down, up]) {
    await heading(most, 'GD@15').getByRole('button').click()
    const gold = numbers(await column(most, 5))
    expect(gold).toEqual(order(gold))
    expect(gold.at(-1)).toBeNull()
    expect(gold[0]).not.toBeNull()
  }

  // A ranking comes back with the third click.
  await most.getByRole('button', { name: 'Ahri' }).click()
  const hardest = region(page, 'Matchups').getByRole('region', { name: 'Hardest' }).getByRole('table')
  await expect(hardest.locator('tbody tr')).toHaveCount(7)
  await expect(hardest.locator('[aria-sort]')).toHaveCount(0)
  const ranking = await column(hardest, 1)
  await heading(hardest, 'Opponent').getByRole('button').click()
  expect(await column(hardest, 1)).toEqual(ranking.toSorted((a, b) => a.localeCompare(b)))
  await heading(hardest, 'Opponent').getByRole('button').click()
  expect(await column(hardest, 1)).toEqual(ranking.toSorted((a, b) => b.localeCompare(a)))
  await heading(hardest, 'Opponent').getByRole('button').click()
  expect(await column(hardest, 1)).toEqual(ranking)
  await expect(hardest.locator('[aria-sort]')).toHaveCount(0)

  // No page has a heading that sorts nothing.
  expect(await still(page), 'Ahri').toEqual([])
  for (const name of ['Profile', 'Strengths', 'Champion pool', 'Counter pick', 'Settings']) {
    if (name === 'Settings') await page.getByRole('button', { name }).click()
    else await go(page, name)
    if (name === 'Counter pick') await page.locator('.often').getByRole('button', { name: 'Zed' }).click()
    // The counter pick stays behind the other pages.
    await expect(page.locator('main table:visible').first()).toBeVisible()
    expect(await still(page), name).toEqual([])
  }
  await stop()
})

test('@spec SET-013.S3 SET-013.S4 a long table scrolls inside, under its headings', async () => {
  const { app, page, stop } = await longTables()
  const main = page.locator('main')
  const height = () => main.evaluate(({ scrollHeight }) => scrollHeight)

  // "All 17" makes the page longer by a part of the rows only, and the rest is in the box.
  const most = region(page, 'Champions').getByRole('table')
  await expect(box(most)).not.toHaveAttribute('tabindex')
  const before = await height()
  await region(page, 'Champions').getByRole('button', { name: 'All 17' }).click()
  await expect(box(most)).toHaveAttribute('tabindex', '0')
  await expectBox(most)
  expect((await height()) - before).toBeLessThan(9 * 29)
  await most.locator('tbody tr').last().scrollIntoViewIfNeeded()
  expect(await scrolled(box(most))).toBeGreaterThan(20)
  await expect(most.locator('tbody tr').last()).toBeInViewport({ ratio: 0.9 })

  await box(most).evaluate((element) => element.scrollTo(0, 0))
  await box(most).hover()
  await page.mouse.wheel(0, 2_000)
  await expect(most.locator('tbody tr').last()).toBeInViewport({ ratio: 0.9 })
  await expect(heading(most, 'Champion')).toBeInViewport({ ratio: 0.9 })
  // The headings stay at the top of the box, on a ground through which no row can be seen.
  expect(await scrolled(box(most))).toBeGreaterThan(20)
  expect((await heading(most, 'Champion').boundingBox())!.y).toBeCloseTo((await box(most).boundingBox())!.y, 0)
  expect(await heading(most, 'Champion').evaluate((element) => getComputedStyle(element).backgroundColor)).toMatch(/^rgb\(/)
  // What was asked for is at the top again.
  await heading(most, 'KDA').getByRole('button').click()
  expect(await scrolled(box(most))).toBe(0)

  // At the smallest window the headings of the last box are not under the bar of the page.
  await resize(app, 960, 600)
  await main.evaluate((element) => element.scrollTo(0, element.scrollHeight))
  const bar = (await page.getByRole('main').locator('header').first().boundingBox())!
  expect((await heading(most, 'Champion').boundingBox())!.y).toBeGreaterThanOrEqual(bar.y + bar.height)

  // What stands below a box can still be reached.
  await go(page, 'Profile')
  const games = region(page, 'Recent games')
  const more = page.getByRole('button', { name: /^Show \d+ more$/ })
  await expectBox(games.getByRole('table'))
  await more.scrollIntoViewIfNeeded()
  await expect(more).toBeInViewport({ ratio: 0.9 })
  await more.click()
  await expect(games.locator('tbody tr')).toHaveCount(40)
  await expectBox(games.getByRole('table'))
  await stop()
})

test('@spec SET-013.S5 every table can be sorted and scrolled with the keyboard alone', async () => {
  const { page, stop } = await longTables()
  await region(page, 'Champions').getByRole('button', { name: 'All 17' }).focus()
  await page.keyboard.press('Enter')
  const most = region(page, 'Champions').getByRole('table')
  await expect(most.locator('tbody tr')).toHaveCount(17)
  const group = page.getByRole('group', { name: 'Champions', exact: true })
  for (let i = 0; i < 20 && !(await group.evaluate((element) => element === document.activeElement)); i++) await page.keyboard.press('Tab')
  await expect(group).toBeFocused()
  expect(await group.evaluate((element) => getComputedStyle(element).outlineStyle)).not.toBe('none')
  await page.keyboard.press('End')
  await expect(most.locator('tbody tr').last()).toBeInViewport({ ratio: 0.9 })
  await page.keyboard.press('Home')
  await expect.poll(() => scrolled(group)).toBe(0)

  // The next stop is the first heading.
  await page.keyboard.press('Tab')
  await expect(heading(most, 'Champion').getByRole('button')).toBeFocused()
  /** The arrow that stands behind the name of the column. */
  const arrow = () => heading(most, 'Champion').getByRole('button').evaluate((button) => getComputedStyle(button, '::after').content)
  const none = await arrow()
  await page.keyboard.press('Enter')
  await expect(heading(most, 'Champion')).toHaveAttribute('aria-sort', 'ascending')
  const rising = await arrow()
  await page.keyboard.press('Space')
  await expect(heading(most, 'Champion')).toHaveAttribute('aria-sort', 'descending')
  expect(new Set([none, rising, await arrow()]).size).toBe(3)
  // Back from the end, a row that gets the focus is not covered by the headings.
  await most.locator('button.champion').last().focus()
  for (let i = 0; i < 12; i++) await page.keyboard.press('Shift+Tab')
  const [row, head] = [await page.locator(':focus').boundingBox(), await heading(most, 'Champion').boundingBox()]
  await expect(page.locator(':focus')).toHaveClass(/champion/)
  expect(row!.y).toBeGreaterThanOrEqual(head!.y + head!.height - 2)
  await stop()
})

test('@spec SET-013.S3 long tables fit into the window, and only one bar is seen at rest', async () => {
  test.setTimeout(60_000)
  const { app, page, stop } = await longTables()
  const shots = process.env.LTP_SHOTS
  for (const [width, height] of [[1280, 800], [1241, 800], [1101, 800], [960, 600]] as const) {
    await resize(app, width, height)
    for (const name of ['Profile', 'Ahri', 'Champion pool', 'Counter pick']) {
      if (name === 'Ahri') await region(page, 'Champions').getByRole('button', { name }).click()
      else await go(page, name)
      // It stays as it was left, so the enemy is chosen once. spec: CNTR-006.S5
      if (name === 'Counter pick' && (await page.getByRole('button', { name: say('counter.clear') }).count()) === 0) {
        await page.locator('.often').getByRole('button', { name: 'Zed' }).click()
      }
      const more = page.getByRole('main').getByRole('button', { name: /^(Show all|All) \d+$|^Show$/ })
      if (await more.count()) await more.first().click()
      await page.mouse.move(0, 0)
      await page.waitForTimeout(150)
      // Long names are cut on purpose in a narrow window.
      expect((await cutOff(page)).filter((text) => text.endsWith('too wide')), `${name} at ${width}`).toEqual([])
      // The page a champion was opened from waits behind it.
      const boxes = page.locator('main .scroll:visible')
      expect(await boxes.count(), name).toBeGreaterThan(0)
      for (const each of await boxes.all()) {
        await expect(each).toHaveCSS('scrollbar-color', 'rgba(0, 0, 0, 0) rgba(0, 0, 0, 0)')
        await expect(each).toHaveAccessibleName(/\S/)
      }
      if (shots) {
        await page.screenshot({ path: `${shots}/long-${name.replace(' ', '-')}-${width}.png` })
        await boxes.first().hover()
        await page.mouse.wheel(0, 100)
        await page.waitForTimeout(100)
        await page.screenshot({ path: `${shots}/long-${name.replace(' ', '-')}-${width}-in.png` })
        await page.locator('main').evaluate((main) => main.scrollTo(0, main.scrollHeight))
        await page.waitForTimeout(100)
        await page.screenshot({ path: `${shots}/long-${name.replace(' ', '-')}-${width}-end.png` })
      }
    }
  }
  await stop()
})

test('@spec SET-013.S1 SET-013.S2 SET-013.S4 the tables of a player and the answers of a draft', async () => {
  test.setTimeout(60_000)
  const { app, page, stop } = await withSeed(async (folder, riot) => {
    // The more often played, the fewer won.
    const games = KEYS.filter((key) => key !== 412).map((champion, i) => ({ champion, games: 21 - i, wins: 5 }))
    await seedTeams(folder, riot, [
      { kind: 'enemy', name: 'Alpenfalken', players: [{ name: 'Granitkopf', role: 'TOP', games }] },
      { kind: 'own', name: 'own', players: [{ name: 'Steinbock', role: 'TOP', games }] },
    ])
    await seedPublic(folder, games.map(({ champion }, i) => [champion, 'TOP', Object.fromEntries(games.map((enemy) => [enemy.champion, [i % 5, i % 5]]))]))
  })
  const shots = process.env.LTP_SHOTS
  const shoot = async (name: string) => {
    for (const [width, height] of [[1280, 800], [960, 600]] as const) {
      await resize(app, width, height)
      await page.waitForTimeout(150)
      expect((await cutOff(page)).filter((text) => text.endsWith('too wide')), `${name} at ${width}`).toEqual([])
      if (shots) await page.screenshot({ path: `${shots}/long-${name}-${width}.png` })
    }
  }

  await openAnalysis(page, 'players', 'Alpenfalken')
  await page.getByRole('region', { name: say('comparison.board') }).getByRole('button', { name: /^Granitkopf / }).click()
  const champions = page.getByRole('table', { name: say('player.champions', { name: 'Granitkopf' }) })
  await expect(champions.locator('tbody tr')).toHaveCount(16)
  await expectBox(champions)
  await champions.locator('tbody').getByRole('button').first().click()

  // Our answers start as a ranking: the best first, although another one has more games.
  const answers = page.getByRole('table', { name: say('comparison.answers', { name: 'Steinbock' }) })
  await expect(answers.locator('tbody tr')).toHaveCount(6)
  const ranking = await column(answers, 1)
  expect(ranking[0]).toContain('best')
  // The lowest of all, also of those that are not shown.
  const byTotal = heading(answers, say('comparison.answers.total')).getByRole('button')
  for (let i = 0; i < 2; i++) await byTotal.click()
  const lowest = await column(answers, 1)
  await page.locator('section').filter({ has: answers }).last().getByRole('button', { name: /^Show all \d+$/ }).first().click()
  await expect(answers.locator('tbody tr')).not.toHaveCount(6)
  expect((await column(answers, 1)).slice(0, 6)).toEqual(lowest)
  await byTotal.click()
  const whole = await column(answers, 1)
  expect(whole.slice(0, 6)).toEqual(ranking)
  for (const [name, n] of [['own', 2], ['matchup', 3], ['total', 4]] as const) {
    const values = async () => numbers((await column(answers, n)).map((text) => text.replace('~ ', '').replace('−', '-')))
    const button = heading(answers, say(`comparison.answers.${name}`)).getByRole('button')
    await button.click()
    expect(await values(), name).toEqual(down(await values()))
    await button.click()
    expect(await values(), name).toEqual(up(await values()))
    await button.click()
    expect(await column(answers, 1), name).toEqual(whole)
  }
  expect(await still(page)).toEqual([])
  await shoot('player')

  // spec: DRAFT-023 — the questions stand in the draft preparation.
  await openAnalysis(page, 'prep', 'Alpenfalken')
  for (const question of ['ban', 'pair', 'counter', 'first', 'lose', 'left'] as const) {
    await ask(page, question).click()
    await expect(answerBox(page)).toHaveCount(1)
    expect(await still(page), question).toEqual([])
    for (const table of await answerBox(page).getByRole('table').all()) {
      const before = await column(table, 1)
      const last = table.locator('thead button.sort').last()
      for (let i = 0; i < 2; i++) await last.click()
      await expect(table.locator('[aria-sort]')).toHaveCount(1)
      await last.click()
      expect(await column(table, 1), question).toEqual(before)
    }
  }
  await shoot('answers')
  await stop()
})
