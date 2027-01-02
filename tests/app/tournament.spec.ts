// The part "Tournament stats" of Face-off: how a team plays in its tournament games.
import { expect, test, type Locator, type Page } from '@playwright/test'
import { ROLES } from '../../src/core/match'
import type { GameOptions } from '../fakeRiot'
import { lowContrast } from './contrast'
import { closesTab, cutOff, openAnalysis, openPart, openTeamPage, resize, say, seedKits, seedTeams, shoot, showGerman, TEXTS, withSeed, type SeedTeam } from './teamSeed'

const [AATROX, AHRI, DARIUS, WUKONG, JARVAN, LEBLANC, NUNU, JINX, LEE, LEONA, THRESH] = [266, 103, 122, 62, 59, 7, 20, 222, 64, 89, 412] as const
const [SYNDRA, LUX, SYLAS, VIKTOR, YASUO] = [134, 99, 517, 112, 157] as const

type Took = [us: number, them: number, first: boolean]
interface Played {
  win: boolean
  minutes: number
  red?: boolean
  /** Ahead at 15 minutes from top to support. */
  lead: number[]
  champions: number[]
  /** Of the team, in percent. */
  damage?: number[]
  turrets?: number[]
  /** The top laner took a late turret alone. */
  alone?: boolean
  drakes: Took
  grubs: [number, number]
  herald: boolean
  tower: boolean
  baron: [number, number]
  blood: boolean
  bans: [number[], number[]]
  known?: boolean
}
const USUAL = [22, 17, 26, 26, 9]
const ODD = [33, 10, 23, 29, 5]

/** The stand-in plays the first five on blue. */
function seeded(games: Played[]): NonNullable<SeedTeam['tournament']> {
  return games.map(({ win, minutes, red = false, lead, champions, damage = USUAL, turrets = ODD, alone = false, drakes, grubs, herald, tower, baron, blood, bans, known }) => {
    const turn = <T,>(us: T, them: T) => (red ? { blue: them, red: us } : { blue: us, red: them })
    const first = (ours: boolean) => (ours === red ? 'red' : 'blue') as 'red' | 'blue'
    const side = (ours: boolean) =>
      ROLES.map((_, i) => ({
        totalDamageDealtToChampions: 900 * (ours ? damage : USUAL)[i]!,
        damageDealtToTurrets: 120 * (ours ? turrets : ODD)[i]!,
        challenges: { dragonTakedowns: 1, ...(ours && alone && i === 0 && { soloTurretsLategame: 1 }) },
      }))
    const golds = [lead.map((gold) => 5_200 + gold), lead.map(() => 5_200)]
    const byRole = Object.fromEntries(ROLES.map((role, i) => [role, champions[i]!]))
    const options: GameOptions = {
      ...{ win: win !== red, minutes, roles: [...ROLES] },
      ...(red ? { against: byRole, champions: [DARIUS, LEE, VIKTOR, LUX, THRESH] } : { champions, against: Object.fromEntries(ROLES.map((role, i) => [role, [DARIUS, LEE, VIKTOR, LUX, THRESH][i]!])) }),
      golds: (red ? golds.toReversed() : golds).flat(),
      more: (red ? [false, true] : [true, false]).flatMap(side),
      bans: red ? [bans[1], bans[0]] : bans,
      objectives: {
        dragon: { ...turn(drakes[0], drakes[1]), first: first(drakes[2]) },
        horde: { ...turn(...grubs), first: first(grubs[0] > grubs[1]) },
        riftHerald: { ...turn(Number(herald), Number(!herald)), first: first(herald) },
        tower: { ...turn(win ? 9 : 3, win ? 3 : 9), first: first(tower) },
        baron: { ...turn(...baron), first: first(baron[0] > baron[1]) },
        champion: { ...turn(18, 15), first: first(blood) },
      },
    }
    return { options, red, minutes: known }
  })
}

/** Gets ahead mid and jungle, plays for drakes, wins from ahead. */
const OUR_GAMES = Array.from({ length: 12 }, (_, i): Played => {
  const win = i < 8
  return {
    ...{ win, minutes: [27, 31, 30, 33, 29, 26, 34, 37, 32, 36, 38, 31][i]!, red: i % 5 === 1 || i % 4 === 3, known: i !== 11 },
    lead: win ? [180, 620, 900, 300, 200] : [-700, i === 8 ? 600 : -300, i === 9 ? 700 : -900, -900, -400],
    champions: [i % 2 ? AATROX : SYLAS, i % 3 ? JARVAN : WUKONG, i < 5 ? AHRI : SYNDRA, i === 4 || i === 9 ? JINX : LUX, i % 3 ? LEONA : NUNU],
    ...{ damage: [23, 16, 28, 25, 8], turrets: [30, 12, 25, 28, 5], alone: i % 4 === 0 },
    ...{ drakes: win ? [3, 1, i !== 2] : [1, 2, i === 9], grubs: [win ? 1 : 0, win ? 2 : 3], herald: i % 2 === 0, tower: win ? i !== 3 : i === 9, baron: win ? [1, 0] : [0, 1], blood: i % 3 !== 0 },
    bans: [[DARIUS, i % 2 ? YASUO : LEE, JINX], i % 4 ? [AHRI, LEBLANC] : [AHRI]],
  }
})
/** Bot lane with a hypercarry, a splitting top laner, grubs in place of drakes. */
const THEIR_GAMES = Array.from({ length: 9 }, (_, i): Played => {
  const win = i < 6
  return {
    ...{ win, minutes: win ? [38, 41, 36, 39, 31, 33][i]! : [25, 26, 27][i - 6]!, red: i % 2 === 1 },
    lead: [i < 5 ? 600 : -200, i < 3 ? 510 : -560, i % 4 === 0 ? 300 : -650, i < 7 ? 900 : -800, i < 7 ? 500 : -300],
    champions: [i < 6 ? YASUO : DARIUS, LEE, VIKTOR, i < 7 ? JINX : LUX, THRESH],
    ...{ damage: [20, 13, 24, 35, 8], turrets: [44, 8, 18, 25, 5], alone: i < 7 },
    ...{ drakes: [1, 2, i === 0 || i === 6], grubs: [i % 3 ? 3 : 0, i % 3 ? 0 : 3], herald: i < 7, tower: i % 3 !== 0, baron: i < 5 ? [1, 0] : [0, 1], blood: i % 2 === 0 },
    bans: [[AHRI, i % 2 ? LEBLANC : LEE], [JINX, YASUO]],
  }
})
const team = (kind: 'own' | 'enemy', name: string, names: string[], tournament: Played[]): SeedTeam => ({
  ...{ kind, name, tournament: seeded(tournament) },
  players: names.map((name, i) => ({ name, role: ROLES[i]!, games: [] })),
})
const US = team('own', '', ['Steinbock', 'Zimtstern', 'Halm', 'Arve', 'Moos'], OUR_GAMES)
const THEM = team('enemy', 'Nordwind', ['Granitkopf', 'Lawine', 'Quarz', 'Firn', 'Nebelhorn'], THEIR_GAMES)
const FEW = team('enemy', 'Kieselbach', ['Kiesel', 'Kies', 'Sand', 'Lehm', 'Ton'], THEIR_GAMES.slice(0, 3))
const NONE = team('enemy', 'Ohnespiel', ['Nulla', 'Nullb', 'Nullc', 'Nulld', 'Nulle'], [])
const MANY = team('enemy', 'Vielspieler mit einem recht langen Namen', ['Viela', 'Vielb', 'Vielc', 'Vield', 'Viele'], Array.from({ length: 24 }, (_, i) => THEIR_GAMES[i % 9]!))

const start = (teams: SeedTeam[]) =>
  withSeed(async (folder, riot) => {
    await seedTeams(folder, riot, teams)
    await seedKits(folder)
  })
const box = (page: Page, name: string) => page.getByRole('region', { name: say(name), exact: true })
const short = (page: Page, name: string) => page.locator('.tn-team').filter({ has: page.getByRole('heading', { name, exact: true }) })
const row = (page: Page, name: string, id: string) => box(page, name).locator(`[data-row=${id}]`)

/** At the widths the boss uses, and a narrow one: nothing is cut off. */
async function fits(app: Parameters<typeof resize>[0], page: Page, name: string) {
  for (const [width, height] of [[960, 700], [1366, 768], [1920, 1000]] as const) {
    await resize(app, width, height)
    expect(await cutOff(page), `${name} ${width}`).toEqual([])
  }
}

/** The whole part in one picture, in a window that is high enough. */
async function whole(app: Parameters<typeof resize>[0], page: Page, name: string) {
  const folder = process.env.LTP_SHOTS
  if (!folder) return
  for (const width of [960, 1366, 1920]) {
    await resize(app, width, 2_900)
    await page.waitForTimeout(200)
    await page.screenshot({ path: `${folder}/${name}-${width}-all.png` })
  }
}

test('@spec SCOUT-054.S1 SCOUT-055.S1 SCOUT-055.S3 SCOUT-056.S1 SCOUT-056.S2 SCOUT-056.S4 SCOUT-056.S5 SCOUT-057.S1 SCOUT-057.S2 SCOUT-057.S3 SCOUT-058.S1 SCOUT-058.S2 SCOUT-058.S3 SCOUT-058.S4 SCOUT-058.S5 SCOUT-058.S6 SCOUT-059.S1 SCOUT-059.S2 SCOUT-059.S4 SCOUT-060.S3 SCOUT-061.S2 both teams in their tournament games, and what follows for us', async () => {
  const { app, page, stop } = await start([THEM, US])
  await openAnalysis(page, 'tournament', 'Nordwind')
  await expect(page.locator('.tn-team h2')).toHaveText([say('teams.own'), 'Nordwind'])
  // No text is left with a place that nobody filled.
  await expect(page.locator('.tn')).not.toContainText(/[{}]|NaN|undefined/)

  const ours = short(page, say('teams.own'))
  await expect(ours).toContainText('12 tournament games, 8 won')
  await expect(ours.locator('dd b')).toHaveText(['Jungle and Mid', 'Drakes', 'Rarely', 'None', 'The early lead'])
  const theirs = short(page, 'Nordwind')
  await expect(theirs.locator('dd b')).toHaveText(['Bot', 'Herald and Grubs', 'Yes, Top', 'Yes, ADC', 'Scaling'])
  await expect(theirs.locator('[data-row=split]')).toContainText('in 7 of 9 games')

  // One square is one game, and the numbers stand beside them.
  const bot = row(page, 'tn.lanes', 'BOTTOM')
  await expect(bot.locator('.tn-them .tn-squares i')).toHaveCount(9)
  await expect(bot.locator('.tn-them .tn-squares .tn-on')).toHaveCount(7)
  await expect(bot.locator('.tn-them')).toContainText('7/9')
  await expect(bot.locator('.tn-them .tn-squares')).toHaveAccessibleName('7 ahead, 0 even, 2 behind')
  await expect(bot.locator('td').last()).toHaveText(say('tn.so.lane.theirs.BOTTOM'))
  await expect(row(page, 'tn.lanes', 'JUNGLE').locator('td').last()).toHaveText(say('tn.so.lane.invade'))
  // One of ours has no minutes: the lanes count eleven games, and it says so.
  await expect(row(page, 'tn.lanes', 'TOP').locator('.tn-us .tn-squares i')).toHaveCount(11)
  await expect(page.locator('.tn-minutes')).toContainText(`${say('teams.own')} 11 of 12 · Nordwind 9 of 9`)

  await expect(row(page, 'tn.objectives', 'dragon').locator('.tn-them')).toContainText('33%')
  await expect(row(page, 'tn.objectives', 'dragon').locator('.tn-them')).toContainText('9 of 27')
  await expect(row(page, 'tn.objectives', 'dragon').locator('td').last()).toHaveText(say('tn.so.dragon.give'))
  await expect(row(page, 'tn.objectives', 'horde').locator('td').last()).toHaveText(say('tn.so.horde.want'))

  await expect(row(page, 'tn.when', 'ahead').locator('.tn-us')).toHaveText(/8\/8\s*100%/)
  await expect(row(page, 'tn.length', 'short').locator('.tn-us .tn-rec')).toHaveClass(/tn-thin/)
  await expect(row(page, 'tn.length', 'long').locator('.tn-them .tn-rec')).toHaveClass(/tn-top/)
  await expect(row(page, 'tn.decides', 'baron').locator('.tn-them')).toHaveText(/5\/5 else 1\/4/)
  await expect(row(page, 'tn.decides', 'baron').locator('td').last()).toContainText('1 of 4')
  await expect(row(page, 'tn.sides', 'blue').locator('.tn-us')).toHaveText(/\d\/\d/)
  await expect(row(page, 'tn.fights', 'champions').locator('.tn-us')).toHaveText('10 in 12 games')

  const lists = page.getByRole('region', { name: say('tn.champions', { name: 'Nordwind' }), exact: true })
  await expect(lists.getByRole('region', { name: say('tn.picked'), exact: true }).getByRole('listitem').first()).toContainText('9 · 6 won')
  await expect(lists.getByRole('region', { name: say('tn.bans'), exact: true }).getByRole('listitem').first()).toHaveText(/Ahri9 of 9/)
  await expect(lists.getByRole('region', { name: say('tn.against'), exact: true }).getByRole('listitem')).toHaveCount(2)

  const split = box(page, 'tn.split').getByRole('region', { name: 'Nordwind', exact: true })
  await expect(split).toContainText('Top, in 7 of 9 games.')
  await expect(split).toContainText('44% of the damage to turrets, usual for Top is 33%.')
  await expect(split.getByRole('listitem')).toHaveText([/Yasuo.*6 games/, /Darius.*1 game$/])
  const carry = box(page, 'tn.carry').getByRole('region', { name: 'Nordwind', exact: true })
  await expect(carry).toContainText('ADC, in 7 of 9 games.')
  await expect(carry.getByRole('listitem')).toHaveText([/Jinx.*7 games, 6 won/])

  // Our violet and their orange are read on every ground. spec: NFR-ACC-001
  expect((await lowContrast(page)).low).toEqual([])
  await shoot(app, page, 'tn-two-en')
  await fits(app, page, 'two')
  await whole(app, page, 'tn-two-en')

  const de = TEXTS.de
  await showGerman(page)
  await page.getByRole('button', { name: de['nav.team']!, exact: true }).click()
  await page.getByRole('navigation').first().getByRole('button', { name: de['nav.facts']!, exact: true }).click()
  await page.locator('#an-second').selectOption({ label: 'Nordwind' })
  const part = page.getByRole('group', { name: de['ana.parts']! }).getByRole('button').nth(1)
  await expect(part).toHaveText('Turnier-Stats')
  await part.click()
  await expect(page.locator('.tn-team h2')).toHaveCount(2)
  await expect(page.locator('.tn')).not.toContainText(/[{}]|NaN|undefined/)
  await whole(app, page, 'tn-two-de')
  await fits(app, page, 'two in German')
  await stop()
})

test('@spec SCOUT-054.S3 SCOUT-055.S2 SCOUT-056.S1 few games, none, many, and one team alone', async () => {
  const { app, page, stop } = await start([FEW, NONE, MANY, US])
  await openAnalysis(page, 'tournament', 'Kieselbach')
  await expect(short(page, 'Kieselbach')).toContainText(say('tn.few', { enough: 5 }))
  await expect(short(page, 'Kieselbach').locator('dl')).toHaveCount(0)
  await expect(page.getByRole('columnheader', { name: say('tn.so') })).toHaveCount(0)
  await expect(row(page, 'tn.lanes', 'BOTTOM').locator('.tn-them .tn-squares i')).toHaveCount(3)
  await expect(page.locator('.tn-them .tn-top')).toHaveCount(0)
  await expect(box(page, 'tn.split').getByRole('region', { name: 'Kieselbach', exact: true })).toContainText(say('tn.few.rely'))
  expect((await lowContrast(page)).low).toEqual([])
  await shoot(app, page, 'tn-few-en')
  await fits(app, page, 'few')

  await page.locator('#an-second').selectOption({ label: 'Ohnespiel' })
  await expect(short(page, 'Ohnespiel')).toContainText(say('tn.none'))
  await expect(row(page, 'tn.objectives', 'dragon').locator('.tn-them')).toHaveText(say('tn.noGame'))
  await shoot(app, page, 'tn-none-en')
  await fits(app, page, 'none')

  await page.locator('#an-second').selectOption({ label: 'Vielspieler mit einem recht langen Namen' })
  await expect(short(page, 'Vielspieler mit einem recht langen Namen')).toContainText('24 tournament games')
  await expect(row(page, 'tn.lanes', 'BOTTOM').locator('.tn-them .tn-squares i')).toHaveCount(2)
  await shoot(app, page, 'tn-many-en')
  await fits(app, page, 'many')

  // One team alone: nothing follows for anybody.
  const hideOurs = () => page.getByRole('button', { name: say('ana.hide.label', { name: say('teams.own') }) }).click()
  await hideOurs()
  await expect(page.locator('.tn-team')).toHaveCount(1)
  await expect(page.getByRole('columnheader', { name: say('tn.so') })).toHaveCount(0)
  await expect(box(page, 'tn.lanes').locator('tbody tr').first().locator('td')).toHaveCount(1)
  await shoot(app, page, 'tn-alone-en')
  await fits(app, page, 'alone')

  // Without any tournament game there is one sentence and no empty box.
  await page.locator('#an-second').selectOption({ label: 'Ohnespiel' })
  await hideOurs()
  await expect(page.locator('.tn-team')).toHaveCount(1)
  await expect(page.locator('.tn-box')).toHaveCount(0)
  await stop()
})

test('@spec SCOUT-063.S1 SCOUT-063.S2 SCOUT-063.S3 SCOUT-063.S4 SCOUT-063.S5 SCOUT-063.S6 the games one by one, each in a tab', async () => {
  const { app, page, stop } = await start([THEM, US])
  await openAnalysis(page, 'tournament', 'Nordwind')
  const list = (name: string) => page.getByRole('region', { name: say('tn.list', { name }), exact: true })
  const lines = (name: string) => list(name).locator('tbody tr')
  const [ours, theirs] = [lines(say('teams.own')), lines('Nordwind')]
  await expect(ours).toHaveCount(5)
  await expect(theirs).toHaveCount(5)
  const names = (line: Locator, side: number) => line.locator('.tn-five').nth(side).getByRole('listitem')
  await expect(names(theirs.first(), 0)).toHaveText([/^(Yasuo|Darius)$/, 'Lee Sin', 'Viktor', /^(Jinx|Lux)$/, 'Thresh'])
  await expect(names(ours.first(), 1)).toHaveText(['Darius', 'Lee Sin', 'Viktor', 'Lux', 'Thresh'])
  // Won or lost, as seen from the team.
  for (const line of await theirs.all()) await expect(line.locator('.tn-result')).toHaveText((await line.getAttribute('class'))!.includes('won') ? 'W' : 'L')
  expect((await lowContrast(page)).low).toEqual([])
  await shoot(app, page, 'tn-games')

  const all = list(say('teams.own')).getByRole('button', { name: say('tn.list.all', { n: 12 }), exact: true })
  await all.click()
  await expect(ours).toHaveCount(12)
  await expect(theirs).toHaveCount(5)
  await expect(ours.locator('.won')).toHaveCount(0)
  await expect(list(say('teams.own')).locator('tr.won')).toHaveCount(8)
  // Nobody knows the gold of one of them.
  await expect(ours.locator('td:nth-child(5)').filter({ hasText: new RegExp(`^${say('source.none')}$`) })).toHaveCount(1)
  await fits(app, page, 'games')

  // Anywhere on the row. Nobody here is the player of the app, so it opens from top.
  await theirs.nth(1).locator('td').nth(3).click()
  const title = page.locator('.bar h1').filter({ visible: true })
  const facts = page.locator('.gd-line').filter({ visible: true })
  await expect(title).toHaveText(/^(Yasuo|Darius) against Darius$/)
  await expect(facts).toContainText('Granitkopf')
  const before = await facts.textContent()
  await page.getByRole('button', { name: say('game.newer'), exact: true }).click()
  await expect(facts).not.toHaveText(before!)
  await page.getByRole('button', { name: say('game.newer'), exact: true }).filter({ visible: true }).and(page.locator('[aria-disabled=true]')).waitFor()
  await closesTab(page).click()
  await expect(ours).toHaveCount(12)

  // With the keyboard, and with Ctrl behind the page.
  const button = ours.first().getByRole('button', { name: new RegExp(say('game.open')) })
  await button.press('Enter')
  await expect(facts).toContainText('Steinbock')
  await closesTab(page).click()
  await expect(button).toBeFocused()
  await ours.nth(2).locator('td').nth(1).click({ modifiers: ['Control'] })
  await expect(page.locator('.tabRow > span')).toHaveCount(1)
  await expect(ours).toHaveCount(12)
  await stop()
})

test('@spec SCOUT-056.S6 SCOUT-056.S7 SCOUT-061.S3 SCOUT-039.S4 loads the missing minutes, and a label changes what a hypercarry is', async () => {
  const { app, riot, page, stop } = await start([{ ...THEM, tournament: THEM.tournament!.map((game, i) => ({ ...game, minutes: i > 2 })) }, US])
  await openAnalysis(page, 'tournament', 'Nordwind')
  const line = page.locator('.tn-minutes')
  await expect(line).toContainText('Nordwind 6 of 9')
  await shoot(app, page, 'tn-minutes-en')
  const load = line.getByRole('button', { name: say('tn.minutes.load', { n: 4 }), exact: true })
  expect(riot.courseRequests()).toEqual([])
  await load.focus()
  await page.keyboard.press('Enter')
  await expect(line).toHaveCount(0, { timeout: 30_000 })
  await expect(row(page, 'tn.lanes', 'BOTTOM').locator('.tn-them .tn-squares i')).toHaveCount(9)
  expect(riot.courseRequests()).toHaveLength(4)
  // The button with the focus is gone: the keyboard stays in this part.
  await expect(page.locator('.tn')).toBeFocused()

  const carry = () => short(page, 'Nordwind').locator('[data-row=carry] b')
  await expect(carry()).toHaveText('Yes, ADC')
  const kept = await page.evaluate(async (jinx) => {
    await window.api.setLabel(jinx, 'late', false)
    return true
  }, JINX)
  expect(kept).toBe(true)
  await openTeamPage(page, 'Teams')
  await openTeamPage(page, 'Face-off')
  await openPart(page, 'tournament')
  // 35% of the damage are less than 12 points over the usual 26%.
  await expect(carry()).toHaveText('None')
  await stop()
})
