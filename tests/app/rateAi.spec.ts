// "Good" and "Not good" below the answers of an AI, and the part "Developer" of the settings. The AI and the database are
// stand-ins on this PC. spec: ASK-016, ASK-017, SET-035, TEAM-001.S8
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createNeon, OWNER_LOGIN } from '../sharedNeon'
import { KEY, startFakeAi } from './fakeAi'
import { connect, launch, newFolder, startFakeRiot } from './helpers'
import { cutOff, openAnalysis, openSolo, resize, say, seedTeams, showGerman, TEXTS, withSeed, type SeedTeam } from './teamSeed'

const [AATROX, DARIUS] = [266, 122]
const OURS: SeedTeam = { kind: 'own', name: '', players: [{ name: 'Steinbock', role: 'TOP', games: [{ champion: AATROX, games: 12, wins: 7 }] }] }
const THEIRS: SeedTeam = { kind: 'enemy', name: 'Alpenfalken', players: [{ name: 'Granitkopf', role: 'TOP', games: [{ champion: DARIUS, games: 20, wins: 13 }] }] }

let ai: Awaited<ReturnType<typeof startFakeAi>>
test.beforeEach(async () => {
  ai = await startFakeAi()
})
test.afterEach(() => ai.close())

const settings = (page: Page) => page.getByRole('button', { name: 'Settings' }).click()
const button = (page: Page, key: string, values = {}) => page.getByRole('main').getByRole('button', { name: say(key, values), exact: true }).filter({ visible: true })
const field = (page: Page, key: string) => page.getByRole('textbox', { name: say(key), exact: true }).filter({ visible: true })
const rated = (page: Page) => page.locator('.ask-rate').filter({ visible: true })
const developer = (page: Page) => page.locator('.dev')
const prompt = (page: Page) => developer(page).locator('textarea')
const sent = () => ai.prompts().map(({ body }) => (JSON.parse(body) as { messages: { content: string }[] }).messages[0]!.content)

async function withAi(page: Page) {
  await settings(page)
  const own = page.getByRole('region', { name: say('ownAi.title') })
  await own.getByLabel(say('ownAi.address')).fill(`${ai.url}/v1`)
  await own.getByLabel(say('ownAi.key')).fill(KEY)
  await own.getByRole('button', { name: say('setup.key.submit'), exact: true }).click()
  await own.getByRole('combobox', { name: say('ownAi.model') }).selectOption('big-model')
  await expect(own.getByRole('status')).toContainText('big-model is ready.')
}
async function openDeveloper(page: Page) {
  await settings(page)
  await developer(page).locator('summary').click()
  await expect(prompt(page)).toBeVisible()
}
async function look(app: ElectronApplication, page: Page, name: string, at: (page: Page) => ReturnType<Page['locator']>) {
  for (const [width, height] of [[960, 600], [1366, 768], [1920, 1080]] as const) {
    await resize(app, width, height)
    await at(page).first().scrollIntoViewIfNeeded()
    await page.waitForTimeout(150)
    const cut = (await cutOff(page)).filter((each) => !each.startsWith('cut: '))
    expect.soft(cut, `${name} at ${width}`).toEqual([])
    if (process.env.LTP_SHOTS) await page.screenshot({ path: `${process.env.LTP_SHOTS}/${name}-${width}.png` })
  }
}

test('@spec ASK-016.S1 ASK-016.S2 ASK-016.S3 ASK-016.S5 ASK-016.S6 ASK-016.S7 ASK-017.S5 SET-035.S1 SET-035.S2 SET-035.S3 SET-035.S4 SET-035.S7 an answer is rated, and its prompt changed', async () => {
  test.setTimeout(180_000)
  const { app, page, riot, folder, stop } = await withSeed((folder, riot) => seedTeams(folder, riot, [OURS, THEIRS]))
  await withAi(page)
  await openSolo(page, say('nav.ai'))
  await button(page, 'chat.about.nothing').click()
  await field(page, 'chat.question').fill('Is Zed strong?')
  await button(page, 'chat.send').click()
  await expect(page.locator('.ask-writing')).toBeVisible()
  await expect(rated(page)).toHaveCount(0)
  await ai.write('Yes, into squishy teams.')

  // The rating counts with the first click. The words come after it, with the keyboard already in the first field.
  await button(page, 'rate.bad').click()
  await expect(button(page, 'rate.bad')).toHaveAttribute('aria-pressed', 'true')
  await expect(field(page, 'rate.missing')).toBeFocused()
  await expect(rated(page)).toContainText(say('rate.here'))
  await look(app, page, 'rate-form', rated)
  await field(page, 'rate.missing').fill('How Granitkopf plays into it')
  await field(page, 'rate.wanted').fill('When he spikes')
  await button(page, 'rate.save').click()
  await expect(rated(page).locator('dd')).toHaveText(['How a player plays into it', 'When he spikes'])
  await look(app, page, 'rate-said', rated)
  await stop({ keepRiot: true })

  const again = await launch(folder, riot.url)
  const there = again.page
  await openSolo(there, say('nav.ai'))
  await there.locator('.chat-row').first().click()
  await expect(button(there, 'rate.bad')).toHaveAttribute('aria-pressed', 'true')
  await button(there, 'rate.change').click()
  await expect(field(there, 'rate.wanted')).toHaveValue('When he spikes')
  await button(there, 'rate.later').click()

  // "Developer" is the last part, folded, and has it with its prompt.
  await settings(there)
  await expect(there.locator('.panel').filter({ visible: true }).last()).toHaveClass(/dev/)
  await expect(prompt(there)).toHaveCount(0)
  await developer(there).locator('summary').click()
  await expect(developer(there).locator('tbody tr')).toHaveText([`${say('dev.kind.nothing')}${say('dev.version', { n: 1 })}01`])
  await expect(developer(there).locator('li')).toContainText(['How a player plays into it'])
  await expect(developer(there)).toContainText(say('dev.alone'))
  await look(again.app, there, 'developer', developer)
  const file = join(folder, 'feedback.json')
  await again.app.evaluate(({ dialog, clipboard }, filePath) => {
    dialog.showSaveDialog = (async () => ({ canceled: false, filePath })) as typeof dialog.showSaveDialog
    clipboard.writeText = async (text) => void ((globalThis as { copied?: string }).copied = text)
  }, file)
  await developer(there).getByRole('button', { name: say('dev.save'), exact: true }).click()
  await expect(developer(there).getByText(say('dev.saved'))).toBeVisible()
  expect(JSON.parse(readFileSync(file, 'utf8'))).toMatchObject({ ratings: [{ about: 'nothing', prompt: '1', rating: 'bad', missing: 'How a player plays into it', model: 'big-model' }] })
  expect(readFileSync(file, 'utf8')).not.toMatch(/squishy|Is Zed strong/)
  await button(there, 'dev.copy').click()
  await expect(developer(there).getByText(say('dev.copied'))).toBeVisible()
  expect(await again.app.evaluate(() => (globalThis as { copied?: string }).copied)).toBe(readFileSync(file, 'utf8'))

  // An own draft counts for the next chat, and the one from before keeps its text.
  await developer(there).getByRole('combobox', { name: say('dev.choose') }).selectOption({ label: say('dev.kind.nothing') })
  await expect(developer(there)).toContainText(say('dev.from.app', { n: 1 }))
  await expect(button(there, 'dev.use')).toBeDisabled()
  await prompt(there).fill('Answer in three words.')
  await button(there, 'dev.use').click()
  await expect(developer(there).getByText(say('dev.draft'))).toBeVisible()
  await look(again.app, there, 'developer-draft', prompt)
  await openSolo(there, say('nav.ai'))
  await field(there, 'chat.question').fill('And Yasuo?')
  await button(there, 'chat.send').click()
  await ai.write('Depends on knockups.')
  await expect.poll(() => sent().length).toBe(2)
  expect(sent()[1]).toBe(sent()[0])
  await button(there, 'chat.new').click()
  await button(there, 'chat.about.nothing').click()
  await field(there, 'chat.question').fill('Is Ahri strong?')
  await button(there, 'chat.send').click()
  await ai.write('Yes, always.')
  await expect.poll(() => sent().length).toBe(3)
  expect(sent()[2]).toContain('HOW TO ANSWER\nAnswer in three words.\n\nRULES')
  // "Good", and back again.
  await button(there, 'rate.good').click()
  await expect(button(there, 'rate.good')).toHaveAttribute('aria-pressed', 'true')
  await expect(field(there, 'rate.missing')).toHaveCount(0)
  await openDeveloper(there)
  await expect(developer(there).locator('tbody tr')).toHaveText([`${say('dev.kind.nothing')}${say('dev.version.draft')}10`, `${say('dev.kind.nothing')}${say('dev.version', { n: 1 })}01`])
  await developer(there).getByRole('combobox', { name: say('dev.choose') }).selectOption({ label: say('dev.kind.nothing') })
  await button(there, 'dev.drop').click()
  await expect(developer(there).getByText(say('dev.draft'))).toHaveCount(0)
  await openSolo(there, say('nav.ai'))
  await button(there, 'rate.good').click()
  await expect(button(there, 'rate.good')).toHaveAttribute('aria-pressed', 'false')

  await showGerman(there)
  await there.getByRole('button', { name: TEXTS.de['nav.settings']! }).click()
  await developer(there).locator('summary').click()
  await expect(prompt(there)).toBeVisible()
  await look(again.app, there, 'developer-de', developer)
  await again.stop()
  riot.close()
})

test('@spec ASK-016.S1 the analysis in Face-off is rated as well', async () => {
  test.setTimeout(120_000)
  const { app, page, stop } = await withSeed((folder, riot) => seedTeams(folder, riot, [OURS, THEIRS]))
  await withAi(page)
  await openAnalysis(page, 'ai', 'Alpenfalken')
  await page.getByRole('button', { name: new RegExp(`^${say('ask.ai.ask')}`) }).click()
  await ai.write(`\`\`\`json\n${JSON.stringify({ format: 1, summary: 'Ban Darius.', bans: [{ champion: 'Darius', against: 'their Top', why: 'Comfort pick.' }], firstPicks: [{ champion: 'Aatrox', for: 'our Top', why: 'Safe blind.' }], winConditions: [{ title: 'Play top side', how: 'our Top gets prio first.', champions: ['Aatrox'] }], practise: [{ champion: 'Gnar', for: 'our Top', why: 'Range into melee.' }] })}\n\`\`\``)
  await expect(page.locator('.ask-summary')).toBeVisible()
  await button(page, 'rate.bad').click()
  await button(page, 'rate.save').click()
  await expect(button(page, 'rate.say')).toBeVisible()
  await look(app, page, 'rate-faceoff', rated)
  await openDeveloper(page)
  await expect(developer(page).locator('tbody tr')).toHaveText([`${say('dev.kind.faceoff')}${say('dev.version', { n: 1 })}01`])
  await expect(developer(page).locator('li')).toContainText([say('dev.noWords')])
  await stop()
})

test('@spec SET-035.S5 SET-035.S6 TEAM-001.S8 a prompt is published by the owner of the database, once that is up to date', async () => {
  test.setTimeout(150_000)
  const neon = await createNeon()
  const server = await neon.listen()
  const riot = await startFakeRiot()
  const folder = newFolder()
  await seedTeams(folder, riot, [OURS])
  const { app, page, stop } = await launch(folder, riot.url, { LTP_SHARED_URL: server.url })
  await connect(page)
  await settings(page)
  const sharing = page.getByRole('region', { name: say('sharing.title') })
  const press = (key: string) => sharing.getByRole('button', { name: say(key), exact: true }).click()
  await press('sharing.owner.open')
  await page.getByLabel(say('sharing.owner.login'), { exact: true }).fill(OWNER_LOGIN)
  await press('sharing.owner.submit')
  await press('sharing.owner.setUp')
  await press('sharing.owner.make')
  const code = await sharing.locator('.newCode code').innerText()
  await press('sharing.made.done')
  // As it is for everybody who set it up with the version before.
  await neon.owner('drop table ltp.prompt, ltp.rating')
  await neon.owner('update ltp.meta set version = 2')
  await page.getByLabel(say('sharing.code'), { exact: true }).fill(code)
  await page.locator('form').filter({ has: page.getByLabel(say('sharing.code'), { exact: true }) }).getByRole('button', { name: say('setup.key.submit') }).click()
  await expect(sharing).toContainText(say('sharing.behind'))
  await developer(page).locator('summary').click()
  await expect(developer(page)).toContainText(say('dev.behind'))
  await look(app, page, 'developer-behind', developer)

  const publish = async (login: string) => {
    await page.getByRole('dialog').getByLabel(say('sharing.owner.login')).fill(login)
    await page.getByRole('dialog').getByRole('button', { name: say('dev.publish.now') }).click()
  }
  await expect(button(page, 'dev.publish')).toBeDisabled()
  await prompt(page).fill('Say it in one line.')
  await button(page, 'dev.publish').click()
  await publish('https://example.com')
  await expect(page.getByRole('dialog')).toContainText(say('sharing.owner.problem.notALogin'))
  await publish(OWNER_LOGIN)
  await expect(page.getByRole('dialog')).toContainText(say('dev.publish.behind'))
  if (process.env.LTP_SHOTS) await page.screenshot({ path: `${process.env.LTP_SHOTS}/publish-1920.png` })
  await page.getByRole('dialog').getByRole('button', { name: say('settings.key.cancel') }).click()

  await press('sharing.owner.close')
  await press('sharing.owner.open')
  await page.getByLabel(say('sharing.owner.login'), { exact: true }).fill(OWNER_LOGIN)
  await press('sharing.owner.submit')
  await press('sharing.owner.bringUp')
  await expect(sharing.getByRole('button', { name: say('sharing.owner.make') })).toBeVisible()
  // What was typed is still there.
  await expect(prompt(page)).toHaveValue('Say it in one line.')
  await button(page, 'dev.publish').click()
  await publish(OWNER_LOGIN)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(developer(page)).toContainText(say('dev.published', { n: 2 }))
  await expect(developer(page)).toContainText('Version 2, from the shared database')
  expect(await neon.owner('select kind, version, text from ltp.prompt')).toEqual([{ kind: 'game', version: 2, text: 'Say it in one line.' }])
  await stop()
  riot.close()
  await server.stop()
  await neon.close()
})
