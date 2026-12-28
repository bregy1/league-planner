import { expect, test, type Page } from '@playwright/test'
import type { Question } from '../../src/core/draft'
import { seedPublic, type PublicPairs } from './seed'
import { answerBox, ask, openTeamPage, say, seedTeams, shoot, withSeed, type SeedTeam } from './teamSeed'

const [AATROX, AHRI, DARIUS, WUKONG, JARVAN, LEBLANC, NUNU, JINX, LEE] = [266, 103, 122, 62, 59, 7, 20, 222, 64] as const
const [YASUO, ZED, SYLAS, VIKTOR, LUX, SYNDRA, LEONA] = [157, 238, 517, 112, 99, 134, 89] as const

const ENEMY: SeedTeam = {
  kind: 'enemy',
  name: 'Alpenfalken',
  players: [
    { name: 'Granitkopf', role: 'TOP', games: [{ champion: DARIUS, games: 20, wins: 14 }, { champion: AATROX, games: 12, wins: 6 }, { champion: YASUO, games: 8, wins: 2 }] },
    { name: 'Lawine', role: 'JUNGLE', games: [{ champion: WUKONG, games: 12, wins: 6 }, { champion: JARVAN, games: 11, wins: 5 }, { champion: LEE, games: 7, wins: 3 }] },
    { name: 'Quarz', role: 'MIDDLE', games: [{ champion: VIKTOR, games: 30, wins: 20 }, { champion: ZED, games: 6, wins: 2 }] },
    { name: 'Firn', role: 'BOTTOM', games: [{ champion: JINX, games: 16, wins: 9 }, { champion: LUX, games: 10, wins: 5 }] },
    { name: 'Nebelhorn', role: 'UTILITY', games: [{ champion: LEONA, games: 15, wins: 8 }, { champion: LEBLANC, games: 10, wins: 5 }] },
    { name: 'Murmel', role: 'JUNGLE', substitute: true, games: [{ champion: NUNU, games: 20, wins: 14 }, { champion: AHRI, games: 10, wins: 4 }] },
  ],
  together: [{ players: ['Firn', 'Nebelhorn'], champions: [JINX, LEONA], games: 10, wins: 7 }],
}
/** The match after that one. One player is known, and nothing stands out. */
const LATER: SeedTeam = {
  kind: 'enemy',
  name: 'Bergwoelfe',
  inDays: 12,
  players: [{ name: 'Fossil', role: 'TOP', games: [AATROX, DARIUS, YASUO].map((champion) => ({ champion, games: 10, wins: 5 })) }],
}
const OWN: SeedTeam = {
  kind: 'own',
  name: 'own',
  players: [
    { name: 'Steinbock', role: 'TOP', games: [{ champion: SYLAS, games: 20, wins: 12 }, { champion: LEONA, games: 10, wins: 3 }] },
    { name: 'Zimtstern', role: 'JUNGLE', games: [{ champion: LUX, games: 20, wins: 10 }, { champion: LUX, games: 10, wins: 8, against: { MIDDLE: VIKTOR } }] },
    { name: 'Halm', role: 'MIDDLE', games: [{ champion: AHRI, games: 20, wins: 12 }, { champion: SYNDRA, games: 15, wins: 8 }] },
    { name: 'Arve', role: 'BOTTOM', games: [{ champion: JINX, games: 20, wins: 12 }, { champion: AHRI, games: 12, wins: 6 }] },
    { name: 'Moos', role: 'UTILITY', games: [{ champion: LEBLANC, games: 20, wins: 11 }, { champion: NUNU, games: 12, wins: 6 }] },
  ],
  together: [{ players: ['Arve', 'Moos'], champions: [JINX, LEBLANC], games: 12, wins: 9 }],
}

/** Both sources say the same with 9,000 games, so a matchup is 0.9 times these points (ADR-0005). */
const even = Object.fromEntries([AATROX, AHRI, DARIUS, WUKONG, JARVAN, LEBLANC, NUNU, JINX, LEE, YASUO, ZED, VIKTOR, LUX, LEONA].map((id) => [id, [0, 0]])) as Record<number, [number, number]>
const PUBLIC: PublicPairs = [
  [SYLAS, 'TOP', { ...even, [DARIUS]: [-5, -5] }],
  [LEONA, 'TOP', { ...even, [DARIUS]: [-5, -5] }],
  [LUX, 'JUNGLE', even],
  [AHRI, 'MIDDLE', { ...even, [VIKTOR]: [3, 3] }],
  [SYNDRA, 'MIDDLE', even],
  [JINX, 'BOTTOM', { ...even, [LUX]: [2, 2] }],
  [AHRI, 'BOTTOM', even],
  [LEBLANC, 'UTILITY', even],
  [NUNU, 'UTILITY', even],
]
const seedMatch = (teams: SeedTeam[]) =>
  withSeed(async (folder, riot) => {
    await seedTeams(folder, riot, teams)
    await seedPublic(folder, PUBLIC)
  })

const nameOf = (question: string) => say('draft.answer', { question })
const row = (page: Page, text: RegExp) => answerBox(page).getByRole('row', { name: text })
const rows = (page: Page) => answerBox(page).getByRole('row').filter({ has: page.getByRole('rowheader') })
/** The button that marks a champion as gone, for both teams. */
const markGone = (page: Page, name: string) => page.getByRole('button', { name: `Mark ${name} as gone` }).first().click()
const isOpen = (page: Page, question: Question) => expect(ask(page, question)).toHaveAttribute('aria-pressed', 'true')

test('@spec DRAFT-001.S1 DRAFT-001.S2 DRAFT-002.S1 DRAFT-002.S2 DRAFT-002.S3 DRAFT-002.S4 DRAFT-002.S5 the questions with their short answers, and what we draft as a pair', async () => {
  const { app, page, stop } = await seedMatch([ENEMY, LATER, OWN])
  await openTeamPage(page, 'Draft')
  await expect(page.getByRole('region', { name: say('draft.asks') }).getByRole('button', { name: /\?/ })).toHaveText([
    /What do we ban\?/,
    /What do we draft botlane\?/,
    /How do we counter .+\?/,
    /What do we pick first\?/,
    /Where are they thin\?\s*Mid: 1 known champion$/,
    /What could they ban from us\?/,
    /What is left for the next game\?\s*Zimtstern has 1 left$/,
  ])
  await isOpen(page, 'ban')
  await expect(answerBox(page)).toHaveAccessibleName(nameOf('What do we ban?'))

  // They play Jinx and Leona most, so ours cannot be Jinx.
  await ask(page, 'pair').click()
  await isOpen(page, 'pair')
  const foe = (role: string) => answerBox(page).getByRole('combobox', { name: say('draft.pair.foe', { role }) })
  await expect(foe('Bot').locator('option:checked')).toHaveText('Jinx')
  await expect(foe('Support').locator('option:checked')).toHaveText('Leona')
  await expect(rows(page)).toHaveCount(2)
  await expect(row(page, /Jinx/)).toHaveCount(0)
  await shoot(app, page, 'draft-pair')

  /*
   * Against Lux it is one of ours. Jinx is good against her: 0.9 x 2 = 1.8, half of it for the two together.
   * Played together: 12 games, 9 won.
   */
  await foe('Bot').selectOption({ label: 'Lux' })
  await expect(rows(page)).toHaveCount(4)
  await expect(rows(page).first()).toHaveText(/Jinx\s*LeBlanc\s*\d\d[.,]\d\s*\+0[.,]9\s*9 of 12\s*\d\d[.,]\d$/)
  await expect(answerBox(page).getByRole('heading', { level: 2 })).toHaveText('Jinx + LeBlanc')
  await expect(ask(page, 'pair')).toContainText('Jinx + LeBlanc')
  await expect(row(page, /Ahri Nunu/)).toContainText('new')

  await answerBox(page).getByRole('button', { name: 'Jungle and mid' }).click()
  await expect(ask(page, 'pair')).toHaveText(/What do we draft jungle and mid\?\s*Lux \+ Ahri/)
  await expect(rows(page)).toHaveText([/Lux\s*Ahri/, /Lux\s*Syndra/])

  // The question stays open while the app is open.
  await openTeamPage(page, 'Teams')
  await openTeamPage(page, 'Draft')
  await isOpen(page, 'pair')
  await expect(rows(page)).toHaveText([/Lux\s*Ahri/, /Lux\s*Syndra/])
  await stop()
})

test('@spec DRAFT-001.S3 DRAFT-001.S5 DRAFT-003.S1 DRAFT-004.S1 DRAFT-004.S2 DRAFT-005.S1 DRAFT-006.S1 DRAFT-006.S2 DRAFT-007.S1 the other questions, and how they follow what is gone', async () => {
  const { app, page, stop } = await seedMatch([ENEMY, OWN])
  await openTeamPage(page, 'Draft')

  // "They picked Viktor": the lane first, then who else has done well against him.
  const field = page.getByRole('combobox', { name: say('comparison.find') })
  await field.fill('vik')
  await field.press('Enter')
  await isOpen(page, 'counter')
  await expect(ask(page, 'counter')).toHaveText(/How do we counter Viktor\?\s*Ahri, Halm$/)
  await expect(answerBox(page)).toContainText(/Ahri\s*the best answer of Halm\s*\+2[.,]7 in the lane/)
  await expect(answerBox(page).getByRole('table').nth(1).getByRole('row')).toHaveText([/^Lux\s*Zimtstern, Jungle\s*8 of 10 won$/])
  await shoot(app, page, 'draft-counter')

  // Nine champions with 10 games or more. Sylas is hard against Darius: 0.9 x -5 = -4.5.
  await ask(page, 'first').click()
  await answerBox(page).getByRole('button', { name: 'Show all 9' }).click()
  await expect(rows(page)).toHaveCount(9)
  await expect(row(page, /^Sylas/)).toHaveText(/Steinbock, Top.*[-−]4[.,]5\s*Darius$/)
  await expect(ask(page, 'first')).toContainText((await answerBox(page).getByRole('heading', { level: 2 }).textContent())!)
  await shoot(app, page, 'draft-first')

  await ask(page, 'thin').click()
  await expect(answerBox(page).getByRole('listitem')).toHaveText([
    /^Quarz, Mid\s*83%\s*Viktor, 1 with 10\+ games · good answers to 83% of the games$/,
    /^Firn, Bot\s*72%\s*Jinx, 2 with/,
    /^Nebelhorn, Support\s*71%\s*Leona, 2 with/,
    /^Granitkopf, Top\s*50%\s*Darius, 2 with 10\+ games · good answers to 0% of the games$/,
    /^Lawine, Jungle\s*40%\s*Wukong, 2 with/,
  ])
  await shoot(app, page, 'draft-thin')

  await ask(page, 'lose').click()
  await answerBox(page).getByRole('button', { name: 'Show all 9' }).click()
  await expect(row(page, /^Lux/)).toHaveText(/Zimtstern, Jungle\s*100%\s*[-−]?\d+\s*none$/)
  await expect(row(page, /^Jinx/)).toHaveText(/Arve, Bot\s*73%\s*[-−]?\d+\s*Ahri$/)
  await shoot(app, page, 'draft-lose')

  await ask(page, 'left').click()
  await expect(row(page, /^Bot/)).toHaveText(/^Bot\s*Jinx\s*Ahri\s*Jinx\s*Lux$/)
  await markGone(page, 'Jinx')
  await expect(row(page, /^Bot/)).toHaveText(/^Bot\s*Ahri\s*Lux$/)
  await expect(answerBox(page)).toContainText('Gone: Jinx')
  await markGone(page, 'Lux')
  await expect(ask(page, 'left')).toContainText('Zimtstern has 0 left')
  await expect(row(page, /^Bot/)).toHaveText(/^Bot\s*Ahri\s*none$/)
  await shoot(app, page, 'draft-left')
  // Viktor was asked about. Once he is gone, the question goes on to the next one, unless his details are open.
  await markGone(page, 'Viktor')
  await expect(ask(page, 'counter')).not.toContainText('Viktor')
  await ask(page, 'counter').click()
  await expect(page.getByRole('complementary', { name: /^Details: / })).toBeVisible()
  await expect(page.getByRole('complementary', { name: 'Details: Viktor' })).toHaveCount(0)
  const next = (await answerBox(page).getByRole('heading', { level: 2 }).textContent())!
  await expect(ask(page, 'counter')).toContainText(say('draft.ask.counter', { name: next }))
  await answerBox(page).getByRole('button', { name: say('comparison.gone.mark', { name: next }) }).click()
  await expect(ask(page, 'counter')).toHaveText(new RegExp(`${next}\\?\\s*gone$`))
  await expect(page.getByRole('complementary', { name: `Details: ${next}` })).toBeVisible()

  // With the substitute there is another champion to answer, and the short answers follow.
  const before = await ask(page, 'ban').textContent()
  await page.getByRole('button', { name: say('comparison.substitute.play', { name: 'Murmel' }) }).click()
  await ask(page, 'thin').click()
  await expect(answerBox(page).getByRole('listitem').filter({ hasText: 'Murmel, Jungle' })).toContainText('Nunu & Willump')
  await expect(answerBox(page).getByRole('listitem').filter({ hasText: 'Lawine' })).toHaveCount(0)
  expect(await ask(page, 'ban').textContent()).not.toBe(before)
  await stop()
})

test('@spec DRAFT-008.S4 SCOUT-014.S5 without games of theirs, and with too few for a ban value', async () => {
  const quiet: SeedTeam = { ...LATER, name: 'Silberdisteln', players: [{ name: 'Fossil', role: 'TOP', games: [] }] }
  const few: SeedTeam = { ...LATER, inDays: 14, players: [{ name: 'Marder', role: 'TOP', games: [{ champion: DARIUS, games: 8, wins: 4 }, { champion: AATROX, games: 30, wins: 15 }] }] }
  const { page, stop } = await seedMatch([quiet, few, OWN])
  await openTeamPage(page, 'Overview')
  const main = page.getByRole('main')
  await expect(main).toContainText(say('facts.empty'))
  await expect(main).not.toContainText(say('facts.follow'))
  await openTeamPage(page, 'Draft')
  await expect(ask(page, 'counter')).toContainText(say('draft.missing.them'))
  await expect(ask(page, 'thin')).toContainText(say('draft.missing.them'))

  await page.getByLabel('Enemy team').selectOption({ index: 1 })
  await page.getByRole('list', { name: 'Their champions: Marder' }).getByRole('button', { name: /^Darius, / }).click()
  await expect(answerBox(page)).toContainText(/Sylas\s*(the best answer of|the least bad for) Steinbock/)
  await expect(answerBox(page)).toContainText(say('comparison.tooFew'))
  await stop()
})

/** The words of a fact, without the marks for the bold part. */
const fact = (key: string, values: Record<string, string | number>) => say(key, values).replaceAll(/<\/?b>/g, '')

test('@spec DRAFT-008.S1 DRAFT-008.S2 DRAFT-008.S3 DRAFT-008.S5 DRAFT-008.S6 facts to read, each with a way to its question', async () => {
  const { app, page, stop } = await seedMatch([ENEMY, LATER, OWN])
  await openTeamPage(page, 'Overview')
  const main = page.getByRole('main')
  const filter = (name: string) => page.getByRole('group', { name: say('facts.about') }).getByRole('button', { name })
  const entry = (text: string) => main.getByRole('listitem').filter({ hasText: text })
  const viktor = fact('facts.one', { name: 'Quarz', champion: 'Viktor', share: '83%' })
  const noAnswer = fact('facts.noAnswer', { name: 'Steinbock', champion: 'Darius', share: '50%', other: 'Granitkopf' })
  const practised = "Arve and Moos won 9 of 12 games with Jinx and LeBlanc."
  const together = "Firn and Nebelhorn played 10 games together in the last 30 days."

  // Three of them play one champion in half of the games or more. Jinx and Darius are worth a ban for sure. Viktor only probably, so he comes after them although his share is higher.
  await expect(page.getByRole('region', { name: say('facts.first') })).toContainText(fact('facts.one', { name: 'Firn', champion: 'Jinx', share: '72%' }))
  await expect(main.getByRole('listitem').nth(0)).toContainText(fact('facts.one', { name: 'Granitkopf', champion: 'Darius', share: '50%' }))
  await expect(main.getByRole('listitem').nth(1)).toContainText(viktor)
  await expect(entry(viktor)).toContainText(`Them · ${say('facts.one.why.maybeBan')}`)
  for (const text of [noAnswer, practised, together, 'Both teams play']) await expect(entry(text)).toHaveCount(1)
  await expect(entry('If Murmel plays instead of Lawine, expect')).toContainText('Nunu & Willump')
  await shoot(app, page, 'facts')

  const numberOf = async (name: string) => Number((await filter(name).textContent())!.replace(/\D/g, ''))
  const shown = async () => (await main.getByRole('listitem').count()) + (await page.getByRole('region', { name: say('facts.first') }).count())
  expect(await numberOf('All')).toBe((await numberOf('About them')) + (await numberOf('About us')) + (await numberOf('About both')))
  expect(await shown()).toBe(await numberOf('All'))
  await filter('About us').click()
  await expect(filter('About us')).toHaveAttribute('aria-pressed', 'true')
  await expect(main).toContainText(practised)
  await expect(main).not.toContainText(viktor)
  expect(await shown()).toBe(await numberOf('About us'))
  await filter('All').click()

  // To the champion the fact is about, and to the pair.
  await entry(noAnswer).getByRole('button', { name: 'Counter Darius' }).click()
  await isOpen(page, 'counter')
  await expect(page.getByRole('complementary', { name: 'Details: Darius' })).toBeVisible()
  await openTeamPage(page, 'Overview')
  await entry(practised).getByRole('button', { name: 'Best pairs' }).click()
  await isOpen(page, 'pair')
  await expect(answerBox(page).getByRole('button', { name: 'Bot and support' })).toHaveAttribute('aria-pressed', 'true')
  // The pair of the fact is there, against champions that leave it free.
  await expect(row(page, /^Jinx\s*LeBlanc/)).toBeVisible()
  await expect(answerBox(page).getByRole('combobox', { name: say('draft.pair.foe', { role: 'Bot' }) }).locator('option:checked')).toHaveText('Lux')

  // What is gone in one game changes no fact, but another player does.
  await markGone(page, 'Viktor')
  await expect(page.getByText('1 gone', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: say('comparison.substitute.play', { name: 'Murmel' }) }).click()
  await openTeamPage(page, 'Overview')
  await expect(main).toContainText(viktor)
  await expect(entry('If Lawine plays instead of Murmel, expect')).toHaveCount(1)

  // Another enemy team, on both pages.
  await page.getByLabel('Enemy team').selectOption({ index: 1 })
  await expect(main).not.toContainText('Quarz')
  await openTeamPage(page, 'Draft')
  await expect(page.getByLabel('Enemy team').locator('option:checked')).toContainText('Bergwoelfe')
  await expect(page.getByRole('list', { name: 'Their champions: Fossil' })).toBeVisible()
  await stop()
})

test('@spec DRAFT-001.S4 DRAFT-008.S4 without an own team, and when nothing stands out', async () => {
  const { app, page, stop } = await seedMatch([LATER])
  await openTeamPage(page, 'Overview')
  const main = page.getByRole('main')
  await expect(main).toContainText(say('facts.none.title'))
  await expect(main).toContainText('Your own team is missing')
  await expect(main).not.toContainText(say('facts.empty'))
  await shoot(app, page, 'facts-none')
  await page.getByRole('button', { name: say('facts.toDraft') }).click()

  // What needs only the enemy is answered.
  await expect(ask(page, 'thin')).toContainText('Top: 3 known champions')
  for (const question of ['pair', 'counter', 'first', 'lose', 'left'] as const) {
    await expect(ask(page, question)).toContainText(say('draft.missing.noOwn'))
    await ask(page, question).click()
    await isOpen(page, question)
    await expect(answerBox(page)).toBeVisible()
  }
  await ask(page, 'first').click()
  await expect(answerBox(page)).toContainText(say('draft.missing.noOwn.text'))
  // The champions they have left are shown all the same.
  await ask(page, 'left').click()
  await expect(row(page, /^Top/)).toHaveText(/^Top\s*Aatrox\s*Darius\s*Yasuo$/)
  await shoot(app, page, 'draft-no-own')
  await stop()
})
