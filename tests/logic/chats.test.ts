// The chats with the own AI: what is sent, what is never in it, and what is kept. spec: ASK-009 to ASK-015
import Database from 'better-sqlite3'
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CHAT_KINDS, CHAT_LIMITS, type ChatAbout } from '../../src/core/chat'
import type { Role } from '../../src/core/match'
import type { AiProblem } from '../../src/core/ownAi'
import type { Filters } from '../../src/core/types'
import type { AskedAi } from '../../src/main/aiStore'
import { createAskData } from '../../src/main/askData'
import { createChats } from '../../src/main/chats'
import { closeLog, openLog } from '../../src/main/log'
import { AiError, type AiAnswer, type Turn } from '../../src/sources/ownAi'
import { readMatch } from '../../src/sources/riot'
import type { FakePlayer, GameOptions } from '../fakeRiot'
import { ALL_GAMES, createWorld, DAY, KEY, type World } from './world'

const [AATROX, DARIUS, LEE, AHRI, ZED, YASUO] = [266, 122, 64, 103, 238, 157]
const LABEL = 'Granitkopf likes it'

let world: World
let chats: ReturnType<typeof createChats>
let log: string
let changed: ReturnType<typeof vi.fn<() => void>>
/** The own AI, or none. */
let ai: AskedAi | null
/** Every chat that was sent, as it was at that moment. */
let sent: Turn[][]
/** The requests that wait for an answer, the oldest first. */
let waiting: { answer(value: Partial<AiAnswer> | Error): void; signal: AbortSignal }[]
/** Like a real request: it fails when it is stopped. Without that an answer can still come afterwards. */
let stops: boolean

const ownAi = (model: string): AskedAi => ({
  model,
  ask: () => Promise.reject(new Error('A chat asks with "chat".')),
  chat: (turns, signal) => {
    sent.push(structuredClone(turns))
    return new Promise((done, fail) => {
      if (stops) signal.addEventListener('abort', () => fail(signal.reason as Error))
      waiting.push({ signal, answer: (value) => (value instanceof Error ? fail(value) : done({ text: 'An answer.', isCut: false, tokens: null, ...value })) })
    })
  },
})

function open(patience?: number) {
  const { store } = world
  const clock = { now: world.now, wait: async () => {} }
  const labels = {
    getLabels: async () => ({
      champions: [{ id: DARIUS, name: 'Darius', source: ['control-some', 'front'], added: ['own1'], removed: [] }],
      own: [{ id: 'own1', name: LABEL, meaning: '' }],
      given: [],
    }),
  }
  return createChats({ store, data: createAskData({ store, labels, clock }), service: world.service, strengths: world.strengths, ai: { connected: () => ai }, clock, changed, ...(patience !== undefined && { patience }) })
}

const ids = { own: '', enemy: '', third: '', murmel: '', granitkopf: '', steinbock: '', account: '', game: '', their: '', fixture: '', past: '' }
const players = new Map<string, { fake: FakePlayer; id: string }>()

/** The ten of a game have names that would be seen at once. The first one is the player whose game it is. */
const STRANGERS = ['Quellgeist', 'Bergbach', 'Firnfeld', 'Enzianwiese', 'Gletschermilch', 'Arvenzapfen', 'Nagelfluh', 'Foehnsturm', 'Sennhuette']
const strangers = [{}, ...STRANGERS.map((name, i) => ({ riotIdGameName: name, riotIdTagline: `ZZ${i}Q` }))]

async function play(who: string, championId: number, role: Role, games: number, wins: number, options: GameOptions = {}) {
  const { fake, id } = players.get(who)!
  for (let n = 0; n < games; n++) {
    const riotId = world.riot.play([fake], { championId, role, win: n < wins, startedAt: world.now() - DAY - n * 60 * 60_000, ...options })
    const text = world.riot.matchText(riotId, KEY)
    await world.store.saveMatch(readMatch(text), text, [{ accountId: id, number: 1 }], world.now())
  }
}

async function team(kind: 'own' | 'enemy', name: string, members: { name: string; role: Role; riot?: [string, string]; me?: boolean }[]) {
  const teamId = await world.store.teams.save(
    { id: null, kind, name, region: 'euw1', players: members.map(({ name, role, riot, me }) => ({ id: null, name, me: me ?? false, role, substitute: false, riotIds: riot ? [riot.join('#')] : [] })) },
    world.now(),
  )
  const stored = (await world.store.teams.list()).find(({ id }) => id === teamId)!
  for (const member of members) {
    const found = stored.players.find((each) => each.name === member.name)!
    if (member.riot) players.set(member.riot[0], { fake: world.riot.player(...member.riot), id: found.accounts[0]!.id })
  }
  return { teamId, players: stored.players }
}

beforeEach(async () => {
  world = createWorld()
  log = join(mkdtempSync(join(tmpdir(), 'ltp-chats-')), 'planner.log')
  openLog(log)
  players.clear()
  ai = ownAi('my-model')
  sent = []
  waiting = []
  stops = true
  changed = vi.fn<() => void>()

  await world.service.submitKey(KEY)
  const murmel = world.riot.player('Murmel', 'GRAT', 'euw1', { tier: 'DIAMOND', rank: 'II', leaguePoints: 47 })
  // Ten of my games, and six of them on Ahri into Zed, so that something is usual.
  for (let i = 0; i < 6; i++) world.riot.play([murmel], { championId: AHRI, role: 'MIDDLE', against: { MIDDLE: ZED }, win: i < 4, startedAt: world.now() - (i + 2) * DAY, more: strangers })
  ;[ids.account] = (await world.add('Murmel#GRAT')) as [string]
  // The champions with their names, and with them the patch.
  await world.update()

  const own = await team('own', 'Gletscherwoelfe', [
    { name: 'Steinbock Person', role: 'TOP', riot: ['Steinbock', 'GEMS'] },
    { name: 'Wiesel Murmeli', role: 'MIDDLE', me: true },
  ])
  const enemy = await team('enemy', 'Alpenfalken', [
    { name: 'Granitkopf Person', role: 'TOP', riot: ['Granitkopf', 'FELS'] },
    { name: 'Lawine Person', role: 'JUNGLE', riot: ['Lawine', 'SCHNEE'] },
  ])
  const third = await team('enemy', 'Nebelkraehen', [{ name: 'Dohle Person', role: 'BOTTOM', riot: ['Dohle', 'DUNST'] }])
  Object.assign(ids, { own: own.teamId, enemy: enemy.teamId, third: third.teamId })
  ids.murmel = own.players.find(({ me }) => me)!.id
  ids.steinbock = own.players.find(({ name }) => name === 'Steinbock Person')!.id
  ids.granitkopf = enemy.players.find(({ name }) => name === 'Granitkopf Person')!.id
  await play('Steinbock', AATROX, 'TOP', 8, 3, { against: { TOP: DARIUS } })
  await play('Granitkopf', DARIUS, 'TOP', 12, 9, { against: { TOP: AATROX }, more: strangers })
  await play('Lawine', LEE, 'JUNGLE', 6, 3)
  ids.past = await world.store.fixtures.add({ teamId: ids.enemy, date: '2026-12-13', league: 'alpine', withDraft: true, fearless: false }, 'us', world.now())
  await world.store.fixtures.saveGame(ids.past, { number: 1, first: 'us', result: 'lost', roles: {}, log: [{ kind: 'pick', side: 'us', champion: YASUO }, { kind: 'pick', side: 'them', champion: ZED }] }, world.now())
  ids.fixture = await world.store.fixtures.add({ teamId: ids.enemy, date: '2027-01-03', league: 'alpine', withDraft: true, fearless: true }, 'us', world.now())

  ids.game = (await world.overview()).recent[0]!.id
  ids.their = await newestOf(ids.granitkopf)
  chats = open()
})
afterEach(async () => {
  await chats.stopChats()
  closeLog()
  await world.close()
})

async function newestOf(player: string) {
  const page = await world.service.getOverview(ALL_GAMES, 1, { player, off: [] })
  if (page.kind !== 'numbers') throw new Error(page.reason)
  return page.recent[0]!.id
}

const profile = (player: string | null = null, filters: Filters = ALL_GAMES): ChatAbout => ({ kind: 'profile', filters, of: player === null ? null : { player, off: [] } })
const aGame = (player: string | null = null): ChatAbout => ({ kind: 'game', id: player ? ids.their : ids.game, of: player ? { player, off: [] } : null })
const aTeam = (id: string): ChatAbout => ({ kind: 'team', team: id, lineup: [] })
const aMatch = (fixture: string | null = null): ChatAbout => ({ kind: 'match', team: ids.enemy, fixture, lineup: [] })
const NOTHING: ChatAbout = { kind: 'nothing' }
/** Every kind, for me and for somebody else. */
const everything = (): [string, ChatAbout][] => [
  ['nothing', NOTHING],
  ['my profile', profile()],
  ['another profile', profile(ids.granitkopf)],
  ['my own team player', profile(ids.steinbock)],
  ['my game', aGame()],
  ['a game of another player', aGame(ids.granitkopf)],
  ['our team', aTeam(ids.own)],
  ['their team', aTeam(ids.enemy)],
  ['a match', aMatch()],
]

async function textOf(about: ChatAbout, german = false) {
  const found = await chats.getChatText(about, german)
  if (found.kind !== 'text') throw new Error(found.reason)
  return found
}
async function start(question: string, about: ChatAbout = NOTHING) {
  const id = await chats.startChat((await textOf(about)).text, question)
  expect(id).not.toBeNull()
  return id!
}
const page = async (id: string) => (await chats.getChat(id))!
/** Lets the oldest waiting request answer, and waits until the chat has taken it. */
async function reply(value: Partial<AiAnswer> | Error = {}) {
  const calls = changed.mock.calls.length
  waiting.shift()!.answer(value)
  await vi.waitFor(() => expect(changed.mock.calls.length).toBeGreaterThan(calls))
}
const passed = () => new Promise((done) => setTimeout(done, 20))
/** A new run of the app on the same data. */
async function reopen() {
  await chats.stopChats()
  await world.restart()
  chats = open()
}

/** Every name and tag of a player, an account or a team that this world knows by its teams and own accounts. */
const NAMES = /Murmel|Wiesel|Steinbock|Granitkopf|Lawine|Dohle|Person|Gletscherwoelfe|Alpenfalken|Nebelkraehen|GRAT|GEMS|FELS|SCHNEE|DUNST/i
const STRANGE = new RegExp(`${STRANGERS.join('|')}|ZZ\\dQ`, 'i')
const ASKED = 'Does Murmel#GRAT or Wiesel beat GRANITKOPF #fels, Lawines ganks, Steinbock Person and Dohle#DUNST? Gletscherwoelfe, Alpenfalken, Nebelkraehen.'

describe('no name leaves this PC', () => {
  it('@spec ASK-010.S5 has no name of a player, an account or a team in any text', async () => {
    for (const [what, about] of everything()) {
      for (const german of [false, true]) {
        const { text } = await textOf(about, german)
        expect(text, what).not.toMatch(NAMES)
        expect(text, what).not.toMatch(STRANGE)
      }
    }
    // The champions stay, and what stands for a name in an own label.
    expect((await textOf(aTeam(ids.enemy))).text).toContain('Darius: 12 g, 75%, 12 recent | Some CC, Frontline, their Top likes it')
    expect((await textOf(aGame())).text).toContain('Mid (me): Ahri')
    expect((await textOf(aMatch())).text).not.toMatch(NAMES)
  })

  it('@spec ASK-009.S7 sends none of the names of a question, first or later, whatever the chat is about', async () => {
    for (const [what, about] of everything()) {
      sent = []
      const id = await start(ASKED, about)
      await reply()
      expect(await chats.askInChat(id, ASKED)).toBe(true)
      await reply()
      expect(sent, what).toHaveLength(2)
      expect(JSON.stringify(sent), what).not.toMatch(NAMES)
      // In place of the name stands something, and it is shown so.
      const { messages } = await page(id)
      expect(messages[0]!.text, what).toMatch(/^Does .+ or .+ beat .+\?/)
      expect(messages.map(({ text }) => text).join('\n'), what).not.toMatch(NAMES)
    }
  })

  it('@spec ASK-009.S7 says the role, our and their team in place of a name, as in a prompt', async () => {
    await start('Do I beat Granitkopf#FELS of the Alpenfalken as Murmel#GRAT?', aMatch())
    expect(sent[0]![0]!.content.split('QUESTION\n')[1]).toBe('Do I beat their Top of the their team as our Mid?')
    // Without two teams nobody has a side. My own account is me.
    await start('Do I beat Granitkopf#FELS of the Alpenfalken as Murmel#GRAT?')
    expect(sent[1]![0]!.content.split('QUESTION\n')[1]).toBe('Do I beat a player of the another team as me?')
  })

  it.each(['my game', 'a game of another player'])('@spec ASK-009.S7 knows the names of the ten players in %s', async (what) => {
    const about = everything().find(([name]) => name === what)![1]
    const id = await start(`Was ${STRANGERS.join(' or ')} the problem?`, about)
    await reply()
    await chats.askInChat(id, `And ${STRANGERS[6]}s roams?`)
    expect(JSON.stringify(sent)).not.toMatch(STRANGE)
    expect(sent[1]![2]!.content).toMatch(what === 'my game' ? /^And their \w+s roams\?$/ : /^And the enemy \w+s roams\?$/)
  })

  it('@spec ASK-009.S7 takes out the tag of a player of a game as well', async () => {
    await start('Why did Nagelfluh#ZZ6Q win lane?', aGame())
    expect(JSON.stringify(sent)).not.toMatch(/Nagelfluh/i)
    expect(JSON.stringify(sent)).not.toContain('ZZ6Q')
  })

  it('@spec ASK-009.S7 knows the name I had in an older game', async () => {
    const riotId = world.riot.play([players.get('Steinbock')!.fake], { championId: AHRI, role: 'MIDDLE', startedAt: world.now() - 60_000, more: [{ riotIdGameName: 'Altschnee' }, ...strangers.slice(1)] })
    const text = world.riot.matchText(riotId, KEY)
    // The game of my account, from before it was renamed.
    await world.store.saveMatch(readMatch(text), text, [{ accountId: ids.account, number: 1 }], world.now())
    ids.game = (await world.overview()).recent[0]!.id
    expect((await world.service.getGame(ids.game))!.players[0]!.name).toBe('Altschnee')
    await start('Was Altschnee too passive?', aGame())
    expect(JSON.stringify(sent)).not.toContain('Altschnee')
  })

  it('@spec ASK-009.S7 keeps champion names', async () => {
    await start('Ahri into Zed, Lee Sin and Darius?', aMatch())
    expect(sent[0]![0]!.content.endsWith('\nAhri into Zed, Lee Sin and Darius?')).toBe(true)
  })

  it('@spec ASK-010.S5 has no number of OP.GG, Lolalytics or metabot.gg in any text', async () => {
    const before = await Promise.all(everything().map(async ([, about]) => (await textOf(about)).text))
    for (const source of ['opgg', 'lolalytics'] as const) {
      for (const [championId, opponentId] of [[DARIUS, AATROX], [AHRI, ZED]] as const) {
        await world.store.savePublic(
          { source, championId, role: championId === AHRI ? 'MIDDLE' : 'TOP', askedAt: world.now(), loadedAt: world.now(), patch: '16.24', games: 987_654, missing: false, newerSince: null },
          { values: [{ source, championId, role: 'TOP', opponentId, opponentRole: 'TOP', games: 876_543, edge: 7.77 }], stats: [{ role: 'TOP', championId, games: 765_432, wins: 543_210 }] },
          world.now(),
        )
      }
    }
    await world.store.laneLeads.save(
      { championId: DARIUS, role: 'TOP', askedAt: world.now(), loadedAt: world.now(), patch: '16.24', elo: 'Emerald+', page: 'https://metabot.gg/en/league/champion/Darius/counters', missing: false },
      [{ championId: DARIUS, opponentId: AATROX, games: 45_678, gold: 1_234, cs: 23.4, xp: -987 }],
      world.now(),
    )
    // Past ranks come from OP.GG.
    for (const accountId of [ids.account, players.get('Granitkopf')!.id]) {
      await world.store.savePastRanks(accountId, [{ year: 2025, end: { tier: 'CHALLENGER', division: 'I', points: 4_321 }, peak: null }], world.now())
    }
    const after = await Promise.all(everything().map(async ([, about]) => (await textOf(about)).text))
    expect(after).toEqual(before)
    for (const text of after) expect(text).not.toMatch(/987654|876543|765432|543210|7\.77|45678|1234|4321|Challenger|Emerald|metabot|opgg|lolalytics/i)
  })
})

describe('what a chat is about', () => {
  it('@spec ASK-010.S1 says what stands in the stored game', async () => {
    const { text, subject } = await textOf(aGame())
    expect(subject).toMatchObject({ kind: 'game', name: null, champion: 'Ahri', enemy: 'Zed' })
    expect(text).toContain('I am our Mid, Ahri')
    expect(text).toContain('WHAT IS USUAL FOR ME (average of my other games with Ahri in this role)')
    // The minutes are stored already, with the gold at 15 minutes.
    const requests = world.riot.requests.length
    const after = (await textOf(aGame())).text
    expect(after).toContain('GOLD LEAD OF OUR TEAM BY MINUTE')
    expect(after).toContain('MY GOLD LEAD OVER MY LANE OPPONENT BY MINUTE')
    // Only what is stored: Riot is not asked for a text.
    expect(world.riot.requests).toHaveLength(requests)
    const theirs = await textOf(aGame(ids.granitkopf))
    expect(theirs.subject).toMatchObject({ kind: 'game', name: 'Granitkopf Person' })
    expect(theirs.text).toContain('The player is the Top of their team, Darius')
  })

  it('@spec ASK-010.S1 reads objectives and bans out of the stored answer of Riot, as far as they are there', async () => {
    const won = (kills: number, first = false) => ({ first, kills })
    await play('Steinbock', AATROX, 'TOP', 1, 1, { against: { TOP: DARIUS }, bans: [[ZED, -1], [YASUO]], objectives: [{ dragon: won(3, true), baron: won(1, true), tower: won(9) }, { dragon: won(1), tower: won(2, true) }], startedAt: world.now() + DAY })
    const about: ChatAbout = { kind: 'game', id: await newestOf(ids.steinbock), of: { player: ids.steinbock, off: [] } }
    const { text } = await textOf(about)
    expect(text).toContain('"objectives": {"allied":{"barons":1,"drakes":3,"towers":9,"first of":["barons","drakes"]},"enemy":{"drakes":1,"towers":2,"first of":["towers"]}}')
    expect(text).toContain('"bans": {"allied":["Zed"],"enemy":["Yasuo"]}')
    expect(text).not.toContain('"kills": ')
    // Most stand-ins for a game have neither.
    expect((await textOf(aGame())).text).not.toMatch(/"objectives"|"bans"/)
  })

  it('@spec ASK-010.S2 ASK-011.S3 says what the profile shows, of me or of another player', async () => {
    const mine = await textOf(profile())
    expect(mine.subject).toEqual({ kind: 'profile', name: null })
    expect(mine.text).toContain('All stored games, all counted queues together: 6 games, 67% won.')
    expect(mine.text).toContain('Rank in solo queue: Diamond II, 47 LP.')
    expect(mine.text).toContain('Ahri: 6 games, 67%')
    expect(mine.text).toContain('AGAINST THE LANE OPPONENTS AS MID')
    const other = await textOf(profile(ids.granitkopf, { period: 'days30', queue: 'solo', role: null }))
    expect(other.subject).toEqual({ kind: 'profile', name: 'Granitkopf Person' })
    expect(other.text).toContain('It is not the one who asks.')
    expect(other.text).toContain('Last 30 days, solo queue: 12 games, 75% won.')
    expect(other.text).toContain('LAST 10 GAMES')
    // My own player of my team is me.
    expect((await textOf(profile(ids.murmel))).subject).toEqual({ kind: 'profile', name: null })
  })

  it('@spec ASK-010.S3 has the champions of a team, own or enemy', async () => {
    const ours = await textOf(aTeam(ids.own))
    expect(ours.subject).toEqual({ kind: 'team', name: 'Gletscherwoelfe', own: true })
    expect(ours.text).toContain('OUR TEAM.')
    expect(ours.text).toContain('Top (8 games stored)\n  Aatrox: 8 g, 38%, 8 recent')
    expect(ours.text).toContain('Bot: nothing known')
    const theirs = await textOf(aTeam(ids.enemy))
    expect(theirs.subject).toEqual({ kind: 'team', name: 'Alpenfalken', own: false })
    expect(theirs.text).toContain('THEIR TEAM (an enemy of our team).')
    expect(theirs.text).toContain('Jungle (6 games stored)\n  Lee Sin: 6 g, 50%, 6 recent')
    expect(theirs.text).not.toContain('Aatrox: ')
  })

  it('@spec ASK-010.S4 has both teams, our results, and the games of the chosen match', async () => {
    const coming = await textOf(aMatch())
    expect(coming.subject).toEqual({ kind: 'match', name: 'Alpenfalken', date: '2027-01-03' })
    expect(coming.text).toContain('No game played yet.')
    expect(coming.text).toContain('our Top Aatrox into Darius: 8 g, 38%')
    const older = await textOf(aMatch(ids.past))
    expect(older.subject).toEqual({ kind: 'match', name: 'Alpenfalken', date: '2026-12-13' })
    expect(older.text).toContain('Earlier match against them:\nGame 1: we lost. Our picks: Yasuo. Their picks: Zed.')
  })

  it('@spec ASK-010.S8 says why there is no text', async () => {
    const empty = await team('enemy', 'Schneehasen', [{ name: 'Leer Person', role: 'TOP', riot: ['Leer', 'NIX'] }])
    const missing = async (about: ChatAbout) => {
      const found = await chats.getChatText(about, false)
      return found.kind === 'missing' ? found.reason : found.kind
    }
    expect(await missing({ kind: 'game', id: 'nobody', of: null })).toBe('gone')
    expect(await missing(profile('nobody'))).toBe('gone')
    expect(await missing(aTeam('nobody'))).toBe('gone')
    expect(await missing({ kind: 'match', team: ids.own, fixture: null, lineup: [] })).toBe('gone')
    expect(await missing(aTeam(empty.teamId))).toBe('noGames')
    expect(await missing(profile(empty.players[0]!.id))).toBe('noGames')
    expect(await missing(profile(null, { period: [2019], queue: null, role: null }))).toBe('noGames')
    await world.store.teams.remove(ids.enemy, world.now())
    expect(await missing(aTeam(ids.enemy))).toBe('gone')
    expect(await missing(aMatch())).toBe('gone')
    await world.store.teams.remove(ids.own, world.now())
    expect(await missing({ kind: 'match', team: ids.third, fixture: null, lineup: [] })).toBe('noTeam')
    // About nothing can still be asked.
    await start('Still here?')
    expect(sent).toHaveLength(1)
  })

  it('@spec ASK-010.S1 offers the own games, the newest first, and the own team first', async () => {
    const { games, teams } = await chats.getChatChoices()
    expect(games).toHaveLength(6)
    expect(games[0]).toMatchObject({ id: ids.game, champion: { name: 'Ahri' }, enemy: { name: 'Zed' } })
    expect(games.map(({ startedAt }) => startedAt)).toEqual(games.map(({ startedAt }) => startedAt).toSorted((a, b) => b - a))
    expect(teams[0]).toEqual({ id: ids.own, name: 'Gletscherwoelfe', own: true })
    expect(teams).toHaveLength(3)
  })
})

describe('what is sent', () => {
  it('@spec ASK-010.S6 sends with the first question exactly the text that was shown', async () => {
    for (const [what, about] of everything()) {
      sent = []
      waiting = []
      const { text } = await textOf(about)
      const copied = (await chats.newChatText(text, '  What now?  '))!
      const id = (await chats.startChat(text, '  What now?  '))!
      expect(sent, what).toEqual([[{ role: 'user', content: `${text}\nWhat now?` }]])
      // In another place nobody answers a look-up. spec: ASK-013.S2
      expect(copied, what).not.toMatch(/look-?up/i)
      expect(sent[0]![0]!.content.includes('LOOK-UPS'), what).toBe(about.kind !== 'nothing')
      const rest = (words: string) => words.replace(/LOOK-UPS\n[^]*?\n\n/, '').replace(' or a look-up', '')
      expect(copied, what).toBe(rest(sent[0]![0]!.content))
      expect((await page(id)).text, what).toBe(text)
      await chats.removeChat(id)
    }
  })

  it('@spec ASK-009.S3 sends everything before a later question unchanged, byte for byte, in the right roles', async () => {
    const id = await start('First?', aMatch())
    await reply({ text: '  **One**\n\n- a\n- b  ' })
    // What is stored meanwhile changes nothing of what was sent before.
    await play('Lawine', LEE, 'JUNGLE', 3, 3)
    world.pass(DAY)
    await reopen()
    await chats.askInChat(id, 'Second?')
    await reply({ text: 'Two' })
    await chats.askInChat(id, 'Third?')
    expect(sent.map((turns) => turns.length)).toEqual([1, 3, 5])
    expect(sent[2]!.slice(0, 3)).toEqual(sent[1])
    expect(sent[1]!.slice(0, 1)).toEqual(sent[0])
    expect(sent[2]!.slice(1)).toEqual([
      { role: 'assistant', content: '  **One**\n\n- a\n- b  ' },
      { role: 'user', content: 'Second?' },
      { role: 'assistant', content: 'Two' },
      { role: 'user', content: 'Third?' },
    ])
  })

  it('@spec ASK-010.S7 sends about nothing only the rules and the question', async () => {
    await start('Is Zed strong?')
    expect(sent[0]![0]!.content).toMatch(/^You help a League of Legends player \(Diamond\+\)\.\nThe patch now is 16\.24\.\n\nHOW TO ANSWER\n[^]*\nRULES\n[^]*\nQUESTION\nIs Zed strong\?$/)
    expect(sent[0]![0]!.content).not.toContain('DATA')
  })

  it('@spec ASK-009.S1 sends nothing without "Send" or "Try again", and starts a chat only with a shown text', async () => {
    const { text } = await textOf(aGame())
    await chats.newChatText(text, 'Copied?')
    await chats.getChats()
    await chats.getChatChoices()
    expect(await chats.startChat('A text of somebody else.', 'Hi?')).toBeNull()
    expect(await chats.startChat(`${text} `, 'Hi?')).toBeNull()
    expect(await chats.newChatText('A text of somebody else.', 'Hi?')).toBeNull()
    expect(await chats.startChat(text, '  \n ')).toBeNull()
    expect(await chats.askInChat('nobody', 'Hi?')).toBe(false)
    await chats.tryChatAgain('nobody')
    expect(await chats.takeBack('nobody')).toBeNull()
    await chats.restoreChat('nobody')
    await chats.removeChat('nobody')
    expect(await chats.getChat('nobody')).toBeNull()
    expect(sent).toEqual([])
    expect((await chats.getChats()).chats).toEqual([])

    const id = (await chats.startChat(text, 'Why?'))!
    await chats.getChat(id)
    await chats.getChats()
    await reply(new AiError('limit'))
    await chats.getChat(id)
    await reopen()
    await chats.getChat(id)
    await chats.takeBack(id)
    await chats.removeChat(id)
    await chats.restoreChat(id)
    expect(sent).toHaveLength(1)
  })

  it('@spec ASK-009.S1 cuts a question that is too long, and sends no empty one', async () => {
    const id = await start('x'.repeat(CHAT_LIMITS.question + 500))
    expect((await page(id)).messages[0]!.text).toHaveLength(CHAT_LIMITS.question)
    await reply()
    expect(await chats.askInChat(id, '   ')).toBe(false)
    expect((await page(id)).messages).toHaveLength(2)
    expect(sent).toHaveLength(1)
  })
})

describe('waiting for the answer', () => {
  it('@spec ASK-009.S1 ASK-009.S2 has the question at once, and then the answer with model and time', async () => {
    const id = await start('Why?')
    expect(await page(id)).toMatchObject({ title: 'Why?', isWriting: true, now: { kind: 'writing', model: 'my-model', since: world.now() }, messages: [{ whose: 'player', text: 'Why?', model: null }], tokens: null })
    expect(chats.isChatWriting()).toBe(true)
    expect((await chats.getChats()).chats).toMatchObject([{ id, isWriting: true }])
    world.pass(5_000)
    await reply({ text: '**Because.**' })
    expect(await page(id)).toMatchObject({ isWriting: false, now: null, messages: [{ whose: 'player' }, { whose: 'ai', text: '**Because.**', model: 'my-model', at: world.now(), isCut: false }] })
    expect(chats.isChatWriting()).toBe(false)
    expect((await chats.getChats()).chats).toMatchObject([{ id, isWriting: false }])
  })

  it('@spec ASK-009.S5 ASK-009.S6 stores an answer that was cut off, also when nobody looks, and says it ends early', async () => {
    const id = await start('Why?')
    await reply({ text: 'Half', isCut: true })
    await reopen()
    expect((await page(id)).messages[1]).toMatchObject({ text: 'Half', isCut: true })
  })

  it('@spec ASK-009.S1 takes the only question back with "Cancel", and the chat goes with it', async () => {
    stops = false
    const id = await start('Why Granitkopf?')
    expect(await chats.takeBack(id)).toEqual({ question: 'Why a player?', isGone: true })
    expect(waiting[0]!.signal.aborted).toBe(true)
    expect(await chats.getChat(id)).toBeNull()
    expect((await chats.getChats()).chats).toEqual([])
    waiting[0]!.answer({ text: 'Too late.' })
    await passed()
    expect(await chats.getChat(id)).toBeNull()
    expect(chats.isChatWriting()).toBe(false)
    // It is not one of the deleted ones.
    await chats.restoreChat(id)
    expect(await chats.getChat(id)).toBeNull()
  })

  it.each([true, false])('@spec ASK-009.S1 takes a later question back and leaves the chat (the request stops: %s)', async (does) => {
    stops = does
    const id = await start('First?')
    await reply()
    await chats.askInChat(id, 'Second?')
    expect(await chats.takeBack(id)).toEqual({ question: 'Second?', isGone: false })
    waiting[0]!.answer({ text: 'Too late.' })
    await passed()
    expect(await page(id)).toMatchObject({ now: null, isWriting: false, messages: [{ text: 'First?' }, { text: 'An answer.' }] })
    expect((await page(id)).messages).toHaveLength(2)
    // There is nothing to take back any more, and the chat goes on.
    expect(await chats.takeBack(id)).toBeNull()
    waiting = []
    stops = true
    expect(await chats.askInChat(id, 'Third?')).toBe(true)
    expect(sent.at(-1)!.map(({ content }) => content).slice(1)).toEqual(['An answer.', 'Third?'])
  })

  const PROBLEMS: AiProblem[] = ['rejected', 'model', 'credit', 'limit', 'declined', 'cutOff', 'offline', 'timeout', 'server', 'moved', 'unexpected']
  it.each(PROBLEMS)('@spec ASK-009.S4 keeps the question after "%s", and "Try again" sends it once more', async (problem) => {
    const id = await start('Why?')
    await reply(new AiError(problem))
    expect(await page(id)).toMatchObject({ isWriting: false, now: { kind: 'failed', model: 'my-model', problem }, messages: [{ text: 'Why?' }] })
    expect((await page(id)).messages).toHaveLength(1)
    // Nobody asks the next one before this one has its answer.
    expect(await chats.askInChat(id, 'And?')).toBe(false)
    expect(sent).toHaveLength(1)
    await chats.tryChatAgain(id)
    expect(sent[1]).toEqual(sent[0])
    await reply()
    expect(await page(id)).toMatchObject({ now: null, messages: [{ text: 'Why?' }, { whose: 'ai' }] })
    await chats.tryChatAgain(id)
    expect(sent).toHaveLength(2)
  })

  it('@spec ASK-009.S4 says the words of the maker, and calls another fault unexpected', async () => {
    const id = await start('Why?')
    await reply(new AiError('unexpected', 'Too odd.'))
    expect((await page(id)).now).toEqual({ kind: 'failed', model: 'my-model', problem: 'unexpected', said: 'Too odd.' })
    await chats.tryChatAgain(id)
    await reply(new Error('broken'))
    expect((await page(id)).now).toEqual({ kind: 'failed', model: 'my-model', problem: 'unexpected' })
    // "Change the question" after a failure.
    expect(await chats.takeBack(id)).toEqual({ question: 'Why?', isGone: true })
  })

  it('@spec ASK-009.S4 calls an answer that does not come in time a timeout', async () => {
    chats = open(50)
    const id = await start('Why?')
    await vi.waitFor(async () => expect((await page(id)).now).toEqual({ kind: 'failed', model: 'my-model', problem: 'timeout' }))
    expect((await page(id)).messages).toHaveLength(1)
    expect(chats.isChatWriting()).toBe(false)
  })

  it('@spec ASK-009.S4 sends nothing twice while it is writing', async () => {
    const id = await start('Why?')
    await chats.tryChatAgain(id)
    expect(await chats.askInChat(id, 'And?')).toBe(false)
    expect(sent).toHaveLength(1)
    await reply(new AiError('server'))
    await Promise.all([chats.tryChatAgain(id), chats.tryChatAgain(id)])
    expect(sent).toHaveLength(2)
    await reply()
    expect((await page(id)).messages).toHaveLength(2)
  })

  it('@spec ASK-009.S3 sends one question of two that come at the same time, and fails on neither', async () => {
    const id = await start('First?')
    await reply()
    const both = await Promise.allSettled([chats.askInChat(id, 'Second?'), chats.askInChat(id, 'Second?')])
    expect(sent).toHaveLength(2)
    expect((await page(id)).messages).toHaveLength(3)
    expect(both.map((each) => (each.status === 'fulfilled' ? each.value : 'threw')).sort()).toEqual([false, true])
  })

  it('@spec ASK-009.S4 can be tried again after the app was closed with an open question', async () => {
    const id = await start('Why?')
    await reopen()
    expect(waiting[0]!.signal.aborted).toBe(true)
    expect(await page(id)).toMatchObject({ isWriting: false, now: { kind: 'open' }, messages: [{ text: 'Why?' }] })
    expect((await page(id)).messages).toHaveLength(1)
    expect(await chats.askInChat(id, 'And?')).toBe(false)
    waiting = []
    await chats.tryChatAgain(id)
    expect(sent[1]).toEqual(sent[0])
    await reply()
    expect((await page(id)).now).toBeNull()
  })
})

const LOOK = {
  champion: '{"what":"champion","champion":"ahri"}',
  matchup: '{"what":"matchup","champion":"Ahri","enemy":"Zed"}',
  games: '{"what":"games","champion":"Ahri"}',
  strengths: '{"what":"strengths","role":"MIDDLE"}',
  profile: '{"what":"profile"}',
}
const lookUp = (...each: string[]) => ({ text: each.map((json) => `LOOKUP ${json}`).join('\n') })
/** What was sent back last. */
const back = () => sent.at(-1)!.at(-1)!.content

describe('the AI looks something up', () => {
  it('@spec ASK-014.S1 ASK-014.S2 ASK-014.S7 is sent the numbers at once, and the chat says what was looked up', async () => {
    const id = await start('Why?', aGame())
    await reply({ ...lookUp(LOOK.champion, LOOK.matchup, LOOK.games, LOOK.strengths, LOOK.profile), tokens: { sent: 100, received: 10 } })
    expect(sent).toHaveLength(2)
    expect(sent[1]!.slice(0, 1)).toEqual(sent[0])
    expect(sent[1]!.map(({ role }) => role)).toEqual(['user', 'assistant', 'user'])
    expect(back()).toContain('Ahri: 6 games, 67% won.')
    expect(back()).toContain('Zed: 6 games, 67%')
    expect(back()).toContain('6 games, 67% won, average gold lead at 15 minutes')
    expect(back()).toContain('6 of 6 games, newest first')
    expect(back()).toContain('All stored games, all counted queues together: 6 games')
    expect(back()).not.toContain('Nothing is stored')
    expect(await page(id)).toMatchObject({ isWriting: true, now: { kind: 'writing' }, messages: [{}, { whose: 'ai', text: '' }, { whose: 'app', text: back(), lookUps: [{ what: 'champion' }, { what: 'matchup' }, { what: 'games' }, { what: 'strengths' }, { what: 'profile' }] }] })
    await reply({ text: 'Because.\nNEXT: And then?', tokens: { sent: 200, received: 20 } })
    const done = await page(id)
    expect(done).toMatchObject({ now: null, isWriting: false, tokens: { sent: 300, received: 30 } })
    expect(done.messages.at(-1)).toMatchObject({ whose: 'ai', text: 'Because.', next: ['And then?'] })
    // The next question is sent after all of it, and the chat stays where it is in the list.
    await chats.askInChat(id, 'And then?')
    expect(sent[2]!.slice(0, 3)).toEqual(sent[1])
    expect(sent[2]!.map(({ role }) => role)).toEqual(['user', 'assistant', 'user', 'assistant', 'user'])
  })

  it('@spec ASK-014.S1 gets one game of a list in full', async () => {
    await start('Why?', profile())
    await reply(lookUp(LOOK.games))
    const played = /\n(\d{4}-\d\d-\d\d \d\d:\d\d), won/.exec(back())![1]!
    await reply(lookUp(JSON.stringify({ what: 'game', played })))
    expect(back()).toContain(`played ${played}`)
    expect(back()).toContain('OUR TEAM')
    expect(back()).toContain('I am our Mid, Ahri')
  })

  it('@spec ASK-014.S1 gets all champions of a role of a team, and nothing about a player', async () => {
    await start('Why?', aMatch())
    await reply(lookUp('{"what":"pool","team":"their","role":"TOP"}', '{"what":"pool","team":"our","role":"TOP"}', '{"what":"pool","team":"our","role":"UTILITY"}', LOOK.profile))
    expect(back()).toContain('Top (12 games stored)\n  Darius: 12 g, 75%')
    expect(back()).toContain('Top (8 games stored)\n  Aatrox: 8 g, 38%')
    expect(back().match(/Nothing is stored about it\./g)).toHaveLength(2)
    await start('Why?', aTeam(ids.enemy))
    waiting.shift()
    await reply(lookUp('{"what":"pool","team":"their","role":"JUNGLE"}', '{"what":"pool","team":"our","role":"TOP"}'))
    expect(back()).toContain('Jungle (6 games stored)\n  Lee Sin: 6 g, 50%')
    expect(back().match(/Nothing is stored about it\./g)).toHaveLength(1)
  })

  it('@spec ASK-014.S3 is told what the app does not understand and what is not stored', async () => {
    await start('Why?', aGame())
    await reply(lookUp('{"what":"gold"}', '{"what":"champion","champion":"Yasuo"}', '{"what":"champion","champion":"Nobody"}', '{"what":"game","played":"yesterday"}', '{"what":"strengths","role":"TOP"}'))
    expect(back()).toContain('The app does not know it.')
    expect(back().match(/Nothing is stored about it\./g)).toHaveLength(4)
  })

  it('@spec ASK-014.S4 gets no more than four rounds for one question, and four again for the next one', async () => {
    const id = await start('Why?', aGame())
    for (let round = 1; round <= 4; round++) {
      await reply(lookUp(LOOK.profile))
      expect(back().includes('There are no more look-ups'), `${round}`).toBe(round === 4)
    }
    await reply({ text: `What I have.\n${lookUp(LOOK.profile).text}` })
    expect(sent).toHaveLength(5)
    expect(await page(id)).toMatchObject({ now: null, isWriting: false })
    expect((await page(id)).messages.at(-1)).toMatchObject({ whose: 'ai', text: 'What I have.' })
    await chats.askInChat(id, 'And?')
    await reply(lookUp(LOOK.profile))
    expect(back()).not.toContain('no more look-ups')
  })

  it('@spec ASK-010.S7 cannot look anything up in a chat about nothing', async () => {
    const id = await start('Why?')
    await reply(lookUp(LOOK.profile))
    expect(sent).toHaveLength(1)
    expect((await page(id)).now).toBeNull()
  })

  it('@spec ASK-014.S5 gets no name of anybody, and no number of OP.GG, Lolalytics or metabot.gg', async () => {
    await world.store.savePastRanks(ids.account, [{ year: 2025, end: { tier: 'CHALLENGER', division: 'I', points: 4_321 }, peak: null }], world.now())
    for (const [what, about] of everything()) {
      if (about.kind === 'nothing') continue
      waiting = []
      await start('Why?', about)
      const ofTeam = about.kind === 'team' || about.kind === 'match'
      await reply(ofTeam ? lookUp(...['our', 'their'].map((side) => `{"what":"pool","team":"${side}","role":"TOP"}`)) : lookUp('{"what":"champion","champion":"Darius"}', '{"what":"champion","champion":"Aatrox"}', LOOK.games.replace(',"champion":"Ahri"', ''), LOOK.profile, LOOK.strengths))
      const given = back()
      expect(given, what).toMatch(/\d+ g, |\d+ games/)
      expect(given, what).not.toMatch(NAMES)
      expect(given, what).not.toMatch(STRANGE)
      expect(given, what).not.toMatch(/Challenger|4321/i)
      if (ofTeam) continue
      await reply(lookUp(JSON.stringify({ what: 'game', played: /\n(\d{4}-\d\d-\d\d \d\d:\d\d), /.exec(given)![1]! })))
      expect(back(), what).toContain('(lane opponent)')
      expect(back(), what).not.toMatch(NAMES)
      expect(back(), what).not.toMatch(STRANGE)
    }
  })

  it.each([true, false])('@spec ASK-014.S6 takes the question back with all its look-ups (the request stops: %s)', async (does) => {
    stops = does
    const id = await start('First?', aGame())
    await reply()
    await chats.askInChat(id, 'Second?')
    await reply(lookUp(LOOK.profile))
    expect((await page(id)).messages).toHaveLength(5)
    expect(await chats.takeBack(id)).toEqual({ question: 'Second?', isGone: false })
    waiting[0]!.answer(lookUp(LOOK.profile))
    await passed()
    expect(await page(id)).toMatchObject({ now: null, isWriting: false })
    expect((await page(id)).messages.map(({ text }) => text)).toEqual(['First?', 'An answer.'])
    const other = await start('Only one?', aGame())
    waiting = waiting.slice(-1)
    await reply(lookUp(LOOK.profile))
    expect(await chats.takeBack(other)).toEqual({ question: 'Only one?', isGone: true })
    expect(await chats.getChat(other)).toBeNull()
  })

  it('@spec ASK-014.S6 goes on after its look-ups with "Try again", also in a new run of the app', async () => {
    const id = await start('Why?', aGame())
    for (let round = 1; round <= 3; round++) await reply(lookUp(LOOK.profile))
    await reply(new AiError('limit'))
    expect(await page(id)).toMatchObject({ isWriting: false, now: { kind: 'failed', problem: 'limit' } })
    await reopen()
    expect((await page(id)).now).toEqual({ kind: 'open' })
    expect(await chats.askInChat(id, 'And?')).toBe(false)
    await chats.tryChatAgain(id)
    expect(sent.at(-1)).toEqual(sent.at(-2))
    await reply(lookUp(LOOK.profile))
    // The rounds before the fault count.
    expect(back()).toContain('There are no more look-ups')
  })
})

describe('the chats are kept', () => {
  it('@spec ASK-012.S1 lists them with the newest question first, titled by the first one', async () => {
    const first = await start('About the game?', aGame())
    await reply()
    world.pass(DAY)
    const second = await start('About nothing?')
    await reply()
    expect((await chats.getChats()).chats.map(({ title }) => title)).toEqual(['About nothing?', 'About the game?'])
    world.pass(DAY)
    await chats.askInChat(first, 'More?')
    await reply()
    const at = world.now()
    await reopen()
    const list = await chats.getChats()
    expect(list.model).toBe('my-model')
    expect(list.chats).toMatchObject([
      { id: first, title: 'About the game?', at, subject: { kind: 'game', champion: 'Ahri', enemy: 'Zed' } },
      { id: second, title: 'About nothing?', at: at - DAY, subject: { kind: 'nothing' } },
    ])
  })

  it('@spec ASK-012.S1 says of which game it is, when that was and how it ended, also for a chat of an older version', async () => {
    const game = (await world.overview()).recent[0]!
    const about = await start('Why?', aGame())
    await reply()
    const other = await start('And?')
    await reply()
    const expected = { id: about, game: game.id, subject: { kind: 'game', champion: 'Ahri', enemy: 'Zed', win: game.win, startedAt: game.startedAt } }
    expect((await chats.getChats()).chats).toMatchObject([{ id: other, game: null }, expected])
    const db = new Database(join(dirname(world.keyFile), 'planner.sqlite'))
    db.prepare("update ai_chat set subject = json_remove(subject, '$.win', '$.startedAt') where id = ?").run(about)
    db.close()
    expect((await chats.getChats()).chats[1]).toMatchObject(expected)
    expect(await page(about)).toMatchObject(expected)
  })

  it('@spec ASK-012.S1 stores a chat of every kind with its subject', async () => {
    for (const [, about] of everything()) {
      await start('Why?', about)
      await reply()
    }
    const kinds = (await chats.getChats()).chats.map(({ subject }) => subject.kind)
    expect([...new Set(kinds)].sort()).toEqual([...CHAT_KINDS].sort())
    expect(kinds).toHaveLength(9)
  })

  it('@spec ASK-012.S1 still opens a chat of which the JSON cannot be read', async () => {
    const id = await start('Why?', aMatch())
    await reply()
    const db = new Database(join(dirname(world.keyFile), 'planner.sqlite'))
    for (const broken of ['{', '{"kind":"odd"}']) {
      db.prepare('update ai_chat set about = ?, subject = ?').run(broken, broken)
      expect((await chats.getChats()).chats).toMatchObject([{ id, subject: { kind: 'nothing' } }])
      expect(await page(id)).toMatchObject({ subject: { kind: 'nothing' }, messages: [{}, {}] })
    }
    db.close()
    expect(await chats.askInChat(id, 'Still Granitkopf?')).toBe(true)
    expect(sent[1]![2]!.content).not.toContain('Granitkopf')
  })

  it('@spec ASK-012.S1 goes on with a chat after what it was about was deleted', async () => {
    const started: string[] = []
    for (const [, about] of everything()) {
      started.push(await start('Why?', about))
      await reply()
    }
    await world.store.teams.remove(ids.enemy, world.now())
    await world.store.teams.remove(ids.own, world.now())
    sent = []
    for (const id of started) {
      expect(await chats.askInChat(id, 'And Murmel#GRAT?'), (await page(id)).subject.kind).toBe(true)
      await reply()
    }
    expect(sent).toHaveLength(started.length)
    expect(JSON.stringify(sent)).not.toMatch(/Murmel|GRAT/)
  })

  it('@spec ASK-012.S3 deletes at once and brings all of it back, once', async () => {
    const id = await start('First?', aGame())
    await reply({ text: 'One', tokens: { sent: 10, received: 2 } })
    const before = await page(id)
    await chats.removeChat(id)
    expect(await chats.getChat(id)).toBeNull()
    expect((await chats.getChats()).chats).toEqual([])
    await chats.restoreChat(id)
    expect(await page(id)).toEqual(before)
    await chats.restoreChat(id)
    expect((await chats.getChats()).chats).toHaveLength(1)
    expect((await page(id)).messages).toHaveLength(2)
  })

  it('@spec ASK-012.S3 stores no answer for a chat that was deleted while the AI wrote', async () => {
    stops = false
    const id = await start('Why?')
    await chats.removeChat(id)
    expect(chats.isChatWriting()).toBe(false)
    expect(waiting[0]!.signal.aborted).toBe(true)
    waiting[0]!.answer({ text: 'Too late.' })
    await passed()
    expect(await chats.getChat(id)).toBeNull()
    await chats.restoreChat(id)
    expect(await page(id)).toMatchObject({ now: { kind: 'open' }, isWriting: false, messages: [{ text: 'Why?' }] })
    expect((await page(id)).messages).toHaveLength(1)
  })

  it('@spec ASK-009.S3 sums the tokens of the whole chat, and says null when the maker never says them', async () => {
    const silent = await start('Why?')
    await reply()
    expect((await page(silent)).tokens).toBeNull()
    const id = await start('Why?')
    await reply({ tokens: { sent: 100, received: 7 } })
    await chats.askInChat(id, 'And?')
    await reply()
    await chats.askInChat(id, 'More?')
    await reply({ tokens: { sent: 300, received: 20 } })
    expect((await page(id)).tokens).toEqual({ sent: 400, received: 27 })
  })

  it('@spec ASK-012.S5 goes on with another model, and each answer says who wrote it', async () => {
    const id = await start('First?')
    await reply()
    ai = ownAi('other-model')
    await chats.askInChat(id, 'Second?')
    await reply()
    expect((await page(id)).messages.map(({ model }) => model)).toEqual([null, 'my-model', null, 'other-model'])
  })

  it('@spec ASK-012.S4 has nothing of the chats in what goes to the shared database', () => {
    const shared = [...readdirSync('src/data/shared').map((name) => join('src/data/shared', name)), ...readdirSync('src/main').filter((name) => /^(share|sharing|exchange|shortLook|writers)/.test(name)).map((name) => join('src/main', name))]
    expect(shared.length).toBeGreaterThan(5)
    for (const file of shared.filter((name) => name.endsWith('.ts'))) expect(readFileSync(file, 'utf8'), file).not.toMatch(/aiChat|aiMessage|ai_chat|ai_message|store\.chats/)
  })

  it('@spec ASK-012.S4 ASK-009.S2 writes into the log neither question nor answer nor title, only lengths', async () => {
    const id = await start('Secretquestion about Granitkopf?', aMatch())
    await reply({ text: 'Secretanswer.' })
    await chats.askInChat(id, 'Secondsecret?')
    await reply(new AiError('unexpected', 'Secretwords of the maker.'))
    const lines = readFileSync(log, 'utf8')
    expect(lines).toContain(`ask  sent length=${sent[0]![0]!.content.length}`)
    expect(lines).toContain('ask  read length=13')
    expect(lines).toContain(`ask  sent length=${sent[1]!.reduce((sum, { content }) => sum + content.length, 0)}`)
    expect(lines).toContain('ask  unexpected')
    expect(lines).not.toMatch(/secret|Darius|Granitkopf|Alpenfalken|my-model|QUESTION/i)
  })
})

describe('without an own AI', () => {
  it('@spec ASK-013.S1 ASK-013.S2 sends nothing, and still gives the text to copy', async () => {
    ai = null
    expect(await chats.getChats()).toEqual({ model: null, chats: [] })
    const { text } = await textOf(aTeam(ids.enemy))
    expect(await chats.newChatText(text, 'How do we beat the Alpenfalken?')).toBe(`${text}\nHow do we beat the their team?`)
    expect(await chats.newChatText(text, '')).toBe(`${text}\n`)
    expect(await chats.startChat(text, 'Why?')).toBeNull()
    expect((await chats.getChats()).chats).toEqual([])
    expect(sent).toEqual([])
  })

  it('@spec ASK-013.S3 still reads and deletes old chats', async () => {
    const done = await start('Why?')
    await reply()
    const left = await start('And?')
    await reply(new AiError('offline'))
    ai = null
    await reopen()
    expect((await page(done)).messages).toHaveLength(2)
    expect(await chats.askInChat(done, 'More?')).toBe(false)
    await chats.tryChatAgain(left)
    expect(sent).toHaveLength(2)
    expect((await page(done)).messages).toHaveLength(2)
    await chats.removeChat(done)
    expect((await chats.getChats()).chats.map(({ id }) => id)).toEqual([left])
  })
})
