// "About" and the tutorials of "Docs" in the library (SCR-about, SCR-docs).
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { lowContrast } from './contrast'
import { dataFile, GOOD_KEY, connect, launch, newFolder, startFakeRiot, type Running } from './helpers'
import { cutOff, openSolo, resize, say, seedTeams, showGerman, TEXTS, withSeed } from './teamSeed'

let riot: Awaited<ReturnType<typeof startFakeRiot>>
let running: Running | undefined

test.beforeEach(async () => {
  riot = await startFakeRiot()
})
test.afterEach(async () => {
  await running?.stop()
  running = undefined
  riot.close()
})

const TUTORIALS = ['key', 'ai', 'data', 'backup', 'shared', 'leagues'] as const
const SIZES = [
  [960, 600],
  [1366, 768],
  [1920, 1080],
] as const

const main = (page: Page) => page.getByRole('main')
const side = (page: Page) => page.getByRole('navigation', { name: say('nav.label') })
const entry = (page: Page, name: string) => side(page).getByRole('button', { name, exact: true })
const title = (page: Page, name: string) => page.getByRole('heading', { level: 1, name, exact: true })
const topics = (page: Page) => page.getByRole('group', { name: say('docs.topics') })
const topic = (page: Page, name: string) => topics(page).getByRole('button', { name, exact: true })
const tutorial = (page: Page) => page.locator('.tutorial')
const why = (page: Page) => page.getByRole('button', { name: say('docs.why'), exact: true })
const keyField = (page: Page) => page.getByLabel(say('setup.key.label'), { exact: true })
const backButton = (page: Page) => main(page).getByRole('button', { name: say('nav.back') }).first()

/** The app with a key and nothing else, and no internet from then on. */
async function open(): Promise<{ app: ElectronApplication; page: Page; folder: string }> {
  const folder = newFolder()
  running = await launch(folder, riot.url)
  await connect(running.page)
  riot.offline = true
  return { ...running, folder }
}

/** At every size nothing is cut off; with `LTP_SHOTS` there is a picture of each. */
async function look(app: ElectronApplication, page: Page, name: string) {
  for (const [width, height] of SIZES) {
    await resize(app, width, height)
    await expect.poll(() => cutOff(page), `${name} ${width}`).toEqual([])
    if (process.env.LTP_SHOTS) {
      await page.waitForTimeout(200)
      await page.screenshot({ path: `${process.env.LTP_SHOTS}/${name}-${width}.png` })
    }
  }
}

test('@spec SET-031.S1 SET-031.S3 SET-031.S4 SET-031.S6 what the app is for, last in the library of both areas', async () => {
  const { app, page } = await open()
  const library = () => side(page).locator('h2', { hasText: say('nav.library') }).locator('~ .nav')
  await expect(library()).toHaveText([say('nav.docs'), say('nav.about')])
  await side(page).getByRole('button', { name: 'Team', exact: true }).click()
  await expect(library()).toHaveText([say('nav.labels'), say('nav.docs'), say('nav.about')])
  await entry(page, say('nav.about')).click()
  await expect(title(page, say('nav.about'))).toBeVisible()

  const intro = (await page.locator('.aboutApp .intro').innerText()).split(/(?<=[.:])\s+(?=[A-Z])/)
  expect(intro.length).toBeGreaterThanOrEqual(2)
  expect(intro.length).toBeLessThanOrEqual(3)
  const solo = page.getByRole('region', { name: 'Solo', exact: true })
  const team = page.getByRole('region', { name: 'Team', exact: true })
  await expect(solo.getByRole('listitem')).toHaveCount(8)
  await expect(team.getByRole('listitem')).toHaveCount(5)
  await resize(app, 1366, 768)
  expect((await solo.boundingBox())!.y).toBe((await team.boundingBox())!.y)
  // In the small window one below the other.
  await resize(app, 960, 600)
  await expect.poll(async () => (await team.boundingBox())!.y - (await solo.boundingBox())!.y).toBeGreaterThan(100)
  const last = page.locator('.aboutApp > :last-child')
  for (const source of ['Riot Games', 'Data Dragon', 'Community Dragon', 'OP.GG', 'Lolalytics', 'metabot.gg']) await expect(last).toContainText(source)
  await expect(last).toContainText("isn't endorsed by Riot Games")
  await look(app, page, 'about-en')
})

test('@spec SET-031.S2 a point opens its page, also in the other area', async () => {
  const { page } = await open()
  const about = async () => {
    await entry(page, say('nav.about')).click()
    await expect(title(page, say('nav.about'))).toBeVisible()
  }
  const point = (id: string) => page.locator(`[data-point=${id}]`)
  const pressed = (name: string) => side(page).getByRole('group', { name: say('nav.area') }).getByRole('button', { name, exact: true })
  await about()
  for (const [id, name] of [['accounts', 'overview'], ['guests', 'guests'], ['statistics', 'strengths'], ['counters', 'counter'], ['pool', 'pool'], ['live', 'live'], ['modes', 'modes'], ['hours', 'reality']] as const) {
    // A click on the line itself, beside the name of the page.
    await point(id).click({ position: { x: 300, y: 10 } })
    await expect(title(page, say(`nav.${name}`))).toBeVisible()
    await about()
  }
  await point('counters').getByRole('button', { name: say('nav.blind'), exact: true }).click()
  await expect(title(page, say('nav.blind'))).toBeVisible()
  // From Solo into the other area, by keyboard.
  await about()
  await point('faceoff').getByRole('button').focus()
  await page.keyboard.press('Enter')
  await expect(title(page, say('nav.facts'))).toBeVisible()
  await expect(pressed('Team')).toHaveAttribute('aria-pressed', 'true')
  for (const [id, name] of [['draft', 'matches'], ['scouting', 'teams'], ['synergies', 'synergies'], ['history', 'matches']] as const) {
    await about()
    await point(id).getByRole('button').click()
    await expect(title(page, say(`nav.${name}`))).toBeVisible()
  }
  // And back into Solo.
  await about()
  await point('pool').getByRole('button').click()
  await expect(title(page, say('nav.pool'))).toBeVisible()
  await expect(pressed('Solo')).toHaveAttribute('aria-pressed', 'true')
  // Each area keeps its own last page, also one of the library.
  await about()
  await pressed('Team').click()
  await entry(page, say('nav.teams')).click()
  await pressed('Solo').click()
  await expect(title(page, say('nav.about'))).toBeVisible()
  await expect(pressed('Solo')).toHaveAttribute('aria-pressed', 'true')
  await pressed('Team').click()
  await expect(title(page, say('nav.teams'))).toBeVisible()
  await pressed('Solo').click()
  await entry(page, say('nav.docs')).click()
  await pressed('Team').click()
  await entry(page, say('nav.docs')).click()
  await pressed('Solo').click()
  await pressed('Team').click()
  await expect(title(page, say('nav.docs'))).toBeVisible()
  await expect(pressed('Team')).toHaveAttribute('aria-pressed', 'true')
})

test('@spec SET-032.S1 SET-032.S2 SET-032.S3 SET-032.S7 SET-032.S8 SET-032.S9 each tutorial has the why, five facts and the way to its place', async () => {
  test.setTimeout(90_000)
  const { app, page } = await open()
  await openSolo(page, say('nav.docs'))
  await expect(topic(page, say('docs.topic.wishes'))).toHaveAttribute('aria-pressed', 'true')
  await expect(topics(page).getByRole('button').first()).toHaveText(say('docs.topic.wishes'))
  await expect(topics(page).getByRole('heading')).toHaveText([say('docs.tutorials'), say('docs.maths')])
  await expect(topics(page).getByRole('button')).toHaveCount(22)
  for (const id of TUTORIALS) {
    await topic(page, say(`docs.topic.${id}`)).click()
    await expect(tutorial(page).getByRole('heading', { level: 2 })).toHaveText(say(`docs.topic.${id}`))
    await expect(tutorial(page).locator('.why')).toHaveText(say(`docs.${id}.why`))
    await expect(tutorial(page).getByRole('listitem')).toHaveCount(5)
    await look(app, page, `docs-en-${id}`)
  }
  await topic(page, say('docs.topic.key')).click()
  // What the key is for, what works without, the two kinds, where it is and that it stays with its owner.
  for (const said of ['Matches, ranks, level and mastery', 'Everything stored stays', 'ends after 24 hours', 'Riot has to approve it', 'stored encrypted on this PC', 'Never pass it on']) {
    await expect(tutorial(page)).toContainText(said)
  }
  await app.evaluate(({ shell }) => {
    shell.openExternal = async (address) => void ((globalThis as { opened?: string }).opened = address)
  })
  await tutorial(page).getByRole('button', { name: say('setup.link'), exact: true }).click()
  await expect.poll(() => app.evaluate(() => (globalThis as { opened?: string }).opened)).toBe('https://developer.riotgames.com/')

  // The topic chosen last, of both sections, stays.
  for (const name of [say('maths.topic.blind'), say('docs.topic.backup')]) {
    await topic(page, name).click()
    await entry(page, say('nav.overview')).click()
    await entry(page, say('nav.docs')).click()
    await expect(topic(page, name)).toHaveAttribute('aria-pressed', 'true')
  }

  const to = async (id: (typeof TUTORIALS)[number], place: string) => {
    await entry(page, say('nav.docs')).click()
    await topic(page, say(`docs.topic.${id}`)).click()
    await tutorial(page).getByRole('button', { name: say(`docs.to.${place}`), exact: true }).click()
  }
  await resize(app, 960, 600)
  await to('key', 'key')
  await expect(title(page, say('nav.settings'))).toBeVisible()
  await expect(main(page).getByRole('button', { name: say('settings.key.replace'), exact: true }).first()).toBeFocused()
  await to('ai', 'ai')
  await expect(page.getByRole('heading', { name: say('ownAi.title'), exact: true })).toBeFocused()
  await expect(page.getByRole('heading', { name: say('ownAi.title'), exact: true })).toBeInViewport()
  await to('data', 'data')
  await expect(page.getByRole('heading', { name: say('storage.title'), exact: true })).toBeFocused()
  await expect(page.getByRole('heading', { name: say('storage.title'), exact: true })).toBeInViewport()
  await to('backup', 'backup')
  await expect(page.getByRole('button', { name: say('backup.save'), exact: true })).toBeFocused()
  await expect(page.getByRole('button', { name: say('backup.save'), exact: true })).toBeInViewport()
  await to('shared', 'sharing')
  await expect(page.getByRole('heading', { name: say('sharing.title'), exact: true })).toBeFocused()
  await expect(page.getByLabel(say('sharing.code'), { exact: true })).toBeInViewport()
  await entry(page, say('nav.docs')).click()
  await expect(topic(page, say('docs.topic.shared'))).toHaveAttribute('aria-pressed', 'true')
  // Who gives the code, where it goes, and what the others see and change.
  for (const text of ['Whoever looks after the database gives it to you, and you enter it in the settings.', 'Your own team, the enemy teams and the stored games', 'Teams, players, accounts, enemy teams, matches and labels, and the others see it seconds later.'])
    await expect(page.getByRole('main')).toContainText(text)
  // What comes by itself, what is copied, and what stays of it.
  await topic(page, say('docs.topic.leagues')).click()
  for (const text of ['Enter the link of your team page once', 'press Ctrl+A and Ctrl+C', 'The rest is forgotten at once.']) await expect(page.getByRole('main')).toContainText(text)
  await to('leagues', 'matches')
  await expect(title(page, say('nav.matches'))).toBeVisible()
})

/** Each wish: its group, the page it begins on, and where its second button leads. */
const WISHES = [
  ['first', 'start', 'settings', 'docs.topic.key'],
  ['first', 'share', 'settings', 'docs.topic.shared'],
  ['solo', 'counter', 'counter', 'maths.topic.counters'],
  ['solo', 'blind', 'blind', 'maths.topic.blind'],
  ['solo', 'live', 'live', 'maths.topic.live'],
  ['solo', 'best', 'overview', 'maths.topic.pool'],
  ['solo', 'against', 'strengths', 'maths.topic.strengths'],
  ['solo', 'better', 'strengths', 'maths.topic.strengths'],
  ['solo', 'lost', 'overview', 'maths.topic.moments'],
  ['solo', 'pool', 'pool', 'maths.topic.gaps'],
  ['solo', 'accounts', 'overview', null],
  ['solo', 'friend', 'guests', null],
  ['team', 'team', 'teams', 'docs.topic.leagues'],
  ['team', 'prepare', 'facts', 'maths.topic.bans'],
  ['team', 'plays', 'facts', null],
  ['team', 'tournament', 'facts', 'maths.topic.tournament'],
  ['team', 'pairs', 'synergies', 'maths.topic.synergies'],
  ['team', 'draft', 'matches', 'maths.topic.pick'],
  ['team', 'after', 'matches', 'maths.topic.moments'],
] as const
const wish = (page: Page, id: string) => page.locator('.wishes').getByRole('button', { name: say(`docs.wish.${id}`), exact: true })
const how = (page: Page) => page.locator('.wi-how')

test('@spec SET-036.S1 SET-036.S2 SET-036.S4 SET-036.S5 SET-036.S6 what somebody may want to do, in three groups, one open at a time', async () => {
  const { app, page } = await open()
  await openSolo(page, say('nav.docs'))
  for (const group of ['first', 'solo', 'team']) {
    const names = WISHES.filter(([of]) => of === group).map(([, id]) => say(`docs.wish.${id}`))
    await expect(page.getByRole('region', { name: say(`docs.wishes.${group}`), exact: true }).getByRole('button')).toHaveText(names)
  }
  await expect(how(page)).toHaveCount(0)
  await resize(app, 1366, 768)
  for (const [, id] of WISHES) await expect(wish(page, id)).toBeInViewport({ ratio: 1 })
  await expect(topics(page).getByRole('button').last()).toBeInViewport({ ratio: 1 })
  await look(app, page, 'wishes-en-closed')

  await wish(page, 'counter').click()
  await expect(wish(page, 'counter')).toHaveAttribute('aria-expanded', 'true')
  await expect(how(page).getByRole('listitem')).toHaveCount(3)
  await expect(how(page)).toContainText('"What I can play" has the champions of your pool')
  await wish(page, 'prepare').click()
  await expect(how(page)).toHaveCount(1)
  await expect(wish(page, 'counter')).toHaveAttribute('aria-expanded', 'false')
  await expect(how(page).getByRole('listitem')).toHaveCount(4)
  await wish(page, 'prepare').click()
  await expect(how(page)).toHaveCount(0)

  for (const [, id] of WISHES) {
    await wish(page, id).click()
    await expect.poll(() => cutOff(page), id).toEqual([])
  }
  await wish(page, 'pool').click()
  await look(app, page, 'wishes-en')
  const { checked, low } = await lowContrast(page)
  expect(checked).toBeGreaterThan(30)
  expect(low).toEqual([])
  // It is still open after another page, and after another topic.
  await entry(page, say('nav.overview')).click()
  await entry(page, say('nav.docs')).click()
  await expect(wish(page, 'pool')).toHaveAttribute('aria-expanded', 'true')
  await topic(page, say('docs.topic.backup')).click()
  await topic(page, say('docs.topic.wishes')).click()
  await expect(wish(page, 'pool')).toHaveAttribute('aria-expanded', 'true')

  await showGerman(page)
  await page.getByRole('navigation').getByRole('button', { name: TEXTS.de['nav.docs']!, exact: true }).click()
  await page.getByRole('button', { name: TEXTS.de['docs.wish.counter']!, exact: true }).click()
  await expect(how(page)).toContainText('"Was ich spielen kann" zeigt die Champions deines Pools')
  await look(app, page, 'wishes-de')
  for (const [, id] of WISHES) {
    await page.getByRole('button', { name: TEXTS.de[`docs.wish.${id}`]!, exact: true }).click()
    await expect.poll(() => cutOff(page), id).toEqual([])
  }
})

test('@spec SET-036.S3 SET-036.S7 a wish leads to the page it begins on, also in the other area, to its maths and to its tutorial', async () => {
  const { page } = await open()
  const docs = async () => {
    await entry(page, say('nav.docs')).click()
    await topic(page, say('docs.topic.wishes')).click()
  }
  await openSolo(page, say('nav.docs'))
  for (const [, id, to, behind] of WISHES) {
    await docs()
    if ((await wish(page, id).getAttribute('aria-expanded')) === 'false') await wish(page, id).click()
    await expect(how(page).getByRole('button')).toHaveCount(behind ? 2 : 1)
    if (behind) {
      await how(page).getByRole('button').last().click()
      await expect(topic(page, say(behind))).toHaveAttribute('aria-pressed', 'true')
      // The button that was clicked is gone, so the keyboard goes on from the topic.
      await expect(topic(page, say(behind))).toBeFocused()
      await topic(page, say('docs.topic.wishes')).click()
    }
    await how(page).getByRole('button').first().click()
    await expect(title(page, say(`nav.${to}`))).toBeVisible()
    if (id === 'share') await expect(page.getByRole('heading', { name: say('sharing.title'), exact: true })).toBeFocused()
    // The keyboard goes on from the page, and does not begin at the top of the window.
    await expect.poll(() => page.evaluate(() => document.activeElement!.closest('.page') !== null), id).toBe(true)
  }
})

/** Opens the page of a wish, and looks for what its steps name there. */
async function begin(page: Page, id: string, ...names: string[]) {
  await entry(page, say('nav.docs')).click()
  await topic(page, say('docs.topic.wishes')).click()
  if ((await wish(page, id).getAttribute('aria-expanded')) === 'false') await wish(page, id).click()
  const steps = (await how(page).getByRole('listitem').allTextContents()).join(' ')
  for (const name of names) expect(steps, id).toContain(`"${say(name)}"`)
  await how(page).getByRole('button').first().click()
  await expect(how(page)).toHaveCount(0)
  for (const name of names) await expect(main(page).getByText(say(name)).filter({ visible: true }).first(), `${id}: ${name}`).toBeVisible()
}

test('@spec SET-036.S4 what the steps name is there on the page the wish opens, also with nothing entered', async () => {
  const { page } = await open()
  await openSolo(page, say('nav.docs'))
  await begin(page, 'start', 'settings.key.replace')
  const key = main(page).locator('section.panel').filter({ has: page.getByRole('heading', { name: say('settings.key.title'), exact: true }) })
  await key.getByRole('button', { name: say('settings.key.replace'), exact: true }).click()
  await expect(key.getByRole('button', { name: say('setup.key.submit'), exact: true })).toBeVisible()
  // Its first step is in the tutorial, its third on the profile.
  await entry(page, say('nav.docs')).click()
  await how(page).getByRole('button').last().click()
  await expect(tutorial(page).getByRole('button', { name: say('setup.link'), exact: true })).toBeVisible()
  await entry(page, say('nav.overview')).click()
  await expect(side(page).getByRole('button', { name: say('account.add'), exact: true })).toBeVisible()

  await begin(page, 'friend', 'guests.lookUp', 'guests.lookUp.submit')
  await begin(page, 'team', 'teams.own.enter', 'teams.new')
})

test('@spec SET-036.S4 the steps of the draft lead into an open match', async () => {
  const players = (...names: string[]) => (['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'] as const).map((role, i) => ({ name: names[i]!, role, games: [] }))
  const { page, stop } = await withSeed((folder, riot) =>
    seedTeams(folder, riot, [
      { kind: 'own', name: 'Us', players: players('Alder', 'Birch', 'Cedar', 'Douglas', 'Elm') },
      { kind: 'enemy', name: 'Them', inDays: null, players: players('Flint', 'Garnet', 'Hematite', 'Iolite', 'Jasper') },
    ]),
  )
  await page.getByRole('button', { name: say('nav.team'), exact: true }).click()
  await begin(page, 'draft', 'matches.foe', 'matches.new')
  await main(page).getByRole('combobox', { name: say('matches.foe'), exact: true }).selectOption('Them')
  await main(page).getByRole('button', { name: say('matches.new'), exact: true }).click()
  await expect(main(page).getByRole('button', { name: say('live.set'), exact: true })).toBeVisible()
  // With five in each team there is nobody to choose, as the second step says.
  await expect(main(page).getByText(say('match.who.plays'))).toHaveCount(0)
  await stop()
})

test('@spec SET-032.S4 where the data is, with the folder in use and a button that opens it', async () => {
  const { app, page, folder } = await open()
  await app.evaluate(({ shell }) => {
    shell.showItemInFolder = (path) => void ((globalThis as { shown?: string }).shown = path)
  })
  await openSolo(page, say('nav.docs'))
  await topic(page, say('docs.topic.data')).click()
  await expect(tutorial(page).locator('code.path')).toHaveText(folder)
  await tutorial(page).getByRole('button', { name: say('place.open'), exact: true }).click()
  await expect.poll(() => app.evaluate(() => (globalThis as { shown?: string }).shown)).toBe(dataFile(folder))
})

test('@spec SET-032.S6 SET-031.S5 on the first start: "Why a key?" and "About", and nothing typed is lost', async () => {
  running = await launch(newFolder(), riot.url)
  riot.offline = true
  const { app, page } = running
  await keyField(page).fill('RGAPI-half-typed')
  await resize(app, 960, 600)
  await look(app, page, 'setup')
  await resize(app, 960, 600)

  await why(page).click()
  await expect(tutorial(page).getByRole('heading', { level: 2 })).toHaveText(say('docs.topic.key'))
  await expect(title(page, say('docs.why'))).toBeFocused()
  // There are no pages yet, so there is no way to one.
  await expect(tutorial(page).getByRole('button')).toHaveText([say('setup.link')])
  await expect(page.getByRole('navigation')).toHaveCount(0)
  await look(app, page, 'why-first')
  await backButton(page).click()
  await expect(keyField(page)).toHaveValue('RGAPI-half-typed')
  await expect(why(page)).toBeFocused()

  await page.getByRole('button', { name: say('about.link'), exact: true }).click()
  await expect(title(page, say('nav.about'))).toBeVisible()
  await expect(page.locator('[data-point]')).toHaveCount(13)
  await expect(page.locator('.aboutApp').getByRole('button')).toHaveCount(0)
  await page.locator('[data-point=pool]').click()
  await expect(title(page, say('nav.about'))).toBeVisible()
  await look(app, page, 'about-first')
  await backButton(page).click()
  await expect(keyField(page)).toHaveValue('RGAPI-half-typed')
  await expect(page.getByRole('button', { name: say('about.link'), exact: true })).toBeFocused()
  // The first start still works as before.
  riot.offline = false
  await keyField(page).fill(GOOD_KEY)
  await page.getByRole('button', { name: say('setup.key.submit') }).click()
  await expect(page.getByRole('dialog', { name: 'Add account' })).toBeVisible()
})

test('@spec SET-032.S6 from the field in the settings to "Why a key?" and back to where it was', async () => {
  const { app, page } = await open()
  const settings = page.getByRole('contentinfo').getByRole('button', { name: say('nav.settings') })
  await settings.click()
  // The link stands at the field, so not before there is one.
  await expect(why(page)).toHaveCount(0)
  await main(page).getByRole('button', { name: say('settings.key.replace'), exact: true }).click()
  await keyField(page).fill('RGAPI-half-typed')
  await resize(app, 960, 600)
  const scrolled = () => page.locator('.page').evaluate((frame) => Math.round(frame.scrollTop))
  await why(page).scrollIntoViewIfNeeded()
  await why(page).evaluate((link) => document.querySelector('.page')!.scrollBy(0, link.getBoundingClientRect().top - 120))
  const before = await scrolled()
  expect(before).toBeGreaterThan(0)
  await why(page).click()
  await expect(tutorial(page)).toBeVisible()
  await expect.poll(scrolled).toBe(0)
  await expect(keyField(page)).toBeHidden()
  await look(app, page, 'why-settings')
  await resize(app, 960, 600)
  await backButton(page).click()
  await expect(keyField(page)).toHaveValue('RGAPI-half-typed')
  await expect(why(page)).toBeFocused()
  expect(await scrolled()).toBe(before)
  // The entry of the settings shows the settings, and what was typed is still there.
  await why(page).click()
  await settings.click()
  await expect(tutorial(page)).toHaveCount(0)
  await expect(keyField(page)).toHaveValue('RGAPI-half-typed')
})

test('@spec SET-031 SET-032 German, and three accounts beside the longer sidebar', async () => {
  test.setTimeout(120_000)
  running = await launch(newFolder(), riot.url)
  const { app, page } = running
  await connect(page)
  for (const name of ['Steinbock', 'Zimtstern', 'Halm']) {
    riot.player(name, 'EUW', 'euw1')
    await side(page).getByRole('button', { name: 'Add account' }).click()
    const dialog = page.getByRole('dialog', { name: 'Add account' })
    await dialog.getByLabel('Riot ID').fill(`${name}#EUW`)
    await dialog.getByRole('button', { name: 'Add', exact: true }).click()
    await expect(dialog).toHaveCount(0)
  }
  await resize(app, 960, 600)
  // Every account can be reached, if need be by scrolling the list, and nothing lies over it.
  const boxes = side(page).locator('.people li')
  await expect(boxes).toHaveCount(3)
  for (const box of await boxes.all()) {
    await box.scrollIntoViewIfNeeded()
    // All but a part of a pixel, because the boxes are no whole pixels high.
    await expect(box).toBeInViewport({ ratio: 0.99 })
    expect(await box.evaluate((element) => {
      const { left, top, height } = element.getBoundingClientRect()
      return element.contains(document.elementFromPoint(left + 20, top + height / 2))
    })).toBe(true)
  }
  if (process.env.LTP_SHOTS) await page.screenshot({ path: `${process.env.LTP_SHOTS}/sidebar-solo-three-960.png` })
  riot.offline = true
  await showGerman(page)
  const de = (key: string) => TEXTS.de[key]!
  await page.getByRole('navigation').getByRole('button', { name: de('nav.about'), exact: true }).click()
  await look(app, page, 'about-de')
  await page.getByRole('navigation').getByRole('button', { name: de('nav.docs'), exact: true }).click()
  for (const id of TUTORIALS) {
    await page.getByRole('group', { name: de('docs.topics') }).getByRole('button', { name: de(`docs.topic.${id}`), exact: true }).click()
    await look(app, page, `docs-de-${id}`)
  }
})
