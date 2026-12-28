import { expect, test, type Page } from '@playwright/test'
import { QUESTIONS } from '../../src/core/draft'
import { connect, launch, newFolder, startFakeRiot } from './helpers'
import { seedPublic, type PublicPairs } from './seed'
import { answerBox, ask, cutOff, enterEnemy, openTeamPage, resize, say, seedTeams, TEXTS, shoot, showGerman, teamLoaded, withSeed, type SeedTeam } from './teamSeed'

const [AATROX, AHRI, DARIUS, WUKONG, JARVAN, NUNU, LEE, LEONA, SYNDRA, LUX, SYLAS, YASUO, ZED, THRESH] = [266, 103, 122, 62, 59, 20, 64, 89, 134, 99, 517, 157, 238, 412] as const

const ENEMY: SeedTeam = {
  kind: 'enemy',
  name: 'Alpenfalken',
  players: [
    {
      name: 'Granitkopf',
      role: 'TOP',
      rank: { tier: 'GOLD', rank: 'II', leaguePoints: 45 },
      games: [{ champion: DARIUS, games: 20, wins: 14 }, { champion: AATROX, games: 12, wins: 6 }, { champion: YASUO, games: 8, wins: 2 }],
    },
    { name: 'Lawine', role: 'JUNGLE', games: [{ champion: WUKONG, games: 12, wins: 11 }, { champion: JARVAN, games: 11, wins: 5 }, { champion: LEE, games: 7, wins: 3 }] },
    { name: 'Nebelhorn', role: 'UTILITY', games: [{ champion: THRESH, games: 9, wins: 5 }, { champion: ZED, games: 5, wins: 3, role: 'MIDDLE', daysAgo: 40 }] },
    { name: 'Murmel', role: 'JUNGLE', substitute: true, games: [{ champion: NUNU, games: 20, wins: 14 }, { champion: AHRI, games: 10, wins: 4 }] },
  ],
}

const OWN: SeedTeam = {
  kind: 'own',
  name: 'own',
  players: [
    { name: 'Steinbock', role: 'TOP', rank: { tier: 'PLATINUM', rank: 'IV', leaguePoints: 3 }, games: [{ champion: LEONA, games: 20, wins: 12 }, { champion: SYLAS, games: 10, wins: 3 }] },
    { name: 'Zimtstern', role: 'JUNGLE', games: [{ champion: LUX, games: 30, wins: 18 }, { champion: AHRI, games: 5, wins: 5 }] },
    { name: 'Kiesel', role: 'TOP', substitute: true, games: [{ champion: SYNDRA, games: 30, wins: 18 }] },
  ],
}

/**
 * Both sources say the same with 9,000 games, so a matchup is 0.9 times these points (ADR-0005). Every champion wins half of
 * its games in general, so the general strength is 0.
 */
const even = Object.fromEntries([DARIUS, AATROX, YASUO, WUKONG, JARVAN, LEE, NUNU, AHRI].map((id) => [id, [0, 0]])) as Record<number, [number, number]>
const PUBLIC: PublicPairs = [
  [LEONA, 'TOP', { ...even, [DARIUS]: [-5, -5], [AATROX]: [3, 3] }],
  [SYLAS, 'TOP', { ...even, [DARIUS]: [-5, -5] }],
  [SYNDRA, 'TOP', even],
  [LUX, 'JUNGLE', even],
  [AHRI, 'JUNGLE', even],
]

const seedMatch = () =>
  withSeed(async (folder, riot) => {
    await seedTeams(folder, riot, [ENEMY, OWN])
    await seedPublic(folder, PUBLIC)
  })

const board = (page: Page) => page.getByRole('region', { name: say('comparison.board') })
const lane = (page: Page, role: string) => board(page).getByRole('region', { name: role, exact: true })
const list = (page: Page, player: string, side: 'Their' | 'Our' = 'Their') => page.getByRole('list', { name: `${side} champions: ${player}` })
/** The champion on the board; its name leads what is read out. */
const champion = (page: Page, player: string, name: string, side: 'Their' | 'Our' = 'Their') =>
  list(page, player, side).getByRole('button', { name: new RegExp(`^${name}, `) })
const strip = (page: Page) => page.getByRole('region', { name: say('comparison.bans') })
/** A card says one of the two verdicts. */
const banCards = (page: Page) =>
  strip(page).getByRole('button').filter({ hasText: new RegExp([say('comparison.worth'), say('comparison.probably')].join('|').replaceAll('.', '\\.')) })
const details = (page: Page, name: string) => page.getByRole('complementary', { name: `Details: ${name}` })
/** A row of the two-column lists in the details. */
const term = (page: Page, name: string, label: string) => details(page, name).locator(`dt:has-text("${label}") + dd`)
const answerRows = (page: Page, name: string) => details(page, name).getByRole('table').first().getByRole('row').filter({ has: page.getByRole('rowheader') })

test('@spec SCOUT-012.S1 SCOUT-012.S3 SCOUT-012.S4 SCOUT-012.S5 SCOUT-012.S7 SCOUT-014.S5 SCOUT-015.S1 SCOUT-015.S3 SCOUT-016.S1 SCOUT-016.S2 SCOUT-016.S3 SCOUT-016.S4 SCOUT-017.S1 the bans, the board and the details show the numbers worked out from the games', async () => {
  const { app, page, stop } = await seedMatch()
  await openTeamPage(page, 'Draft')

  /*
   * Granitkopf: 40 games, 22 won (55%). Darius 20/14, Aatrox 12/6, Yasuo 8/2. Estimates (ADR-0005): 57.2, 53.6, 51.3.
   * Steinbock answers (own estimate + matchup): vs Darius Leona 51.4 - 4.5 = 46.9, Sylas 47.0 - 4.5 = 42.5;
   * vs Aatrox Leona 51.4 + 2.7 = 54.1; vs Yasuo Leona 51.4.
   * Darius: share 50%. Better 57.2 - (12 x 53.6 + 8 x 51.3) / 20 = 4.6. Harder (12 x 54.1 + 8 x 51.4) / 20 - 46.9 = 6.1.
   * Value 0.5 x (4.6 + 6.1) = 5.3, range 5.3 -+ 8 x 0.5 = 1.3 to 9.3: shown +5, worth.
   * Lawine: 30 games, 19 won. Wukong 12/11 (40%), Jarvan IV 11/5 (37%), Lee Sin 7/3. Estimates 65.5, 60.6, 60.2.
   * Lux answers all of them alike, so only "better" counts: Wukong 65.5 - (11 x 60.6 + 7 x 60.2) / 18 = 5.1; x 0.4 = 2.0,
   * range -1.2 to 5.2: shown +2, probably. Jarvan IV comes out below 0, Aatrox too.
   */
  await expect(banCards(page)).toHaveCount(2)
  const [darius, wukong] = [banCards(page).nth(0), banCards(page).nth(1)]
  await expect(darius).toContainText(/Darius.*Granitkopf, Top.*\+5.*Worth a ban\. 50% of their games, better on it than on their other champions, harder for Steinbock\./s)
  await expect(wukong).toContainText(/Wukong.*Lawine, Jungle.*\+2.*Probably worth a ban, not certain\. 40% of their games, better on it than on their other champions\./s)
  await expect(answerBox(page)).toContainText(`Jarvan IV${say('comparison.free', { share: '37%', name: 'Lawine', reason: say('comparison.free.notBetter') })}`)
  await expect(answerBox(page)).toContainText(`Thresh${say('comparison.free', { share: '100%', name: 'Nebelhorn', reason: say('comparison.free.tooFew', { n: 9 }) })}`)
  await expect(answerBox(page)).toContainText(say('comparison.bans.rest'))
  await expect(strip(page).getByRole('listitem').filter({ hasText: 'Aatrox' })).toHaveCount(0)

  // Both teams side by side, the champions by share.
  const shares = list(page, 'Granitkopf').getByRole('button', { name: /% of the games/ })
  for (const [i, begins] of [/^Darius, 50%/, /^Aatrox, 30%/, /^Yasuo, 20%/].entries()) await expect(shares.nth(i)).toHaveAccessibleName(begins)
  await expect(champion(page, 'Granitkopf', 'Darius')).toHaveAccessibleName('Darius, 50% of the games, 20 games, 70% won, ban')
  // Before the last 14 days Nebelhorn played only Zed. Nothing is known from before about Granitkopf.
  await expect(champion(page, 'Nebelhorn', 'Thresh')).toContainText('new')
  await expect(champion(page, 'Granitkopf', 'Darius')).not.toContainText('new')
  await expect(champion(page, 'Granitkopf', 'Yasuo')).toHaveAccessibleDescription(/Few games: under 10\./)
  await expect(champion(page, 'Steinbock', 'Leona', 'Our')).toHaveAccessibleName('Leona, 67% of the games, 20 games, 60% won')
  await expect(lane(page, 'Top')).toContainText(/them\s*Gold II\s*40 games\s*us\s*Platinum IV\s*30 games/)
  await expect(lane(page, 'Support')).toContainText('also Mid: Zed')
  await expect(lane(page, 'Support')).toContainText('Nobody plays this role yet.')
  await expect(lane(page, 'Mid')).toContainText('Nobody plays this role yet.')
  await expect(board(page)).toContainText('Win rates are against players of their own rank.')

  // The first ban is the large answer, and the champion that the question about counters begins with.
  await expect(answerBox(page)).toContainText(/Darius\s*\+5\s*ban value\s*Worth a ban\./)
  await expect(ask(page, 'ban')).toHaveText(/What do we ban\?\s*Darius, then Wukong/)
  await expect(ask(page, 'counter')).toHaveText(/How do we counter Darius\?\s*No good answer, Leona at best/)
  await ask(page, 'counter').click()
  await expect(champion(page, 'Granitkopf', 'Darius')).toHaveAttribute('aria-pressed', 'true')
  await expect(details(page, 'Darius')).toContainText(/Leona\s*the least bad for Steinbock\s*[-−]4[.,]5 in the lane/)
  await expect(details(page, 'Darius')).toContainText(/What a ban takes away\s*Worth a ban\./)
  await expect(term(page, 'Darius', 'Share of their games')).toHaveText('50%')
  await expect(term(page, 'Darius', 'Better on it than on their other champions')).toHaveText(/^\+4[.,]6$/)
  await expect(term(page, 'Darius', 'Harder for Steinbock')).toHaveText(/^\+6[.,]1$/)
  await expect(term(page, 'Darius', 'Ban value: share')).toHaveText('+5')
  await expect(term(page, 'Darius', 'Likely between')).toHaveText('+1 and +9')
  await expect(answerRows(page, 'Darius')).toHaveText([/^Leona\s*20 games, best\s*51[.,]4\s*[-−]4[.,]5\s*46[.,]9$/, /^Sylas\s*10 games\s*47[.,]0\s*[-−]4[.,]5\s*42[.,]5$/])
  await expect(term(page, 'Darius', 'Ranked games in this role')).toHaveText('20')
  await expect(term(page, 'Darius', 'Win rate')).toHaveText('70%')
  await expect(term(page, 'Darius', 'In the last 14 days')).toHaveText('20')
  await expect(term(page, 'Darius', 'Last played')).toHaveText('today')
  await expect(details(page, 'Darius')).toContainText(/Granitkopf#EUW\s*Gold II/)
  await shoot(app, page, 'comparison-first')

  // An answer with few games stands after the others, although its total is higher (65.0 against 64.3).
  await ask(page, 'ban').click()
  await wukong.click()
  await expect(details(page, 'Wukong')).toContainText(/Lux\s*the best answer of Zimtstern\s*0[.,]0 in the lane/)
  await expect(answerRows(page, 'Wukong')).toHaveText([/^Lux\s*30 games, best.*64[.,]3$/, /^Ahri\s*5 games, few.*65[.,]0$/])

  // Our own champion: good against the one opponent whose matchup is +2 or more.
  await champion(page, 'Steinbock', 'Leona', 'Our').click()
  await expect(details(page, 'Leona')).toContainText('Good against 1 of 3 champions of Granitkopf')
  await expect(answerRows(page, 'Leona')).toHaveText([/^Aatrox\s*\+2[.,]7\s*54[.,]1\s*\+ good$/, /^Yasuo\s*0[.,]0\s*51[.,]4\s*even$/, /^Darius\s*[-−]4[.,]5\s*46[.,]9\s*- hard$/])
  await shoot(app, page, 'comparison-own-champion')
  await stop()
})

test('@spec SCOUT-014.S2 SCOUT-015.S3 SCOUT-015.S4 SCOUT-018.S1 SCOUT-018.S2 SCOUT-018.S3 SCOUT-018.S4 SCOUT-019.S1 SCOUT-019.S2 champions that are gone, found with the search and marked with G', async () => {
  const { app, page, stop } = await seedMatch()
  await openTeamPage(page, 'Draft')

  // The keyboard is on the board.
  await champion(page, 'Granitkopf', 'Darius').click()
  await page.keyboard.press('g')
  await expect(page.getByText('1 gone', { exact: true })).toBeVisible()
  await expect(champion(page, 'Granitkopf', 'Darius')).toHaveAccessibleName('Darius, gone')
  await expect(details(page, 'Darius')).toContainText('nobody can play it any more')
  await expect(details(page, 'Darius').getByRole('table')).toHaveCount(0)
  // Aatrox now has 12 of the 20 games left. It is no better than the rest, and Leona is good against it.
  await expect(champion(page, 'Granitkopf', 'Aatrox')).toHaveAccessibleName(/^Aatrox, 60% of the games/)
  await ask(page, 'ban').click()
  await expect(banCards(page)).toHaveText([/Wukong/])
  await expect(answerBox(page)).toContainText(`Aatrox${say('comparison.free', { share: '60%', name: 'Granitkopf', reason: say('comparison.free.answer', { answer: 'Leona' }) })}`)
  await expect(answerBox(page)).toContainText(`Yasuo${say('comparison.free', { share: '40%', name: 'Granitkopf', reason: say('comparison.free.tooFew', { n: 8 }) })}`)

  const search = page.getByRole('combobox', { name: say('comparison.find') })
  await search.fill('wuk')
  await search.press('Enter')
  await expect(champion(page, 'Lawine', 'Wukong')).toBeFocused()
  await expect(details(page, 'Wukong')).toBeVisible()
  await page.keyboard.press('g')
  await expect(page.getByText('2 gone', { exact: true })).toBeVisible()
  await ask(page, 'ban').click()
  await expect(answerBox(page)).toContainText(say('comparison.bans.none'))
  await expect(banCards(page)).toHaveCount(0)
  await expect(champion(page, 'Lawine', 'Jarvan IV')).toHaveAccessibleName(/^Jarvan IV, 61% of the games/)
  await shoot(app, page, 'comparison-gone')

  await openTeamPage(page, 'Teams')
  await openTeamPage(page, 'Draft')
  await expect(page.getByText('2 gone', { exact: true })).toBeVisible()
  await expect(champion(page, 'Lawine', 'Wukong')).toHaveAccessibleName('Wukong, gone')

  // "back" for one, "Reset" for the rest, and everything is as before.
  await list(page, 'Lawine').getByRole('button', { name: 'Wukong back' }).click()
  await expect(champion(page, 'Lawine', 'Wukong')).toHaveAccessibleName(/^Wukong, 40% of the games/)
  await expect(page.getByText('1 gone', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Reset' }).click()
  await expect(page.getByText(/\d gone/)).toHaveCount(0)
  await expect(champion(page, 'Granitkopf', 'Darius')).toHaveAccessibleName(/50% of the games.*ban$/)
  await expect(banCards(page)).toHaveText([/Darius/, /Wukong/])

  await page.getByRole('combobox', { name: say('comparison.find') }).fill('lee')
  await page.keyboard.press('Enter')
  await expect(champion(page, 'Lawine', 'Lee Sin')).toHaveAttribute('aria-pressed', 'true')
  await expect(details(page, 'Lee Sin')).toContainText("Zimtstern's answers")
  await expect(answerRows(page, 'Lee Sin').first()).toContainText('Lux')
  await page.getByRole('combobox', { name: say('comparison.find') }).fill('Viktor')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('search')).toContainText('Viktor: not on the board')
  await expect(details(page, 'Lee Sin')).toBeVisible()

  // A G that is typed into the field marks nothing.
  await page.getByRole('combobox', { name: say('comparison.find') }).pressSequentially('g')
  await expect(page.getByText(/\d gone/)).toHaveCount(0)
  await stop()
})

test('@spec SCOUT-020.S1 SCOUT-020.S2 SCOUT-019.S3 SCOUT-014 playing with a substitute, theirs and ours', async () => {
  const { app, page, stop } = await seedMatch()
  await openTeamPage(page, 'Draft')
  await expect(banCards(page)).toHaveText([/Darius/, /Wukong/])

  /*
   * Murmel: 30 games, 18 won. Nunu 20/14, Ahri 10/4. 67% on one champion with 30 games costs the other one 6 x 0.83 x 0.5 = 2.5:
   * Ahri 54.8, Nunu 61.4. Value 0.67 x (61.4 - 54.8) = 4.4: shown +4 (without the one-trick rule it would be +3).
   */
  await lane(page, 'Jungle').getByRole('button', { name: say('comparison.substitute.play', { name: 'Murmel' }) }).click()
  await expect(banCards(page)).toHaveText([/Darius.*\+5/s, /Nunu & Willump.*Murmel, Jungle.*\+4.*Probably/s])
  await expect(champion(page, 'Murmel', 'Nunu & Willump')).toHaveAccessibleName(/67% of the games/)
  await expect(list(page, 'Lawine')).toHaveCount(0)
  await expect(lane(page, 'Jungle')).toContainText('substitute')
  await banCards(page).nth(1).click()
  await expect(term(page, 'Nunu & Willump', 'Likely between')).toHaveText(/^[-−]1 and \+10$/)

  await ask(page, 'ban').click()
  // Our substitute: Syndra answers, with the same total against all, so Darius is only as much worth as they are better on it.
  await lane(page, 'Top').getByRole('button', { name: say('comparison.substitute.play', { name: 'Kiesel' }) }).click()
  await expect(banCards(page)).toHaveText([/Nunu & Willump.*\+4/s, /Darius.*\+2.*Probably.*better on it than on their other champions\./s])
  await banCards(page).nth(1).click()
  await expect(answerRows(page, 'Darius')).toHaveText([/^Syndra\s*30 games, best/])
  await expect(term(page, 'Darius', 'Harder for Kiesel')).toHaveText(/^0[.,]0$/)
  await expect(list(page, 'Kiesel', 'Our')).toBeVisible()
  // spec: SCOUT-012.S4 — Murmel and Zimtstern both play Ahri.
  await expect(champion(page, 'Murmel', 'Ahri')).toHaveAccessibleDescription(/Both teams play it\./)
  await shoot(app, page, 'comparison-substitutes')
  const search = page.getByRole('combobox', { name: say('comparison.find') })
  await search.fill('ahr')
  await expect(page.getByRole('option', { name: 'Ahri' })).toContainText('Them, Jungle: Murmel · Us, Jungle: Zimtstern')
  await search.press('Enter')
  await expect(champion(page, 'Murmel', 'Ahri')).toHaveAttribute('aria-pressed', 'true')

  await lane(page, 'Top').getByRole('button', { name: say('comparison.substitute.play', { name: 'Steinbock' }) }).click()
  await lane(page, 'Jungle').getByRole('button', { name: say('comparison.substitute.play', { name: 'Lawine' }) }).click()
  await ask(page, 'ban').click()
  await expect(banCards(page)).toHaveText([/Darius.*\+5/s, /Wukong.*\+2/s])
  await stop()
})

test('@spec SCOUT-006.S2 SCOUT-013.S1 SCOUT-013.S2 DRAFT-001.S4 DRAFT-008.S4 mastery first, then the games and the ban values', async () => {
  test.setTimeout(90_000)
  const riot = await startFakeRiot()
  const player = riot.player('Quarz')
  player.mastery = { [DARIUS]: 700_000, [AATROX]: 600_000, [YASUO]: 500_000, [ZED]: 400_000, [LUX]: 300_000, [AHRI]: 200_000, [LEE]: 100_000 }
  for (let i = 25; i > 0; i--) riot.play([player], { championId: DARIUS, role: 'TOP', win: i % 5 > 1, startedAt: Date.now() - i * 3_600_000 })
  const { app, page, stop } = await launch(newFolder(), riot.url)
  await connect(page)
  await openTeamPage(page, 'Teams')
  riot.slow = 1_500
  await enterEnemy(page, 'Bergwoelfe', 2, ['Quarz#EUW'])
  await openTeamPage(page, 'Overview')
  await expect(page.getByRole('main')).toContainText(say('facts.wait.title'))
  await openTeamPage(page, 'Draft')

  // No game is there yet, so no role: the page names the player and says that the values follow.
  await expect(page.getByRole('main')).toContainText('not placed yet: Quarz')
  // With the first games the player has a role, and the champions stand by mastery.
  await expect(list(page, 'Quarz').getByRole('button', { name: /mastery/ })).toHaveText([/Darius/, /Aatrox/, /Yasuo/, /Zed/, /Lux/, /Ahri/], { timeout: 40_000 })
  await expect(champion(page, 'Quarz', 'Darius')).toHaveAccessibleName('Darius, mastery 700k')
  await expect(lane(page, 'Top')).toContainText('games follow')
  await expect(answerBox(page)).toContainText(say('comparison.follow', { names: 'Quarz' }))
  for (const [question, missing] of [['ban', 'wait'], ['thin', 'wait'], ['pair', 'noOwn']] as const) await expect(ask(page, question)).toContainText(say(`draft.missing.${missing}`))
  await expect(banCards(page)).toHaveCount(0)
  await shoot(app, page, 'comparison-mastery')

  riot.slow = 0
  await expect(champion(page, 'Quarz', 'Darius')).toHaveAccessibleName(/100% of the games, 25 games/, { timeout: 30_000 })
  await expect(banCards(page)).toHaveText([/Darius/])
  await openTeamPage(page, 'Teams')
  await teamLoaded(page, 'Bergwoelfe', 1)
  await stop()
  riot.close()
})

test('@spec NFR-INTL-001 SCOUT-012 SCOUT-021 DRAFT-001 DRAFT-008 in German no text is missing and nothing is cut off at 960 x 600', async () => {
  test.setTimeout(90_000)
  const { app, page, stop } = await seedMatch()
  const de = TEXTS.de
  await showGerman(app, page)
  await resize(app, 960, 600)
  await page.getByRole('button', { name: de['nav.team']!, exact: true }).click()

  async function check(name: string) {
    await page.waitForTimeout(200)
    const shown = await page.evaluate(() => {
      const names = [...document.querySelectorAll('[aria-label], [placeholder], [title]')].flatMap((each) =>
        ['aria-label', 'placeholder', 'title'].map((attribute) => each.getAttribute(attribute) ?? ''),
      )
      return [document.body.textContent, ...names].join('\n')
    })
    expect(shown.match(/\b(nav|teams|comparison|draft|facts|role|rank|source|stat|sync|time|day)\.[a-zA-Z]+[.a-zA-Z]*|\{\{.*?\}\}/g), `${name}: keys instead of text`).toBeNull()
    await shoot(app, page, `german-${name}`)
    await resize(app, 960, 600)
    // Soft, so that the pages after this one are checked as well.
    expect.soft(await cutOff(page), `${name}: cut off`).toEqual([])
  }

  const nav = page.getByRole('navigation')
  await nav.getByRole('button', { name: de['nav.teams']!, exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: de['teams.title']! })).toBeVisible()
  await expect(page.getByRole('region', { name: de['teams.own']! })).toContainText('Steinbock')
  await check('teams')
  await page.getByRole('button', { name: de['teams.new']! }).click()
  await page.getByRole('region', { name: de['teams.new']! }).getByRole('button', { name: de['teams.form.save']! }).click()
  await check('form')

  await nav.getByRole('button', { name: de['nav.facts']!, exact: true }).click()
  await expect(page.getByRole('region', { name: de['facts.first']! })).toBeVisible()
  await check('facts')
  await nav.getByRole('button', { name: de['nav.comparison']!, exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: de['comparison.title']! })).toBeVisible()
  await expect(page.getByRole('complementary')).toBeVisible()
  for (const question of QUESTIONS) {
    await ask(page, question).click()
    if (question === 'pair') await page.getByRole('button', { name: de['draft.pair.top']! }).click()
    await check(`draft-${question}`)
  }
  await ask(page, 'counter').click()
  await page.keyboard.press('g')
  await check('comparison-gone')
  await stop()
})
