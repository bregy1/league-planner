// The choice between English and German. spec: SET-025
import { expect, test, type Page } from '@playwright/test'
import { existsSync, mkdirSync, readFileSync, rmdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { openStore } from '../../src/data/store'
import { addAccount, connect, dataFile, launch, newFolder, startFakeRiot, updated } from './helpers'
import { cardOf, champions, cutOff, dayIn, draftField, enterDraft, openSolo, openTeamPage, playersOf, resize, say, seedTeams, shoot, teamRow, TEXTS, withSeed, type SeedTeam } from './teamSeed'

const { en, de } = TEXTS
const [AATROX, DARIUS, AHRI, ZED] = [266, 122, 103, 238]
const OWN: SeedTeam = { kind: 'own', name: '', players: [{ name: 'Steinbock', role: 'TOP', games: [{ champion: AATROX, games: 12, wins: 7 }] }] }
const THEIRS: SeedTeam = { kind: 'enemy', name: 'Alpenfalken', players: [{ name: 'Granitkopf', role: 'TOP', games: [{ champion: DARIUS, games: 20, wins: 13 }] }] }

const settings = (page: Page) => page.locator('footer [data-page=settings]').click()
const choice = (page: Page, language: 'English' | 'Deutsch') => page.getByRole('button', { name: language, exact: true })
const shown = (page: Page) => page.evaluate(() => document.documentElement.lang)
const noteOf = (folder: string) => join(folder, 'language.json')
const german = (folder: string) => writeFileSync(noteOf(folder), JSON.stringify({ language: 'de' }))
const nav = (page: Page, key: string) => page.getByRole('navigation', { name: de['nav.label'] }).getByRole('button', { name: de[key]!, exact: true })
const area = (page: Page, key: 'nav.solo' | 'nav.team') => page.getByRole('group', { name: de['nav.area'] }).getByRole('button', { name: de[key]!, exact: true })

/** The first text the page ever draws when it is loaded anew. */
async function firstPicture(page: Page) {
  await page.addInitScript(() => {
    new MutationObserver((_changes, observer) => {
      const text = document.getElementById('root')?.innerText
      if (!text) return
      Object.assign(window, { first: text, firstLanguage: document.documentElement.lang })
      observer.disconnect()
    }).observe(document, { childList: true, subtree: true })
  })
  await page.reload()
  await page.waitForFunction(() => 'first' in window)
  return page.evaluate(() => {
    const { first, firstLanguage } = window as unknown as { first: string; firstLanguage: string }
    return { first, firstLanguage }
  })
}

test('@spec SET-025.S1 never told a language, the app is English, also where Windows is German', async () => {
  const folder = newFolder()
  const { page, stop } = await launch(folder, undefined, {}, ['--lang=de'])
  expect(await page.evaluate(() => navigator.language)).toMatch(/^de/)
  await expect(page.getByRole('heading', { level: 1, name: en['setup.title'], exact: true })).toBeVisible()
  expect(await shown(page)).toBe('en')
  expect(existsSync(noteOf(folder))).toBe(false)
  await stop()
})

test('@spec SET-025.S7 with a note that cannot be read the app starts in English and says nothing', async () => {
  const folder = newFolder()
  writeFileSync(noteOf(folder), '{"language":')
  const { page, stop } = await launch(folder)
  await expect(page.getByRole('heading', { level: 1, name: en['setup.title'], exact: true })).toBeVisible()
  await expect(page.getByRole('alert')).toHaveText(/^$/)
  await stop()
})

test('@spec SET-025.S2 SET-025.S6 "Deutsch", chosen with the keyboard, changes every text at once, and what was open stays', async () => {
  test.setTimeout(90_000)
  const { page, folder, stop } = await withSeed((folder, riot) => seedTeams(folder, riot, [OWN, THEIRS]))
  await page.evaluate(() => Object.assign(window, { notRestarted: true }))

  // A match with the beginning of its draft, set live and closed again, so that the sidebar has said so.
  await openTeamPage(page, 'Matches')
  await page.getByRole('button', { name: say('matches.open.label', { text: say('live.set'), name: 'Alpenfalken' }), exact: true }).click()
  await enterDraft(page, ['Aatrox', 'Ahri'])
  await page.locator('.side .liveX').click()
  const said = page.locator('.side .live .said')
  await expect(said).toContainText('Alpenfalken')
  await expect(said).toContainText(en['live.gone']!.split('{{name}}')[1]!)

  await settings(page)
  const heading = page.getByRole('heading', { level: 2, name: en['settings.language.title'], exact: true })
  await expect(page.getByRole('main').getByRole('heading', { level: 2 }).first()).toHaveText(en['settings.language.title']!)
  await expect(choice(page, 'English')).toHaveAttribute('aria-pressed', 'true')
  await expect(choice(page, 'Deutsch')).toHaveAttribute('aria-pressed', 'false')
  await expect(choice(page, 'Deutsch')).toHaveAttribute('lang', 'de')
  // From the one to the other with Tab, and taken with the space bar.
  await choice(page, 'English').focus()
  await page.keyboard.press('Tab')
  await expect(choice(page, 'Deutsch')).toBeFocused()
  await page.keyboard.press('Space')

  await expect(choice(page, 'Deutsch')).toHaveAttribute('aria-pressed', 'true')
  await expect(choice(page, 'Deutsch')).toBeFocused()
  await expect(choice(page, 'English')).toHaveText('English')
  await expect(heading).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1, name: de['nav.settings'], exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: de['settings.language.title'], exact: true })).toBeVisible()
  await expect(page.getByRole('contentinfo')).toContainText(de['sync.start']!)
  await expect(said).toContainText(de['live.gone']!.split('{{name}}')[1]!)
  expect(await shown(page)).toBe('de')
  expect(JSON.parse(readFileSync(noteOf(folder), 'utf8'))).toEqual({ language: 'de' })

  // Back in the area, its page is as it was left: the same match with the same bans.
  await area(page, 'nav.team').click()
  const bans = page.getByRole('group', { name: de['match.bans.us'], exact: true })
  await expect(bans).toBeVisible()
  await expect(page.getByRole('button', { name: /Aatrox/ }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: /Ahri/ }).first()).toBeVisible()
  await expect(page.getByRole('textbox', { name: de['match.type'], exact: true })).toBeVisible()

  // And back again, with Enter.
  await settings(page)
  await choice(page, 'Deutsch').focus()
  await page.keyboard.press('Shift+Tab')
  await expect(choice(page, 'English')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: en['nav.settings'], exact: true })).toBeVisible()
  await page.getByRole('group', { name: 'Area' }).getByRole('button', { name: 'Team', exact: true }).click()
  await expect(draftField(page)).toBeVisible()
  expect(await page.evaluate(() => 'notRestarted' in window)).toBe(true)
  await stop()
})

test('@spec SET-025.S2 a page that waits behind the settings keeps its enemy and is German', async () => {
  test.setTimeout(90_000)
  const { riot, page, stop } = await withSeed((folder, riot) => seedTeams(folder, riot, [OWN, THEIRS]))
  riot.play([riot.player('Rowan')], { startedAt: Date.now() - 3_600_000 })
  await addAccount(page, 'Rowan#EUW')
  await updated(page)
  await openSolo(page, say('nav.counter'))
  const search = page.getByRole('combobox', { name: say('counter.enemy.search'), exact: true })
  await search.fill('Zed')
  await search.press('Enter')
  const picked = page.locator('.picked')
  await expect(page.getByRole('main').getByRole('button', { name: say('counter.enemy.another'), exact: true })).toBeVisible()
  await expect(picked).toContainText('Zed')
  await settings(page)
  await choice(page, 'Deutsch').click()
  await nav(page, 'nav.counter').click()
  await expect(page.getByRole('main').getByRole('button', { name: de['counter.enemy.another']!, exact: true })).toBeVisible()
  await expect(picked).toContainText('Zed')
  await expect(page.getByRole('main')).toContainText(de['counter.enemy']!)
  await expect(page.getByRole('main')).not.toContainText(say('counter.enemy'))
  await stop()
})

test('@spec SET-025.S3 German again after a restart, from the first picture on, also at the first start', async () => {
  const folder = newFolder()
  const riot = await startFakeRiot()
  const first = await launch(folder, riot.url)
  await connect(first.page)
  await settings(first.page)
  await choice(first.page, 'Deutsch').click()
  await expect(first.page.getByRole('heading', { level: 1, name: de['nav.settings'], exact: true })).toBeVisible()
  await first.stop()
  const again = await launch(folder, riot.url)
  const picture = await firstPicture(again.page)
  expect(picture.firstLanguage).toBe('de')
  expect(picture.first).toContain(de['nav.settings'])
  expect(picture.first).not.toContain(en['nav.settings'])
  await again.stop()
  riot.close()

  const fresh = newFolder()
  german(fresh)
  const setup = await launch(fresh)
  expect((await firstPicture(setup.page)).first).toContain(de['setup.title'])
  await expect(setup.page.getByRole('heading', { level: 1, name: de['setup.title'], exact: true })).toBeVisible()
  await setup.stop()
})

test('@spec SET-025.S3 SET-011 a missing storage folder is told in German', async () => {
  const folder = newFolder()
  german(folder)
  writeFileSync(join(folder, 'storage.json'), JSON.stringify({ folder: join(newFolder(), 'gone') }))
  const { page, stop } = await launch(folder)
  expect((await firstPicture(page)).first).toContain(de['data.title'])
  await expect(page.getByRole('main')).toContainText(de['data.missing']!)
  await expect(page.getByRole('button', { name: de['storage.choose'], exact: true })).toBeVisible()
  await stop()
})

test('@spec SET-025.S4 in German lists have "und" and days their German names; numbers stay as Windows is set', async () => {
  test.setTimeout(90_000)
  const riot = await startFakeRiot()
  const folder = newFolder()
  const first = await launch(folder, riot.url)
  await connect(first.page)
  for (const name of ['Birke', 'Buche', 'Erle']) {
    const player = riot.player(name)
    riot.play([player], { startedAt: Date.now() - 3_600_000 })
    await addAccount(first.page, `${name}#EUW`)
    await expect(first.page.getByRole('dialog')).toHaveCount(0)
  }
  await expect(first.page.getByRole('contentinfo')).toContainText('3 matches stored', { timeout: 20_000 })
  await first.stop()
  await seedTeams(folder, riot, [OWN, { ...THEIRS, inDays: 3 }])

  const { page, stop } = await launch(folder, riot.url)
  await settings(page)
  const success = page.locator('table tbody td.mono').first()
  await expect(success).toHaveText(/\d/)
  const inEnglish = await page.locator('table tbody td.mono').allTextContents()
  const matches = await page.getByRole('contentinfo').locator('span').nth(1).textContent()
  await choice(page, 'Deutsch').click()
  expect(await page.locator('table tbody td.mono').allTextContents()).toEqual(inEnglish)
  await expect(page.getByRole('contentinfo').locator('span').nth(1)).toContainText(matches!.split(' ')[0]!)

  await nav(page, 'nav.reality').click()
  await page.getByRole('checkbox', { name: /Erle/ }).click()
  await page.getByRole('button', { name: de['reality.start'], exact: true }).click()
  await expect(page.locator('.bar .hint')).toContainText('Birke und Buche')

  await area(page, 'nav.team').click()
  await nav(page, 'nav.matches').click()
  const day = new Intl.DateTimeFormat('de', { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(`${dayIn(3)}T12:00:00`)).replaceAll(',', '')
  await expect(page.getByRole('main')).toContainText(day)
  await stop()
  riot.close()
})

test('@spec SET-025.S5 names stay as they are, also a label of the player; the labels of the app are German', async () => {
  const { app, page, stop } = await withSeed(async (folder, riot) => {
    await seedTeams(folder, riot, [OWN, THEIRS])
    const opened = openStore(dataFile(folder), 'drizzle')
    if (!opened.ok) throw new Error(opened.problem)
    const id = await opened.store.saveOwnLabel({ id: null, name: 'Wave clear', meaning: 'Clears a wave at once.' }, Date.now())
    await opened.store.setLabels(ZED, [[id, 'yes']], Date.now())
    await opened.store.setLabels(AHRI, [[id, 'yes']], Date.now())
    opened.store.close()
  })
  await resize(app, 1366, 768)
  await settings(page)
  await choice(page, 'Deutsch').click()
  await area(page, 'nav.team').click()
  await nav(page, 'nav.teams').click()
  await expect(page.getByRole('main')).toContainText('Alpenfalken')
  await page.locator('.teams-list').getByRole('button').filter({ hasText: 'Alpenfalken' }).click()
  await expect(page.getByRole('main')).toContainText('Granitkopf')
  await nav(page, 'nav.labels').click()
  const labels = page.getByRole('listbox', { name: de['labels.search'] }).getByRole('group', { name: de['labels.group.labels'] }).getByRole('option')
  await expect(labels.filter({ hasText: 'Wave clear' })).toHaveCount(1)
  // A built-in label whose name differs between the languages.
  const built = Object.keys(de).find((key) => /^label\.\w+$/.test(key) && de[key] !== en[key])!
  await expect(labels.filter({ has: page.locator('span', { hasText: new RegExp(`^${de[built]}$`) }) })).toHaveCount(1)
  await expect(labels.filter({ has: page.locator('span', { hasText: new RegExp(`^${en[built]}$`) }) })).toHaveCount(0)
  const search = page.getByRole('combobox', { name: de['labels.search'] })
  await search.fill('Zed')
  await search.press('Enter')
  await expect(page.locator('.opened').getByRole('heading', { level: 2 })).toHaveText('Zed')
  await stop()
})

test('@spec SET-025.S2 SET-025.S4 a profile behind the page of a champion is German on the way back; numbers and dates stay', async () => {
  test.setTimeout(90_000)
  const master: SeedTeam = {
    kind: 'enemy',
    name: 'Alpenfalken',
    players: [
      {
        name: 'Granitkopf',
        role: 'TOP',
        rank: { tier: 'MASTER', rank: 'I', leaguePoints: 1234, wins: 40, losses: 30 },
        games: [
          { champion: DARIUS, games: 12, wins: 7 },
          { champion: AATROX, games: 5, wins: 2 },
          { champion: AHRI, games: 2, wins: 1 },
        ],
      },
    ],
  }
  const { app, page, stop } = await withSeed((folder, riot) => seedTeams(folder, riot, [OWN, master]))
  await openTeamPage(page, 'Teams')
  await teamRow(page, 'Alpenfalken').click()
  await cardOf(playersOf(page, 'Alpenfalken'), 'Granitkopf').getByRole('button', { name: 'Granitkopf', exact: true }).click()
  const main = page.getByRole('main')
  const points = main.getByText(/^1\D?234 LP$/).filter({ visible: true }).first()
  const order = () => champions(page).locator('tbody th').allInnerTexts()
  await expect(points).toBeVisible()
  const pointsInEnglish = await points.innerText()
  const inEnglish = await order()
  expect(inEnglish).toHaveLength(3)
  await champions(page).getByRole('button', { name: 'Darius' }).click()
  await expect(main.getByRole('heading', { level: 1, name: 'Darius' })).toBeVisible()

  await settings(page)
  const success = page.locator('table tbody td.mono')
  await expect(success.first()).toHaveText(/\d/)
  const dates = await success.allTextContents()
  await choice(page, 'Deutsch').click()
  expect(await success.allTextContents()).toEqual(dates)
  await area(page, 'nav.team').click()
  await expect(main).toContainText(de['champion.average_profile']!)
  await resize(app, 960, 600)
  expect(await cutOff(page)).toEqual([])
  await shoot(app, page, 'language-champion-de')
  await main.getByRole('button', { name: de['nav.back']!, exact: true }).click()
  const list = page.getByRole('region', { name: de['profile.champions']!, exact: true }).filter({ visible: true })
  await expect(list.getByRole('columnheader', { name: de['stat.games']! })).toBeVisible()
  expect(await list.locator('tbody th').allInnerTexts()).toEqual(inEnglish)
  await expect(points).toHaveText(pointsInEnglish)
  await shoot(app, page, 'language-profile-de')
  await stop()
})

test('@spec SET-025.S2 a choice that cannot be kept still changes the texts, and the box says so', async () => {
  const folder = newFolder()
  const riot = await startFakeRiot()
  // A folder where the note is written first, so that the writing fails.
  mkdirSync(`${noteOf(folder)}.new`)
  const first = await launch(folder, riot.url)
  const faults: Error[] = []
  first.page.on('pageerror', (fault) => faults.push(fault))
  await connect(first.page)
  await settings(first.page)
  await choice(first.page, 'Deutsch').click()
  await expect(first.page.getByRole('heading', { level: 1, name: de['nav.settings'], exact: true })).toBeVisible()
  const said = first.page.getByRole('alert').filter({ hasText: de['settings.language.notKept']! })
  await expect(said).toBeVisible()
  await choice(first.page, 'English').click()
  await expect(first.page.getByRole('alert').filter({ hasText: en['settings.language.notKept']! })).toBeVisible()
  rmdirSync(`${noteOf(folder)}.new`)
  await choice(first.page, 'Deutsch').click()
  await expect(said).toHaveCount(0)
  expect(faults).toEqual([])
  await first.stop()
  riot.close()
})

test('@spec SET-025.S7 without an answer about the language the window is English, not blank', async () => {
  const folder = newFolder()
  german(folder)
  const { app, page, stop } = await launch(folder)
  await expect(page.getByRole('heading', { level: 1, name: de['setup.title'], exact: true })).toBeVisible()
  await app.evaluate(({ ipcMain }) => {
    ipcMain.removeHandler('getLanguage')
    ipcMain.handle('getLanguage', () => Promise.reject(new Error('no answer')))
  })
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: en['setup.title'], exact: true })).toBeVisible()
  await stop()
})
