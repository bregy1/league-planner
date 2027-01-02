// The chats with the own AI (SCR-ai), and "Ask AI" on the other pages. The AI is a stand-in on this PC. spec: ASK-009 to ASK-013
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { KEY, startFakeAi } from './fakeAi'
import { allFiles, launch, newFolder } from './helpers'
import { seed } from './seed'
import { cardOf, closesTab, cutOff, leaveTab, openAnalysis, openSolo, openTeamPage, playersOf, resize, say, seedTeams, showGerman, teamRow, TEXTS, withSeed, type SeedTeam } from './teamSeed'

const [AATROX, DARIUS, AHRI, ZED] = [266, 122, 103, 238]
const OURS: SeedTeam = { kind: 'own', name: '', players: [{ name: 'Steinbock', role: 'TOP', games: [{ champion: AATROX, games: 12, wins: 7 }] }] }
const THEIRS: SeedTeam = { kind: 'enemy', name: 'Alpenfalken', players: [{ name: 'Granitkopf', role: 'TOP', games: [{ champion: DARIUS, games: 20, wins: 13 }] }] }

const HOUR = 3_600_000
/** With own games of Ahri into Zed, and both teams. */
const start = () =>
  withSeed(async (folder, riot) => {
    await seedTeams(folder, riot, [OURS, THEIRS])
    const birke = riot.player('Birke')
    const ids = Array.from({ length: 12 }, (_, i) =>
      riot.play([birke], { championId: AHRI, role: 'MIDDLE', against: { MIDDLE: ZED }, minutes: 30, win: i % 3 !== 0, kills: 9, deaths: 2, assists: 8, cs: 231, vision: 24, startedAt: Date.now() - (i + 2) * HOUR }),
    )
    await seed(folder, riot, [birke], ids)
  })

let ai: Awaited<ReturnType<typeof startFakeAi>>
test.beforeEach(async () => {
  ai = await startFakeAi()
})
test.afterEach(() => ai.close())

const main = (page: Page) => page.getByRole('main')
const button = (page: Page, key: string, values = {}) => main(page).getByRole('button', { name: say(key, values), exact: true }).filter({ visible: true })
const field = (page: Page) => page.getByRole('textbox', { name: say('chat.question') }).filter({ visible: true })
const text = (page: Page) => page.locator('.chat-doc pre').filter({ visible: true })
const list = (page: Page) => page.getByRole('navigation', { name: say('chat.list') })
const rows = (page: Page) => list(page).locator('.chat-row')
const answers = (page: Page) => page.locator('.chat-theirs').filter({ visible: true })
const questions = (page: Page) => page.locator('.chat-mine > p').filter({ visible: true })
const idea = (key: string) => say(`chat.idea.${key}`)
const sent = () => ai.prompts().map(({ body }) => (JSON.parse(body) as { messages: { role: string; content: string }[] }).messages)
const NAMES = /Birke|Steinbock|Granitkopf|Alpenfalken/

async function connectAi(page: Page, model = 'big-model') {
  const own = page.getByRole('region', { name: say('ownAi.title') })
  await own.getByLabel(say('ownAi.address')).fill(`${ai.url}/v1`)
  await own.getByLabel(say('ownAi.key')).fill(KEY)
  await own.getByRole('button', { name: say('setup.key.submit'), exact: true }).click()
  await own.getByRole('combobox', { name: say('ownAi.model') }).selectOption(model)
  await expect(own.getByRole('status')).toContainText(`${model} is ready.`)
}
async function withAi(page: Page) {
  await page.getByRole('button', { name: 'Settings' }).click()
  await connectAi(page)
}

/** Its first question, which ends in dots in a list, and what a tab is named after. */
const cutOnPurpose = (page: Page) => page.locator('.chat-row > span, .chat-deleted > span, .tabRow > span > :first-child').allTextContents()
async function look(app: ElectronApplication, page: Page, name: string) {
  const purpose = await cutOnPurpose(page)
  for (const [width, height] of [[960, 600], [1366, 768], [1920, 1080]] as const) {
    await resize(app, width, height)
    await page.waitForTimeout(150)
    const cut = (await cutOff(page)).filter((each) => !purpose.some((text) => each.startsWith('cut: ') && text.includes(each.slice(5))))
    expect.soft(cut, `${name} at ${width}`).toEqual([])
    if (process.env.LTP_SHOTS) await page.screenshot({ path: `${process.env.LTP_SHOTS}/${name}-${width}.png` })
  }
}

test('@spec ASK-009.S1 ASK-009.S2 ASK-009.S3 ASK-009.S4 ASK-009.S5 ASK-009.S7 ASK-010.S6 ASK-012.S1 ASK-012.S3 a chat about my profile, from the first question to its end', async () => {
  test.setTimeout(150_000)
  const { app, page, folder, stop } = await start()
  await withAi(page)
  await openSolo(page, say('nav.ai'))
  await expect(main(page)).toContainText('big-model')
  await expect(button(page, 'chat.about.profile')).toHaveAttribute('aria-pressed', 'true')
  await expect(list(page)).toContainText(say('chat.list.empty'))
  // The whole text can be read before anything is sent.
  await page.locator('.chat-doc summary').click()
  const shown = await text(page).innerText()
  expect(shown).toContain('12 games')
  expect(shown).toContain('Ahri')
  expect(shown).not.toMatch(NAMES)
  await look(app, page, 'chat-new')
  await button(page, 'chat.idea.me.2').click()
  await expect(field(page)).toHaveValue(idea('me.2'))
  await expect(field(page)).toBeFocused()
  await page.waitForTimeout(300)
  expect(ai.prompts()).toEqual([])

  // A name in the question does not leave this PC, and "Cancel" gives it back.
  await field(page).fill('Which champion should Birke drop?')
  await field(page).press('Shift+Enter')
  await field(page).press('Backspace')
  await field(page).press('Enter')
  await expect(page.locator('.ask-writing')).toContainText(/0:0[1-9]/)
  await expect(questions(page)).toHaveText('Which champion should me drop?')
  expect(sent()).toEqual([[{ role: 'user', content: `${shown}\nWhich champion should me drop?` }]])
  await expect(rows(page)).toHaveCount(1)
  await look(app, page, 'chat-writing')
  await page.getByRole('button', { name: say('ask.ai.cancel'), exact: true }).click()
  await expect(field(page)).toHaveValue('Which champion should me drop?')
  await expect(field(page)).toBeFocused()
  await expect(rows(page)).toHaveCount(0)
  expect(await text(page).innerText()).toBe(shown)
  await ai.write('Too late.')

  // Nothing comes: why, and the question is not lost.
  await button(page, 'chat.send').click()
  await ai.answer(429, { error: { code: 'rate_limit_exceeded' } })
  const failed = page.locator('.chat-failed')
  await expect(failed).toContainText(say('chat.failed', { model: 'big-model' }))
  await expect(failed).toContainText(say('ai.problem.limit'))
  await expect(button(page, 'chat.send')).toHaveAttribute('aria-disabled', 'true')
  await look(app, page, 'chat-failed')
  await button(page, 'chat.again').click()
  await ai.write('Drop **Ahri** first.\n\n- 12 games\n- [a link](https://example.com) and <b>HTML</b>\n\n1. Then this\n2. Then that', 'stop', { prompt_tokens: 1_400, completion_tokens: 60 })
  await expect(answers(page)).toHaveCount(1)
  await expect(answers(page).locator('strong')).toHaveText('Ahri')
  await expect(answers(page).locator('ul li')).toHaveText(['12 games', '[a link](https://example.com) and <b>HTML</b>'])
  await expect(answers(page).locator('ol li')).toHaveText(['Then this', 'Then that'])
  await expect(answers(page).locator('a, b')).toHaveCount(0)
  await expect(answers(page)).toContainText('big-model')
  await expect(page.locator('.chat-foot')).toContainText("1'400 tokens sent, 60 received")
  await expect(field(page)).toHaveValue('')

  // On in the same chat: everything before it goes along, unchanged.
  await field(page).fill('And after that?')
  await button(page, 'chat.send').click()
  await expect(questions(page)).toHaveCount(2)
  await ai.write(`${'A long answer. '.repeat(60)}\n\n${'And more of it. '.repeat(60)}`, 'length', { prompt_tokens: 1_500, completion_tokens: 900 })
  await expect(answers(page)).toHaveCount(2)
  await expect(answers(page).last()).toContainText(say('chat.cut'))
  await expect(page.locator('.chat-foot')).toContainText("2'900 tokens sent, 960 received")
  const last = sent().at(-1)!
  expect(last.map(({ role }) => role)).toEqual(['user', 'assistant', 'user'])
  expect(last[0]!.content).toBe(`${shown}\nWhich champion should me drop?`)
  expect(last[2]!.content).toBe('And after that?')
  // The answer can be read from its beginning.
  await expect(questions(page).last()).toBeInViewport()
  await look(app, page, 'chat-two')

  // Deleted at once, and brought back.
  await expect(rows(page)).toHaveText([/^Which champion should me drop\?My profile/])
  await button(page, 'chat.delete').click()
  await expect(rows(page)).toHaveCount(0)
  const undo = button(page, 'chat.undo')
  await expect(undo).toBeFocused()
  await look(app, page, 'chat-deleted')
  await undo.click()
  await expect(answers(page)).toHaveCount(2)
  await button(page, 'chat.delete').click()
  await openSolo(page, 'Profile')
  await openSolo(page, say('nav.ai'))
  await expect(page.locator('.chat-deleted')).toHaveCount(0)
  await expect(rows(page)).toHaveCount(0)
  await stop()
  // The log says how long it was, and nothing of it.
  const logs = allFiles(folder).filter((file) => /\.log/.test(file)).map((file) => readFileSync(file, 'utf8')).join()
  expect(logs).toMatch(/ask\s+sent length=\d+/)
  for (const word of ['should me drop', 'And more of it', 'And after that']) expect(logs).not.toContain(word)
})

test('@spec ASK-011.S1 ASK-011.S2 ASK-011.S3 ASK-011.S4 ASK-011.S5 ASK-010.S1 ASK-010.S3 ASK-010.S4 "Ask AI" on every page opens a tab with the question already written', async () => {
  test.setTimeout(150_000)
  const { app, page, stop } = await start()
  await withAi(page)
  const open = (key = 'nav.ai') => button(page, key)
  const title = (name: string) => expect(main(page).getByRole('heading', { level: 1, name: say('chat.tab', { name }), exact: true })).toBeVisible()

  // The profile, about the period that is chosen.
  await openSolo(page, 'Profile')
  await look(app, page, 'ask-on-profile')
  await open().click()
  await title(say('chat.about.profile'))
  await expect(field(page)).toHaveValue(idea('me.1'))
  await expect(text(page)).toContainText('This season')
  await look(app, page, 'chat-tab-profile')
  await leaveTab(page)

  // A game, and from it back to the game.
  await page.locator('section:has(.games.recent) tbody tr').first().locator('[data-column="score"]').click()
  await look(app, page, 'ask-on-game')
  await open().click()
  await title('Ahri vs Zed 9/2/8')
  await expect(field(page)).toHaveValue(idea('game.1'))
  await expect(text(page)).toContainText('Ahri')
  await expect(text(page)).not.toHaveText(NAMES)
  await look(app, page, 'chat-tab-game')
  await expect(page.locator('.tabRow > span')).toHaveCount(3)
  await field(page).fill('What now?')
  await button(page, 'chat.send').click()
  await ai.write('This.')
  await expect(answers(page)).toHaveText(/This\./)
  await closesTab(page).click()
  await expect(page.locator('.gd-line')).toBeVisible()
  // The same again is a new chat, and the other one stands in the list.
  await open().click()
  await expect(field(page)).toHaveValue(idea('game.1'))
  await openSolo(page, say('nav.ai'))
  await expect(rows(page)).toHaveText([/^What now\?Ahri vs Zed 9\/2\/8/])
  await rows(page).click()
  await expect(answers(page)).toHaveText(/This\./)
  await expect(page.locator('.tabRow > span')).toHaveCount(3)

  // In the area Team: a team, both of Face-off, and a match.
  await openTeamPage(page, 'Teams')
  await teamRow(page, 'Alpenfalken').click()
  await look(app, page, 'ask-on-team')
  await playersOf(page, 'Alpenfalken').getByRole('button', { name: say('nav.ai'), exact: true }).click()
  await title('Alpenfalken')
  await expect(field(page)).toHaveValue(idea('enemy.1'))
  await expect(text(page)).toContainText('Darius')
  await openAnalysis(page, 'tournament', 'Alpenfalken')
  await look(app, page, 'ask-on-face-off')
  await open().click()
  await expect(field(page)).toHaveValue(idea('match.1'))
  await expect(text(page)).toContainText('Aatrox')
  await expect(text(page)).toContainText('Darius')
  await look(app, page, 'chat-tab-match')
  await expect(page.locator('.tabRow > span')).toHaveCount(2)
  // Once more: the same tab.
  await openAnalysis(page, 'tournament')
  await open().click()
  await expect(page.locator('.tabRow > span')).toHaveCount(2)
  await openTeamPage(page, 'Matches')
  await page.getByRole('button', { name: say('matches.open.label', { text: say('matches.continue'), name: 'Alpenfalken' }), exact: true }).click()
  await look(app, page, 'ask-on-match')
  await open().click()
  await expect(field(page)).toHaveValue(idea('match.1'))
  await expect(text(page)).not.toHaveText(NAMES)
  expect(ai.prompts()).toHaveLength(1)
  await stop()
})

test('@spec ASK-013.S1 ASK-013.S2 ASK-013.S3 ASK-010.S7 ASK-010.S8 ASK-012.S2 ASK-012.S5 ASK-009.S6 without an own AI the text can be copied, and a chat goes on with another model after a start', async () => {
  test.setTimeout(150_000)
  const { app, page, folder, riot, stop } = await start()
  await openSolo(page, say('nav.ai'))
  await expect(main(page)).toContainText(say('chat.noAi'))
  await expect(button(page, 'chat.send')).toHaveAttribute('aria-disabled', 'true')
  await button(page, 'chat.about.nothing').click()
  await button(page, 'chat.idea.nothing.1').click()
  await look(app, page, 'chat-none')
  await page.locator('.chat-doc summary').click()
  const rules = await text(page).innerText()
  await button(page, 'chat.copy').click()
  const whole = `${rules}\n${idea('nothing.1')}`
  await expect(page.locator('.chat-said')).toHaveText(say('chat.copied', { n: whole.length.toLocaleString('en') }))
  expect((await app.evaluate(({ clipboard }) => clipboard.readText())).replaceAll('\r\n', '\n')).toBe(whole)
  // What can be chosen: a game, a team, an enemy.
  await button(page, 'chat.about.game').click()
  await expect(page.getByRole('combobox', { name: say('chat.about.game') }).getByRole('option')).toHaveCount(12)
  await expect(field(page)).toHaveValue('')
  await button(page, 'chat.about.team').click()
  await expect(page.getByRole('combobox', { name: say('chat.about.team') }).getByRole('option')).toHaveText([say('teams.own'), 'Alpenfalken'])
  await button(page, 'chat.about.match').click()
  await expect(text(page)).toContainText('Darius')

  await button(page, 'chat.noAi.settings').click()
  await connectAi(page)
  // In the other area the same page, as it was left.
  await page.getByRole('group', { name: 'Area' }).getByRole('button', { name: 'Team', exact: true }).click()
  await openTeamPage(page, 'Ask AI')
  await expect(button(page, 'chat.about.match')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'chat.about.nothing').click()
  await field(page).fill('First one?')
  await button(page, 'chat.send').click()
  await expect(page.locator('.ask-writing')).toBeVisible()
  // The page is left meanwhile.
  await openTeamPage(page, 'Teams')
  await ai.write('Yes.')
  await openTeamPage(page, 'Ask AI')
  await expect(answers(page)).toHaveText(/Yes\./)
  // Another question, and the app is closed before its answer.
  await field(page).fill('Second one?')
  await button(page, 'chat.send').click()
  await expect.poll(() => ai.prompts().length).toBe(2)
  await stop({ keepRiot: true })

  const again = await launch(folder, riot.url)
  await again.page.getByRole('button', { name: 'Settings' }).click()
  await again.page.getByRole('region', { name: say('ownAi.title') }).getByRole('combobox', { name: say('ownAi.model') }).selectOption('small-model')
  await openSolo(again.page, say('nav.ai'))
  await rows(again.page).click()
  await expect(again.page.locator('.chat-failed')).toContainText(say('chat.open'))
  await button(again.page, 'chat.again').click()
  await ai.write('Now.')
  await ai.write('Now.')
  await expect(answers(again.page).locator('.chat-by')).toContainText(['big-model', 'small-model'])

  // Without an AI old chats can be read and deleted.
  await again.page.getByRole('button', { name: 'Settings' }).click()
  await again.page.getByRole('region', { name: say('ownAi.title') }).getByRole('button', { name: say('ownAi.remove'), exact: true }).click()
  await openSolo(again.page, say('nav.ai'))
  await expect(answers(again.page)).toHaveCount(2)
  await expect(button(again.page, 'chat.send')).toHaveAttribute('aria-disabled', 'true')
  await button(again.page, 'chat.delete').click()
  await expect(rows(again.page)).toHaveCount(0)

  await showGerman(again.page)
  await again.page.getByRole('button', { name: TEXTS.de['nav.ai'], exact: true }).first().click()
  await expect(text(again.page)).toHaveCount(0)
  await look(again.app, again.page, 'chat-none-de')
  await again.stop()
  riot.close()
})

test('@spec ASK-010.S8 ASK-011.S2 ASK-011.S3 ASK-009.S6 ASK-008.S7 somebody else, nothing known, and an answer that is still written', async () => {
  test.setTimeout(150_000)
  const { app, page, stop } = await withSeed((folder, riot) => seedTeams(folder, riot, [THEIRS]))
  await withAi(page)
  // Without own games and without an own team.
  await openSolo(page, say('nav.ai'))
  await expect(main(page)).toContainText(say('chat.missing.noGames'))
  await expect(button(page, 'chat.about.game')).toBeDisabled()
  await look(app, page, 'chat-missing')
  await button(page, 'chat.about.match').click()
  await expect(main(page)).toContainText(say('chat.missing.noTeam'))
  await expect(button(page, 'chat.send')).toHaveAttribute('aria-disabled', 'true')
  await button(page, 'chat.missing.nothing').click()
  await expect(button(page, 'chat.about.nothing')).toHaveAttribute('aria-pressed', 'true')

  // The profile of a player of theirs. With Ctrl it opens behind.
  await openTeamPage(page, 'Teams')
  await teamRow(page, 'Alpenfalken').click()
  await cardOf(playersOf(page, 'Alpenfalken'), 'Granitkopf').getByRole('button', { name: 'Granitkopf', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Granitkopf', exact: true })).toBeVisible()
  await look(app, page, 'ask-on-player')
  await button(page, 'nav.ai').click({ modifiers: ['Control'] })
  await expect(page.locator('.tabRow > span')).toHaveCount(2)
  await expect(page.getByRole('heading', { level: 1, name: 'Granitkopf', exact: true })).toBeVisible()
  await page.locator('.tabRow').getByRole('button', { name: say('chat.tab', { name: 'Granitkopf' }), exact: true }).click()
  await expect(field(page)).toHaveValue(idea('player.1'))
  await expect(text(page)).toContainText('It is not the one who asks.')
  await expect(text(page)).not.toContainText('Granitkopf')
  await field(page).fill('Is Granitkopf#EUW weak early?')
  await button(page, 'chat.send').click()
  await expect(questions(page)).toHaveText('Is the player weak early?')

  // The folder is moved meanwhile: the answer would be lost, and the app says so.
  await app.evaluate(({ dialog }, path) => {
    dialog.showOpenDialog = (async () => ({ canceled: false, filePaths: [path] })) as typeof dialog.showOpenDialog
  }, newFolder())
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: say('storage.choose') }).click()
  const storage = page.getByRole('dialog')
  await expect(storage).toContainText(say('ai.stillWriting'))
  await ai.write('Yes.')
  await expect(storage).not.toContainText(say('ai.stillWriting'))
  await storage.getByRole('button', { name: say('storage.cancel') }).click()
  await openSolo(page, say('nav.ai'))
  await rows(page).click()
  await expect(answers(page)).toHaveText(/Yes\./)
  await stop()
})
