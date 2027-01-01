// Activation codes: made and blocked by the owner of the database, entered by a friend. The database is a stand-in on
// this PC. spec: TEAM-001, TEAM-003, TEAM-012
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { createNeon, OWNER_LOGIN, OWNER_PASSWORD, type Neon } from '../sharedNeon'
import { SharedError, USED_UP } from '../../src/data/shared/sql'
import { addAccount, allFiles, connect, enterKey, GOOD_KEY, launch, newFolder, startFakeRiot, updated, type Running } from './helpers'
import { resize, say, seedTeams, shoot, showGerman, TEXTS, type SeedTeam } from './teamSeed'

const OURS: SeedTeam = { kind: 'own', name: '', players: [{ name: 'Steinbock', role: 'TOP', games: [] }, { name: 'Murmel', role: 'JUNGLE', games: [] }] }

let riot: Awaited<ReturnType<typeof startFakeRiot>>
let neon: Neon
let server: Awaited<ReturnType<Neon['listen']>>
let running: Running[]
test.beforeAll(async () => {
  neon = await createNeon()
  server = await neon.listen()
})
test.afterAll(async () => {
  await server.stop()
  await neon.close()
})
test.beforeEach(async () => {
  await neon.reset()
  riot = await startFakeRiot()
  running = []
})
test.afterEach(async () => {
  for (const { stop } of running) await stop()
  riot.close()
})

async function start(folder = newFolder()) {
  const started = await launch(folder, riot.url, { LTP_SHARED_URL: server.url })
  running.push(started)
  return { ...started, folder }
}
const settings = (page: Page) => page.getByRole('button', { name: 'Settings' }).click()
const box = (page: Page) => page.getByRole('region', { name: say('sharing.title') })
const press = (page: Page, key: string, values = {}) => box(page).getByRole('button', { name: say(key, values), exact: true }).click()
const secret = (page: Page, key: string) => page.getByLabel(say(key), { exact: true })

async function enterCode(page: Page, code: string) {
  await secret(page, 'sharing.code').fill(code)
  await page.locator('form').filter({ has: secret(page, 'sharing.code') }).getByRole('button', { name: say('setup.key.submit') }).click()
}
async function openOwner(page: Page, login = OWNER_LOGIN) {
  await secret(page, 'sharing.owner.login').fill(login)
  await press(page, 'sharing.owner.submit')
}
const shownCode = (page: Page) => box(page).locator('.newCode code').innerText()

/** The app of the owner, with the own team, and the database set up. */
async function owner() {
  const folder = newFolder()
  await seedTeams(folder, riot, [OURS])
  const started = await start(folder)
  await connect(started.page)
  await settings(started.page)
  await press(started.page, 'sharing.owner.open')
  await openOwner(started.page)
  await press(started.page, 'sharing.owner.setUp')
  await expect(box(started.page).getByText(say('sharing.owner.nobody'))).toBeVisible()
  return started
}
/** `guest`: for somebody who is in no team. */
async function makeCode(page: Page, name: string, guest = false) {
  await box(page).getByRole('combobox', { name: say('sharing.owner.for') }).selectOption({ label: guest ? say('sharing.owner.other') : name })
  if (guest) await page.getByLabel(say('sharing.owner.name'), { exact: true }).fill(name)
  await press(page, 'sharing.owner.make')
  await expect(box(page).getByText(say('sharing.made.title', { name }))).toBeVisible()
  const code = await shownCode(page)
  await press(page, 'sharing.made.done')
  return code
}

async function look(app: ElectronApplication, page: Page, name: string) {
  await box(page).scrollIntoViewIfNeeded()
  const folder = process.env.LTP_SHOTS
  if (!folder) return
  for (const [width, height] of [[960, 600], [1366, 768]] as const) {
    await resize(app, width, height)
    await page.waitForTimeout(200)
    await box(page).screenshot({ path: `${folder}/${name}-${width}.png` })
  }
}

test('@spec TEAM-012.S1 TEAM-012.S2 TEAM-012.S3 TEAM-012.S4 the owner sets the database up, makes codes and sees who has one', async () => {
  const folder = newFolder()
  await seedTeams(folder, riot, [OURS])
  const { app, page } = await start(folder)
  await connect(page)
  await settings(page)
  await look(app, page, 'sharing-none')
  await press(page, 'sharing.owner.open')
  await expect(secret(page, 'sharing.owner.login')).toBeFocused()
  await expect(box(page).getByText(say('sharing.owner.hint'))).toBeVisible()
  // spec: TEAM-012.S7
  await openOwner(page, 'https://example.com')
  await expect(box(page).getByRole('alert').filter({ hasText: say('sharing.owner.problem.notALogin') })).toBeVisible()
  await openOwner(page, OWNER_LOGIN.replace(OWNER_PASSWORD, 'wrong-word'))
  await expect(box(page).getByText(say('sharing.owner.problem.refused'))).toBeVisible()
  await openOwner(page)
  await expect(box(page).getByText(say('sharing.owner.none'))).toBeVisible()
  await press(page, 'sharing.owner.setUp')
  await expect(box(page).getByText(say('sharing.owner.yours'))).toBeVisible()
  await expect(box(page).getByRole('combobox', { name: say('sharing.owner.for') }).getByRole('option')).toHaveText(['Steinbock', 'Murmel', say('sharing.owner.other')])

  await press(page, 'sharing.owner.make')
  await expect(box(page).getByText(say('sharing.made.once', { name: 'Steinbock' }))).toBeVisible()
  const code = await shownCode(page)
  expect(code).toMatch(/^LTP1/)
  await press(page, 'sharing.made.copy')
  await expect(box(page).getByText(say('sharing.made.copied'))).toBeVisible()
  await look(app, page, 'sharing-made')
  await press(page, 'sharing.made.done')
  await expect(page.getByText(code)).toHaveCount(0)

  // Another person is a free name, and has one code at a time.
  const name = box(page).getByRole('textbox', { name: say('sharing.owner.name'), exact: true })
  await box(page).getByRole('combobox', { name: say('sharing.owner.for') }).selectOption({ label: say('sharing.owner.other') })
  await expect(box(page).getByRole('button', { name: say('sharing.owner.make') })).toBeDisabled()
  await name.fill('Gams')
  await name.press('Enter')
  await expect(box(page).getByText(say('sharing.made.title', { name: 'Gams' }))).toBeVisible()
  await expect(box(page).getByRole('rowheader')).toHaveText(['Gams', 'Steinbock'])
  await box(page).getByRole('combobox', { name: say('sharing.owner.for') }).selectOption({ label: say('sharing.owner.other') })
  await name.fill('gams')
  await press(page, 'sharing.owner.make')
  await expect(box(page).getByText(say('sharing.owner.problem.taken'))).toBeVisible()
  await look(app, page, 'sharing-owner')
})

test('@spec TEAM-001.S1 TEAM-001.S7 TEAM-003.S1 TEAM-003.S5 a friend enters a code at the first start, needs no key and has their accounts', async () => {
  const boss = await owner()
  const code = await makeCode(boss.page, 'Murmel')
  const { app, page, folder } = await start()
  await expect(page.getByRole('heading', { name: say('setup.title') })).toBeVisible()
  await shoot(app, page, 'setup')
  await page.getByRole('button', { name: say('sharing.code.have') }).click()
  await expect(secret(page, 'sharing.code')).toBeFocused()
  await enterCode(page, code.slice(0, -5))
  await expect(page.getByText(`${say('sharing.refused.incomplete')} ${say('sharing.nothing')}`)).toBeVisible()
  await shoot(app, page, 'setup-code')
  await enterCode(page, code)
  await expect(page.getByRole('navigation').getByText('Murmel').first()).toBeVisible()

  await settings(page)
  await expect(box(page)).toContainText(`${say('sharing.as')}`)
  await expect(box(page).locator('b')).toHaveText('Murmel')
  await expect(box(page)).toContainText(say('settings.key.ends', { end: code.slice(-4) }))
  await expect(box(page).getByText(say('sharing.all'))).toBeVisible()
  await expect(box(page).getByText(say('sharing.never'))).toBeVisible()
  await expect(page.getByText(say('settings.key.none'), { exact: true })).toBeVisible()
  await expect(page.getByRole('row', { name: new RegExp(`^${say('source.shared')}`) })).toContainText(say('source.working'))
  await look(app, page, 'sharing-connected')

  // After a restart nothing is asked for again.
  await app.close()
  const again = await start(folder)
  await expect(again.page.getByRole('navigation').getByText('Murmel').first()).toBeVisible()
  // A key can be entered all the same.
  await settings(again.page)
  await again.page.getByRole('button', { name: say('settings.key.enter') }).click()
  await enterKey(again.page, GOOD_KEY)
  await expect(again.page.getByText(say('settings.key.saved'))).toBeVisible()

  // spec: TEAM-012.S4 — the owner sees them in the list after opening it again.
  await press(boss.page, 'sharing.owner.close')
  await press(boss.page, 'sharing.owner.open')
  await openOwner(boss.page)
  await expect(boss.page.getByRole('row', { name: /^Murmel/ })).not.toContainText(say('sharing.owner.never'))

  // spec: TEAM-001.S4, TEAM-012.S6 — neither is on the disk of these apps.
  const secrets = [OWNER_PASSWORD, code, code.slice(20, 70)]
  for (const file of [...allFiles(folder), ...allFiles(boss.folder)]) {
    let text = ''
    try {
      text = readFileSync(file, 'latin1')
    } catch {
      // Held by the running app: a lock of Chromium.
      continue
    }
    for (const each of secrets) expect(text.includes(each), file).toBe(false)
  }
})

test('@spec TEAM-001.S5 TEAM-012.S5 TEAM-003.S4 a blocked code is named in the status bar and the box, and a new one lets in again', async () => {
  const boss = await owner()
  const code = await makeCode(boss.page, 'Murmel')
  const { app, page } = await start()
  await connect(page)
  await settings(page)
  await enterCode(page, code)
  await expect(box(page).getByText(say('sharing.connected', { name: 'Murmel' }))).toBeVisible()

  await boss.page.getByRole('button', { name: say('sharing.owner.block.for', { name: 'Murmel' }) }).click()
  const dialog = boss.page.getByRole('dialog', { name: say('sharing.owner.block.for', { name: 'Murmel' }) })
  await expect(dialog).toContainText(say('sharing.owner.block.text', { name: 'Murmel' }))
  await dialog.getByRole('button', { name: say('sharing.owner.block'), exact: true }).click()
  await expect(boss.page.getByRole('row', { name: /^Murmel/ })).toContainText('blocked since')
  await look(boss.app, boss.page, 'sharing-blocked-owner')

  await page.getByRole('contentinfo').getByRole('button', { name: 'Update' }).click()
  await expect(page.getByRole('contentinfo')).toContainText(say('status.sources.failing', { names: say('source.shared') }))
  await expect(box(page).getByRole('alert').first()).toContainText(say('sharing.problem.blocked'))
  await look(app, page, 'sharing-blocked')

  await boss.page.getByRole('button', { name: say('sharing.owner.new.for', { name: 'Murmel' }) }).click()
  await expect(box(boss.page).locator('.newCode')).toBeVisible()
  await press(page, 'settings.key.replace')
  await enterCode(page, await shownCode(boss.page))
  await expect(box(page).getByText(say('sharing.connected', { name: 'Murmel' }))).toBeVisible()
  await expect(page.getByRole('contentinfo')).not.toContainText(say('source.shared'))

  await press(page, 'ownAi.remove')
  await expect(box(page).getByText(say('sharing.removed'))).toBeVisible()
  await expect(secret(page, 'sharing.code')).toBeVisible()
  await expect(page.getByRole('row', { name: new RegExp(`^${say('source.shared')}`) })).toHaveCount(0)
  await page.getByRole('navigation').getByRole('button', { name: say('nav.overview'), exact: true }).click()
  await expect(page.getByRole('navigation').getByText('Murmel').first()).toBeVisible()
})

test('@spec TEAM-004.S3 TEAM-009 TEAM-011.S2 TEAM-014.S1 TEAM-014.S2 TEAM-014.S3 one app loads from Riot, and a friend without a key has the same games', async () => {
  const boss = await owner()
  const [mine, theirs] = [await makeCode(boss.page, 'Steinbock'), await makeCode(boss.page, 'Murmel')]
  const player = riot.player('Rowan')
  for (let i = 50; i > 0; i--) riot.play([player], { startedAt: Date.now() - i * 3_600_000, minutes: 14 })
  await addAccount(boss.page, 'Rowan#EUW')
  const status = (page: Page) => page.getByRole('contentinfo')
  await expect(status(boss.page)).toContainText('50 matches stored', { timeout: 30_000 })
  await updated(boss.page)

  // What is given comes in steps, and the box says how far it is.
  let goOn = () => {}
  neon.asking = (_login, text) => (/insert into ltp\.match_part/i.test(text) ? new Promise<void>((resolve) => (goOn = resolve)) : undefined)
  await settings(boss.page)
  // The login of the owner is not kept when the page is left.
  await press(boss.page, 'sharing.owner.open')
  await openOwner(boss.page)
  await expect(box(boss.page).getByRole('row', { name: /^Steinbock/ })).toContainText(say('sharing.owner.never'))
  await enterCode(boss.page, mine)
  // The accounts here are not those of the code. spec: TEAM-003.S6
  await press(boss.page, 'sharing.you.yes')
  await expect(box(boss.page)).toContainText(say('sharing.giving', { n: '0', all: '50' }))
  await expect(status(boss.page).locator('.fetching')).toContainText(say('status.fetching.shared'))
  await shoot(boss.app, boss.page, 'sharing-giving')
  neon.asking = undefined
  goOn()
  await expect(box(boss.page)).toContainText('last exchange:')
  await expect(box(boss.page)).toContainText('of the free storage is used.')
  await expect(box(boss.page)).not.toContainText(say('sharing.storage.room'))
  // The list was read before this exchange. spec: TEAM-012.S4
  await expect(box(boss.page).getByRole('row', { name: /^Steinbock/ })).not.toContainText(say('sharing.owner.never'))
  await expect(box(boss.page).getByRole('row', { name: /^Murmel/ })).toContainText(say('sharing.owner.never'))
  await expect(status(boss.page)).not.toContainText(say('status.fetching.shared'))

  const { app, page } = await start()
  await page.getByRole('button', { name: say('sharing.code.have') }).click()
  await enterCode(page, theirs)
  await addAccount(page, 'rowan#euw')
  await expect(page.getByRole('navigation').getByText('Rowan').first()).toBeVisible()
  await expect(status(page)).toContainText('50 matches stored', { timeout: 30_000 })
  // A friend needs no key, so nothing is said about one.
  await expect(status(page).locator('.keyHint')).toHaveCount(0)
  await shoot(app, page, 'sharing-friend')

  // A key that has ended.
  riot.keys.delete(GOOD_KEY)
  await status(boss.page).getByRole('button', { name: 'Update' }).click()
  const hint = status(boss.page).locator('.keyHint')
  await expect(hint).toHaveText(say('key.hint.shared'))
  neon.offline = true
  await status(boss.page).getByRole('button', { name: 'Update' }).click()
  await expect(hint).toHaveText(say('key.hint'))
  await expect(box(boss.page).getByRole('alert').first()).toContainText(say('sharing.problem.offline'))
  neon.offline = false
})

test('@spec TEAM-005.S5 TEAM-006.S2 TEAM-006.S4 before a big load for a friend without a key the app asks, and it can be stopped', async () => {
  const boss = await owner()
  // Of somebody in our team the newest games would come without a question. spec: TEAM-006.S7
  const [mine, theirs] = [await makeCode(boss.page, 'Steinbock'), await makeCode(boss.page, 'Wren', true)]
  await enterCode(boss.page, mine)
  const status = (page: Page) => page.getByRole('contentinfo')
  const update = async (page: Page) => {
    await status(page).getByRole('button', { name: 'Update' }).click()
    await expect(status(page)).not.toContainText(say('status.fetching.shared'))
  }
  for (const name of ['Rowan', 'Ash']) {
    const player = riot.player(name)
    for (let i = 12; i > 0; i--) riot.play([player], { startedAt: Date.now() - i * 3_600_000, minutes: 20 })
  }
  const { app, page } = await start()
  await page.getByRole('button', { name: say('sharing.code.have') }).click()
  await enterCode(page, theirs)
  for (const name of ['Rowan', 'Ash']) await addAccount(page, `${name}#EUW`)
  const waits = say('sync.waits', { at: '' }).trim()
  await expect(status(page)).toContainText(waits, { timeout: 20_000 })
  await expect(page.getByRole('main')).toContainText('They come by themselves from the shared database.')
  await shoot(app, page, 'others-waits')

  await boss.page.getByRole('navigation').getByRole('button', { name: say('nav.overview') }).click()
  await update(boss.page)
  const question = boss.page.locator('.forOthers')
  await expect(question).toContainText(say('others.question_other', { n: '2' }))
  expect(riot.matchRequests()).toEqual([])
  await shoot(boss.app, boss.page, 'others-question')
  const press = (key: string, values = {}) => question.getByRole('button', { name: say(key, values), exact: true }).click()
  await press('others.choose')
  await question.getByRole('checkbox', { name: /Ash#EUW/ }).uncheck()
  await shoot(boss.app, boss.page, 'others-choose')

  riot.slow = 300
  await press('others.load.some', { n: '1' })
  await expect(question).toBeEmpty()
  await expect(status(boss.page).getByRole('button', { name: say('others.waiting', { n: '1' }) })).toBeVisible()
  const sign = status(boss.page).locator('.fetching')
  await expect(sign).toContainText(say('status.fetching.others'), { timeout: 20_000 })
  await shoot(boss.app, boss.page, 'others-loading')
  await sign.getByRole('button', { name: say('others.stop.what') }).click()
  const back = status(boss.page).getByRole('button', { name: say('others.waiting', { n: '2' }) })
  await expect(back).toBeVisible()
  await expect(sign).not.toContainText(say('status.fetching.others'))
  riot.slow = 0

  await back.click()
  await expect(question).toContainText(say('others.question_other', { n: '2' }))
  await press('others.later')
  await expect(question).toBeEmpty()
  await back.click()
  await press('others.load')
  await expect.poll(() => new Set(riot.courseRequests()).size, { timeout: 30_000 }).toBe(24)
  await expect(sign).not.toContainText(say('status.fetching.others'), { timeout: 20_000 })
  // Nothing of it is on a page of this app.
  await expect(boss.page.getByRole('navigation')).not.toContainText('Rowan')
  await expect(question).toBeEmpty()
  await update(page)
  await expect(status(page)).toContainText('24 matches stored', { timeout: 20_000 })
  await expect(status(page)).not.toContainText(waits)
})

test('@spec NFR-INTL-001.S1 TEAM-006.S2 the question in German', async () => {
  const boss = await owner()
  // Of somebody in our team the newest games would come without a question. spec: TEAM-006.S7
  const [mine, theirs] = [await makeCode(boss.page, 'Steinbock'), await makeCode(boss.page, 'Wren', true)]
  await enterCode(boss.page, mine)
  await expect(box(boss.page)).toContainText('last exchange:')
  for (const name of ['Rowan', 'Ash']) riot.play([riot.player(name)], { startedAt: Date.now() - 3_600_000, minutes: 20 })
  const { app, page } = await start()
  await page.getByRole('button', { name: say('sharing.code.have') }).click()
  await enterCode(page, theirs)
  for (const name of ['Rowan', 'Ash']) await addAccount(page, `${name}#EUW`)
  await expect(page.getByRole('contentinfo')).toContainText(say('sync.waits', { at: '' }).trim(), { timeout: 20_000 })
  await boss.page.getByRole('contentinfo').getByRole('button', { name: 'Update' }).click()
  await expect(boss.page.locator('.forOthers')).not.toBeEmpty()
  await boss.page.getByRole('navigation').getByRole('button', { name: say('nav.overview') }).click()
  for (const each of [boss.page, page]) await showGerman(each)
  const question = boss.page.locator('.forOthers')
  await question.getByRole('button', { name: TEXTS.de['others.choose']! }).click()
  await expect(question.getByRole('checkbox')).toHaveCount(2)
  await shoot(boss.app, boss.page, 'others-de-choose')
  await question.getByRole('button', { name: TEXTS.de['others.later']! }).click()
  await expect(boss.page.getByRole('contentinfo')).toContainText('Für die anderen laden (2)')
  await expect(page.getByRole('contentinfo')).toContainText('wartet auf jemanden mit Riot-Schlüssel')
  await shoot(boss.app, boss.page, 'others-de-later')
  await shoot(app, page, 'others-de-waits')
})

test('@spec TEAM-009.S1 TEAM-009.S2 what the free plan allows is used up', async () => {
  const boss = await owner()
  const code = await makeCode(boss.page, 'Steinbock')
  await enterCode(boss.page, code)
  await expect(box(boss.page)).toContainText('last exchange:')
  const again = () => boss.page.getByRole('contentinfo').getByRole('button', { name: 'Update' }).click()
  neon.size = 0.83 * 1024 ** 3
  await again()
  await expect(box(boss.page)).toContainText('83')
  await expect(box(boss.page)).toContainText(say('sharing.storage.room'))
  await look(boss.app, boss.page, 'sharing-nearly-full')
  neon.asking = () => {
    throw new SharedError(USED_UP)
  }
  await again()
  await expect(box(boss.page).getByRole('alert').first()).toContainText(say('sharing.problem.usedUp'))
  await look(boss.app, boss.page, 'sharing-used-up')
})

test('@spec TEAM-012.S6 leaving the page closes the part for the owner', async () => {
  const { page } = await owner()
  await page.getByRole('navigation').getByRole('button', { name: say('nav.about') }).click()
  await settings(page)
  await expect(box(page).getByRole('button', { name: say('sharing.owner.open') })).toBeVisible()
  expect(await page.evaluate(() => window.api.setUpTables())).toEqual({ ok: false, reason: 'closed' })
})

test('@spec NFR-INTL-001.S1 the box in German', async () => {
  const boss = await owner()
  const mine = await makeCode(boss.page, 'Steinbock')
  await makeCode(boss.page, 'Murmel')
  await enterCode(boss.page, mine)
  await expect(box(boss.page)).toContainText('last exchange:')
  await showGerman(boss.page)
  // A page that is loaded anew has left the part for the owner as well.
  await expect.poll(() => boss.page.evaluate(() => window.api.setUpTables())).toEqual({ ok: false, reason: 'closed' })
  const german = (key: string) => TEXTS.de[key]!
  await boss.page.getByRole('button', { name: 'Einstellungen' }).click()
  const part = boss.page.getByRole('region', { name: german('sharing.title') })
  await part.getByRole('button', { name: german('sharing.owner.open') }).click()
  await boss.page.getByLabel(german('sharing.owner.login'), { exact: true }).fill(OWNER_LOGIN)
  await part.getByRole('button', { name: german('sharing.owner.submit'), exact: true }).click()
  await expect(part.getByRole('row', { name: /^Murmel/ })).toContainText(german('sharing.owner.active'))
  await expect(part.getByRole('row', { name: /^Steinbock/ })).not.toContainText(german('sharing.owner.never'))
  const folder = process.env.LTP_SHOTS
  if (!folder) return
  for (const [width, height] of [[960, 600], [1366, 768]] as const) {
    await resize(boss.app, width, height)
    await part.screenshot({ path: `${folder}/sharing-de-${width}.png` })
  }
})
