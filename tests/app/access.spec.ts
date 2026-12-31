import { expect, test, type Locator, type Page } from '@playwright/test'
import { QUESTIONS } from '../../src/core/draft'
import { addAccount, firstKey, GOOD_KEY, launch, newFolder, showStatistics, startFakeRiot, updated } from './helpers'
import { withGames } from './seed'
import { ask, cardOf, newTeam, openPart, openTeamPage, playersOf, say, seedKits, seedTeams, teamRow, withSeed, choosePeriod } from './teamSeed'

/** Every text whose contrast with its background is below 4.5 : 1. */
function lowContrast(page: Page) {
  return page.evaluate(() => {
    const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
    const known = new Map<string, number[]>()
    /** Red, green, blue and how opaque it is, from any way to write a colour. */
    const parse = (color: string) => {
      if (!known.has(color)) {
        canvas.clearRect(0, 0, 1, 1)
        canvas.fillStyle = color
        canvas.fillRect(0, 0, 1, 1)
        known.set(color, [...canvas.getImageData(0, 0, 1, 1).data])
      }
      return known.get(color)!
    }
    const light = ([r = 0, g = 0, b = 0]: number[]) =>
      [r, g, b]
        .map((v) => v / 255)
        .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
        .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i]!, 0)
    const ground = (element: Element | null): number[] => {
      if (!element) return [255, 255, 255]
      const [r = 0, g = 0, b = 0, opaque = 0] = parse(getComputedStyle(element).backgroundColor)
      if (opaque === 255) return [r, g, b]
      const below = ground(element.parentElement)
      return [r, g, b].map((value, i) => (value * opaque + below[i]! * (255 - opaque)) / 255)
    }
    let checked = 0
    const low: string[] = []
    for (const element of document.querySelectorAll('body *')) {
      const own = [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent!.trim())
      if (!element.checkVisibility() || element.closest(':disabled')) continue
      if (!own && !(element instanceof HTMLInputElement)) continue
      const [a, b] = [light(parse(getComputedStyle(element).color)), light(ground(element))]
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
      checked++
      if (ratio < 4.5) low.push(`${element.textContent} ${ratio.toFixed(2)}`)
    }
    return { checked, low }
  })
}

/** Walks through the page with the Tab key and reports what was reached with a visible focus. */
async function reachedByTab(page: Page) {
  const total = await page.evaluate(() => {
    ;(document.activeElement as HTMLElement | null)?.blur()
    // While a dialog is open, only its own controls count.
    const place = document.querySelector('dialog[open]') ?? document
    const controls = [...place.querySelectorAll('button:enabled, input:enabled, select:enabled, textarea:enabled, a[href], [tabindex="0"]')]
    // Each rating is one stop for the Tab key: its other boxes are reached with the arrow keys.
    return controls.filter((control) => control.checkVisibility() && !control.matches('[tabindex="-1"]')).length
  })
  const reached = new Set<string>()
  // A date field takes one press for day, month, year and its calendar.
  const parts = await page.locator('input[type="date"]').count()
  for (let i = 0; i < total + 2 + 3 * parts; i++) {
    await page.keyboard.press('Tab')
    const name = await page.evaluate(() => {
      const element = document.activeElement
      if (!element || element === document.body) return ''
      // Its own number, which stays when something appears before it meanwhile.
      const known = ((window as { reached?: Map<Element, number> }).reached ??= new Map())
      if (!known.has(element)) known.set(element, known.size)
      // Inside a date field the browser marks the part that has the focus, such as its calendar button.
      const visible = getComputedStyle(element).outlineStyle !== 'none' || element.matches('input[type="date"]')
      const label = element.getAttribute('aria-label') ?? element.textContent
      return `${known.get(element)} ${visible ? label : `NO FOCUS RING ${label}`}`
    })
    if (name) reached.add(name)
  }
  return { total, reached: [...reached] }
}

test('@spec NFR-ACC-001.S1 NFR-ACC-001.S2 NFR-ACC-001.S3 every page works by keyboard, with contrast and without colour', async () => {
  test.setTimeout(60_000)
  const riot = await startFakeRiot()
  const player = riot.player('Birke', 'EUW', 'euw1', { tier: 'GOLD', rank: 'II', leaguePoints: 45 })
  for (let i = 45; i > 0; i--) riot.play([player], { startedAt: Date.now() - i * 3_600_000, win: i % 3 > 0 })
  const { page, stop } = await launch(newFolder(), riot.url)

  async function check(name: string) {
    const contrast = await lowContrast(page)
    expect(contrast.checked, name).toBeGreaterThan(4)
    expect(contrast.low, name).toEqual([])
    const { total, reached } = await reachedByTab(page)
    expect(reached.length, `${name}: ${reached}`).toBe(total)
    expect(reached.join(), name).not.toContain('NO FOCUS RING')
    for (const text of await page.locator('[data-state]').allTextContents()) {
      expect(text, name).toMatch(/working|failing|not asked yet/)
    }
  }

  await page.getByLabel('Riot key').fill('wrong')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('alert')).toContainText('does not accept')
  await check('setup')

  await page.getByLabel('Riot key').fill(GOOD_KEY)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog', { name: 'Add account' })).toBeVisible()
  await page.keyboard.type('Nobody#EUW')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('does not know')
  await check('add account')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await check('empty overview')
  await page.getByRole('button', { name: 'Reality check', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'No games yet' })).toBeVisible()
  await check('reality check without a game')
  await page.getByRole('button', { name: 'Profile' }).focus()
  await page.keyboard.press('Enter')

  await addAccount(page, 'Birke#EUW')
  await updated(page)
  await expect(page.getByRole('region', { name: 'Key numbers' })).toContainText(/last 20: .*[+-]\d/)
  await check('overview')
  // Wins and losses, and better and worse, also without colour.
  for (const mark of await page.locator('.result').allTextContents()) expect(mark).toMatch(/^[WL]$/)
  for (const element of await page.locator('.difference.good, .difference.bad').allTextContents()) expect(element).toMatch(/^[+-]/)

  await showStatistics(page)
  await page.getByRole('button', { name: 'Statistics', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('region', { name: 'Breakdown' })).toBeVisible()
  await check('statistics')
  await page.getByRole('region', { name: 'Breakdown' }).getByRole('button', { name: 'Ahri' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('region', { name: 'Game length' })).toBeVisible()
  await check('champion')
  // The bars and dots only repeat what the numbers say.
  await expect(page.getByRole('region', { name: 'Game length' })).toContainText(/\d+–\d+%/)
  await page.getByRole('button', { name: 'Back', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('region', { name: 'Breakdown' })).toBeVisible()
  await choosePeriod(page, 'days30')
  await page.getByLabel('Queue', { exact: true }).selectOption('flex')
  await expect(page.getByRole('heading', { name: 'No game matches the filters' })).toBeVisible()
  await check('nothing matches the filters')
  await page.getByRole('button', { name: 'Show all games' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('region', { name: 'Breakdown' })).toBeVisible()
  await page.getByRole('button', { name: 'Champion pool', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('region', { name: 'Worth learning' })).toBeVisible()
  const parked = page.getByRole('button', { name: 'Show', exact: true })
  if (await parked.count()) {
    await parked.focus()
    await page.keyboard.press('Enter')
  }
  const rated = page.getByRole('radiogroup', { name: 'My rating of Ahri', exact: true })
  await rated.getByRole('radio', { name: /^1 of 5/ }).focus()
  await page.keyboard.press('Enter')
  await expect(rated.getByRole('radio', { name: /^1 of 5/ })).toBeChecked()
  await page.getByRole('button', { name: 'Add to plan' }).focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Add to plan' })
  const search = dialog.getByRole('combobox', { name: 'Champion' })
  await expect(search).toBeFocused()
  await page.keyboard.type('a')
  await expect(dialog.getByRole('option').first()).toBeVisible()
  expect((await lowContrast(page)).low, 'the offered champions').toEqual([])
  await page.keyboard.press('Escape')
  // Sent with only a part of a name, it says what is wrong, and that is checked as well.
  await dialog.getByRole('button', { name: 'Add', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(dialog.getByRole('alert').filter({ hasText: 'Choose a champion' })).toBeVisible()
  await expect(search).toBeFocused()
  await check('add champion to the plan')
  await search.focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('Wukong')
  await page.keyboard.press('Enter')
  await dialog.getByLabel('My note').focus()
  await page.keyboard.type('Learn the combo')
  await dialog.getByRole('button', { name: 'Add', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('region', { name: 'Learning plan' })).toContainText('Learn the combo')
  await check('champion pool')
  // Better and worse than the average, also without colour.
  for (const element of await page.locator('.difference.good, .difference.bad').allTextContents()) expect(element).toMatch(/^[+-]/)
  await page.getByRole('button', { name: 'Change or remove Wukong' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Remove from plan' })).toBeVisible()
  expect((await lowContrast(page)).low).toEqual([])
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: 'Counter pick', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('combobox', { name: 'Enemy champion' })).toBeFocused()
  await check('whom they picked')
  await page.getByRole('combobox', { name: 'Enemy champion' }).focus()
  await page.keyboard.type('a')
  await expect(page.getByRole('listbox').getByRole('option').first()).toBeVisible()
  expect((await lowContrast(page)).low, 'the offered enemies').toEqual([])
  await page.keyboard.press('Escape')
  await page.locator('.often button').first().focus()
  await page.keyboard.press('Enter')
  // With numbers from both sources, a mark and a note in the list.
  await expect(page.locator('.detail')).toBeVisible()
  await expect(page.locator('.foot')).toContainText('they are averaged', { timeout: 15_000 })
  await page.getByRole('button', { name: 'Hard', exact: true }).focus()
  await page.keyboard.press('Enter')
  await page.getByLabel('My note', { exact: true }).focus()
  await page.keyboard.type('Stay back')
  await expect(page.locator('td.mine', { hasText: 'Stay back' })).toBeVisible()
  await check('counter pick')
  for (const element of await page.locator('.difference.good, .difference.bad').allTextContents()) expect(element).toMatch(/^[+-]/)
  // Without the own results, and nothing but them.
  await page.getByRole('button', { name: 'Official statistics', exact: true }).focus()
  await page.keyboard.press('Space')
  await expect(page.getByRole('heading', { name: 'My results, not counted' })).toBeVisible()
  await check('counter pick, public numbers only')
  await page.getByRole('button', { name: 'Only my results', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Public numbers, not counted' })).toBeVisible()
  await check('counter pick, only my results')
  await page.getByRole('button', { name: '+ my results', exact: true }).focus()
  await page.keyboard.press('Space')
  await expect(page.getByRole('heading', { name: 'My results', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'General counters', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('tr.played').first()).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('main')).not.toContainText('being loaded')
  await check('general counters')
  // My champions are named, not only coloured.
  for (const mine of await page.locator('tr.played').allTextContents()) expect(mine).toContain('own game')

  await page.getByRole('button', { name: 'Reality check', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Work it out', exact: true })).toBeVisible()
  await check('reality check before the first click')
  await page.getByRole('button', { name: 'Work it out', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('region', { name: 'And what happened in it' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Work it out again' })).toBeFocused()
  await expect(page.getByRole('progressbar')).toHaveCount(0)
  await check('reality check')

  await page.getByRole('button', { name: 'Profile' }).focus()
  await page.keyboard.press('Enter')

  await page.getByRole('button', { name: 'Menu for Birke' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Remove', exact: true })).toBeVisible()
  const menu = await lowContrast(page)
  expect(menu.low).toEqual([])
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Remove', exact: true })).toBeHidden()
  await page.getByRole('region', { name: 'Key numbers' }).getByRole('button', { name: 'Win rate' }).focus()
  await expect(page.getByRole('tooltip')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('tooltip')).toHaveCount(0)

  await page.getByRole('button', { name: 'Settings' }).focus()
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Replace' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Riot key')).toBeFocused()
  riot.down = true
  await page.keyboard.type(GOOD_KEY)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('contentinfo')).toContainText('Riot failing')
  await check('settings')

  riot.down = false
  riot.keys.clear()
  await page.getByRole('button', { name: 'Update' }).click()
  await expect(page.getByText('Your Riot key has ended')).toBeVisible()
  await check('ended key')

  await stop()
  riot.close()
})

type Size = [name: string, width: number, height: number]
/** Next to the usual ones, those right before the layout changes, where the room is smallest. */
const WIDE: Size[] = [['wide', 1280, 800], ['1241', 1241, 800], ['1181', 1181, 800]]
const NARROW: Size[] = [['1101', 1101, 800], ['half', 960, 1040], ['smallest', 0, 0]]

for (const sizes of [WIDE, NARROW]) test(`the pages fit into the window: ${sizes.map(([name]) => name).join(', ')}`, async () => {
  test.setTimeout(60_000)
  const riot = await startFakeRiot()
  const player = riot.player('A name of 16 let', 'EUW', 'euw1', { tier: 'GRANDMASTER', rank: 'I', leaguePoints: 1045 })
  const roles = ['UTILITY', 'JUNGLE', 'TOP']
  // Long names, and every enemy in every role.
  const enemies = [20, 59, 20, 59, 64]
  const against = (i: number) => Object.fromEntries(['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'].map((role, n) => [role, enemies[(i + n) % 5]!]))
  for (let i = 45; i > 0; i--) riot.play([player], { startedAt: Date.now() - i * 24 * 3_600_000, win: i % 3 > 0, kills: 22, deaths: 11, assists: 33, role: roles[i % 3], against: against(i) })
  const { app, page, stop } = await launch(newFolder(), riot.url)
  const shots = process.env.LTP_SHOTS
  for (const [name, width, height] of sizes) {
    await app.evaluate(({ BrowserWindow }, [width, height]) => {
      const window = BrowserWindow.getAllWindows()[0]!
      if (width) window.setContentSize(width, height)
      else window.setSize(...(window.getMinimumSize() as [number, number]))
    }, [width, height] as const)
    for (const step of ['setup', 'overview', 'champion', 'duo', 'any', 'statistics', 'pool', 'dialog', 'choice', 'counter', 'general', 'reality', 'settings', 'labels']) {
      const first = name === sizes[0]![0]
      if (step === 'setup' && !first) continue
      if (step === 'overview' && first) {
        await firstKey(page)
        await addAccount(page, 'A name of 16 let#EUW')
        await updated(page)
        await showStatistics(page)
      }
      if (step === 'overview') {
        await page.getByRole('group', { name: 'Area' }).getByRole('button', { name: 'Solo', exact: true }).click()
        await page.getByRole('button', { name: 'Profile', exact: true }).click()
      }
      if (step === 'champion') await page.getByRole('region', { name: 'Most played' }).locator('button.champion').first().click()
      if (step === 'duo') await page.getByLabel('Kind of opponent').selectOption('Duo')
      if (step === 'any') await page.getByLabel('Kind of opponent').selectOption('Any enemy')
      if (step === 'statistics') await page.getByRole('button', { name: 'Statistics', exact: true }).click()
      if (step === 'settings') await page.getByRole('button', { name: 'Settings' }).click()
      if (step === 'pool') {
        // As long as it gets: every row, and a plan with a long name and a full note.
        await page.getByRole('button', { name: 'Champion pool', exact: true }).click()
        await expect(page.getByRole('region', { name: 'My champions' })).toBeVisible()
        const parked = page.getByRole('button', { name: 'Show', exact: true })
        if (await parked.count()) await parked.click()
        if (first) {
          await page.getByRole('button', { name: 'Add to plan' }).click()
          await page.getByRole('combobox', { name: 'Champion' }).fill('Nunu')
          await page.keyboard.press('Enter')
          await page.getByLabel('My note').fill('Stay back early and '.repeat(10))
          await page.getByRole('dialog').getByRole('button', { name: 'Add', exact: true }).click()
        }
        await expect(page.getByRole('region', { name: 'Learning plan' })).toContainText('Stay back early')
      }
      if (step === 'dialog') await page.getByRole('button', { name: 'Add to plan' }).click()
      if (step === 'choice') {
        await page.getByRole('button', { name: 'Counter pick', exact: true }).click()
        // It is as it was left at the size before (CNTR-006.S5).
        if (!first) await page.getByRole('button', { name: 'Clear', exact: true }).click()
        await expect(page.locator('.often button').first()).toBeVisible()
      }
      if (step === 'counter') {
        await page.locator('.often button').first().click()
        await page.getByRole('button', { name: 'Hard', exact: true }).waitFor()
        if (first) {
          await page.getByRole('button', { name: 'Hard', exact: true }).click()
          await page.getByLabel('My note', { exact: true }).fill('Stay back early and '.repeat(24))
          await expect(page.locator('td.mine', { hasText: 'Stay back' })).toBeVisible()
        }
      }
      if (step === 'general') {
        await page.getByRole('button', { name: 'General counters', exact: true }).click()
        await expect(page.locator('tr.played').first()).toBeVisible({ timeout: 15_000 })
      }
      if (step === 'reality') {
        await page.getByRole('button', { name: 'Reality check', exact: true }).click()
        if (first) await page.getByRole('button', { name: 'Work it out', exact: true }).click()
        await expect(page.getByRole('region', { name: 'And what happened in it' })).toBeVisible()
      }
      if (step === 'labels') {
        await openTeamPage(page, 'Champion labels')
        await expect(page.locator('.opened .champions li').nth(20)).toBeVisible()
      }
      await page.waitForTimeout(150)
      const overflow = await page.evaluate(() => {
        const main = document.querySelector('main')!
        // A box cuts off what is too wide, so its table is measured as well.
        const tables = [...main.querySelectorAll('table')].map((table) => table.offsetWidth - table.parentElement!.clientWidth)
        return Math.max(main.scrollWidth - main.clientWidth, document.body.scrollWidth - innerWidth, ...tables)
      })
      expect(overflow, `${step} ${name}`).toBeLessThanOrEqual(0)
      if (shots) await page.screenshot({ path: `${shots}/${step}-${name}.png` })
      if (step === 'dialog') await page.keyboard.press('Escape')
    }
  }
  await stop()
  riot.close()
})

/** The lowest contrast of each text in the picture header with the brightest spot behind it. */
async function contrastOnPicture(page: Page) {
  const texts = await page.evaluate(() => {
    const found: { text: string; color: string; x: number; y: number; width: number; height: number }[] = []
    for (const element of document.querySelectorAll<HTMLElement>('.hero *')) {
      const nodes = [...element.childNodes].filter((child) => child.nodeType === 3 && child.textContent!.trim())
      if (nodes.length === 0 || element.closest('select') || !element.checkVisibility()) continue
      const range = document.createRange()
      // Without the tick box in front of a text, which is no ground of it.
      range.setStartBefore(nodes[0]!)
      range.setEndAfter(nodes.at(-1)!)
      const { x, y, width, height } = range.getBoundingClientRect()
      // Above and below the letters there is room, into which the frame of a label can reach.
      found.push({ text: element.textContent!, color: getComputedStyle(element).color, x, y: y + 1, width, height: height - 2 })
    }
    for (const element of document.querySelectorAll<HTMLElement>('.hero *')) element.style.color = 'transparent'
    return found
  })
  const picture = (await page.screenshot({ scale: 'css' })).toString('base64')
  return page.evaluate(
    async ([picture, texts]) => {
      const bytes = Uint8Array.from(atob(picture), (sign) => sign.charCodeAt(0))
      const image = await createImageBitmap(new Blob([bytes]))
      const canvas = new OffscreenCanvas(image.width, image.height).getContext('2d')!
      canvas.drawImage(image, 0, 0)
      const light = (rgb: number[]) =>
        rgb
          .map((v) => v / 255)
          .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
          .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i]!, 0)
      const result = texts.map(({ text, color, x, y, width, height }) => {
        const { data } = canvas.getImageData(Math.floor(x), Math.floor(y), Math.ceil(width), Math.ceil(height))
        let brightest = 0
        for (let i = 0; i < data.length; i += 4) brightest = Math.max(brightest, light([data[i]!, data[i + 1]!, data[i + 2]!]))
        return { text, ratio: (light((color.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number)) + 0.05) / (brightest + 0.05) }
      })
      // Beside the texts the picture itself must be there, or this test would prove nothing.
      const right = canvas.getImageData(image.width - 60, 90, 1, 1).data
      for (const element of document.querySelectorAll<HTMLElement>('.hero *')) element.style.color = ''
      return { result, picture: light([right[0]!, right[1]!, right[2]!]) }
    },
    [picture, texts] as const,
  )
}

test('@spec NFR-ACC-001.S1 STAT-021 the key numbers can be read on an all white picture', async () => {
  const { app, page, players, stop } = await withGames(Array.from({ length: 45 }, (_, i) => ({ win: i % 3 > 0, championId: 103, gold: i % 2 ? -700 : 200, minutes: i < 5 ? 14 : 30 })))
  await expect.poll(() => page.locator('.artwork').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
  for (const width of [1920, 1280, 960]) {
    await app.evaluate(({ BrowserWindow }, width) => BrowserWindow.getAllWindows()[0]!.setContentSize(width, 800), width)
    for (const name of ['Profile', 'Ahri', 'Champion pool', 'Counter pick']) {
      if (name === 'Ahri') await page.locator('.most button.champion').first().click()
      else await page.getByRole('navigation').getByRole('button', { name, exact: true }).click()
      // Afterwards it stays as it was left (CNTR-006.S5).
      if (name === 'Counter pick' && width === 1920) await page.locator('.often button').first().click()
      await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
      await page.waitForTimeout(200)
      const { result, picture } = await contrastOnPicture(page)
      expect(picture, name).toBeGreaterThan(0.8)
      expect(result.length, name).toBeGreaterThan(5)
      expect(result.filter(({ ratio }) => ratio < 4.5), `${name} at ${width}`).toEqual([])
    }
  }
  // The highest rank lies on the picture as well.
  players[0]!.rank = { tier: 'IRON', rank: 'IV', leaguePoints: 12 }
  await page.getByRole('navigation').getByRole('button', { name: 'Profile', exact: true }).click()
  await page.getByRole('button', { name: 'Update' }).click()
  await expect(page.getByRole('region', { name: 'Highest rank' })).toContainText('Iron IV', { timeout: 15_000 })
  for (const width of [1920, 1280, 960]) {
    await app.evaluate(({ BrowserWindow }, width) => BrowserWindow.getAllWindows()[0]!.setContentSize(width, 800), width)
    await page.waitForTimeout(200)
    const { result } = await contrastOnPicture(page)
    expect(result.map(({ text }) => text)).toContain('Iron IV')
    expect(result.filter(({ ratio }) => ratio < 4.5), `highest rank at ${width}`).toEqual([])
  }
  await stop()
})

test('@spec SET-012.S1 SET-012.S2 SET-012.S3 every page says at its top where I am, as the sidebar does', async () => {
  const { page, stop } = await withGames(Array.from({ length: 12 }, () => ({ championId: 103, role: 'MIDDLE' })))
  const main = page.getByRole('main')
  const side = page.getByRole('navigation')
  await showStatistics(page)
  await expect(side.locator('.nav')).toHaveCount(6)
  const marked = page.locator('[aria-current=page]')
  /** What is drawn, and in which colours. */
  const drawn = (place: Locator) =>
    place.locator('.symbol').evaluate((symbol) => ({ lines: symbol.innerHTML, colour: getComputedStyle(symbol).getPropertyValue('--page') }))
  const seen: Record<string, Awaited<ReturnType<typeof drawn>>> = {}
  for (const area of ['Solo', 'Team', 'Settings']) {
    if (area !== 'Settings') await side.getByRole('button', { name: area, exact: true }).click()
    const pages = area === 'Settings' ? page.getByRole('contentinfo').getByRole('button', { name: 'Settings' }) : side.locator('.nav')
    for (const entry of await pages.all()) {
      const name = (await entry.innerText()).trim()
      await entry.click()
      await expect(marked).toHaveText(name)
      // The same symbol, the same name and the same colour.
      await expect(main.getByRole('heading', { level: 1 })).toHaveText(name)
      const head = await drawn(main.locator('.pageName'))
      expect(head, name).toEqual(await drawn(marked))
      expect(head.lines.length, name).toBeGreaterThan(20)
      // Screen readers get the name alone.
      await expect(main.locator('.pageName .symbol')).toHaveAttribute('aria-hidden', 'true')
      const { colour } = await main.locator('.pageName h1').evaluate((title) => ({ colour: getComputedStyle(title).color }))
      expect(colour, name).toBe(await page.evaluate((colour) => {
        const probe = document.body.appendChild(document.createElement('i'))
        probe.style.color = colour
        const said = getComputedStyle(probe).color
        probe.remove()
        return said
      }, head.colour))
      seen[`${area}: ${name}`] = head
    }
  }
  const pages = Object.keys(seen)
  expect(pages).toEqual([
    ...['Solo: Profile', 'Solo: Statistics', 'Solo: Champion pool', 'Solo: Counter pick', 'Solo: Blind pick', 'Solo: Reality check'],
    ...['Team: Teams', 'Team: Face-off', 'Team: Synergies', 'Team: Matches', 'Team: Champion labels', 'Team: Maths', 'Settings: Settings'],
  ])
  // Without any colour: no symbol twice.
  expect(new Set(Object.values(seen).map(({ lines }) => lines)).size).toBe(pages.length)
  expect(seen['Solo: Champion pool']!.colour).not.toBe(seen['Solo: Counter pick']!.colour)
  expect(seen['Solo: Profile']!.colour).not.toBe(seen['Team: Face-off']!.colour)

  // A page inside another one.
  await side.getByRole('button', { name: 'Solo', exact: true }).click()
  await side.getByRole('button', { name: 'Champion pool', exact: true }).click()
  await page.getByRole('region', { name: 'My champions' }).getByRole('button', { name: 'Ahri', exact: true }).click()
  const place = main.locator('.pageName').filter({ visible: true })
  await expect(place).toHaveText(/Champion pool›Ahri$/)
  await expect(main.getByRole('heading', { level: 1 })).toHaveText('Ahri')
  expect(await drawn(place)).toEqual(seen['Solo: Champion pool'])
  await expect(marked).toHaveText('Champion pool')
  await place.getByRole('button', { name: 'Champion pool', exact: true }).click()
  await expect(main.getByRole('heading', { level: 1 })).toHaveText('Champion pool')
  await stop()
})

/** Controls that a screen reader could not name. */
const unnamed = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLInputElement>('button, input, select, textarea, [role="progressbar"]')]
      .filter((control) => control.checkVisibility())
      .filter((control) => !(control.getAttribute('aria-label') || document.getElementById(control.getAttribute('aria-labelledby') ?? '')?.textContent?.trim() || control.labels?.[0]?.textContent?.trim() || (control.matches('button') && control.textContent?.trim())))
      .map((control) => control.outerHTML.slice(0, 120)),
  )

test('@spec NFR-ACC-001.S1 NFR-ACC-001.S2 NFR-ACC-001.S3 the pages Teams, Face-off, Matches and Champion labels work by keyboard, with contrast and without colour', async () => {
  test.setTimeout(90_000)
  // Three players of each team, so that there is a plan.
  const more = (names: [string, string]) => names.map((name, i) => ({ name, role: (['JUNGLE', 'MIDDLE'] as const)[i]!, games: [{ champion: i ? 103 : 62, games: 12, wins: 6 }] }))
  const { page, stop } = await withSeed(async (folder, riot) => {
    await seedTeams(folder, riot, [
      {
        kind: 'enemy',
        name: 'Alpenfalken',
        players: [{ name: 'Granitkopf', role: 'TOP', games: [{ champion: 122, games: 20, wins: 14 }, { champion: 266, games: 8, wins: 2 }] }, ...more(['Lawine', 'Quarz'])],
      },
      { kind: 'own', name: 'own', players: [{ name: 'Steinbock', role: 'TOP', games: [{ champion: 89, games: 20, wins: 12 }] }, ...more(['Zimtstern', 'Halm'])] },
    ])
    await seedKits(folder)
  })
  async function check(name: string) {
    const contrast = await lowContrast(page)
    expect(contrast.checked, name).toBeGreaterThan(4)
    expect(contrast.low, name).toEqual([])
    expect(await unnamed(page), name).toEqual([])
    const { total, reached } = await reachedByTab(page)
    expect(reached.length, `${name}: ${reached}`).toBeGreaterThanOrEqual(total)
    expect(reached.join(), name).not.toContain('NO FOCUS RING')
  }

  await openTeamPage(page, 'Teams')
  await expect(page.getByRole('region', { name: 'Our team' })).toContainText('Steinbock')
  await check('own team')
  // The open team is told by more than its colour, and the role by more than its symbol.
  await teamRow(page, 'Alpenfalken').focus()
  await page.keyboard.press('Enter')
  await expect(teamRow(page, 'Alpenfalken')).toHaveAttribute('aria-current', 'true')
  await expect(cardOf(playersOf(page, 'Alpenfalken'), 'Granitkopf').getByRole('combobox', { name: 'Role of Granitkopf' }).locator('option:checked')).toHaveText('Top, chosen by you')
  await check('teams')
  // The form, with what is wrong named at its fields.
  await newTeam(page).focus()
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Save and load games' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Team name')).toBeFocused()
  await check('team form')
  await page.getByRole('button', { name: 'Cancel' }).focus()
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: say('teams.menu', { name: 'Alpenfalken' }) }).focus()
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Delete team' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog', { name: 'Delete Alpenfalken?' })).toBeVisible()
  await check('delete a team')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)

  const side = page.getByRole('navigation', { name: say('nav.label') })
  const heading = page.getByRole('heading', { level: 1 })
  await side.getByRole('button', { name: 'Face-off', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('group', { name: say('ana.parts') })).toBeVisible()
  await check('overview of one team')
  await page.locator('#an-second').focus()
  await page.locator('#an-second').selectOption({ label: 'Alpenfalken' })
  // The keyboard stays on the place of the second team, although another field stands there now.
  await expect(page.getByLabel(say('ana.second'))).toBeFocused()
  for (const part of ['lanes', 'pool', 'facts'] as const) {
    await openPart(page, part)
    await check(`overview, ${part}`)
  }
  await openPart(page, 'players')
  const board = page.getByRole('region', { name: say('comparison.board') })
  await expect(board).toBeVisible()
  await check('overview')
  // A highlight fades the others, but they stay readable.
  await board.getByRole('button', { name: say('over.marks.oneTrick') }).focus()
  await page.keyboard.press('Enter')
  await expect(board.locator('.faded')).not.toHaveCount(0)
  await check('overview with a highlight')
  await board.getByRole('button', { name: say('over.marks.all') }).focus()
  await page.keyboard.press('Enter')
  await expect(board.locator('.faded')).toHaveCount(0)
  // One stop in the list of champions; the arrow keys move inside it.
  await board.getByRole('button', { name: /^Darius, / }).focus()
  await page.keyboard.press('ArrowDown')
  const aatrox = board.getByRole('button', { name: /^Aatrox, / })
  await expect(aatrox).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(heading).toHaveText('Granitkopf (Top)')
  await expect(heading).toBeFocused()
  await check('a player')
  await page.getByRole('button', { name: 'Back', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(aatrox).toBeFocused()

  await side.getByRole('button', { name: 'Matches', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('region', { name: say('matches.all') })).toBeVisible()
  await check('matches')
  // It asks once in the same place, and the keyboard is on the harmless answer.
  const remove = page.getByRole('button', { name: say('match.delete.label', { name: 'Alpenfalken' }) })
  await remove.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: say('match.keep') })).toBeFocused()
  expect((await lowContrast(page)).low, 'delete a match').toEqual([])
  await page.keyboard.press('Escape')
  await expect(remove).toBeFocused()
  await page.getByRole('button', { name: /^(?!Set live).*: match against Alpenfalken$/ }).focus()
  await page.keyboard.press('Enter')
  const field = page.getByRole('textbox', { name: say('match.type') })
  await expect(field).toBeFocused()
  await page.keyboard.type('Darius')
  await page.keyboard.press('Enter')
  // What was entered is read out, and the next name can be typed at once.
  await expect(page.getByRole('status').filter({ hasText: /^Darius: (We|They) ban 1 of 5\. Next: / })).toHaveCount(1)
  await expect(field).toHaveValue('')
  await expect(field).toBeFocused()
  await check('draft')
  for (const question of QUESTIONS) {
    await ask(page, question).focus()
    await page.keyboard.press('Enter')
    await expect(ask(page, question)).toHaveAttribute('aria-expanded', 'true')
    await expect(page.getByRole('group', { name: /^Answer: / })).toHaveCount(1)
    expect((await lowContrast(page)).low, question).toEqual([])
    expect(await unnamed(page), question).toEqual([])
  }
  await check('draft with an answer')
  // Won is said in a word, not only by colour.
  await page.getByRole('button', { name: say('match.result.won') }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: say('match.result.won') })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('group', { name: say('match.games') })).toContainText(say('match.game.won'))
  await check('a won game')
  await page.getByRole('button', { name: 'Back', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('region', { name: say('matches.all') })).toContainText(say('match.state.won'))
  await check('matches with a won game')

  // The labels: what has the most champions, then one champion, with a change that is told by a sign and not only by a colour.
  await openTeamPage(page, 'Champion labels')
  await expect(page.locator('.opened .champions li').nth(20)).toBeVisible()
  const whole = await lowContrast(page)
  expect(whole.checked, 'labels').toBeGreaterThan(100)
  expect(whole.low, 'labels').toEqual([])
  expect(await unnamed(page), 'labels').toEqual([])
  const labelSearch = page.getByRole('combobox', { name: say('labels.search') })
  await labelSearch.fill('Leona')
  await labelSearch.press('Enter')
  await labelSearch.fill('')
  await page.getByRole('combobox', { name: say('labels.add.label') }).fill(say('label.stealth'))
  await page.keyboard.press('Enter')
  await expect(page.locator('.opened .byHand')).toContainText(say('labels.byHand'))
  await page.getByRole('button', { name: say('labels.take', { label: say('label.front'), champion: 'Leona' }) }).focus()
  await page.keyboard.press('Enter')
  await check('champion labels')
  await page.getByRole('button', { name: say('labels.reset'), exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await check('taking back all labels')
  await stop()
})
