// An AI of the player's own: connected in the settings, asked on Face-off. The AI is a stand-in on this PC. spec: ASK-007, ASK-008
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import type { ServerResponse } from 'node:http'
import { allFiles, connect, launch, listen, newFolder, startFakeRiot, type Running } from './helpers'
import { cutOff, openAnalysis, openPart, resize, say, seedTeams, shoot, showGerman, TEXTS, withSeed, type SeedTeam } from './teamSeed'

const KEY = 'invented-key-of-the-tests-7f3a'
const [AATROX, DARIUS, AHRI] = [266, 122, 103]
const OURS: SeedTeam = { kind: 'own', name: '', players: [{ name: 'Steinbock', role: 'TOP', games: [{ champion: AATROX, games: 12, wins: 7 }] }] }
const THEIRS: SeedTeam = { kind: 'enemy', name: 'Alpenfalken', players: [{ name: 'Granitkopf', role: 'TOP', games: [{ champion: DARIUS, games: 20, wins: 13 }] }] }
const OTHERS: SeedTeam = { kind: 'enemy', name: 'Gletscherwoelfe', players: [{ name: 'Firn', role: 'MIDDLE', games: [{ champion: AHRI, games: 10, wins: 6 }] }] }

const ANSWER = {
  format: 1,
  summary: 'Their Top is the carry. Ban it out and play for tempo.',
  bans: [{ champion: 'Darius', against: 'their Top', why: 'Comfort pick.' }],
  firstPicks: [{ champion: 'Aatrox', for: 'our Top', why: 'Safe blind.' }],
  winConditions: [{ title: 'Play top side', how: 'our Top gets prio first.', champions: ['Aatrox'] }],
  practise: [{ champion: 'Gnar', for: 'our Top', why: 'Range into melee.' }],
}
const written = (answer: object = ANSWER) => `Here it is.\n\`\`\`json\n${JSON.stringify(answer)}\n\`\`\``

interface Asked {
  path: string
  method: string
  authorization: string | undefined
  origin: string | undefined
  body: string
}

/** Speaks as OpenAI and Ollama do. An answer waits until the test gives it. */
async function startFakeAi() {
  const asked: Asked[] = []
  const waiting: ServerResponse[] = []
  const { server, url } = await listen((request, response) => {
    const parts: Buffer[] = []
    request.on('data', (part: Buffer) => parts.push(part))
    request.on('end', () => {
      const { url: path = '', method = '', headers } = request
      asked.push({ path, method, authorization: headers.authorization, origin: headers.origin, body: Buffer.concat(parts).toString() })
      if (path.startsWith('/bare/') && method === 'GET') return response.writeHead(404).end('not here')
      if (path.startsWith('/v1/') && headers.authorization !== `Bearer ${KEY}`) return response.writeHead(401).end(JSON.stringify({ error: { message: `Wrong key ${KEY}` } }))
      if (method === 'GET') return response.writeHead(200).end(JSON.stringify({ data: [{ id: 'small-model' }, { id: 'big-model' }] }))
      waiting.push(response)
    })
  })
  /** Gives the request that has waited longest its answer. */
  async function answer(status: number, body: object, headers: Record<string, string> = {}) {
    await expect.poll(() => waiting.length).toBeGreaterThan(0)
    waiting.shift()!.writeHead(status, headers).end(JSON.stringify(body))
  }
  return {
    asked,
    url,
    answer,
    write: (content: string, finish = 'stop') => answer(200, { choices: [{ message: { content }, finish_reason: finish }] }),
    /** Requests for an answer, not for the list of models. */
    prompts: () => asked.filter(({ method }) => method === 'POST'),
    close: () => {
      server.closeAllConnections()
      server.close()
    },
  }
}

let ai: Awaited<ReturnType<typeof startFakeAi>>
test.beforeEach(async () => {
  ai = await startFakeAi()
})
test.afterEach(() => ai.close())

const settings = (page: Page) => page.getByRole('button', { name: 'Settings' }).click()
const section = (page: Page) => page.getByRole('region', { name: say('ownAi.title') })
const press = (page: Page, key: string) => section(page).getByRole('button', { name: say(key), exact: true }).click()
const mine = (page: Page) => page.getByRole('button', { name: new RegExp(`^${say('ask.ai.ask')}`) })
const field = (page: Page) => page.getByRole('textbox', { name: say('ask.paste.label') })
const failure = (page: Page) => page.locator('.ask-error').filter({ hasText: say('ask.ai.instead') })

async function look(app: ElectronApplication, page: Page, name: string) {
  for (const [width, height] of [[960, 600], [1366, 768], [1920, 1080]] as const) {
    await resize(app, width, height)
    await page.waitForTimeout(150)
    expect.soft(await cutOff(page), `${name} at ${width}`).toEqual([])
    const folder = process.env.LTP_SHOTS
    if (folder && width === 1920) await page.screenshot({ path: `${folder}/${name}-1920.png` })
  }
  await shoot(app, page, name)
}

test('@spec ASK-007.S1 ASK-007.S2 ASK-007.S3 ASK-007.S4 ASK-007.S5 ASK-007.S6 an own AI is checked, chosen, replaced and removed', async () => {
  test.setTimeout(180_000)
  const riot = await startFakeRiot()
  const folder = newFolder()
  const { app, page, output, stop } = await launch(folder, riot.url)
  await connect(page)
  await settings(page)
  const own = section(page)
  await own.scrollIntoViewIfNeeded()
  const [address, key] = [own.getByLabel(say('ownAi.address')), own.getByLabel(say('ownAi.key'))]
  const save = own.getByRole('button', { name: say('setup.key.submit'), exact: true })
  const files = () => allFiles(folder).filter((file) => file.includes('own-ai'))

  await expect(own).toContainText('You pay its maker for that, and nothing is sent without the click.')
  for (const [maker, filled] of [['claude', 'https://api.anthropic.com/v1'], ['openai', 'https://api.openai.com/v1'], ['local', 'http://localhost:11434/v1'], ['other', '']] as const) {
    await press(page, `ownAi.maker.${maker}`)
    await expect(address).toHaveValue(filled)
  }
  // A program on this PC needs no key, everybody else does.
  await press(page, 'ownAi.maker.local')
  await expect(save).toBeEnabled()
  await press(page, 'ownAi.maker.openai')
  await expect(save).toBeDisabled()
  await look(app, page, 'own-ai-empty')

  // Where the list may be public, it says what tests the key. OpenRouter is tested by the app.
  await address.fill('https://ai.example.com/v1')
  await expect(own).toContainText(say('ownAi.key.open'))
  await look(app, page, 'own-ai-other')
  await address.fill('https://openrouter.ai/api/v1')
  await expect(own).not.toContainText(say('ownAi.key.open'))

  // Only https, but for this PC.
  await address.fill('http://ai.example.com/v1')
  await key.fill(KEY)
  await save.click()
  await expect(own.getByRole('alert')).toHaveText(say('ownAi.problem.notHttps'))
  await address.fill('my ai')
  await save.click()
  await expect(own.getByRole('alert')).toHaveText(say('ownAi.problem.address'))

  // A key that is refused is not stored, and nothing the address says about it shows the key.
  await address.fill(`${ai.url}/v1`)
  await key.fill('invented-wrong-key-0000')
  await save.click()
  await expect(own.getByRole('alert')).toHaveText(`${say('ai.problem.rejected')} ${say('ownAi.nothing')}`)
  expect(files()).toEqual([])
  await look(app, page, 'own-ai-refused')

  // No list of models: said, and stored on the second click.
  await address.fill(`${ai.url}/bare`)
  await save.click()
  await expect(own.getByRole('alert')).toHaveText(say('ownAi.problem.noList'))
  expect(files()).toEqual([])
  await own.getByLabel(say('ownAi.model.typed')).fill('typed-model')
  await look(app, page, 'own-ai-no-list')
  await press(page, 'ownAi.submit.anyway')
  await expect(own).toContainText('typed-model')
  await expect(own).toContainText('key ends with 0000')

  // spec: ASK-007.S3 — the form begins with the stored address, so that a new key goes to no other maker.
  const maker = (name: string) => own.getByRole('button', { name: say(`ownAi.maker.${name}`), exact: true })
  await press(page, 'settings.key.replace')
  await expect(address).toHaveValue(`${ai.url}/bare`)
  await expect(maker('local')).toHaveAttribute('aria-pressed', 'true')
  await expect(key).toHaveValue('')
  await press(page, 'settings.key.cancel')
  await press(page, 'ownAi.remove')
  await expect(own.getByRole('status')).toHaveText(say('ownAi.removed'))

  // The list is offered, and no model is chosen for the player.
  await address.fill(`${ai.url}/v1/`)
  await key.fill(KEY)
  await save.click()
  await expect(own.getByRole('status')).toHaveText(say('ownAi.saved.model'))
  await expect(own).toContainText(`${ai.url}/v1`)
  await expect(own).toContainText('key ends with 7f3a')
  const model = own.getByRole('combobox', { name: say('ownAi.model') })
  await expect(model).toHaveValue('')
  await expect(model.getByRole('option')).toHaveText([say('ownAi.model.choose'), 'big-model', 'small-model'])
  await model.selectOption('big-model')
  await expect(own.getByRole('status')).toContainText('big-model is ready.')
  await expect(model.getByRole('option')).toHaveText(['big-model', 'small-model'])
  await look(app, page, 'own-ai-ready')
  // A page of the app sends no name of itself along.
  expect(ai.asked.every(({ origin, method, path }) => origin === undefined && method === 'GET' && path.endsWith('/models'))).toBe(true)

  // The key is nowhere but encrypted in its own file. The rest of the folder is looked at once the app is closed.
  expect(await page.content()).not.toContain(KEY)
  expect(files()).toHaveLength(1)
  expect(readFileSync(files()[0]!).includes(KEY)).toBe(false)

  // Replaced with the address as it stands there: the new key goes to the same place.
  await press(page, 'settings.key.replace')
  await expect(address).toHaveValue(`${ai.url}/v1`)
  await key.fill(KEY)
  ai.asked.length = 0
  await save.click()
  await expect(own.getByRole('status')).toHaveText(say('ownAi.saved.model'))
  expect(ai.asked).toMatchObject([{ path: '/v1/models', authorization: `Bearer ${KEY}` }])
  await model.selectOption('big-model')
  await expect(own.getByRole('status')).toContainText('big-model is ready.')

  // Without encryption nothing is stored, and what was there stays.
  await app.evaluate(({ safeStorage }) => {
    safeStorage.isEncryptionAvailable = () => false
  })
  await model.selectOption('small-model')
  await expect(own.getByRole('alert')).toHaveText(say('ownAi.problem.notStored'))
  await expect(own.getByRole('status')).toHaveText('')
  await expect(model).toHaveValue('big-model')
  await look(app, page, 'own-ai-not-stored')
  await press(page, 'settings.key.replace')
  await expect(own.getByRole('alert')).toHaveCount(0)
  await key.fill(KEY)
  await save.click()
  await expect(own.getByRole('alert')).toHaveText(say('ownAi.problem.notStored'))
  await app.evaluate(({ safeStorage }) => {
    safeStorage.isEncryptionAvailable = () => true
  })
  await press(page, 'settings.key.cancel')

  // Another program holds the file: it is still there, and the page does not claim otherwise.
  const holdFile = (held: boolean) =>
    app.evaluate((_electron, held) => {
      const fs = process.getBuiltinModule('node:fs')
      const world = globalThis as { remove?: typeof fs.rmSync }
      const remove = (world.remove ??= fs.rmSync)
      fs.rmSync = (path, options) => {
        if (held && String(path).endsWith('own-ai.bin')) throw Object.assign(new Error('A fault made by the test'), { code: 'EPERM' })
        remove(path, options)
      }
      process.getBuiltinModule('node:module').syncBuiltinESMExports()
    }, held)
  await holdFile(true)
  await press(page, 'ownAi.remove')
  await expect(own.getByRole('alert')).toHaveText(say('ownAi.notRemoved'))
  await expect(own.getByRole('status')).toHaveText('')
  await expect(own).toContainText('key ends with 7f3a')
  expect(files()).toHaveLength(1)
  await look(app, page, 'own-ai-not-removed')
  await holdFile(false)

  await press(page, 'ownAi.remove')
  await expect(own.getByRole('status')).toHaveText(say('ownAi.removed'))
  await expect(own.getByRole('alert')).toHaveCount(0)
  await expect(address).toBeVisible()
  await expect(own).not.toContainText('7f3a')
  expect(files()).toEqual([])

  await showGerman(page)
  await page.getByRole('contentinfo').getByRole('button', { name: TEXTS.de['nav.settings'] }).click()
  await page.getByRole('region', { name: TEXTS.de['ownAi.title'] }).scrollIntoViewIfNeeded()
  await look(app, page, 'own-ai-de')
  await stop()
  for (const file of allFiles(folder)) {
    const content = readFileSync(file)
    for (const secret of [KEY, 'invented-wrong-key']) for (const text of [secret, Buffer.from(secret, 'utf16le')]) expect(content.includes(text), file).toBe(false)
  }
  expect(output.join()).not.toContain('invented-')
  riot.close()
})

test('@spec ASK-008.S1 ASK-008.S2 ASK-008.S3 ASK-008.S4 ASK-008.S5 ASK-008.S6 the own AI is asked with one click', async () => {
  test.setTimeout(240_000)
  const { app, page, stop } = await withSeed((folder, riot) => seedTeams(folder, riot, [OURS, THEIRS, OTHERS]))
  const main = page.getByRole('main')

  // Without one: only "Copy prompt", and a quiet way to the settings.
  await openAnalysis(page, 'ai', 'Alpenfalken')
  await expect(page.getByRole('button', { name: say('ask.copy'), exact: true })).toBeEnabled()
  await expect(mine(page)).toHaveCount(0)
  await look(app, page, 'ask-hint')
  await page.getByRole('button', { name: say('ask.ai.settings') }).click()
  await section(page).getByLabel(say('ownAi.address')).fill(`${ai.url}/v1`)
  await section(page).getByLabel(say('ownAi.key')).fill(KEY)
  await press(page, 'setup.key.submit')
  await section(page).getByRole('combobox', { name: say('ownAi.model') }).selectOption('big-model')
  await expect(section(page).getByRole('status')).toContainText('big-model is ready.')

  await openAnalysis(page, 'ai', 'Alpenfalken')
  await expect(mine(page)).toContainText('big-model')
  const row = main.locator('.ask-row').filter({ has: mine(page) }).getByRole('button')
  await expect(row).toHaveText([/^Ask my AI big-model$/, say('ask.copy')])
  await expect(main).toContainText(say('ask.prompt.onClick'))
  await page.getByRole('button', { name: say('ask.show'), exact: true }).click()
  const shown = await page.getByLabel(say('ask.text')).innerText()
  // Nothing was sent by looking at it.
  await page.waitForTimeout(500)
  expect(ai.prompts()).toEqual([])

  // Exactly the shown text, once, and the time runs. "Cancel" ends it.
  await mine(page).click()
  await expect(main.locator('.ask-writing')).toContainText('big-model is writing.')
  await expect(mine(page)).toBeDisabled()
  await expect(main.locator('.ask-writing')).toContainText('0:02')
  expect(ai.prompts()).toHaveLength(1)
  expect(ai.prompts()[0]).toMatchObject({ path: '/v1/chat/completions', authorization: `Bearer ${KEY}`, origin: undefined })
  expect(JSON.parse(ai.prompts()[0]!.body)).toEqual({ model: 'big-model', messages: [{ role: 'user', content: shown }] })
  await look(app, page, 'ask-writing')
  await main.getByRole('button', { name: say('ask.ai.cancel'), exact: true }).click()
  await expect(main.locator('.ask-writing')).toHaveCount(0)
  await expect(mine(page)).toBeEnabled()
  await ai.write(written())
  await page.waitForTimeout(500)
  await expect(main.locator('.ask-summary')).toHaveCount(0)

  // What can go wrong, in plain words, with copy and paste beside it.
  const wrong: [string, () => Promise<void>][] = [
    ['rejected', () => ai.answer(401, { error: { message: `Bad key ${KEY}` } })],
    ['model', () => ai.answer(404, { error: { code: 'model_not_found', message: 'No such model' } })],
    ['credit', () => ai.answer(429, { error: { type: 'insufficient_quota', code: 'credit_balance_exhausted' } })],
    ['limit', () => ai.answer(429, { error: { code: 'rate_limit_exceeded' } })],
    ['server', () => ai.answer(503, {})],
    ['moved', () => ai.answer(307, {}, { location: `${ai.url}/elsewhere` })],
    ['declined', () => ai.write('', 'content_filter')],
    ['cutOff', () => ai.write('', 'length')],
  ]
  for (const [problem, happen] of wrong) {
    await mine(page).click()
    await expect(main.locator('.ask-writing')).toBeVisible()
    await happen()
    await expect(failure(page), problem).toContainText(say(`ai.problem.${problem}`))
    await expect(page.getByRole('button', { name: say('ask.copy'), exact: true })).toBeEnabled()
  }
  // The key went to no other address, and an answer the app does not know is told without it.
  expect(ai.asked.some(({ path }) => path.includes('elsewhere'))).toBe(false)
  await mine(page).click()
  await ai.answer(400, { error: { message: `The key ${KEY} may not use this.` } })
  await expect(failure(page)).toContainText('It says: "The key … may not use this."')
  await look(app, page, 'ask-failed')

  // Another form: it stands in the field with what is missing. Corrected there, it is read.
  await mine(page).click()
  await ai.write(written({ ...ANSWER, bans: [] }))
  await expect(field(page)).toHaveValue(written({ ...ANSWER, bans: [] }))
  await expect(page.locator('.ask-error')).toContainText(say('ask.ai.kept'))
  await expect(page.locator('.ask-error')).toContainText(say('ask.question.bans'))
  await field(page).scrollIntoViewIfNeeded()
  await look(app, page, 'ask-other-form')
  await mine(page).click()
  await expect(field(page)).toHaveValue('')
  await ai.write(written().slice(0, 120), 'length')
  await expect(page.locator('.ask-error')).toContainText(say('ask.problem.cutOff'))
  await expect(field(page)).toHaveValue(written().slice(0, 120))

  // In the asked form: the analysis opens, with the name of the model at its head.
  await mine(page).click()
  await ai.write(written())
  await expect(main.locator('.ask-head')).toContainText('big-model')
  await expect(main.locator('.ask-summary')).toContainText('Granitkopf is the carry.')
  await expect(main.getByRole('status').filter({ hasText: say('ask.said.read') })).toHaveCount(1)
  await look(app, page, 'ask-answered')

  // Asked for another team, then the page is left: the answer is there when it is opened again.
  await openAnalysis(page, 'ai', 'Gletscherwoelfe')
  await mine(page).click()
  await expect(main.locator('.ask-writing')).toBeVisible()
  await openPart(page, 'players')
  await settings(page)
  const before = ai.prompts().length
  await ai.write(written({ ...ANSWER, summary: 'Written while nobody looked.' }))
  await page.waitForTimeout(500)
  await openAnalysis(page, 'ai', 'Gletscherwoelfe')
  await expect(main.locator('.ask-summary')).toContainText('Written while nobody looked.')
  await expect(main.locator('.ask-head')).toContainText('big-model')
  expect(ai.prompts()).toHaveLength(before)

  await showGerman(page)
  const de = TEXTS.de
  await page.getByRole('group', { name: de['nav.area'] }).getByRole('button', { name: de['nav.team'], exact: true }).click()
  await page.getByRole('navigation', { name: de['nav.label'] }).getByRole('button', { name: de['nav.facts'], exact: true }).click()
  await page.locator('#an-second').selectOption({ label: 'Alpenfalken' })
  await page.getByRole('button', { name: de['ana.part.ai'], exact: true }).click()
  await page.getByRole('button', { name: de['ask.new'], exact: true }).first().click()
  await page.getByRole('button', { name: new RegExp(`^${de['ask.ai.ask']}`) }).click()
  await expect(main.locator('.ask-writing')).toContainText('big-model schreibt.')
  await look(app, page, 'ask-writing-de')
  await ai.answer(429, { error: { code: 'rate_limit_exceeded' } })
  await expect(page.locator('.ask-error')).toContainText(de['ai.problem.limit']!)
  await look(app, page, 'ask-failed-de')
  await stop()
})

test('@spec ASK-008.S7 a change of the folder and a restart say first that the answer would be lost', async () => {
  test.setTimeout(240_000)
  const releases = await listen((_request, response) => response.writeHead(200).end(JSON.stringify({ version: '1.2.0' })))
  const first = await withSeed((folder, riot) => seedTeams(folder, riot, [OURS, THEIRS]))
  await first.app.close()
  const { app, page, stop }: Running = await launch(first.folder, first.riot.url, { LTP_UPDATE_URL: releases.url })
  const main = page.getByRole('main')
  const bar = page.getByRole('contentinfo')
  const [restart, storage] = [page.getByRole('dialog', { name: /^Install/ }), page.getByRole('dialog', { name: say('storage.title') })]
  const installed = () => app.evaluate(() => (globalThis as { installed?: number }).installed ?? 0)
  const target = newFolder()
  await app.evaluate(({ dialog }, path) => {
    dialog.showOpenDialog = (async () => ({ canceled: false, filePaths: [path] })) as typeof dialog.showOpenDialog
  }, target)

  await settings(page)
  await section(page).getByLabel(say('ownAi.address')).fill(`${ai.url}/v1`)
  await section(page).getByLabel(say('ownAi.key')).fill(KEY)
  await press(page, 'setup.key.submit')
  await section(page).getByRole('combobox', { name: say('ownAi.model') }).selectOption('big-model')
  await page.locator('.panel.updates').getByRole('button', { name: say('update.check') }).click()
  await expect(bar).toContainText('Version 1.2.0 is downloaded')
  // Nothing is written: nothing is asked about the folder.
  await page.getByRole('button', { name: say('storage.choose') }).click()
  await expect(storage).toBeVisible()
  await expect(storage).not.toContainText(say('ai.stillWriting'))
  await storage.getByRole('button', { name: say('storage.cancel') }).click()

  // "Install": the player waits, and the answer is stored.
  await openAnalysis(page, 'ai', 'Alpenfalken')
  await mine(page).click()
  await expect(main.locator('.ask-writing')).toBeVisible()
  const button = bar.getByRole('button', { name: say('update.install'), exact: true })
  await button.focus()
  await page.keyboard.press('Enter')
  await expect(restart).toContainText(say('ai.stillWriting'))
  await look(app, page, 'restart-writing')
  // The key that opened it does not go on by itself.
  await page.keyboard.press('Enter')
  await expect(restart).toHaveCount(0)
  await expect(button).toBeFocused()
  await expect(main.locator('.ask-writing')).toBeVisible()
  // The question closes when there is nothing to lose any more.
  await button.click()
  await expect(restart).toBeVisible()
  await ai.write(written())
  await expect(restart).toHaveCount(0)
  await expect(main.locator('.ask-summary')).toContainText('Granitkopf is the carry.')
  expect(await installed()).toBe(0)

  // The folder: the same is said, and goes when the AI is done.
  await page.getByRole('button', { name: say('ask.new'), exact: true }).click()
  await mine(page).click()
  await expect(main.locator('.ask-writing')).toBeVisible()
  await settings(page)
  await page.getByRole('button', { name: say('storage.choose') }).click()
  await expect(storage).toContainText(say('ai.stillWriting'))
  await look(app, page, 'folder-writing')
  await ai.write(written({ ...ANSWER, summary: 'The second one.' }))
  await expect(storage).not.toContainText(say('ai.stillWriting'))
  await storage.getByRole('button', { name: say('storage.move') }).click()
  await expect(page.getByText(say('storage.done.move'))).toBeVisible()
  await openAnalysis(page, 'ai', 'Alpenfalken')
  await expect(main.locator('.ask-summary')).toContainText('The second one.')

  // Who goes on loses only this answer.
  await page.getByRole('button', { name: say('ask.new'), exact: true }).click()
  await mine(page).click()
  await expect(main.locator('.ask-writing')).toBeVisible()
  await showGerman(page)
  const de = TEXTS.de
  await bar.getByRole('button', { name: de['update.install'], exact: true }).click()
  const german = page.getByRole('dialog', { name: /^Version 1.2.0 installieren/ })
  await expect(german).toContainText(de['ai.stillWriting']!)
  await look(app, page, 'restart-writing-de')
  expect(await installed()).toBe(0)
  await german.getByRole('button', { name: de['update.install.now'] }).click()
  await expect.poll(installed).toBe(1)
  await stop()
  first.riot.close()
  releases.server.close()
})

test('@spec SET-025.S2 what the box of the own AI has just said follows the language', async () => {
  const riot = await startFakeRiot()
  const { page, stop } = await launch(newFolder(), riot.url)
  await connect(page)
  await settings(page)
  const own = section(page)
  const german = page.getByRole('region', { name: TEXTS.de['ownAi.title']! })
  await own.getByLabel(say('ownAi.address')).fill('my ai')
  await own.getByLabel(say('ownAi.key')).fill(KEY)
  await press(page, 'setup.key.submit')
  await expect(own.getByRole('alert')).toHaveText(say('ownAi.problem.address'))
  await page.getByRole('button', { name: 'Deutsch', exact: true }).click()
  await expect(german.getByRole('alert')).toHaveText(TEXTS.de['ownAi.problem.address']!)
  await page.getByRole('button', { name: 'English', exact: true }).click()
  await own.getByLabel(say('ownAi.address')).fill(`${ai.url}/v1`)
  await press(page, 'setup.key.submit')
  await expect(own.getByRole('status')).toHaveText(say('ownAi.saved.model'))
  await page.getByRole('button', { name: 'Deutsch', exact: true }).click()
  await expect(german.getByRole('status')).toHaveText(TEXTS.de['ownAi.saved.model']!)
  await stop()
  riot.close()
})
