// Teams for the tests in the running app: entered by hand on the page, or written into the data file as if they had been loaded.
import { expect, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import type { Question } from '../../src/core/draft'
import type { RegionId } from '../../src/core/regions'
import { addDays, dayOf, type TeamKind } from '../../src/core/team'
import { ROLES, type Role } from '../../src/core/match'
import { openStore } from '../../src/data/store'
import { PARTS, type Part } from '../../src/ui/teams'
import { readCourse, readMatch } from '../../src/sources/riot'
import { TOURNAMENT, type FakePlayer, type FakeRiot, type GameOptions } from '../fakeRiot'
import { kits } from '../fakeSources'
import { connect, dataFile, GOOD_KEY, launch, newFolder, startFakeRiot } from './helpers'

const textsOf = (language: string): Record<string, string> => {
  const files = readdirSync('src/ui/i18n').filter((name) => name.startsWith(`${language}.`) && name.endsWith('.json'))
  return Object.assign({}, ...files.map((name) => JSON.parse(readFileSync(`src/ui/i18n/${name}`, 'utf8')) as object))
}
export const TEXTS = { en: textsOf('en'), de: textsOf('de') }
/** A text of the app as the screen shows it, taken from its text files, so that a better wording breaks no test. */
export function say(key: string, values: Record<string, string | number> = {}): string {
  const text = TEXTS.en[values.n === undefined ? key : `${key}_${Number(values.n) === 1 ? 'one' : 'other'}`] ?? TEXTS.en[key]
  if (text === undefined) throw new Error(`No text ${key}`)
  return text.replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(values[name] ?? `{{${name}}}`))
}

/** The control of the period. Its text says what is chosen. */
export const periodButton = (scope: Page | Locator) => scope.getByRole('button', { name: new RegExp(`^${say('filter.period.button', { choice: '' })}`) })
/** Takes one of the single choices in the panel of the period. */
export async function choosePeriod(page: Page, period: 'days30' | 'days60' | 'season' | 'all', scope: Page | Locator = page.getByRole('main')) {
  await periodButton(scope).filter({ visible: true }).click()
  await page.locator('.period:popover-open').getByRole('radio', { name: say(`filter.period.${period}`), exact: true }).click()
  await expect(page.locator('.period:popover-open')).toHaveCount(0)
}

/** The record of the profile that is shown, such as "18 – 12". */
export const record = (page: Page) => page.locator('.record').filter({ visible: true })
export const wonLost = (wins: number, losses: number) => new RegExp(`^${wins} wins?–${losses} loss(es)?`)
/** The tab of a queue, and the one that is chosen. */
export const queueTab = (page: Page, name: string) => page.getByRole('tab', { name: new RegExp(`^${name} [\\d,]+$`) }).filter({ visible: true })
export const chosenQueue = (page: Page) => page.getByRole('tab', { selected: true }).filter({ visible: true })
export const champions = (page: Page) => page.getByRole('region', { name: say('profile.champions'), exact: true }).filter({ visible: true })

export const dayIn = (days: number) => addDays(dayOf(Date.now()), days)

/** To the area "Team" and there to one of its pages. */
export async function openTeamPage(page: Page, name: 'Teams' | 'Face-off' | 'Synergies' | 'Matches' | 'Champion labels' | 'Ask AI' | 'Docs' | 'About') {
  await page.getByRole('group', { name: 'Area' }).getByRole('button', { name: 'Team', exact: true }).click()
  await page.getByRole('navigation', { name: say('nav.label') }).getByRole('button', { name, exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name, exact: true })).toBeVisible()
}

/** From a player in a tab to the page beside it. The tab stays. */
export const leaveTab = (page: Page) => page.locator('.tabRow > button').click()
/** The X inside the tab that is shown. spec: SET-034.S4 */
export const closesTab = (page: Page) => page.locator('.tabRow > span:has([aria-current]) > button').last()

/** A question on the page of a match, with its short answer. */
/** Face-off with these teams, in the part with this name. One name: the own team against this one. */
export async function openAnalysis(page: Page, part: Part, ...teams: [] | [string] | [string, string]) {
  await openTeamPage(page, 'Face-off')
  const second = page.locator('#an-second')
  if (teams.length === 2) await page.getByLabel(say('ana.first'), { exact: true }).selectOption({ label: teams[0] })
  if (teams.length > 0) await second.selectOption({ label: teams.at(-1)! })
  await openPart(page, part)
}
export async function openPart(page: Page, part: Part) {
  const button = page.getByRole('group', { name: say('ana.parts') }).getByRole('button').nth(PARTS.indexOf(part))
  await button.click()
  await expect(button).toHaveAttribute('aria-pressed', 'true')
}

export const ask = (page: Page, question: Question) => page.locator(`[data-ask=${question}]`)
/** The full answer below the open question. */
export const answerBox = (page: Page) => page.getByRole('group', { name: /^Answer: / })

/** Where the next champion of a draft is typed. It has the focus after every entry. */
export const draftField = (page: Page) => page.getByRole('textbox', { name: say('match.type'), exact: true })
/** Enters bans and picks in the order of the draft. An empty text is a ban that is not used. */
export async function enterDraft(page: Page, champions: string[]) {
  for (const champion of champions) {
    if (champion === '') {
      await page.getByRole('button', { name: say('match.noBan'), exact: true }).click()
    } else {
      await draftField(page).fill(champion)
      await draftField(page).press('Enter')
    }
  }
}

export async function openSolo(page: Page, name: string) {
  await page.getByRole('group', { name: 'Area' }).getByRole('button', { name: 'Solo', exact: true }).click()
  await page.getByRole('navigation', { name: say('nav.label') }).getByRole('button', { name, exact: true }).click()
}

/** Pastes like Ctrl+V does: the field gets the event with the text on it. */
export async function paste(field: Locator, text: string) {
  await field.evaluate((element, text) => {
    const data = new DataTransfer()
    data.setData('text', text)
    element.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
  }, text)
}

export const pasteField = (form: Locator) => form.getByRole('textbox', { name: say('teams.form.paste'), exact: true })

/** The list of enemy teams on the page Teams, without the archive. */
export const enemyList = (page: Page) => page.getByRole('region', { name: say('teams.enemies'), exact: true })
/** Their names, in the order of the list. */
export const namesIn = (list: Locator) => list.locator('.teams-row > b')
/** A team in the list or in the archive. A click opens it. */
export const teamRow = (page: Page, name: string) => page.locator('.teams-list').getByRole('button').filter({ has: page.locator('b', { hasText: new RegExp(`^${name}$`) }) })
/** The open enemy team. */
export const playersOf = (page: Page, team: string) => page.getByRole('region', { name: say('teams.box', { name: team }), exact: true })
/** The card of a player, or the entry of a substitute. */
export const cardOf = (team: Locator, player: string) => team.getByRole('listitem').filter({ has: team.page().locator('.teams-who', { hasText: new RegExp(`^${player}$`) }) })
/** What is needed less often stands in the menu of the open team. */
export async function chooseInMenu(page: Page, team: string, item: string) {
  await page.getByRole('button', { name: say('teams.menu', { name: team }), exact: true }).click()
  await page.locator('.menu').getByRole('button', { name: new RegExp(`^${item}`) }).click()
}
/** Opens a team, asks to delete it, and says yes. */
export async function deleteTeam(page: Page, name: string) {
  await teamRow(page, name).click()
  await chooseInMenu(page, name, say('teams.delete'))
  await page.getByRole('dialog', { name: say('teams.delete.title', { name }) }).getByRole('button', { name: say('teams.delete.yes'), exact: true }).click()
  await expect(teamRow(page, name)).toHaveCount(0)
}
/** The large button of the first team, or the small one above the list. */
export const newTeam = (page: Page) => enemyList(page).getByRole('button', { name: new RegExp(`^(${say('teams.new')}|\\${say('teams.add')})$`) })

/** Enters an enemy team with the Riot IDs of its players and saves it. */
export async function enterEnemy(page: Page, name: string, riotIds: string[]) {
  await newTeam(page).click()
  const form = page.getByRole('region', { name: 'New enemy team' })
  await form.getByLabel('Team name').fill(name)
  await paste(pasteField(form), riotIds.join('\n'))
  await form.getByRole('button', { name: 'Save and load games' }).click()
  await expect(form).toHaveCount(0)
}

/** Waits until every player of the open enemy team is loaded. */
export async function teamLoaded(page: Page, name: string, players: number) {
  const team = playersOf(page, name)
  await expect(team.locator('.teams-who')).toHaveCount(players)
  await expect(team.locator('header')).toContainText('last checked', { timeout: 25_000 })
  await expect(team.locator('.teams-correct')).toHaveCount(0)
}

export interface SeedGames {
  champion: number
  games: number
  wins: number
  role?: Role
  /** How long ago they were played. Without it all of them are from today. */
  daysAgo?: number
  /** Without one they carry the current patch. */
  patch?: string
  /** Champions on the other side, by role. */
  against?: Partial<Record<Role, number>>
  /** What Riot says besides of the first and of the lane opponent, as in `GameOptions`. By the number of the game. */
  more?(n: number): Record<string, unknown>[]
  /** The objectives of both teams, as in `GameOptions`. */
  took?: GameOptions['took']
}

export interface SeedPlayer {
  name: string
  role: Role
  substitute?: boolean
  /** The person using the app, in the own team: stands for the own accounts, so no games are written. */
  me?: boolean
  rank?: FakePlayer['rank']
  /** Of the account. Without one it is an old account. */
  level?: number
  /** Number of the icon of the account. */
  icon?: number
  /** Another account of the same player, without games unless some are named. */
  second?: { name: string; level: number; rank?: FakePlayer['rank']; games?: SeedGames[] }
  /** Somebody Riot knows already, with other games than the written ones. */
  known?: FakePlayer
  games: SeedGames[]
  /** Mastery points by champion. */
  mastery?: Record<number, number>
}

export interface SeedTeam {
  kind: TeamKind
  name: string
  /** For an enemy team: the day of its match, counted from today. Null: there is none. */
  inDays?: number | null
  players: SeedPlayer[]
  /** Games that two of the players played on one side, each in the own role. */
  together?: { players: string[]; champions: number[]; games: number; wins: number }[]
  /** Games with a tournament code that the first five players played on one side, the newest first. `minutes`: Riot was asked for them. */
  tournament?: { options: GameOptions; red?: boolean; minutes?: boolean }[]
}

const solo = ({ tier, rank, leaguePoints }: NonNullable<FakePlayer['rank']>) => ({ solo: { tier, division: rank, points: leaguePoints } })

/** The lane opponent in every seeded game: a champion that no seeded player plays, so no own result falls into a matchup. */
const BYSTANDER = 412

/** The won games are spread, so that nobody has a streak. */
const isWon = (n: number, games: number, wins: number) => Math.floor(((n + 1) * wins) / games) > Math.floor((n * wins) / games)

/**
 * Writes teams with all their games into the data file, loaded today, so that the app has nothing to ask Riot for.
 * The app must be closed.
 */
export async function seedTeams(folder: string, riot: FakeRiot, teams: SeedTeam[]) {
  const opened = openStore(dataFile(folder), 'drizzle')
  if (!opened.ok) throw new Error(opened.problem)
  const { store } = opened
  const now = Date.now()
  let age = 0
  const strangers: FakePlayer[] = []
  for (const { kind, name, inDays = 7, players, together = [], tournament = [] } of teams) {
    const known = new Map<string, { fake: FakePlayer; accountId: string; role: Role }>()
    /** A minute before the last one, so that the age of a game changes no number that is shown. */
    async function write(by: { fake: FakePlayer; accountId: string }[], options: Parameters<FakeRiot['play']>[1], daysAgo = 0, before: FakePlayer[] = []) {
      const id = riot.play([...before, ...by.map(({ fake }) => fake)], { ...options, startedAt: now - ++age * 60_000 - daysAgo * 24 * 60 * 60_000 })
      const text = riot.matchText(id, GOOD_KEY)
      const match = readMatch(text)
      const links = by.flatMap(({ fake, accountId }) =>
        match.players.filter(({ puuid }) => puuid === riot.puuid(fake, GOOD_KEY)).map(({ number }) => ({ accountId, number })),
      )
      await store.saveMatch(match, text, links, now)
      return id
    }
    const riotIds = players.map((player) => `${player.name}#EUW`)
    const teamId = await store.teams.save(
      {
        ...{ id: null, kind, name: kind === 'own' ? '' : name, region: 'euw1' as RegionId },
        players: players.map(({ name, role, substitute = false, me = false, second }, i) => ({ id: null, name, me, role, substitute, riotIds: me ? [] : [riotIds[i]!, ...(second ? [`${second.name}#EUW`] : [])] })),
      },
      now,
    )
    if (kind === 'enemy' && inDays !== null) {
      await store.fixtures.add({ teamId, date: dayIn(inDays), league: 'alpine', withDraft: true, fearless: true }, 'us', now)
    }
    const stored = (await store.teams.list()).find(({ id }) => id === teamId)!
    for (const [i, { rank, level, icon, second, games, mastery = {}, me, known: player }] of players.entries()) {
      if (me) continue
      const fake = player ?? riot.player(players[i]!.name, 'EUW', 'euw1', rank)
      if (level) fake.level = level
      if (icon !== undefined) fake.icon = icon
      const accounts = stored.players.find((each) => each.name === players[i]!.name)!.accounts
      const account = accounts[0]!
      if (second) {
        const other = riot.player(second.name, 'EUW', 'euw1', second.rank)
        await store.changeAccount(accounts[1]!.id, { puuid: riot.puuid(other, GOOD_KEY), checkedAt: now, nameCheckedAt: now, masteryAt: now, level: second.level, levelAt: now }, now)
        if (second.rank) await store.saveRanks(accounts[1]!.id, solo(second.rank), now)
        for (const { champion, games: count, wins, role = players[i]!.role, daysAgo } of second.games ?? []) {
          for (let n = 0; n < count; n++) await write([{ fake: other, accountId: accounts[1]!.id }], { championId: champion, role, win: isWon(n, count, wins), against: { [role]: BYSTANDER } }, daysAgo)
        }
      }
      const puuid = riot.puuid(fake, GOOD_KEY)
      await store.changeAccount(account.id, { puuid, checkedAt: now, nameCheckedAt: now, masteryAt: now }, now)
      if (rank) await store.saveRanks(account.id, solo(rank), now)
      const by = { fake, accountId: account.id, role: players[i]!.role }
      known.set(players[i]!.name, by)
      for (const { champion, games: count, wins, role = by.role, daysAgo, against, patch, more, took } of games) {
        for (let n = 0; n < count; n++) await write([by], { championId: champion, role, patch, took, more: more?.(n), win: isWon(n, count, wins), against: { [role]: BYSTANDER, ...against } }, daysAgo)
      }
      await store.saveMastery(account.id, Object.entries(mastery).map(([id, points]) => ({ championId: Number(id), points, lastPlayedAt: null })), now)
    }
    for (const { players: names, champions, games, wins } of together) {
      const by = names.map((each) => known.get(each)!)
      const roles = by.map(({ role }) => role)
      const against = Object.fromEntries(roles.map((role) => [role, BYSTANDER]))
      for (let n = 0; n < games; n++) await write(by, { champions, roles, win: isWon(n, games, wins), against })
    }
    if (tournament.length > 0 && strangers.length === 0) strangers.push(...[1, 2, 3, 4, 5].map((i) => riot.player(`Gast ${i}`, 'EUW', 'euw1')))
    for (const { options, red = false, minutes = true } of tournament) {
      const id = await write([...known.values()].slice(0, 5), { queue: TOURNAMENT, ...options }, 3, red ? strangers : [])
      if (!minutes) continue
      const { matchId, ...course } = readCourse(riot.courseText(id, GOOD_KEY))
      await store.saveCourse(matchId, course, now)
    }
    await store.teams.looked(teamId, now)
  }
  store.close()
}

/** One lane of the invented matches: in so many of ten games the side wins it clearly, and farms so many minions more. */
export interface SeedLane {
  us?: number
  them?: number
  minions?: number
}

/**
 * Ranked matches of strangers, in which these champions meet in their lanes, so that the app can count the lanes.
 * `ours` and `theirs` by role; `lanes` in the same order. Without `lanes` they are even. The app must be closed.
 */
export async function seedLaneMatches(folder: string, riot: FakeRiot, ours: number[], theirs: number[], lanes: SeedLane[] = [], count = 20) {
  const opened = openStore(dataFile(folder), 'drizzle')
  if (!opened.ok) throw new Error(opened.problem)
  const now = Date.now()
  for (let n = 0; n < count; n++) {
    const more = Array.from({ length: 10 }, (_, i) => {
      const { us = 3, them = 3, minions = 0 } = lanes[i % 5] ?? {}
      const [won, lost] = [n % 10 < us, n % 10 >= 10 - them]
      const cs = 60 + (i < 5 ? minions : 0)
      return { challenges: { laningPhaseGoldExpAdvantage: (i < 5 ? won : lost) ? 1 : 0, laneMinionsFirst10Minutes: cs, jungleCsBefore10Minutes: cs } }
    })
    const against = Object.fromEntries(ROLES.map((role, i) => [role, theirs[i]!]))
    const id = riot.play([], { champions: ours, against, more, startedAt: now - 400 * 24 * 60 * 60_000 - n * 60_000 })
    const text = riot.matchText(id, GOOD_KEY)
    await opened.store.saveMatch(readMatch(text), text, [], now)
  }
  opened.store.close()
}

/** Another list of what the champions can do than the one that comes with the app: the answers of the stand-in, which take its place. The app must be closed. */
export async function seedKits(folder: string) {
  const opened = openStore(dataFile(folder), 'drizzle')
  if (!opened.ok) throw new Error(opened.problem)
  for (const kit of kits()) await opened.store.saveKit(kit, '16.24', Date.now())
  await opened.store.recordSuccess('communityDragon', Date.now(), '16.24')
  opened.store.close()
}

/** A started app that has a key and no own account. `seed` writes into the data file before the start. */
export async function withSeed(seed: (folder: string, riot: Awaited<ReturnType<typeof startFakeRiot>>) => Promise<void>) {
  const riot = await startFakeRiot()
  const folder = newFolder()
  const first = await launch(folder, riot.url)
  await connect(first.page)
  await first.stop()
  await seed(folder, riot)
  const running = await launch(folder, riot.url)
  const stop = async ({ keepRiot = false } = {}) => {
    await running.stop()
    if (!keepRiot) riot.close()
  }
  return { riot, folder, app: running.app, page: running.page, stop }
}

/** Saves a screenshot when `LTP_SHOTS` names a folder, at both sizes that matter. */
export async function shoot(app: ElectronApplication, page: Page, name: string) {
  const folder = process.env.LTP_SHOTS
  if (!folder) return
  for (const [width, height] of [[960, 600], [1366, 768]] as const) {
    await resize(app, width, height)
    await page.waitForTimeout(200)
    await page.screenshot({ path: `${folder}/${name}-${width}.png` })
    // The whole page, without the window scrolling.
    await page.locator('main').evaluate((main) => main.scrollTo(0, main.scrollHeight))
    await page.waitForTimeout(100)
    await page.screenshot({ path: `${folder}/${name}-${width}-end.png` })
    await page.locator('main').evaluate((main) => main.scrollTo(0, 0))
  }
}

export async function resize(app: ElectronApplication, width: number, height: number) {
  await app.evaluate(({ BrowserWindow }, [width, height]) => BrowserWindow.getAllWindows()[0]!.setContentSize(width, height), [width, height] as const)
}

const scrolled = (page: Page) => page.locator('.page').evaluate((frame) => Math.round(frame.scrollTop))
export async function scrollDown(page: Page) {
  await page.locator('.page').evaluate((frame) => frame.scrollTo({ top: frame.scrollHeight }))
  await expect.poll(() => scrolled(page)).toBeGreaterThan(60)
}
/** That these rows are at the top of the page, one below the other without a gap, and that nothing lies over them. */
export async function atTop(page: Page, ...rows: string[]) {
  const places = await page.evaluate((rows) => {
    const frame = document.querySelector('.page')!.getBoundingClientRect()
    return rows.map((row) => {
      const box = [...document.querySelectorAll(row)].find((each) => each.getClientRects().length)!
      const { top, bottom, left } = box.getBoundingClientRect()
      const over = document.elementFromPoint(left + 20, (top + bottom) / 2)
      return { row, top: top - frame.top, bottom: bottom - frame.top, free: box.contains(over) }
    })
  }, rows)
  let end = 0
  for (const { row, top, bottom, free } of places) {
    expect(Math.abs(top - end), `${row} begins at ${top}, not at ${end}`).toBeLessThanOrEqual(1)
    expect(free, `${row} is covered`).toBe(true)
    end = bottom
  }
}

/** What is wider than its place in the page: the page itself, a table in its box, or text that is cut off. */
export function cutOff(page: Page) {
  return page.evaluate(() => {
    const main = document.querySelector('main')!
    const found: string[] = []
    const over = Math.max(main.scrollWidth - main.clientWidth, document.body.scrollWidth - innerWidth)
    if (over > 0) found.push(`page is ${over} px too wide`)
    const below = document.documentElement.scrollHeight - innerHeight
    if (below > 0) found.push(`the window scrolls by ${below} px beside the page`)
    for (const table of main.querySelectorAll('table')) {
      const more = table.offsetWidth - table.parentElement!.clientWidth
      if (more > 0) found.push(`table ${table.className} is ${more} px too wide`)
    }
    // The word of a symbol is for screen readers and the pointer.
    for (const word of main.querySelectorAll<HTMLElement>('.roleSymbol > span')) {
      if (word.offsetWidth > 1) found.push(`shown beside its symbol: ${word.textContent}`)
    }
    for (const element of main.querySelectorAll<HTMLElement>('*')) {
      const style = getComputedStyle(element)
      if (!element.checkVisibility() || element.clientWidth === 0 || style.position === 'absolute') continue
      const text = [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent!.trim())
      if (text && style.overflowX !== 'visible' && element.scrollWidth - element.clientWidth > 1) found.push(`cut: ${element.textContent}`)
    }
    return found
  })
}

/** Chooses German as the settings do, and loads the page anew, so that the test begins at its start. */
export async function showGerman(page: Page) {
  await page.evaluate(() => window.api.setLanguage('de'))
  await page.reload()
  await page.locator('#root > *').first().waitFor()
}
