// The part "AI analysis" of Face-off: the prompt to take away, and the answer that is pasted back. spec: ASK
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { openStore } from '../../src/data/store'
import { readMatch } from '../../src/sources/riot'
import type { FakeRiot } from '../fakeRiot'
import { dataFile, GOOD_KEY, launch } from './helpers'
import { cutOff, openAnalysis, openPart, resize, say, seedTeams, shoot, showGerman, TEXTS, withSeed, type SeedTeam, closesTab } from './teamSeed'

const [AATROX, DARIUS, LEE, AHRI, YASUO, JINX, ZED] = [266, 122, 64, 103, 157, 222, 238]
const g = (champion: number, games: number, wins: number) => ({ champion, games, wins })
const THEIRS: SeedTeam = {
  kind: 'enemy',
  name: 'Alpenfalken',
  inDays: 3,
  players: [
    { name: 'Granitkopf', role: 'TOP', games: [g(DARIUS, 40, 38), g(YASUO, 10, 0)] },
    { name: 'Lawine', role: 'JUNGLE', games: [g(LEE, 30, 18)] },
    { name: 'Firn', role: 'BOTTOM', games: [g(JINX, 25, 15)] },
    { name: 'Ersatz', role: 'TOP', substitute: true, games: [g(ZED, 12, 9)] },
  ],
}
const OURS: SeedTeam = {
  kind: 'own',
  name: '',
  players: [
    { name: 'Steinbock', role: 'TOP', games: [{ ...g(AATROX, 24, 9), against: { TOP: DARIUS } }] },
    { name: 'Gemse', role: 'MIDDLE', games: [g(AHRI, 30, 18)] },
  ],
}

const ANSWER = {
  format: 1,
  summary: 'Their damage runs through their Top. Take it away, then play through our Mid.',
  bans: [
    { champion: 'darius', against: 'their Top', why: 'Comfort pick, our Top is behind into it.' },
    { champion: 'Ahri', against: 'their Jungle', why: '<a href="https://example.com">see https://example.com</a> <script>alert(1)</script>' },
    { champion: 'Zed', against: 'their Top', why: 'Their substitute plays it.' },
    { champion: 'Aatrox', against: 'their Support', why: 'Nobody there yet.' },
  ],
  firstPicks: [{ champion: 'Ahri', for: 'our Mid', why: 'Safe blind, holds prio.' }],
  winConditions: [{ title: 'Play through mid', how: 'our Mid gets prio, their Jungle has no answer.', champions: ['Ahri', 'Lee Sin'] }],
  practise: [{ champion: 'Jarvan', for: 'our Jungle', why: 'Second engage.' }],
  own: 'Countergank. our Top plays for tempo.',
}
const pasted = (summary = ANSWER.summary) => `Here you go.\n\`\`\`json\n${JSON.stringify({ ...ANSWER, summary }, null, 1)}\n\`\`\``

/** The clipboard of this PC is not touched: what would go there is kept in the app. */
const holdClipboard = (app: ElectronApplication) =>
  app.evaluate(({ clipboard }) => {
    clipboard.writeText = async (text) => void ((globalThis as { copied?: string }).copied = text)
  })
const copied = (app: ElectronApplication) => app.evaluate(() => (globalThis as { copied?: string }).copied ?? '')

/** Games that were loaded after an analysis was made. The app must be closed. */
async function newGames(folder: string, riot: FakeRiot, player: string, games: number) {
  const opened = openStore(dataFile(folder), 'drizzle')
  if (!opened.ok) throw new Error(opened.problem)
  const account = (await opened.store.teams.list()).flatMap(({ players }) => players).find(({ name }) => name === player)!.accounts[0]!
  for (let n = 0; n < games; n++) {
    const text = riot.matchText(riot.play([riot.player(player)], { championId: LEE, role: 'JUNGLE', startedAt: Date.now() - (n + 1) * 1000 }), GOOD_KEY)
    await opened.store.saveMatch(readMatch(text), text, [{ accountId: account.id, number: 1 }], Date.now())
  }
  opened.store.close()
}

const main = (page: Page) => page.getByRole('main')
const box = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
const copy = (page: Page) => page.getByRole('button', { name: say('ask.copy'), exact: true })
/** The prompt as a document. */
const sheet = (page: Page) => page.locator('.ask-doc')
const field = (page: Page) => page.getByRole('textbox', { name: say('ask.paste.label') })
const readButton = (page: Page) => page.getByRole('button', { name: say('ask.read'), exact: true })
const questions = (page: Page) => page.getByRole('group', { name: say('ask.questions') })
async function paste(page: Page, text: string) {
  await field(page).fill(text)
  await readButton(page).click()
}
async function look(app: ElectronApplication, page: Page, name: string) {
  for (const [width, height] of [[960, 600], [1366, 768]] as const) {
    await resize(app, width, height)
    await page.waitForTimeout(150)
    expect.soft(await cutOff(page), `${name} at ${width}`).toEqual([])
  }
  await shoot(app, page, name)
}

test('@spec ASK-002.S4 ASK-001.S6 ASK-002.S1 ASK-002.S2 ASK-002.S3 ASK-003.S2 ASK-003.S3 ASK-003.S5 ASK-003.S6 ASK-003.S7 ASK-004.S1 ASK-004.S2 ASK-004.S3 ASK-004.S4 ASK-004.S5 ASK-004.S6 ASK-004.S7 ASK-004.S8 ASK-005.S1 ASK-006.S1 ASK-006.S2 ASK-006.S3 ASK-006.S4 a prompt, a wrong answer, a good one and what stands beside it', async () => {
  test.setTimeout(240_000)
  const { app, page, folder, riot } = await withSeed((folder, riot) => seedTeams(folder, riot, [OURS, THEIRS]))
  await holdClipboard(app)
  await openAnalysis(page, 'tournament', 'Alpenfalken')
  await expect(main(page).locator('.tn-team')).toHaveCount(2)
  const before = await main(page).locator('.comparison').innerText()
  await openPart(page, 'ai')

  // Nothing yet. Without a question there is nothing to copy.
  await expect(questions(page).getByRole('checkbox')).toHaveCount(4)
  // The prompt is there without a click, as a document with its first lines. The first one is not called new.
  await expect(sheet(page)).toContainText(say('ask.doc.ready'))
  await expect(sheet(page)).toContainText('from 54 games of our team and 105 of theirs')
  const text = page.getByLabel(say('ask.text'))
  const start = await text.innerText()
  expect(start.split('\n').length).toBeLessThan(10)
  await expect(sheet(page)).not.toContainText(say('ask.doc.new'))
  for (const box of await questions(page).getByRole('checkbox').all()) await expect(box).toBeChecked()
  await look(app, page, 'en-before')
  for (const box of await questions(page).getByRole('checkbox').all()) await box.uncheck()
  await expect(copy(page)).toBeDisabled()
  await expect(sheet(page)).toHaveCount(0)
  await expect(main(page)).toContainText(say('ask.why'))
  for (const box of await questions(page).getByRole('checkbox').all()) await box.check()
  await expect(sheet(page)).toBeVisible()
  await page.getByRole('textbox', { name: say('ask.own') }).fill('How do we play into Granitkopf?')
  // The document follows what is typed and says so for a moment.
  await expect(sheet(page)).toContainText(say('ask.doc.new'))
  await expect(sheet(page)).not.toContainText(say('ask.doc.new'))

  // The text can be read before it is copied: opened and closed in the document.
  await page.getByRole('button', { name: say('ask.show'), exact: true }).click()
  await expect(text).toContainText('Our own question: How do we play into their Top?')
  await expect(text).not.toContainText(/Granitkopf|Steinbock|Alpenfalken/i)
  await copy(page).click()
  // spec: ASK-006.S3
  await expect(sheet(page)).toContainText(say('ask.copied'))
  const written = await copied(app)
  expect(written).toBe(await text.innerText())
  // The thousands are written as this PC does.
  const length = String(written.length).replace(/\B(?=(\d{3})+$)/, "\\D")
  await expect(sheet(page)).toContainText(new RegExp(`${length} characters`))
  await look(app, page, 'en-prompt')
  await page.getByRole('button', { name: say('ask.hide'), exact: true }).click()
  await expect(text).not.toContainText('Our own question')

  // A cut-off answer: said in plain words, the text stays, nothing is stored.
  await paste(page, pasted().slice(0, 300))
  await expect(page.locator('.ask-error')).toContainText(say('ask.problem.cutOff'))
  await expect(field(page)).toHaveValue(pasted().slice(0, 300))
  await expect(box(page, say('ask.list'))).toHaveCount(0)
  await field(page).scrollIntoViewIfNeeded()
  await look(app, page, 'en-wrong')

  // The prompt itself is not an answer.
  await paste(page, written)
  await expect(page.locator('.ask-error')).toContainText(say('ask.problem.prompt'))
  await page.locator('.ask-error').scrollIntoViewIfNeeded()
  await look(app, page, 'en-pasted-prompt')

  await paste(page, pasted())
  await expect(main(page)).toContainText(say('ask.byAi'))
  await expect(main(page)).toContainText('from 54 games of our team and 105 of theirs')
  const bans = box(page, say('ask.question.bans'))
  const [darius, ahri] = [bans.getByRole('row').nth(1), bans.getByRole('row').nth(2)]
  await expect(darius).toContainText('Darius')
  await expect(darius).toContainText('40 games')
  await expect(darius).toContainText(say('ask.same'))
  await expect(ahri).toContainText(say('ask.never.played'))
  await expect(ahri).not.toContainText(say('ask.same'))
  // What looks like a page or a program is only text.
  await expect(ahri).toContainText('<a href="https://example.com">see https://example.com</a> <script>alert(1)</script>')
  await expect(main(page).locator('a, script')).toHaveCount(0)
  const jarvan = box(page, say('ask.practise.title')).getByRole('row').nth(1)
  await expect(jarvan).toContainText(say('ask.noChampion'))
  await expect(box(page, say('ask.question.firstPicks')).getByRole('row').nth(1)).toContainText('30 games, 60% WR')
  // spec: ASK-002.S2 — the answer to the own question.
  await expect(box(page, say('ask.ourQuestion'))).toContainText('Countergank.')
  await expect(box(page, say('ask.ourQuestion'))).toContainText('How do we play into Granitkopf?')
  // Every number says whose games it counts; a substitute's as well, and without data nothing is claimed.
  await expect(darius).toContainText('Granitkopf')
  const zed = bans.getByRole('row').nth(3)
  await expect(zed.getByRole('cell').last()).toContainText('12 games, 75% WR')
  await expect(zed.getByRole('cell').last()).toContainText('Ersatz')
  const nobody = bans.getByRole('row').nth(4)
  await expect(nobody.getByRole('cell').last()).toHaveText(say('ask.noData'))
  // spec: ASK-006.S4 — the symbol at the head, at every list and at the entry below.
  for (const part of ['ask.question.bans', 'ask.question.firstPicks', 'ask.question.winConditions', 'ask.practise.title', 'ask.ourQuestion', 'ask.list'] as const) {
    await expect(box(page, say(part)).getByTitle(say('ask.byAi')), part).toHaveCount(1)
  }
  await expect(main(page).locator('.ask-head').getByTitle(say('ask.byAi'))).toHaveText(say('ask.byAi'))
  // Roles are players.
  await expect(main(page).locator('.ask-summary .ask-who')).toHaveText(['Granitkopf', 'Gemse'])
  await look(app, page, 'en-analysis')

  // The analysis changes nothing of the app.
  await openPart(page, 'tournament')
  await expect(main(page).locator('.tn-team')).toHaveCount(2)
  expect(await main(page).locator('.comparison').innerText()).toBe(before)
  await openPart(page, 'ai')
  await main(page).locator('.ask-summary').getByRole('button', { name: say('ask.player', { name: 'Granitkopf', role: 'Top' }) }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Granitkopf (Top)', exact: true })).toBeVisible()
  await closesTab(page).click()

  // Another one stands first, and the older one stays. Deleted, it can be brought back.
  await page.getByRole('button', { name: say('ask.new'), exact: true }).click()
  await paste(page, pasted('Play bot side, trade top.'))
  const list = box(page, say('ask.list'))
  await expect(list.getByRole('listitem')).toHaveCount(2)
  await expect(list.getByRole('listitem').first()).toContainText('Play bot side')
  await expect(list.getByRole('listitem').last()).toContainText('Granitkopf')
  await list.getByRole('button', { name: /^Open the analysis/ }).click()
  await expect(main(page).locator('.ask-summary')).toContainText('Their damage runs through')
  await list.scrollIntoViewIfNeeded()
  await look(app, page, 'en-older')
  await list.getByRole('button', { name: /^Delete the analysis/ }).last().click()
  await expect(list).toContainText('deleted')
  await expect(main(page).locator('.ask-summary')).toContainText('Play bot side')
  await list.getByRole('button', { name: say('ask.list.undo') }).click()
  await expect(list.getByRole('button', { name: /^Delete the analysis/ })).toHaveCount(2)

  // New games since, and what was typed, are there after a restart.
  await app.close()
  await newGames(folder, riot, 'Lawine', 3)
  const again = await launch(folder, riot.url)
  await openAnalysis(again.page, 'ai', 'Alpenfalken')
  await expect(main(again.page)).toContainText(say('ask.fresh', { n: 3 }))
  await again.page.getByRole('button', { name: say('ask.fresh.new'), exact: true }).click()
  await expect(again.page.getByRole('textbox', { name: say('ask.own') })).toHaveValue('How do we play into Granitkopf?')

  await showGerman(again.page)
  const de = TEXTS.de
  await again.page.getByRole('group', { name: de['nav.area'] }).getByRole('button', { name: de['nav.team'], exact: true }).click()
  await again.page.getByRole('navigation', { name: de['nav.label'] }).getByRole('button', { name: de['nav.facts'], exact: true }).click()
  await again.page.locator('#an-second').selectOption({ label: 'Alpenfalken' })
  await again.page.getByRole('button', { name: de['ana.part.ai'], exact: true }).click()
  await expect(main(again.page)).toContainText(de['ask.byAi']!)
  // For the picture: the analysis with a substitute and a row without data.
  await again.page.locator('.ask-list li').last().getByRole('button').first().click()
  await expect(main(again.page)).toContainText(de['ask.noData']!)
  await expect(main(again.page)).toContainText('Ersatz')
  await again.page.locator('.ask-summary').scrollIntoViewIfNeeded()
  await look(again.app, again.page, 'de-analysis')
  await again.page.getByRole('button', { name: de['ask.new'], exact: true }).first().click()
  await look(again.app, again.page, 'de-before')
  await again.page.getByRole('button', { name: de['ask.show'], exact: true }).click()
  await expect(again.page.getByLabel(de['ask.text']!)).toContainText('MATCH')
  await expect(again.page.getByLabel(de['ask.text']!)).toContainText('Write the texts in German.')
  await look(again.app, again.page, 'de-prompt')
  await again.page.getByRole('textbox', { name: de['ask.paste.label'] }).fill('no analysis here')
  await again.page.getByRole('button', { name: de['ask.read'], exact: true }).click()
  await expect(again.page.locator('.ask-error')).toContainText(de['ask.problem.none']!)
  await again.page.locator('.ask-error').scrollIntoViewIfNeeded()
  await look(again.app, again.page, 'de-wrong')
  await again.page.getByRole('textbox', { name: de['ask.paste.label'] }).fill(written)
  await again.page.getByRole('button', { name: de['ask.read'], exact: true }).click()
  await expect(again.page.locator('.ask-error')).toContainText(de['ask.problem.prompt']!)
  await again.page.locator('.ask-error').scrollIntoViewIfNeeded()
  await look(again.app, again.page, 'de-pasted-prompt')
  await again.stop()
  riot.close()
})
