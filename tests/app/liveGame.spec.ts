// The page of the running game (LIVE-001 to LIVE-009). The live match of a tournament is in live.spec.ts.
import { expect, test, type Page } from '@playwright/test'
import type { FakeLiveGame, FakeLivePlayer, FakePlayer, GameOptions } from '../fakeRiot'
import { lowContrast } from './contrast'
import { enterKey, GOOD_KEY, launch, newFolder, SECOND_KEY, startFakeRiot, updated, type Running } from './helpers'
import { seed, seedPublic } from './seed'
import { cutOff, openSolo, resize, say, seedTeams, shoot, showGerman, TEXTS } from './teamSeed'

const [AATROX, AHRI, DARIUS, WUKONG, LEE, JINX, THRESH, CAITLYN, SYNDRA, LEONA, YASUO] = [266, 103, 122, 62, 64, 222, 412, 51, 134, 89, 157]
const [FLASH, TELEPORT, SMITE, IGNITE, BARRIER, HEAL] = [4, 12, 11, 14, 21, 7]
const SPELLS: [number, number][] = [[FLASH, TELEPORT], [SMITE, FLASH], [FLASH, IGNITE], [FLASH, BARRIER], [FLASH, HEAL]]
const HOUR = 3_600_000

let riot: Awaited<ReturnType<typeof startFakeRiot>>
let folder: string
let running: Running[]
let me: FakePlayer

test.beforeEach(async () => {
  riot = await startFakeRiot()
  folder = newFolder()
  running = []
  me = Object.assign(riot.player('Birke'), { rank: { tier: 'DIAMOND', rank: 'II', leaguePoints: 54, wins: 96, losses: 84 }, mastery: { [AHRI]: 412_000, 1: 900_000 } })
})
test.afterEach(async () => {
  for (const { stop } of running) await stop()
  riot.close()
})

type Someone = [name: string, champion: number, tier: string, division: string, points: number, wins: number, losses: number, mastery: number, more?: Partial<FakePlayer>]
const someone = ([name, champion, tier, rank, leaguePoints, wins, losses, mastery, more]: Someone, i: number): FakeLivePlayer => ({
  ...{ champion, spells: SPELLS[i] },
  player: Object.assign(riot.player(name), { rank: { tier, rank, leaguePoints, wins, losses }, mastery: { [champion]: mastery, 2: 700_000 }, ...more }),
})
/** Me in mid, and nine others with everything that can stand out. */
function teams(): [FakeLivePlayer[], FakeLivePlayer[]] {
  const blue: FakeLivePlayer[] = [
    ['Alter Bergahorn', AATROX, 'DIAMOND', 'III', 12, 64, 61, 288_000] satisfies Someone,
    ['Lawine', LEE, 'DIAMOND', 'I', 71, 133, 108, 655_000] satisfies Someone,
    ['', AHRI, 'DIAMOND', 'II', 54, 96, 84, 0] satisfies Someone,
    ['Fünf Minuten Nebel', JINX, 'DIAMOND', 'II', 3, 88, 90, 1_200] satisfies Someone,
    ['Moos', THRESH, 'EMERALD', 'III', 20, 41, 39, 90_500] satisfies Someone,
  ].map((each, i) => (i === 2 ? { champion: AHRI, spells: SPELLS[2], player: me } : someone(each, i)))
  const red = [
    ['Quarz', DARIUS, 'DIAMOND', 'II', 88, 51, 50, 77_000] satisfies Someone,
    ['Halm', WUKONG, 'DIAMOND', 'IV', 41, 70, 66, 140_000] satisfies Someone,
    ['Ein sehr langer Name', SYNDRA, 'GRANDMASTER', 'I', 612, 201, 166, 2_400_000] satisfies Someone,
    ['Pfeffer', CAITLYN, 'DIAMOND', 'III', 0, 15, 5, 24_000, { level: 48 }] satisfies Someone,
    ['Tau', LEONA, 'DIAMOND', 'III', 66, 92, 90, 310_000] satisfies Someone,
  ].map(someone)
  return [blue, red]
}

interface Options {
  sides?: [FakeLivePlayer[], FakeLivePlayer[]]
  game?: Partial<Omit<FakeLiveGame, 'sides'>>
  games?: GameOptions[]
  /** What is stored before the app starts. */
  before?(): Promise<void>
}
/** The app on the page, with a game that runs already. */
async function start({ sides, game, games = [{ against: { MIDDLE: SYNDRA }, win: true }, { against: { MIDDLE: SYNDRA }, win: false }, { against: { MIDDLE: YASUO } }], before }: Options = {}) {
  const ids = games.map((each, i) => riot.play([me], { role: 'MIDDLE', championId: AHRI, startedAt: Date.now() - (i + 2) * HOUR, ...each }))
  await seed(folder, riot, [me], ids)
  await seedPublic(folder, [[AHRI, 'MIDDLE', { [SYNDRA]: [-2, -2] }]], { played: { TOP: [AATROX, DARIUS], JUNGLE: [LEE, WUKONG], MIDDLE: [AHRI, SYNDRA, YASUO], BOTTOM: [JINX, CAITLYN], UTILITY: [THRESH, LEONA] } })
  riot.sources.lanes(SYNDRA, 'MIDDLE', { [AHRI]: [900, 240, 4, 210] })
  await before?.()
  if (sides) riot.startLive(...sides, game)
  const started = await launch(folder, riot.url)
  running.push(started)
  const { page, app } = started
  await app.evaluate(({ shell }) => {
    const opened: string[] = []
    Object.assign(globalThis, { opened })
    shell.openExternal = async (url) => void opened.push(url)
  })
  await enterKey(page, GOOD_KEY)
  await updated(page)
  await openSolo(page, say('nav.live'))
  return { ...started, opened: () => app.evaluate(() => (globalThis as unknown as { opened: string[] }).opened) }
}

const both = (page: Page) => page.getByRole('region', { name: say('liveGame.both') })
const lane = (page: Page) => page.getByRole('region', { name: say('liveGame.lane') })
const row = (page: Page, role: string) => both(page).locator('tbody tr').filter({ has: page.getByRole('group', { name: role, exact: true }) })
async function complete(page: Page) {
  await expect(both(page)).toBeVisible({ timeout: 15_000 })
  await expect(both(page).locator('.lv-wait')).toHaveCount(0, { timeout: 15_000 })
}

test('@spec LIVE-002.S2 LIVE-002.S4 LIVE-002.S5 LIVE-004.S1 LIVE-005.S7 both teams and my lane are there within five seconds, on one page', async () => {
  const sides = teams()
  const { page, app } = await start()
  await expect(page.getByRole('heading', { name: say('liveGame.pausing.title') })).toBeVisible()
  await shoot(app, page, 'none')
  // The game begins, and is found by looking again.
  riot.startLive(...sides)
  await page.getByRole('button', { name: say('liveGame.again') }).click()
  await expect(both(page)).toBeVisible()
  const found = Date.now()
  await complete(page)
  expect(Date.now() - found).toBeLessThan(5_000)
  expect(riot.overLimit).toBe(0)

  await expect(lane(page)).toContainText(say('liveGame.call.won.hard'))
  await expect(lane(page)).toContainText(say('liveGame.verdict.hard'))
  await expect(lane(page)).toContainText(say('liveGame.of', { n: 1, all: 2 }))
  await expect(row(page, 'Mid')).toHaveClass(/lit/)
  await expect(both(page).locator('tr.lit')).toHaveCount(1)
  await expect(row(page, 'Mid').locator('.lv-us')).toContainText(say('liveGame.you'))
  await expect(row(page, 'Mid').locator('.lv-them')).toContainText(say('liveGame.label.oneTrick'))
  await expect(row(page, 'Mid').locator('.lv-them')).toContainText(say('liveGame.label.above'))
  await expect(row(page, 'Support').locator('.lv-us')).toContainText(say('liveGame.label.below'))
  await expect(row(page, 'Bot').locator('.lv-us')).toContainText(say('liveGame.label.new'))
  await expect(row(page, 'Bot').locator('.lv-them')).toContainText(say('smurf.sure'))

  for (const language of ['en', 'de'] as const) {
    if (language === 'de') {
      await showGerman(page)
      await page.getByRole('button', { name: TEXTS.de['nav.live']!, exact: true }).click()
      await expect(page.locator('.lv-teams tbody tr')).toHaveCount(5)
    }
    await shoot(app, page, `game-${language}`)
    for (const [width, height] of [[960, 600], [1366, 768], [1920, 1040]] as const) {
      await resize(app, width, height)
      await page.waitForTimeout(150)
      // A very long name beside two labels is shortened, and the pointer says all of it.
      expect((await cutOff(page)).filter((found) => width > 960 || !found.startsWith('cut: Ein sehr langer Name')), `${language} ${width}`).toEqual([])
      const end = await page.locator('.lv-teams').evaluate((box) => [box.getBoundingClientRect().bottom, document.querySelector('.page')!.getBoundingClientRect().bottom])
      expect(end[0], `${language} ${width}`).toBeLessThanOrEqual(end[1]! + 0.5)
      if (width === 1920 && process.env.LTP_SHOTS) await page.screenshot({ path: `${process.env.LTP_SHOTS}/game-${language}-1920.png` })
    }
    expect((await lowContrast(page)).low).toEqual([])
  }
})

test('@spec LIVE-001.S3 LIVE-003.S2 LIVE-003.S3 LIVE-004.S3 LIVE-004.S4 LIVE-004.S6 lanes are swapped, a note is kept, and the matchup opens the counter pick', async () => {
  const sides = teams()
  // Two champions that are both played in mid, so nobody can say which one it is.
  sides[1][3] = { ...sides[1][3]!, champion: YASUO, spells: [FLASH, IGNITE] }
  // Often enough on Ahri to have her in the pool, where the note is shown as well.
  const { page, app } = await start({ sides, games: Array.from({ length: 12 }, () => ({ against: { MIDDLE: LEE } })) })
  await complete(page)
  await expect(both(page).locator('.lv-handle.unsure')).not.toHaveCount(0)
  await shoot(app, page, 'unclear')
  const first = (await row(page, 'Mid').locator('.lv-them .lv-champion').textContent())!
  const second = first === 'Syndra' ? 'Yasuo' : 'Syndra'
  await expect(lane(page).locator('.lv-say')).toContainText(`If it is ${first}:`)
  await lane(page).getByRole('button', { name: say('liveGame.rival', { name: second }) }).click()
  await expect(row(page, 'Mid').locator('.lv-them .lv-champion')).toHaveText(second)
  await expect(row(page, 'Bot').locator('.lv-them .lv-champion')).toHaveText(first)
  // What the player says is sure.
  await expect(lane(page).locator('.lv-say')).not.toContainText('If it is')
  await expect(both(page).locator('.lv-them ~ * .unsure')).toHaveCount(0)

  // By keyboard, in my own team: Esc gives up, and a second symbol swaps.
  const handle = (role: string) => row(page, role).locator('.lv-handle').first()
  await handle('Top').focus()
  await page.keyboard.press('Enter')
  await expect(both(page).getByRole('status')).toContainText('Aatrox')
  await shoot(app, page, 'swapping')
  await page.keyboard.press('Escape')
  await expect(both(page).getByRole('status')).toHaveCount(0)
  await handle('Top').press('Enter')
  await handle('Support').press('Enter')
  await expect(row(page, 'Top').locator('.lv-us .lv-champion')).toHaveText('Thresh')
  await expect(row(page, 'Support').locator('.lv-us .lv-champion')).toHaveText('Aatrox')

  // The note is the one of the counter pick.
  if (second !== 'Syndra') {
    await handle('Top').press('Escape')
    await row(page, 'Mid').locator('.lv-handle').last().click()
    await row(page, 'Bot').locator('.lv-handle').last().click()
  }
  await expect(row(page, 'Mid').locator('.lv-them .lv-champion')).toHaveText('Syndra')
  await lane(page).getByRole('textbox').fill('Dodge E, then trade.')
  await lane(page).getByRole('textbox').blur()
  const asked = () => riot.requests.filter(({ path }) => path.includes('/spectator/')).length
  await lane(page).getByRole('button', { name: say('liveGame.toCounter', { name: 'Syndra', role: 'Mid' }) }).click()
  await expect(page.getByRole('heading', { level: 1, name: say('nav.counter') })).toBeVisible()
  await expect(page.locator('.page').filter({ visible: true })).toContainText('Syndra')
  const before = asked()
  await shoot(app, page, 'counter')
  await expect(page.locator('textarea').filter({ visible: true })).toHaveValue('Dodge E, then trade.')
  await page.getByRole('button', { name: say('nav.back') }).filter({ visible: true }).click()
  await expect(lane(page).getByRole('textbox')).toHaveValue('Dodge E, then trade.')
  await expect(row(page, 'Top').locator('.lv-us .lv-champion')).toHaveText('Thresh')
  await expect.poll(asked).toBe(before + 1)
})

test('@spec LIVE-006.S1 LIVE-007.S1 LIVE-007.S2 LIVE-008.S1 hidden players stay hidden, a known one leads to the profile, and links open in the browser', async () => {
  const sides = teams()
  const known = sides[1][1]!.player!
  // The same champion and lane as another known player, but Riot says nothing about this one.
  sides[1][0] = { ...sides[1][0]!, hidden: true }
  sides[1][4] = { ...sides[1][4]!, hidden: true }
  const { page, app, opened } = await start({
    sides,
    before: () =>
      seedTeams(folder, riot, [
        {
          ...{ kind: 'enemy' as const, name: 'Alpenfalken' },
          players: [
            { name: 'Halm', role: 'JUNGLE', known, games: [{ champion: WUKONG, games: 3, wins: 2 }] },
            { name: 'Quarz', role: 'TOP', known: sides[1][0]!.player!, games: [{ champion: DARIUS, games: 3, wins: 2 }] },
          ],
        },
      ]),
  })
  await complete(page)
  const top = row(page, 'Top').locator('.lv-them')
  await expect(top).toContainText('Darius')
  await expect(top).toContainText(say('liveGame.hidden'))
  await expect(top).not.toContainText('Quarz')
  await expect(top.getByRole('button')).toHaveCount(0)
  await expect(both(page)).toContainText(TEXTS.en['liveGame.foot.hidden_other']!.replace('{{count}}', '2'))
  await shoot(app, page, 'hidden')

  const player = row(page, 'Mid').locator('.lv-them')
  await player.getByRole('button', { name: /^OP\.GG/ }).click()
  await player.getByRole('button', { name: /^Porofessor/ }).click()
  await page.getByRole('button', { name: say('liveGame.porofessor'), exact: true }).click()
  await page.getByRole('button', { name: say('liveGame.all'), exact: true }).click()
  const addresses = await opened()
  expect(addresses).toHaveLength(4)
  expect(addresses[0]).toContain('op.gg')
  expect(addresses[0]).toContain('Ein%20sehr%20langer%20Name-EUW')
  expect(addresses[1]).toContain('porofessor.gg/live/')
  expect(addresses[2]).toContain('Birke-EUW')
  expect(decodeURIComponent(addresses[3]!)).not.toContain('Quarz')

  await row(page, 'Jungle').locator('.lv-them').getByRole('button', { name: 'Halm', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Halm' })).toBeVisible()
  await shoot(app, page, 'profile')
})

test('@spec LIVE-004.S5 in the bot lane both enemies are there, and the numbers are about my own role', async () => {
  const sides = teams()
  const [blue] = sides
  ;[blue[2], blue[3]] = [{ ...blue[3]!, champion: AHRI, spells: SPELLS[2] }, { player: me, champion: JINX, spells: SPELLS[3] }]
  const { page, app } = await start({ sides })
  await complete(page)
  const table = lane(page).getByRole('table')
  await expect(table.locator('tbody tr')).toHaveCount(2)
  await expect(table.locator('tbody tr').first()).toContainText('#51')
  await expect(table.locator('tbody tr').last()).toContainText('Leona')
  await expect(lane(page).getByRole('textbox')).toHaveCount(2)
  await expect(both(page).locator('tr.lit')).toHaveCount(2)
  await shoot(app, page, 'bot')
  expect(await cutOff(page)).toEqual([])
  expect((await lowContrast(page)).low).toEqual([])
})

test('@spec LIVE-004.S6 in the bot lane the call says whom it is about, and the other one is one click away', async () => {
  const sides = teams()
  const [blue, red] = sides
  ;[blue[2], blue[3]] = [{ ...blue[3]!, champion: AHRI, spells: SPELLS[2] }, { player: me, champion: JINX, spells: SPELLS[3] }]
  // Two champions that are played in both roles, with the same spells.
  for (const i of [3, 4]) red[i] = { ...red[i]!, champion: [YASUO, LEONA][i - 3]!, spells: [FLASH, IGNITE] }
  const before = () => seedPublic(folder, [[AHRI, 'MIDDLE', { [SYNDRA]: [-2, -2] }]], { played: { TOP: [AATROX, DARIUS], JUNGLE: [LEE, WUKONG], MIDDLE: [AHRI, SYNDRA], BOTTOM: [JINX, YASUO, LEONA], UTILITY: [THRESH, LEONA, YASUO] } })
  const { page, app } = await start({ sides, before })
  await complete(page)
  const call = lane(page).locator('.lv-say')
  const [first, second] = ((await call.textContent())!.includes('Yasuo') ? ['Yasuo', 'Leona'] : ['Leona', 'Yasuo']) as [string, string]
  await expect(call).toHaveText(new RegExp(`^If it is ${first}: `))
  const other = lane(page).getByRole('button', { name: say('liveGame.rival.short', { name: second }), exact: true })
  await shoot(app, page, 'bot-unclear')
  expect(await cutOff(page)).toEqual([])
  await resize(app, 960, 600)
  await expect(both(page).locator('tbody tr').last()).toBeInViewport({ ratio: 1 })
  await other.click()
  await expect(call).not.toContainText('If it is')
  await expect(lane(page).locator('tbody tr').first()).toContainText(second)
})

test('@spec LIVE-001.S5 LIVE-006.S3 LIVE-009.S2 LIVE-009.S4 ARAM has two lists, Arena a hint, and a finished game stays', async () => {
  const { page, app, opened } = await start({ sides: teams(), game: { queue: 450, mode: 'ARAM', map: 12 } })
  await complete(page)
  await expect(both(page).getByRole('table')).toHaveCount(2)
  await expect(lane(page)).toHaveCount(0)
  await expect(both(page)).toContainText(say('liveGame.rank.solo'))
  await shoot(app, page, 'aram')
  expect((await lowContrast(page)).low).toEqual([])

  // The end is noticed when the page is opened again, and what was there stays.
  riot.endLive()
  await openSolo(page, 'Strengths')
  await openSolo(page, say('nav.live'))
  await expect(page.locator('header .hint')).toContainText(say('liveGame.over'))
  await expect(both(page).getByRole('table')).toHaveCount(2)
  await expect(page.getByRole('button', { name: say('liveGame.porofessor'), exact: true })).toHaveCount(0)
  // spec: LIVE-006.S3
  await expect(both(page).locator('.lv-links').first().getByRole('button')).toHaveCount(2)
  await shoot(app, page, 'over')

  riot.startLive([{ player: me, champion: AHRI }, ...Array.from({ length: 8 }, () => ({ champion: SYNDRA }))], Array.from({ length: 9 }, () => ({ champion: LEE })), { queue: 1750, mode: 'CHERRY', map: 30 })
  await page.getByRole('button', { name: say('liveGame.next'), exact: true }).click()
  await expect(page.getByRole('heading', { name: say('liveGame.arena.title') })).toBeVisible()
  await shoot(app, page, 'arena')
  await page.getByRole('button', { name: say('liveGame.porofessor'), exact: true }).click()
  expect((await opened()).at(-1)).toContain('Birke-EUW')
})

test('@spec LIVE-001.S2 LIVE-006.S2 LIVE-009.S1 LIVE-009.S3 says why there is no game, and what helps', async () => {
  const { page, app, opened } = await start()
  await expect(page.getByRole('heading', { name: say('liveGame.pausing.title') })).toBeVisible()
  await expect(page.locator('.lv-empty')).toContainText(/Asked once\. Again in \d+ s, until/)
  await expect(page.locator('.lv-empty')).toContainText(say('liveGame.account.none'))
  await page.getByRole('button', { name: say('liveGame.porofessor.of', { name: 'Birke' }) }).click()
  expect(await opened()).toEqual(['https://porofessor.gg/live/euw/Birke-EUW'])

  const again = () => page.getByRole('button', { name: say('liveGame.again'), exact: true }).click()
  riot.keys.delete(GOOD_KEY)
  await again()
  await expect(page.getByRole('heading', { name: say('liveGame.rejected.title') })).toBeVisible()
  await shoot(app, page, 'rejected')
  await page.getByRole('button', { name: say('liveGame.toKey'), exact: true }).click()
  await expect(page.getByLabel('Riot key', { exact: true })).toBeFocused()
  await enterKey(page, SECOND_KEY)
  await expect(page.getByText('The new key works and is saved.')).toBeVisible()
  await openSolo(page, say('nav.live'))
  await expect(page.getByRole('heading', { name: say('liveGame.pausing.title') })).toBeVisible()
  riot.fault = (_, path) => (path.includes('/spectator/') ? { status: 403 } : undefined)
  await again()
  await expect(page.getByRole('heading', { name: say('liveGame.refused.title') })).toBeVisible()
  await shoot(app, page, 'refused')
  riot.fault = undefined
  riot.offline = true
  await again()
  await expect(page.getByRole('heading', { name: say('liveGame.offline.title') })).toBeVisible({ timeout: 20_000 })
  riot.offline = false
  expect(await cutOff(page)).toEqual([])
  expect((await lowContrast(page)).low).toEqual([])
})

test('@spec LIVE-009.S5 without a ticked account the page says so', async () => {
  const { page } = await start()
  await page.getByRole('checkbox', { name: /Birke/ }).click()
  await expect(page.getByText(say('stat.empty.noneTicked.title'))).toBeVisible()
  await expect(page.locator('.lv-empty')).toHaveCount(0)
})
