// The labels of every champion, the changes by hand and the own labels (SCR-labels).
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { openStore } from '../../src/data/store'
import { ALL_CHAMPIONS } from '../fakeRiot'
import { dataFile, launch } from './helpers'
import { cutOff, openAnalysis, openTeamPage, resize, say, seedKits, seedTeams, showGerman, TEXTS, withSeed, type SeedTeam } from './teamSeed'

const [AHRI, DARIUS, WUKONG, LUX, JINX, SYNDRA] = [103, 122, 62, 99, 222, 134]
/** A champion that is newer than the list of the app. */
const NEWCOMER = { id: 5_000, key: 'Newcomer', name: 'Newcomer' }

/** Without internet, and with one champion about which the source says nothing. */
const start = () =>
  withSeed(async (folder, riot) => {
    const opened = openStore(dataFile(folder), 'drizzle')
    if (!opened.ok) throw new Error(opened.problem)
    const listed = ALL_CHAMPIONS.map(({ id, key, name }) => ({ id: Number(key), key: id, name }))
    await opened.store.saveChampions('16.24.1', [...listed, NEWCOMER], Date.now())
    opened.store.close()
    riot.offline = true
  })

const main = (page: Page) => page.getByRole('main')
const search = (page: Page) => page.getByRole('combobox', { name: say('labels.search') })
const list = (page: Page) => page.getByRole('listbox', { name: say('labels.search') })
const found = (page: Page, group: 'labels' | 'champions') => list(page).getByRole('group', { name: say(`labels.group.${group}`) }).getByRole('option')
const opened = (page: Page) => page.locator('.opened')
const title = (page: Page) => opened(page).getByRole('heading', { level: 2 })
const name = (label: string) => say(`label.${label}`)
/** The champions of the open label. */
const champions = (page: Page) => opened(page).locator('.champions > li')
const championNames = (page: Page) => champions(page).locator('button.pick > span:last-child')
/** The labels of the open champion, without what was taken away. */
const chips = (page: Page, champion: string) => page.getByRole('list', { name: say('labels.of', { champion }) }).locator('> li')
const chipNames = (page: Page, champion: string) => chips(page, champion).locator('button.pick')
const adder = (page: Page, what: 'label' | 'champion') => page.getByRole('combobox', { name: say(`labels.add.${what}`) })
const offered = (page: Page) => page.getByRole('listbox', { name: /^Add a / }).getByRole('option')
const suggested = (page: Page) => page.getByRole('group', { name: say('labels.suggested') }).getByRole('button')
const take = (page: Page, label: string, champion: string) => page.getByRole('button', { name: say('labels.take', { label, champion }), exact: true })
const create = (page: Page, text: string) => page.getByRole('button', { name: say('labels.create', { name: text }), exact: true })

async function openLabel(page: Page, label: string) {
  await search(page).fill(label)
  await found(page, 'labels').first().click()
  await search(page).fill('')
  await expect(title(page)).toHaveText(label)
}
async function openChampion(page: Page, champion: string) {
  await search(page).fill(champion)
  await found(page, 'champions').first().click()
  await search(page).fill('')
  await expect(title(page)).toHaveText(champion)
}

/** Pictures of one state at both widths that matter. */
async function shoot(app: ElectronApplication, page: Page, state: string) {
  const folder = process.env.LTP_SHOTS
  if (!folder) return
  for (const width of [1366, 960]) {
    await resize(app, width, 768)
    await expect.poll(() => page.evaluate(() => innerWidth)).toBe(width)
    await page.screenshot({ path: `${folder}/labels-${state}-${width}.png` })
  }
  await resize(app, 1366, 768)
}

test('@spec SCOUT-038.S1 SCOUT-038.S2 SCOUT-038.S3 SCOUT-038.S4 SCOUT-038.S5 SCOUT-038.S7 one search finds labels and champions, and each shows the other', async () => {
  const { app, page, stop } = await start()
  await openTeamPage(page, 'Champion labels')
  await expect(page.getByRole('navigation').getByRole('heading', { name: say('nav.library') })).toBeVisible()

  // All labels with their numbers, and the one with the most champions is open.
  await expect(list(page).getByRole('option')).toHaveCount(23)
  const numbers = (await found(page, 'labels').locator('small').allTextContents()).map(Number)
  const most = Math.max(...numbers)
  const first = found(page, 'labels').filter({ has: page.locator('small', { hasText: new RegExp(`^${most}$`) }) }).first()
  await expect(title(page)).toHaveText(await first.locator('span').innerText())
  await expect(champions(page)).toHaveCount(most)
  await shoot(app, page, 'start')

  // Both kinds under their headings.
  await search(page).fill('ma')
  await expect(found(page, 'labels').filter({ hasText: name('damage-mixed') })).toHaveCount(1)
  await expect(found(page, 'champions').filter({ hasText: 'Maokai' })).toHaveCount(1)
  await expect(list(page).getByRole('heading', { includeHidden: true })).toHaveText([say('labels.group.labels'), say('labels.group.champions')])
  await shoot(app, page, 'searching')

  // With the keyboard alone: the arrows and Enter.
  await search(page).fill('front')
  await search(page).press('Enter')
  await expect(title(page)).toHaveText(name('front'))
  await expect(search(page)).toBeFocused()
  await search(page).fill('')
  await expect(opened(page)).toContainText(say('label.front.meaning'))
  const n = await champions(page).count()
  await expect(opened(page).locator('header')).toContainText(say('labels.count_other', { count: n }))
  await expect(championNames(page).filter({ hasText: /^Leona$/ })).toHaveCount(1)
  await expect(champions(page).first().locator('.portrait')).toBeAttached()
  await shoot(app, page, 'label')

  // A champion of a label opens, and so does a label of a champion.
  await champions(page).locator('button.pick').filter({ hasText: 'Leona' }).click()
  await expect(title(page)).toHaveText('Leona')
  await expect(title(page)).toBeFocused()
  // Only what it has.
  await expect(chipNames(page, 'Leona')).toHaveText(['fight', 'front', 'melee', 'control-strong', 'damage-magic'].map(name).sort((a, b) => a.localeCompare(b)))
  await shoot(app, page, 'champion')
  await chipNames(page, 'Leona').filter({ hasText: name('melee') }).click()
  await expect(title(page)).toHaveText(name('melee'))

  // Two steps down and one up in the list of all.
  await search(page).press('ArrowDown')
  await search(page).press('ArrowDown')
  await search(page).press('ArrowUp')
  await search(page).press('Enter')
  await expect(title(page)).toHaveText(await found(page, 'labels').nth(1).locator('span').innerText())

  // Nothing is known about the new champion, and labels can be added.
  await openChampion(page, NEWCOMER.name)
  await expect(opened(page)).toContainText(say('labels.silent'))
  await expect(chips(page, NEWCOMER.name)).toHaveCount(0)
  await expect(adder(page, 'label')).toBeVisible()
  await shoot(app, page, 'unknown')
  await adder(page, 'label').fill('front')
  await adder(page, 'label').press('Enter')
  await expect(chipNames(page, NEWCOMER.name)).toHaveText([name('front')])
  await stop()
})

test('@spec SCOUT-039.S1 SCOUT-039.S3 SCOUT-039.S5 SCOUT-039.S6 SCOUT-040.S1 SCOUT-040.S3 SCOUT-040.S4 SCOUT-040.S5 labels are added one after the other, taken away, put back and kept', async () => {
  const { app, riot, folder, page, stop } = await start()
  await openTeamPage(page, 'Champion labels')
  await expect(main(page)).toContainText(say('labels.changed.none'))
  await expect(page.getByRole('button', { name: say('labels.reset') })).toHaveCount(0)
  await openChampion(page, 'Leona')

  // At most eight suggestions, none that it has, and one click adds.
  const offers = await suggested(page).allTextContents()
  expect(offers.length).toBeGreaterThan(0)
  expect(offers.length).toBeLessThanOrEqual(8)
  for (const has of ['front', 'fight', 'melee', 'control-strong', 'damage-magic', 'control-some']) expect(offers).not.toContain(`+${name(has)}`)
  const offer = offers[0]!.slice(1)
  await suggested(page).first().click()
  await expect(chipNames(page, 'Leona').filter({ hasText: offer })).toHaveCount(1)
  await expect(adder(page, 'label')).toBeFocused()
  await expect(page.getByRole('status').filter({ hasText: say('labels.said.added', { champion: 'Leona', label: offer }) })).toHaveCount(1)

  // One of a kind of the source has no button to take it away: there is always one.
  for (const label of ['melee', 'damage-magic']) await expect(take(page, name(label), 'Leona'), label).toHaveCount(0)
  await expect(take(page, name('front'), 'Leona')).toHaveCount(1)

  // With the keyboard alone, one after the other.
  await adder(page, 'label').pressSequentially('stea')
  await expect(offered(page)).toHaveText([name('stealth')])
  await expect(suggested(page)).toHaveCount(0)
  await page.keyboard.press('Enter')
  await expect(adder(page, 'label')).toHaveValue('')
  await expect(adder(page, 'label')).toBeFocused()
  await page.keyboard.type('cc')
  // What it has already cannot be added.
  await expect(offered(page)).toHaveText(['control-little', 'control-some'].map(name))
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  const chip = (label: string) => chips(page, 'Leona').filter({ has: page.locator('button.pick', { hasText: label }) })
  await expect(chip(name('control-some'))).toContainText(say('labels.byHand'))
  await expect(chip(name('stealth'))).toContainText(say('labels.byHand'))
  await expect(chip(name('front'))).not.toContainText(say('labels.byHand'))
  // It takes the place of the one before.
  await expect(chip(name('control-strong'))).toHaveCount(0)

  // What is taken away stands apart, is not suggested, and can be put back.
  await take(page, name('front'), 'Leona').press('Enter')
  await expect(chip(name('front'))).toHaveCount(0)
  await expect(adder(page, 'label')).toBeFocused()
  await expect(opened(page).locator('.taken')).toContainText(name('front'))
  await expect(suggested(page).filter({ hasText: name('front') })).toHaveCount(0)
  await expect(main(page)).toContainText(say('labels.changed_other', { count: 4 }))
  await shoot(app, page, 'changed')
  await page.getByRole('button', { name: say('labels.putBack', { label: name('front') }) }).click()
  await expect(chip(name('front'))).toHaveCount(1)
  await expect(chip(name('front'))).not.toContainText(say('labels.byHand'))
  await expect(opened(page).locator('.taken')).toHaveCount(0)
  // One that was given by hand is taken back with its own button, and the one of the source is there again.
  await take(page, name('control-some'), 'Leona').click()
  await expect(chip(name('control-strong'))).toHaveCount(1)
  await take(page, name('fight'), 'Leona').click()

  // A change on the page of a label, with its suggestions.
  await openLabel(page, name('stealth'))
  await expect(champions(page).filter({ hasText: 'Leona' })).toContainText(say('labels.byHand'))
  const who = (await suggested(page).allTextContents()).map((text) => text.replace(/^\+/, ''))
  expect(who.length).toBe(8)
  const before = await champions(page).count()
  await suggested(page).first().click()
  await expect(champions(page)).toHaveCount(before + 1)
  await expect(adder(page, 'champion')).toBeFocused()
  await page.keyboard.type('ahri')
  await page.keyboard.press('Enter')
  await expect(championNames(page).filter({ hasText: /^Ahri$/ })).toHaveCount(1)
  await take(page, name('stealth'), 'Ahri').click()
  await expect(championNames(page).filter({ hasText: /^Ahri$/ })).toHaveCount(0)

  // Still there after the app was closed.
  await page.waitForTimeout(100)
  await app.close()
  const again = await launch(folder, riot.url)
  await openTeamPage(again.page, 'Champion labels')
  await openChampion(again.page, 'Leona')
  await expect(chipNames(again.page, 'Leona').filter({ hasText: name('stealth') })).toHaveCount(1)
  await expect(opened(again.page).locator('.taken')).toContainText(name('fight'))

  // All at once, after a question.
  const reset = again.page.getByRole('button', { name: say('labels.reset') })
  await reset.click()
  const question = again.page.getByRole('dialog', { name: say('labels.reset.title') })
  await expect(question).toBeVisible()
  await shoot(again.app, again.page, 'question')
  await question.getByRole('button', { name: say('labels.cancel') }).click()
  await expect(opened(again.page).locator('.taken')).toHaveCount(1)
  await reset.click()
  await question.getByRole('button', { name: say('labels.reset') }).click()
  await expect(main(again.page)).toContainText(say('labels.changed.none'))
  await expect(opened(again.page).locator('.taken, .byHand')).toHaveCount(0)
  await expect(chipNames(again.page, 'Leona').filter({ hasText: name('fight') })).toHaveCount(1)
  await expect(search(again.page)).toBeFocused()
  await again.stop()
  await stop()
})

test('@spec SCOUT-038.S6 SCOUT-041.S1 SCOUT-041.S2 SCOUT-041.S3 SCOUT-041.S4 SCOUT-041.S5 SCOUT-041.S6 own labels', async () => {
  const { app, page, stop } = await start()
  await openTeamPage(page, 'Champion labels')

  // Nothing has the name, so it can be made.
  await search(page).fill('Gank setup')
  await expect(main(page)).toContainText(say('labels.nothing'))
  await shoot(app, page, 'nothing')
  await create(page, 'Gank setup').dblclick()
  await expect(title(page)).toHaveText('Gank setup')
  await expect(title(page)).toBeFocused()
  await expect(search(page)).toHaveValue('')
  await expect(opened(page)).toContainText(say('labels.none'))
  await expect(found(page, 'labels').filter({ hasText: 'Gank setup' }).locator('small')).toHaveText('0')
  await shoot(app, page, 'empty-label')

  // It is given like every other.
  await openChampion(page, 'Leona')
  await adder(page, 'label').fill('gank')
  await adder(page, 'label').press('Enter')
  await expect(chipNames(page, 'Leona').filter({ hasText: 'Gank setup' })).toHaveCount(1)

  // A name that is there already, however it is written, opens that one.
  for (const [text, label] of [['GANK SETUP', 'Gank setup'], ['frontLINE', name('front')], [TEXTS.de['label.heal']!, name('heal')]] as const) {
    await openLabel(page, name('melee'))
    await search(page).fill(text)
    await create(page, text).click()
    await expect(title(page)).toHaveText(label)
  }
  await expect(list(page).getByRole('option')).toHaveCount(24)

  // Too long, and empty.
  await search(page).fill('x'.repeat(31))
  await create(page, 'x'.repeat(31)).click()
  await expect(main(page).getByRole('alert')).toHaveText(say('labels.problem.long'))
  await search(page).fill('   ')
  await create(page, '').click()
  await expect(main(page).getByRole('alert')).toHaveText(say('labels.problem.empty'))
  await search(page).fill('')
  await expect(list(page).getByRole('option')).toHaveCount(24)

  // Those of the app stay as they are.
  await openLabel(page, name('front'))
  await expect(opened(page).getByRole('button', { name: say('labels.edit'), exact: true })).toHaveCount(0)
  await expect(opened(page).getByRole('button', { name: say('labels.delete'), exact: true })).toHaveCount(0)

  // Renamed with a meaning: the champions stay.
  await openLabel(page, 'Gank setup')
  await opened(page).getByRole('button', { name: say('labels.edit'), exact: true }).click()
  const form = page.getByRole('dialog', { name: say('labels.edit.title') })
  await form.getByLabel(say('labels.name')).fill('')
  await form.getByRole('button', { name: say('labels.save') }).click()
  await expect(form.getByRole('alert')).toHaveText(say('labels.problem.empty'))
  await form.getByLabel(say('labels.name')).fill('Melee')
  await form.getByRole('button', { name: say('labels.save') }).click()
  await expect(form.getByRole('alert')).toHaveText(say('labels.problem.taken'))
  await form.getByLabel(say('labels.name')).fill('Easy gank')
  await form.getByLabel(say('labels.meaning')).fill('Holds somebody still for the jungler.')
  await shoot(app, page, 'edit')
  await form.getByRole('button', { name: say('labels.save') }).click()
  await expect(form).toHaveCount(0)
  await expect(title(page)).toHaveText('Easy gank')
  await expect(opened(page)).toContainText('Holds somebody still for the jungler.')
  await expect(championNames(page)).toHaveText(['Leona'])
  await shoot(app, page, 'own-label')

  // Deleted after a question that says who loses it.
  await opened(page).getByRole('button', { name: say('labels.delete'), exact: true }).click()
  const question = page.getByRole('dialog', { name: say('labels.delete.title', { label: 'Easy gank' }) })
  await expect(question).toContainText(say('labels.delete.text_one', { count: 1 }))
  await question.getByRole('button', { name: say('labels.delete'), exact: true }).click()
  await expect(list(page).getByRole('option')).toHaveCount(23)
  await expect(search(page)).toBeFocused()
  await openChampion(page, 'Leona')
  await expect(chipNames(page, 'Leona').filter({ hasText: 'Easy gank' })).toHaveCount(0)
  await stop()
})

test('@spec SCOUT-038.S1 the open label stays open, and a failure is said instead of an empty page', async () => {
  const { app, page, stop } = await start()
  await openTeamPage(page, 'Champion labels')
  const first = await title(page).innerText()
  // Now another one has the most champions.
  const all = await page.evaluate(async () => {
    const { champions } = await window.api.getLabels()
    for (const { id } of champions) await window.api.setLabel(id, 'stealth', true)
    return champions.length
  })
  await adder(page, 'champion').fill(NEWCOMER.name)
  await adder(page, 'champion').press('Enter')
  await expect(found(page, 'labels').filter({ hasText: name('stealth') }).locator('small')).toHaveText(String(all))
  await expect(title(page)).toHaveText(first)

  const fail = (channel: string) =>
    app.evaluate(({ ipcMain }, channel) => {
      ipcMain.removeHandler(channel)
      ipcMain.handle(channel, () => Promise.reject(new Error('broken')))
    }, channel)
  await fail('saveOwnLabel')
  await search(page).fill('Gank setup')
  await create(page, 'Gank setup').click()
  await expect(main(page).getByRole('alert')).toHaveText(say('labels.failed'))
  await expect(title(page)).toHaveText(first)

  await fail('getLabels')
  await openTeamPage(page, 'Face-off')
  await openTeamPage(page, 'Champion labels')
  await expect(main(page).getByRole('alert')).toContainText(say('labels.failed.load'))
  await expect(main(page).getByRole('button', { name: say('data.tryAgain') })).toBeVisible()
  await shoot(app, page, 'failed')
  await stop()
})

const g = (champion: number) => ({ champion, games: 20, wins: 10 })
const OURS: SeedTeam = {
  kind: 'own',
  name: 'own',
  players: [
    { name: 'Zimtstern', role: 'JUNGLE', games: [g(LUX)] },
    { name: 'Halm', role: 'MIDDLE', games: [g(SYNDRA)] },
    { name: 'Arve', role: 'BOTTOM', games: [g(JINX)] },
  ],
}
const THEIRS: SeedTeam = {
  kind: 'enemy',
  name: 'Alpenfalken',
  players: [
    { name: 'Granitkopf', role: 'TOP', games: [g(DARIUS)] },
    { name: 'Lawine', role: 'JUNGLE', games: [g(WUKONG)] },
    { name: 'Quarz', role: 'MIDDLE', games: [g(AHRI)] },
  ],
}

test('@spec SCOUT-039.S4 the comparison follows a changed label', async () => {
  const { page, stop } = await withSeed(async (folder, riot) => {
    await seedTeams(folder, riot, [THEIRS, OURS])
    await seedKits(folder)
  })
  const protect = () =>
    page.getByRole('region', { name: say('brings.title') }).getByRole('row').filter({ has: page.getByRole('rowheader', { name: say('brings.protect'), exact: true }) })
  const ours = () => protect().getByRole('button', { name: /Zimtstern \(Jungle\)/ })
  await openAnalysis(page, 'lanes', 'Alpenfalken')
  await expect(protect()).toBeVisible()
  await expect(ours()).toHaveCount(0)

  await openTeamPage(page, 'Champion labels')
  await openChampion(page, 'Lux')
  await adder(page, 'label').fill(name('protect'))
  await adder(page, 'label').press('Enter')
  await openTeamPage(page, 'Face-off')
  await expect(ours()).toHaveCount(1)

  // Alone, the plan is about what nobody of us brings.
  const without = page.locator('.an-plan').nth(1)
  await page.getByRole('button', { name: say('ana.remove.label', { name: 'Alpenfalken' }) }).click()
  await expect(without).toBeVisible()
  await expect(without).not.toContainText(say('alone.nobody.protect'))
  await openTeamPage(page, 'Champion labels')
  await page.getByRole('button', { name: say('labels.reset') }).click()
  await page.getByRole('dialog').getByRole('button', { name: say('labels.reset') }).click()
  await openTeamPage(page, 'Face-off')
  await expect(without).toContainText(say('alone.nobody.protect'))
  await stop()
})

test('@spec SCOUT-038.S2 SCOUT-038.S3 fits with every champion in one label and with 60 labels, in English and German', async () => {
  test.setTimeout(90_000)
  const { app, page, stop } = await withSeed(async (folder, riot) => {
    const opening = openStore(dataFile(folder), 'drizzle')
    if (!opening.ok) throw new Error(opening.problem)
    const { store } = opening
    let all = ''
    // With the 23 of the app more than 60 labels, the first with a name of the longest kind and every champion.
    for (let i = 1; i <= 38; i++) {
      const id = await store.saveOwnLabel({ id: null, name: i === 1 ? 'Alle Champions im Spiel dabei!' : `Own label number ${i}`, meaning: 'What this one means is said in one sentence.' }, Date.now())
      if (i === 1) all = id
    }
    const { KITS } = await import('../../src/core/kits')
    for (const { championId } of KITS) await store.setLabels(championId, [[all, 'yes']], Date.now())
    await store.setLabels(89, [['front', 'no'], ['stealth', 'yes']], Date.now())
    for (let i = 2; i <= 12; i++) await store.setLabels(89, [[(await store.ownLabels()).find(({ name }) => name === `Own label number ${i}`)!.id, 'yes']], Date.now())
    store.close()
    riot.offline = true
  })
  await openTeamPage(page, 'Champion labels')
  const folder = process.env.LTP_SHOTS
  for (const language of ['en', 'de'] as const) {
    const texts = TEXTS[language]
    if (language === 'de') {
      await showGerman(app, page)
      await page.locator('[role=group] button', { hasText: /^Team$/ }).first().click()
      await page.locator('nav button', { hasText: texts['nav.labels']! }).click()
      await expect(page.locator('nav h2').filter({ hasText: texts['nav.library']! })).toBeVisible()
    }
    const field = page.getByRole('combobox', { name: texts['labels.search']! })
    for (const state of ['all', 'champion'] as const) {
      await field.fill(state === 'all' ? 'Alle Champions' : 'Leona')
      await field.press('Enter')
      await field.fill('')
      await expect(title(page)).toHaveText(state === 'all' ? 'Alle Champions im Spiel dabei!' : 'Leona')
      if (state === 'all') expect(await champions(page).count()).toBeGreaterThanOrEqual(173)
      for (const width of [960, 1181, 1366]) {
        await resize(app, width, 768)
        await expect.poll(() => page.evaluate(() => innerWidth)).toBe(width)
        // The long name in the head is cut with a sign, and is whole in the list.
        expect((await cutOff(page)).filter((each) => each !== 'cut: Alle Champions im Spiel dabei!'), `${language} ${state} ${width}`).toEqual([])
        // The page itself stands still: the list and what is open scroll by themselves.
        expect(await main(page).evaluate((element) => element.scrollHeight - element.clientHeight), `${state} ${width}`).toBeLessThanOrEqual(1)
        expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), `window ${state} ${width}`).toBeLessThanOrEqual(0)
        if (folder) await page.screenshot({ path: `${folder}/labels-full-${language}-${state}-${width}.png` })
      }
    }
  }
  await stop()
})

test('@spec SCOUT-049.S1 SCOUT-049.S2 a question mark beside the name says what the labels are for', async () => {
  const { app, page, stop } = await start()
  await openTeamPage(page, 'Champion labels')
  const help = page.getByRole('button', { name: say('labels.help') })
  const text = page.getByRole('tooltip').filter({ hasText: 'Community Dragon' })
  await expect(text).toBeHidden()
  // With the mouse: until it leaves, or until Esc, wherever the keyboard is.
  await help.hover()
  await expect(text).toBeVisible()
  for (const width of [1366, 960]) {
    await resize(app, width, 768)
    await page.mouse.move(600, 500)
    await help.hover()
    await expect(text).toBeInViewport({ ratio: 1 })
    if (process.env.LTP_SHOTS) await page.screenshot({ path: `${process.env.LTP_SHOTS}/labels-help-${width}.png` })
  }
  for (const part of [say('nav.facts'), say('nav.matches'), say('nav.synergies'), 'AI prompt', 'at once', 'after a new patch']) await expect(text).toContainText(part)
  await page.keyboard.press('Escape')
  await expect(text).toBeHidden()
  await page.getByRole('heading', { level: 1 }).hover()
  await help.hover()
  await expect(text).toBeVisible()
  await page.mouse.move(600, 500)
  await expect(text).toBeHidden()
  // Pressed, and closed with a click elsewhere.
  await help.click()
  await expect(text).toBeVisible()
  await page.getByRole('heading', { level: 1 }).click()
  await expect(text).toBeHidden()
  // With the keyboard.
  await page.mouse.move(600, 500)
  await help.focus()
  await expect(text).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(text).toBeHidden()
  await page.keyboard.press('Enter')
  await expect(text).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(text).toBeHidden()
  await stop()
})
