// The draft preparation on Face-off (SCR-facts): the questions about one enemy, the notes, and the way there from a match.
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { AATROX, answerRow, bans, cells, DARIUS, ENEMY, JINX, LATER, LEONA, LUX, NO_BANS, openAnswer, OWN, picks, played, PUBLIC, seedMatch, seedMatches, shorts, SYLAS, THRESH } from './draftSeed'
import { launch } from './helpers'
import { seed, seedPublic } from './seed'
import { answerBox, ask, cutOff, deleteTeam, enterEnemy, openAnalysis, openPart, openSolo, openTeamPage, resize, say, seedTeams, showGerman, TEXTS, withSeed, type SeedTeam } from './teamSeed'

const openPreparation = (page: Page, enemy = ENEMY.name) => openAnalysis(page, 'prep', enemy)
const notes = (page: Page, name = ENEMY.name) => page.getByRole('textbox', { name: say('prep.notes', { name }) })
/** The word beside the heading of the notes. */
const kept = (page: Page) => page.locator('.notes header [role=status]')
const notSaved = (page: Page) => page.getByRole('alert').filter({ hasText: say('prep.notSaved') })
const questions = (page: Page) => page.getByRole('region', { name: say('draft.questions') })
const decided = (page: Page) => answerBox(page).getByLabel(say('draft.note'))
const toFaceOff = (page: Page) => openTeamPage(page, 'Face-off')
const toMatches = (page: Page) => openTeamPage(page, 'Matches')
async function openMatch(page: Page, name = ENEMY.name) {
  await toMatches(page)
  await page.getByRole('button', { name: say('matches.open.label', { text: say('matches.continue'), name }), exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: say('match.title', { us: say('teams.own'), name }) })).toBeVisible()
}
const stored = (page: Page, name = ENEMY.name) =>
  page.evaluate(async (name) => {
    const { enemies } = await window.api.getTeams(null)
    return window.api.getPreparationNotes(enemies.find((team) => team.name === name)!.id)
  }, name)
/** Makes that nothing of the preparation can be stored, or that it works again. */
const setStoring = (app: ElectronApplication, works: boolean) =>
  app.evaluate(({ ipcMain }, works) => {
    type Handler = (event: unknown, ...input: unknown[]) => unknown
    const { _invokeHandlers: handlers } = ipcMain as unknown as { _invokeHandlers: Map<string, Handler> }
    const kept = globalThis as unknown as { save?: Handler }
    kept.save ??= handlers.get('savePreparationNotes')!
    ipcMain.removeHandler('savePreparationNotes')
    ipcMain.handle('savePreparationNotes', works ? kept.save : () => Promise.reject(new Error('The disk is full')))
  }, works)

test('@spec DRAFT-023.S1 DRAFT-023.S4 DRAFT-001.S1 DRAFT-001.S2 DRAFT-001.S5 DRAFT-002.S1 DRAFT-002.S2 DRAFT-002.S3 DRAFT-002.S4 DRAFT-002.S5 DRAFT-003.S1 DRAFT-003.S2 from a match to the questions about this enemy', async () => {
  test.setTimeout(60_000)
  const { page, stop } = await seedMatch([LATER, ENEMY, OWN])
  // Face-off shows another team before.
  await openPreparation(page, LATER.name)
  await openMatch(page)
  await expect(page.locator('[data-ask]')).toHaveCount(0)
  await page.getByRole('button', { name: say('match.prepare'), exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Face-off', exact: true })).toBeVisible()
  await expect(page.getByRole('group', { name: say('ana.parts') }).getByRole('button', { name: say('ana.part.prep') })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('#an-second option:checked')).toHaveText(ENEMY.name)
  await expect(notes(page)).toBeVisible()

  const all = questions(page).getByRole('listitem').locator('[data-ask]')
  await expect(all).toHaveText(['ban', 'pair.bot', 'counter', 'first', 'thin', 'lose', 'left'].map((id, i) => new RegExp(`${i + 1}\\. ${say(`draft.ask.${id}`, { name: 'Viktor' }).replace('?', '\\?')}`)))
  for (const question of await all.all()) await expect(question).toHaveAttribute('aria-expanded', 'false')
  await expect(answerBox(page)).toHaveCount(0)
  await expect(shorts(page).nth(0)).toHaveText('Viktor, Jinx, Leona')
  await expect(ask(page, 'counter')).toContainText(say('draft.about.counter'))

  await openAnswer(page, 'ban')
  await expect(answerRow(page, /Jinx/)).toContainText(say('advice.wanted'))

  // As a pair: against what the two play most, which can be changed.
  await openAnswer(page, 'pair')
  const theirs = (role: string) => answerBox(page).getByLabel(say('draft.pair.foe', { role }))
  await expect(theirs('Bot').locator('option:checked')).toHaveText('Jinx')
  await expect(theirs('Support').locator('option:checked')).toHaveText('Leona')
  // Nobody can play Jinx against Jinx.
  await expect(answerRow(page, /Jinx/)).toHaveCount(0)
  await theirs('Bot').selectOption({ label: 'Lux' })
  await expect(answerRow(page, /Jinx.*LeBlanc/)).toContainText(say('draft.pair.record', { won: 9, n: 12 }))
  const pairs = (await cells(page)).map(([, own, lane, , total]) => ({ own: Number(own), lane: Number(lane), total: Number.parseFloat(total!), tie: total!.endsWith(say('draft.pair.tie')) }))
  expect(pairs.length).toBeGreaterThan(1)
  for (const { own, lane, total } of pairs) expect(Math.abs(own + lane - total)).toBeLessThan(0.11)
  expect(pairs.map(({ total }) => total)).toEqual(pairs.map(({ total }) => total).toSorted((a, b) => b - a))
  for (const { total, tie } of pairs.slice(1)) if (Math.abs(pairs[0]!.total - total - 2) > 0.1) expect(tie).toBe(pairs[0]!.total - total < 2)
  await answerBox(page).getByRole('button', { name: say('draft.pair.mid'), exact: true }).click()
  await expect(ask(page, 'pair')).toContainText(say('draft.ask.pair.mid'))
  await expect(answerRow(page, /Lux.*Ahri/)).toBeVisible()
  await answerBox(page).getByRole('button', { name: say('draft.pair.bot'), exact: true }).click()

  // The others met Viktor too. Those with fewer than five games against him are not listed.
  await openAnswer(page, 'counter')
  await expect(answerBox(page)).toHaveCount(1)
  await expect(answerRow(page, /^Ahri/).first()).toContainText('+2.7')
  const help = answerBox(page).getByRole('table', { name: say('draft.help') }).getByRole('row').filter({ has: page.getByRole('rowheader') })
  await expect(help).toHaveText([/Lux.*Zimtstern \(Jungle\).*8 of 10 won/, /Ahri.*Arve \(Bot\).*2 of 6 won/])
  // Another champion can be chosen.
  await answerBox(page).getByLabel(say('draft.counter.choose')).selectOption({ label: 'Leona, Nebelhorn (Support)' })
  await expect(ask(page, 'counter')).toContainText(say('draft.ask.counter', { name: 'Leona' }))
  await expect(answerRow(page, /^LeBlanc/)).toBeVisible()

  // The one that was opened last stays open.
  await toMatches(page)
  await toFaceOff(page)
  await expect(ask(page, 'counter')).toHaveAttribute('aria-expanded', 'true')
  await ask(page, 'counter').click()
  await expect(answerBox(page)).toHaveCount(0)
  await stop()
})

test('@spec DRAFT-004.S1 DRAFT-004.S2 DRAFT-005.S1 DRAFT-006.S1 DRAFT-006.S2 DRAFT-007.S1 DRAFT-007.S2 first picks, thin players, losses, and what is left', async () => {
  const { page, stop } = await seedMatch([ENEMY, OWN])
  await openPreparation(page)
  await openAnswer(page, 'first')
  await expect(shorts(page).nth(3)).toHaveText(say('draft.short.of', { champion: 'Sylas', name: 'Steinbock (Top)' }))
  const ahead = (await cells(page)).map((row) => Number(row[3]))
  expect(ahead).toEqual(ahead.toSorted((a, b) => b - a))
  await answerBox(page).getByRole('button', { name: /^Show all/ }).click()
  await expect(answerRow(page, /^Leona/)).toContainText(`-4.5Darius${say('draft.first.hard', { n: 1, m: 3 })}`)

  // Two champions each. Firn and Quarz play one of them most.
  await openAnswer(page, 'thin')
  const bars = answerBox(page).getByRole('listitem')
  await expect(bars).toHaveCount(5)
  await expect(bars.nth(0)).toContainText('Firn (Bot)')
  await expect(bars.nth(0)).toContainText('72%')
  await expect(bars.nth(1)).toContainText('Quarz (Mid)')
  await expect(bars.nth(1)).toContainText(say('draft.thin.answered', { share: '71%' }))

  await openAnswer(page, 'lose')
  const losses = await cells(page)
  expect(losses[0]![0]).toContain('Lux')
  expect(losses[0]![3]).toBe(say('draft.none'))
  await expect(answerRow(page, /^Jinx/)).toContainText('Ahri')
  const values = losses.map((row) => Number(row[2]))
  expect(values).toEqual(values.toSorted((a, b) => a - b))

  await openAnswer(page, 'left')
  await expect(answerBox(page)).toContainText(say('draft.left.nothing'))
  await expect(answerRow(page, /^Bot/)).toContainText('Jinx')
  await expect(ask(page, 'left')).toContainText(say('draft.short.left', { name: 'Zimtstern', n: 1 }))
  await expect(page.locator('.prep-gone')).toHaveCount(0)
  await stop()
})

test('@spec DRAFT-023.S2 DRAFT-007.S1 what fearless has taken in games with a result is gone for both', async () => {
  const { page, stop } = await seedMatch(
    [ENEMY, OWN],
    [
      { log: [...bans(DARIUS), ...picks('us', JINX)], result: 'won' },
      { log: picks('them', LUX), result: 'lost' },
      // Without a result: not played.
      { log: picks('them', AATROX) },
    ],
    true,
  )
  await openPreparation(page)
  const gone = page.locator('.prep-gone')
  await expect(gone).toContainText('Jinx')
  await expect(gone).toContainText('Lux')
  await expect(gone).not.toContainText('Darius')
  await expect(gone).not.toContainText('Aatrox')
  await expect(shorts(page).nth(0)).not.toContainText('Jinx')
  await expect(ask(page, 'left')).toContainText(say('draft.short.left', { name: 'Zimtstern', n: 0 }))
  await openAnswer(page, 'left')
  await expect(answerBox(page)).toContainText(/Gone: .*Jinx/)
  await expect(answerRow(page, /^Bot/)).not.toContainText('Jinx')
  await openAnswer(page, 'ban')
  await expect(answerRow(page, /Jinx|Lux/)).toHaveCount(0)
  await stop()
})

test('@spec DRAFT-001.S3 DRAFT-023.S1 SCOUT-020.S3 a substitute chosen on the page counts in the questions', async () => {
  const bench = OWN.players.map((player) => ({ ...player, name: `Sub ${player.name}`, substitute: true }))
  const { page, stop } = await seedMatch([ENEMY, { ...OWN, players: [...OWN.players, ...bench] }])
  await openPreparation(page)
  await openAnswer(page, 'thin')
  await expect(answerBox(page)).toContainText('Lawine (Jungle)')

  await openPart(page, 'players')
  for (const name of ['Murmel', 'Sub Steinbock']) await page.getByRole('button', { name: say('comparison.substitute.play', { name }) }).click()
  await openPart(page, 'prep')
  await openAnswer(page, 'first')
  await expect(answerBox(page)).toContainText('Sub Steinbock')
  await openAnswer(page, 'thin')
  await expect(answerBox(page)).toContainText('Murmel (Jungle)')
  await expect(answerBox(page)).not.toContainText('Lawine')
  await stop()
})

test('@spec DRAFT-001.S4 DRAFT-001.S6 DRAFT-004.S3 DRAFT-005.S2 DRAFT-005.S3 little is known about them, or nothing yet', async () => {
  const { riot, page, stop } = await seedMatch([LATER, OWN])
  await openPreparation(page, LATER.name)
  // No source has a number against Sylas, so no answer to it is named.
  await expect(ask(page, 'counter')).toContainText(say('draft.ask.counter', { name: 'Sylas' }))
  await expect(ask(page, 'counter')).toContainText(say('draft.short.noNumbers'))
  await openAnswer(page, 'thin')
  const bars = answerBox(page).getByRole('listitem')
  await expect(bars).toHaveText([/Marder \(Jungle\)/, /Fossil \(Top\)/, /Dachs \(Bot\)/, /Kauz \(Mid\)/])
  // No source knows Sylas in the jungle, so nothing is said about our answers.
  await expect(bars.nth(0)).not.toContainText('good answers')
  await expect(bars.nth(1)).toContainText('good answers')
  await expect(bars.nth(2)).toContainText(say('draft.thin.never'))
  await expect(bars.nth(3)).toContainText(say('draft.thin.few'))
  // Nobody plays support, and Dachs has no game as bot: our champions of these roles are not in the list.
  await openAnswer(page, 'first')
  await expect(answerRow(page, /\(Top\)/).first()).toBeVisible()
  await expect(answerRow(page, /\((Bot|Support)\)/)).toHaveCount(0)

  // A team whose games are still to come.
  riot.offline = true
  await openTeamPage(page, 'Teams')
  await enterEnemy(page, 'Neulinge', ['Kiesel#EUW'])
  await openPreparation(page, 'Neulinge')
  await expect(ask(page, 'ban')).toContainText(say('draft.missing.wait'))
  await openAnswer(page, 'ban')
  await expect(answerBox(page)).toContainText(say('draft.missing.wait.text'))
  await stop()
})

test('@spec DRAFT-023.S3 DRAFT-001.S4 without an own team there are notes and no questions', async () => {
  const { page, stop } = await seedMatch([ENEMY])
  await toFaceOff(page)
  await page.getByLabel(say('ana.first')).selectOption({ label: ENEMY.name })
  await openPart(page, 'prep')
  await expect(page.locator('[data-ask]')).toHaveCount(0)
  await expect(page.locator('.prep .an-none')).toContainText(say('draft.missing.noOwn.text'))
  await notes(page).fill('Ban Viktor')
  await expect(kept(page)).toHaveText(say('prep.saved'))
  await page.locator('.prep .an-none').getByRole('button', { name: say('comparison.toTeams') }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Teams', exact: true })).toBeVisible()
  await stop()
})

test('@spec DRAFT-023.S3 without an enemy, with one hidden or with two, the part says what is missing', async () => {
  const { page, stop } = await seedMatch([OWN])
  const none = page.locator('.prep .an-none')
  await toFaceOff(page)
  await openPart(page, 'prep')
  await expect(none).toContainText(say('prep.need.noEnemy'))
  await expect(page.locator('[data-ask], .prep textarea')).toHaveCount(0)
  await none.getByRole('button', { name: say('comparison.toTeams') }).click()
  await enterEnemy(page, ENEMY.name, ['Granitkopf#EUW'])
  await enterEnemy(page, LATER.name, ['Fossil#EUW'])
  await toFaceOff(page)
  await expect(none).toContainText(say('prep.need.enemy'))
  await expect(page.locator('[data-ask], .prep textarea')).toHaveCount(0)

  await page.locator('#an-second').selectOption({ label: ENEMY.name })
  await expect(page.locator('[data-ask]')).toHaveCount(7)
  await page.getByRole('button', { name: say('ana.hide.label', { name: ENEMY.name }) }).click()
  await expect(none).toHaveText(say('prep.need.hidden'))
  await expect(page.locator('[data-ask]')).toHaveCount(0)
  await expect(notes(page)).toBeVisible()
  await page.getByRole('button', { name: say('ana.show.label', { name: ENEMY.name }) }).click()
  await expect(page.locator('[data-ask]')).toHaveCount(7)

  // Two enemies: a field for each, and each keeps its own.
  await page.getByLabel(say('ana.first'), { exact: true }).selectOption({ label: LATER.name })
  await expect(none).toHaveText(say('prep.need.two'))
  await expect(page.locator('[data-ask]')).toHaveCount(0)
  await notes(page, ENEMY.name).fill('owls')
  await notes(page, LATER.name).fill('wolves')
  await expect.poll(async () => [(await stored(page, ENEMY.name)).text, (await stored(page, LATER.name)).text]).toEqual(['owls', 'wolves'])
  await stop()
})

test('@spec DRAFT-024.S1 DRAFT-024.S2 DRAFT-017.S1 DRAFT-017.S2 notes and answers are stored by themselves and stay after a restart', async () => {
  // The app starts three times.
  test.setTimeout(90_000)
  const { riot, folder, app, page, stop } = await seedMatch([ENEMY, LATER, OWN])
  await openPreparation(page)
  await expect(page.getByText(say('prep.notes.about'))).toBeVisible()
  await expect(kept(page)).toHaveText('')
  const text = 'Bans: Viktor, Jinx.\n\n  Halm takes Ahri.\nWatch the drake.'
  await notes(page).fill(text)
  // A pause is enough.
  await expect(kept(page)).toHaveText(say('prep.saved'))
  expect((await stored(page)).text).toBe(text)

  await expect(ask(page, 'ban')).toContainText(say('draft.open'))
  await openAnswer(page, 'ban')
  await decided(page).fill('Leona goes first')
  await expect(ask(page, 'ban')).toContainText(say('draft.answered'))
  await expect(ask(page, 'ban')).toContainText('Leona goes first')
  await expect.poll(async () => (await stored(page)).answers.ban).toBe('Leona goes first')
  // Every enemy has its own.
  await page.locator('#an-second').selectOption({ label: LATER.name })
  await expect(notes(page, LATER.name)).toHaveValue('')
  await expect(ask(page, 'ban')).toContainText(say('draft.open'))
  await page.locator('#an-second').selectOption({ label: ENEMY.name })
  await expect(notes(page)).toHaveValue(text)

  // Left at once for another part, and for another page: nothing is lost.
  await notes(page).fill(`${text} One`)
  await openPart(page, 'players')
  await expect.poll(async () => (await stored(page)).text).toBe(`${text} One`)
  await openPart(page, 'prep')
  await expect(notes(page)).toHaveValue(`${text} One`)
  await notes(page).fill(`${text} Two`)
  await toMatches(page)
  await expect.poll(async () => (await stored(page)).text).toBe(`${text} Two`)
  await toFaceOff(page)
  await expect(notes(page)).toHaveValue(`${text} Two`)
  // And the app is closed at once.
  await notes(page).fill(`${text} Three`)
  await app.close()

  const second = await launch(folder, riot.url)
  await openMatch(second.page)
  await second.page.getByRole('button', { name: say('match.prepare'), exact: true }).click()
  await expect(notes(second.page)).toHaveValue(`${text} Three`)
  await expect(ask(second.page, 'ban')).toContainText('Leona goes first')
  await expect(ask(second.page, 'ban')).toContainText(say('draft.answered'))
  // Without the text the question is open again.
  await openAnswer(second.page, 'ban')
  await expect(decided(second.page)).toHaveValue('Leona goes first')
  await decided(second.page).fill('')
  await expect(ask(second.page, 'ban')).toContainText(say('draft.open'))
  await expect(ask(second.page, 'ban')).toContainText(say('draft.about.ban'))
  await second.app.close()

  const third = await launch(folder, riot.url)
  await openPreparation(third.page)
  await expect(ask(third.page, 'ban')).toContainText(say('draft.open'))
  await third.stop()
  await second.stop()
  await stop()
})

test('@spec DRAFT-024.S3 what cannot be stored stays, and is stored with the next try', async () => {
  const { riot, folder, app, page, stop } = await seedMatch([ENEMY, OWN])
  await openPreparation(page)
  await expect(notes(page)).toBeEnabled()
  await setStoring(app, false)
  await notes(page).fill('First line')
  await openAnswer(page, 'ban')
  await decided(page).fill('Viktor')
  await expect(notSaved(page)).toBeVisible()
  await expect(notes(page)).toHaveValue('First line')
  await expect(kept(page)).toHaveText('')
  // Also after the page was left.
  await toMatches(page)
  await toFaceOff(page)
  await expect(notes(page)).toHaveValue('First line')
  await expect(decided(page)).toHaveValue('Viktor')
  await expect(notSaved(page)).toBeVisible()
  await notSaved(page).getByRole('button', { name: say('match.unsaved.again') }).click()
  await expect(notSaved(page)).toBeVisible()

  await setStoring(app, true)
  await notSaved(page).getByRole('button', { name: say('match.unsaved.again') }).click()
  await expect(notSaved(page)).toHaveCount(0)
  await expect(kept(page)).toHaveText(say('prep.saved'))
  expect(await stored(page)).toEqual({ text: 'First line', answers: { ban: 'Viktor' } })

  // The next letter is a try as well.
  await setStoring(app, false)
  await notes(page).fill('Second')
  await expect(notSaved(page)).toBeVisible()
  await setStoring(app, true)
  await notes(page).press('End')
  await notes(page).pressSequentially('!')
  await expect(notSaved(page)).toHaveCount(0)
  expect((await stored(page)).text).toBe('Second!')

  // The page was left, and then the app is closed: that is one more try.
  await setStoring(app, false)
  await notes(page).fill('Third')
  await expect(notSaved(page)).toBeVisible()
  await toMatches(page)
  await setStoring(app, true)
  await app.close()
  const second = await launch(folder, riot.url)
  await openMatch(second.page)
  await second.page.getByRole('button', { name: say('match.prepare'), exact: true }).click()
  await expect(notes(second.page)).toHaveValue('Third')
  await second.app.close()
  await stop()
})

test('@spec DRAFT-024.S4 a long text is counted and ends at 10,000 characters', async () => {
  const { page, stop } = await seedMatch([ENEMY, OWN])
  await openPreparation(page)
  const count = page.locator('.notes small')
  await notes(page).fill('x'.repeat(9_000))
  await expect(count).toHaveText('')
  await notes(page).fill('x'.repeat(9_001))
  // The thousands are written as the region of the PC has them.
  await expect(count).toHaveText(/^9\W001 of 10\W000 characters$/)
  await notes(page).fill('x'.repeat(9_999))
  await notes(page).press('End')
  await notes(page).pressSequentially('abc')
  await expect(count).toHaveText(/^10\W000 of 10\W000 characters$/)
  expect((await notes(page).inputValue()).length).toBe(10_000)
  await expect.poll(async () => (await stored(page)).text.length).toBe(10_000)
  await stop()
})

test('@spec DRAFT-024.S5 deleting a team says that its notes go too', async () => {
  const { page, stop } = await seedMatch([ENEMY, LATER, OWN])
  await openPreparation(page)
  await notes(page).fill('Ban Viktor')
  await expect(kept(page)).toHaveText(say('prep.saved'))
  await openTeamPage(page, 'Teams')
  const ask = async (name: string) => {
    await page.getByRole('button', { name: new RegExp(`^${name}`) }).first().click()
    await page.getByRole('button', { name: say('teams.menu', { name }) }).click()
    await page.getByRole('button', { name: say('teams.delete') }).click()
    return page.getByRole('dialog', { name: say('teams.delete.title', { name }) })
  }
  const without = await ask(LATER.name)
  await expect(without).toBeVisible()
  await expect(without).not.toContainText(say('teams.delete.notes'))
  await page.keyboard.press('Escape')
  const withNotes = await ask(ENEMY.name)
  await expect(withNotes).toContainText(say('teams.delete.notes'))
  await page.keyboard.press('Escape')
  await deleteTeam(page, ENEMY.name)
  await toFaceOff(page)
  await expect(page.getByText('Ban Viktor')).toHaveCount(0)
  await stop()
})

test('@spec DRAFT-025.S1 DRAFT-025.S2 a match with a draft says that the page is experimental', async () => {
  const { page, stop } = await seedMatch([ENEMY, OWN])
  await openMatch(page)
  const mark = page.locator('main header.bar').getByRole('button', { name: say('match.experimental'), exact: true })
  await expect(mark).toBeVisible()
  await expect(mark).toHaveAccessibleDescription(say('match.experimental.meaning'))
  await expect(page.getByRole('tooltip').filter({ hasText: say('match.experimental.meaning') })).toBeHidden()
  await mark.focus()
  await expect(page.getByRole('tooltip').filter({ hasText: say('match.experimental.meaning') })).toBeVisible()
  await page.keyboard.press('Escape')
  await mark.hover()
  await expect(page.getByRole('tooltip').filter({ hasText: say('match.experimental.meaning') })).toBeVisible()

  // Results only.
  await toMatches(page)
  const form = page.getByRole('form', { name: say('matches.new'), exact: true })
  await form.getByRole('combobox', { name: say('matches.foe'), exact: true }).selectOption({ label: ENEMY.name })
  await form.getByLabel(say('matches.withDraft')).uncheck()
  await form.getByRole('button', { name: say('matches.new'), exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: say('match.title', { us: say('teams.own'), name: ENEMY.name }) })).toBeVisible()
  await expect(mark).toHaveCount(0)
  await stop()
})

test('@spec DRAFT-022.S1 DRAFT-022.S3 a champion I do not want is no short answer, and stands last in every list', async () => {
  const mine = [played(SYLAS, 30, 21), played(LEONA, 20, 8), played(AATROX, 15, 7)]
  const own: SeedTeam = { ...OWN, players: OWN.players.map((player) => (player.role === 'TOP' ? { ...player, me: true, games: [] } : player)) }
  const { page, stop } = await withSeed(async (folder, riot) => {
    await seedTeams(folder, riot, [ENEMY, own])
    await seedPublic(folder, PUBLIC)
    await seedMatches(folder, ENEMY.name, [{ days: 7, games: [{ log: NO_BANS }] }])
    // The games of the player of the app are those of the own account.
    const me = riot.player('Steinbock')
    let age = 0
    const ids = mine.flatMap(({ champion, games: count, wins }) =>
      Array.from({ length: count }, (_, n) => riot.play([me], { championId: champion, role: 'TOP', win: n < wins, against: { TOP: THRESH }, startedAt: Date.now() - ++age * 3_600_000 })),
    )
    await seed(folder, riot, [me], ids)
  })
  await openPreparation(page)
  await openAnswer(page, 'first')
  await expect(shorts(page).nth(3)).toContainText('Sylas')
  const before = await answerRow(page, /^Sylas/).innerText()

  await openSolo(page, 'Champion pool')
  await page.getByLabel('Status of Sylas', { exact: true }).selectOption({ label: 'Bad at it' })
  await expect(page.getByLabel('Status of Sylas', { exact: true })).toHaveValue('bad')
  await openPreparation(page)
  await expect(shorts(page)).toHaveCount(7)
  for (const short of await shorts(page).all()) await expect(short).not.toContainText('Sylas')
  await openAnswer(page, 'first')
  const all = answerBox(page).getByRole('button', { name: /^Show all/ })
  if (await all.count()) await all.click()
  const last = answerBox(page).locator('tbody tr').last()
  await expect(last).toContainText('Sylas')
  await expect(last.locator('.held')).toHaveText('Bad at it')
  // Its numbers are the same.
  expect((await last.innerText()).replace('Bad at it', '').match(/-?\d+\.\d/g)).toEqual(before.match(/-?\d+\.\d/g))
  await openAnswer(page, 'counter')
  await answerBox(page).getByLabel(say('draft.counter.choose')).selectOption({ label: 'Darius, Granitkopf (Top)' })
  const answers = answerBox(page).getByRole('table').first().locator('tbody tr')
  await expect(answers.last()).toContainText('Sylas')
  await expect(answers.last().locator('.held')).toHaveText('Bad at it')
  await openAnswer(page, 'left')
  await expect(answerRow(page, /^Top/).locator('.held')).toHaveText('Bad at it')
  await stop()
})

test('@spec NFR-INTL-001 DRAFT-023 DRAFT-024 the preparation fits, in English and in German, narrow and wide', async () => {
  test.setTimeout(120_000)
  const { app, page, stop } = await seedMatch([ENEMY, LATER, OWN])
  await openPreparation(page)
  await notes(page).fill(
    'Bans: Viktor, Jinx, Leona.\nHalm takes Ahri if Viktor is open, else Syndra.\n\nBot: we play Jinx and LeBlanc, Moos roams after level six.\nJungle: Zimtstern starts top side.\n\nWatch out\n- Quarz on Viktor\n- Firn plays far forward\n- their drake setup is early\n\nSecond game: keep Sylas for last.',
  )
  await expect(kept(page)).toHaveText(say('prep.saved'))
  await openAnswer(page, 'ban')
  await decided(page).fill('Viktor, Jinx, Leona')
  await expect.poll(async () => (await stored(page)).answers.ban).toBe('Viktor, Jinx, Leona')

  const shots = process.env.LTP_SHOTS
  const look = async (name: string, language: string) => {
    for (const [width, height] of [[960, 900], [1366, 768], [1920, 1080]] as const) {
      await resize(app, width, height)
      await expect.poll(() => page.evaluate(() => innerWidth)).toBe(width)
      await page.waitForTimeout(200)
      expect(await cutOff(page), `${language} ${name} at ${width}`).toEqual([])
      if (!shots) continue
      await page.screenshot({ path: `${shots}/${name}-${language}-${width}.png` })
      await page.locator('.page').evaluate((frame) => frame.scrollTo(0, frame.scrollHeight))
      await page.waitForTimeout(100)
      await page.screenshot({ path: `${shots}/${name}-${language}-${width}-end.png` })
      await page.locator('.page').evaluate((frame) => frame.scrollTo(0, 0))
    }
  }

  for (const language of ['en', 'de'] as const) {
    if (language === 'de') {
      await showGerman(page)
      await page.locator('[role=group] button', { hasText: /^Team$/ }).first().click()
      await page.locator('nav button', { hasText: TEXTS.de['nav.facts']! }).click()
      const second = page.locator('#an-second')
      await second.selectOption({ label: ENEMY.name })
      await page.getByRole('group', { name: TEXTS.de['ana.parts']! }).getByRole('button', { name: TEXTS.de['ana.part.prep']! }).click()
    }
    await expect(page.locator('[data-ask]')).toHaveCount(7)
    if ((await ask(page, 'ban').getAttribute('aria-expanded')) === 'false') await ask(page, 'ban').click()
    await expect(page.locator('.questions .body')).toBeVisible()
    await look('prep', language)
    for (const question of ['pair', 'counter', 'first', 'thin', 'lose', 'left'] as const) {
      await ask(page, question).click()
      await expect(page.locator('.questions .body')).toBeVisible()
      for (const width of [960, 1366, 1920]) {
        await resize(app, width, 900)
        await expect.poll(() => page.evaluate(() => innerWidth)).toBe(width)
        expect(await cutOff(page), `${language} ${question} at ${width}`).toEqual([])
      }
    }
    // No key stands in the place of a text.
    expect(await page.locator('main').innerText()).not.toMatch(/\b(prep|draft|ana)\.[a-z]+/)
    // With only one team.
    await page.locator('.an-team .x').click()
    await expect(page.locator('[data-ask]')).toHaveCount(0)
    await look('prep-one', language)
    await page.locator('#an-second').selectOption({ label: ENEMY.name })

    // The head of the draft page.
    await page.locator('nav button', { hasText: language === 'de' ? TEXTS.de['nav.matches']! : say('nav.matches') }).click()
    await page.locator('article.match').filter({ hasText: ENEMY.name }).locator('.end button').first().click()
    await expect(page.locator('main header.bar .experimental')).toBeVisible()
    await look('head', language)
    await page.locator('nav button', { hasText: language === 'de' ? TEXTS.de['nav.facts']! : say('nav.facts') }).click()
  }
  await stop()
})
