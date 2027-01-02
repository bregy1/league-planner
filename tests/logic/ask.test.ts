// The prompt for any AI and the answer that is pasted back. spec: ASK
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ALL_ASKED, ASK_LIMITS, buildPrompt, championNamed, hideNames, roleOf, withRoles, wordsOf, type Asked, type PromptData } from '../../src/core/ask'
import type { Role } from '../../src/core/match'
import { openStore, type Store } from '../../src/data/store'
import type { AskedAi } from '../../src/main/aiStore'
import { createAsk } from '../../src/main/ask'
import { createAskData } from '../../src/main/askData'
import { readAnalysis } from '../../src/main/askAnswer'
import { closeLog, openLog } from '../../src/main/log'
import { AiError, type AiAnswer } from '../../src/sources/ownAi'
import { readMatch } from '../../src/sources/riot'
import { createFakeRiot, type FakePlayer } from '../fakeRiot'

const NONE: Asked = { bans: false, firstPicks: false, winConditions: false, practise: false }
const EMPTY: PromptData = { patch: '16.24', match: null, teams: { us: [null, null, null, null, null], them: [null, null, null, null, null] }, into: [], unwanted: null }
const prompt = (data: Partial<PromptData> = {}, asked = ALL_ASKED, question = '', german = false) => buildPrompt({ ...EMPTY, ...data }, { asked, question, german }, [])

describe('the text of the prompt', () => {
  it('@spec ASK-001.S5 asks for options with reasons, forbids made-up numbers, and names the patch and the form', () => {
    const text = prompt()
    expect(text).toContain('Patch 16.24. Tournament draft.')
    expect(text).toContain('Each list has 2 or 3 options, each with its reason, best first. Options, never one order')
    expect(text).toContain('Do not make up numbers. A number that is not in this text must not appear.')
    for (const key of ['"format":1', '"summary"', '"bans"', '"firstPicks"', '"winConditions"', '"practise"']) expect(text).toContain(key)
    expect(text).not.toContain('"own"')
  })

  it('@spec ASK-001.S7 says where nothing is known', () => {
    const text = prompt()
    for (const role of ['Top', 'Jungle', 'Mid', 'Bot', 'Support']) expect(text.split(`${role}: nothing known`)).toHaveLength(3)
  })

  it('@spec ASK-002.S2 ASK-002.S3 has only what is ticked, and the own question with its answer', () => {
    const text = prompt({}, { ...NONE, firstPicks: true }, 'How do we play into Fiora?')
    expect(text).toContain('"firstPicks"')
    expect(text).not.toContain('"bans"')
    expect(text).toContain('- Our own question: How do we play into Fiora?')
    expect(text).toContain('"own":"<answer to our question>"')
  })

  it('@spec ASK-002.S4 asks for German with the terms of the game in English', () => {
    expect(prompt()).toContain('- Answer in English.')
    expect(prompt({}, ALL_ASKED, '', true)).toContain('Write the texts in German. Game terms, champion names, roles ("our Mid") and JSON keys stay English.')
  })

  it('@spec ASK-001.S8 puts the role in place of a known name, as a whole word and whatever its case', () => {
    const names = [{ name: 'Kai', instead: 'their Top' }, { name: 'Kai Zen', instead: 'our Mid' }, { name: 'Owls', instead: 'their team' }, { name: 'Zed#EUW', instead: 'their Bot' }]
    expect(hideNames('kai, KAI  ZEN and the owls vs zed#euw; Kaiser stays', names)).toBe('their Top, our Mid and the their team vs their Bot; Kaiser stays')
  })

  it('@spec ASK-001.S8 also with an "s" or an apostrophe behind it, and one word of a name only as it is spelled', () => {
    const names = [{ name: 'Kai', instead: 'their Top' }, { name: 'Hans', instead: 'our Mid', exact: true }]
    expect(hideNames("Kais pool, Kai's pool, Kai’s pool, Kai' pool and Hans' pool, not hans", names)).toBe(
      "their Tops pool, their Top's pool, their Top’s pool, their Top' pool and our Mid' pool, not hans",
    )
    expect(wordsOf('Max "the Wall" von Berg jr')).toEqual(['Max', 'Wall', 'Berg'])
    expect(wordsOf('Granitkopf')).toEqual([])
  })

  it('@spec ASK-001.S8 never rewrites a champion or a label of the app', () => {
    const names = [{ name: 'Kai', instead: 'their Top' }, { name: 'Dive', instead: 'their Jungle' }, { name: 'Lee', instead: 'our Mid' }]
    const keep = ["Kai'Sa", 'Lee Sin', 'Dive']
    expect(hideNames("Kai'Sa, kai'sa's ult, Lee Sin and Dive against Kai and Lee", names, keep)).toBe("Kai'Sa, kai'sa's ult, Lee Sin and Dive against their Top and our Mid")
  })
})

const good = {
  format: 1,
  summary: 'Their Top carries.',
  bans: [{ champion: 'Darius', against: 'their Top', why: 'Comfort.' }],
  firstPicks: [{ champion: 'Ahri', for: 'our Mid', why: 'Safe blind.' }],
  winConditions: [{ title: 'Drakes', how: 'our Bot holds prio.', champions: ['Jinx'] }],
  practise: [{ champion: 'Gnar', for: 'our Top', why: 'Answer.' }],
}
const read = (text: string, asked = ALL_ASKED, question = '') => readAnalysis(text, asked, question)

describe('the answer that is pasted', () => {
  it('@spec ASK-003.S1 reads only the asked part, also in a code block with text around it', () => {
    const found = read(`Sure! {"note":"x"}\n\`\`\`json\n${JSON.stringify({ ...good, extra: 'dropped' })}\n\`\`\`\nGood luck {`)
    expect(found).toMatchObject({ answer: { summary: 'Their Top carries.', bans: [{ champion: 'Darius', side: 'them', role: 'TOP', why: 'Comfort.' }] } })
    expect(JSON.stringify(found)).not.toContain('dropped')
  })

  it('@spec ASK-003.S2 says what is missing and gives nothing to store', () => {
    const problems = (value: unknown, question = '') => read(typeof value === 'string' ? value : JSON.stringify(value), ALL_ASKED, question)
    expect(problems(JSON.stringify(good).slice(0, 80))).toEqual({ problems: [{ kind: 'cutOff' }] })
    expect(problems('{"format":1,}')).toEqual({ problems: [{ kind: 'badJson' }] })
    expect(problems('no analysis here')).toEqual({ problems: [{ kind: 'none' }] })
    expect(problems({ ...good, format: 2 })).toEqual({ problems: [{ kind: 'format' }] })
    expect(problems({ ...good, summary: ' ' })).toEqual({ problems: [{ kind: 'summary' }] })
    expect(problems({ ...good, bans: [], practise: undefined })).toEqual({ problems: [{ kind: 'missing', list: 'bans' }, { kind: 'missing', list: 'practise' }] })
    expect(problems({ ...good, bans: [{ champion: 'Darius', against: 'our Top', why: 'x' }] })).toEqual({ problems: [{ kind: 'entry', list: 'bans', entry: 1 }] })
    expect(problems(good, 'And Fiora?')).toEqual({ problems: [{ kind: 'own' }] })
    // Only what was asked for has to be there.
    expect(read(JSON.stringify({ format: '1', summary: 'x', bans: good.bans }), { ...NONE, bans: true })).toMatchObject({ answer: { bans: [{}] } })
  })

  it('@spec ASK-003.S7 knows its own prompt, and reads the answer of a whole chat', () => {
    const written = prompt({}, ALL_ASKED, 'What about {this?')
    expect(read(written, ALL_ASKED, 'x')).toEqual({ problems: [{ kind: 'prompt' }] })
    expect(read(prompt())).toEqual({ problems: [{ kind: 'prompt' }] })
    expect(read(`${prompt()}\n\nSure:\n\`\`\`json\n${JSON.stringify(good)}\n\`\`\``)).toMatchObject({ answer: { summary: good.summary } })
    // Of two answers the later one, and the earlier one when the later one is not whole.
    const second = JSON.stringify({ ...good, summary: 'Second.' })
    expect(read(`${JSON.stringify(good)}\n${second}`)).toMatchObject({ answer: { summary: 'Second.' } })
    expect(read(`${JSON.stringify(good)}\n{"format":1,"summary":"only this"}`)).toMatchObject({ answer: { summary: good.summary } })
    // The prompt with an answer that was cut off is not "the prompt".
    expect(read(`${prompt()}\n${second.slice(0, 40)}`)).toEqual({ problems: [{ kind: 'cutOff' }] })
  })

  it('@spec ASK-003.S1 is not put off by a single brace in the words around the answer', () => {
    const text = `I use { for "blocks". Here:\n${JSON.stringify(good)}\nA closing } and another { too.`
    expect(read(text)).toMatchObject({ answer: { summary: good.summary } })
    expect(read('just a { brace')).toEqual({ problems: [{ kind: 'none' }] })
    expect(read('{'.repeat(50_000))).toEqual({ problems: [{ kind: 'none' }] })
  })

  it('@spec ASK-003.S3 finds a champion also without punctuation and case, and says when the game has none', () => {
    const champions = [{ id: 145, name: "Kai'Sa" }, { id: 36, name: 'Dr. Mundo' }]
    expect(championNamed(champions, 'kaisa')?.id).toBe(145)
    expect(championNamed(champions, 'DR MUNDO')?.id).toBe(36)
    expect(championNamed(champions, 'Jarvan')).toBeNull()
  })

  it('@spec ASK-003.S4 refuses a text that is too long', () => {
    const text = `${JSON.stringify(good)}${' '.repeat(ASK_LIMITS.pasted)}`
    expect(read(text)).toEqual({ problems: [{ kind: 'tooLong', length: text.length }] })
  })

  it('@spec ASK-003.S5 keeps a link or a program as the plain text it is, cut to its length, without hidden characters', () => {
    const why = '<img src=x onerror=alert(1)> https://example.com\u202e\u0007'
    const found = read(JSON.stringify({ ...good, summary: 'a'.repeat(5_000), bans: [{ ...good.bans[0], why }] }))
    expect(found).toMatchObject({ answer: { bans: [{ why: '<img src=x onerror=alert(1)> https://example.com' }] } })
    expect('answer' in found && found.answer.summary).toHaveLength(ASK_LIMITS.summary)
  })

  it('@spec ASK-004.S4 finds the roles in a text', () => {
    expect(roleOf('Our MID')).toEqual({ side: 'us', role: 'MIDDLE' })
    expect(withRoles('Ban it: their top beats our Support, not our topic.')).toEqual(['Ban it: ', { side: 'them', role: 'TOP', text: 'their top' }, ' beats ', { side: 'us', role: 'UTILITY', text: 'our Support' }, ', not our topic.'])
  })
})

const [AATROX, DARIUS, LEE, AHRI, JINX, ZED, YASUO] = [266, 122, 64, 103, 222, 238, 157]
const DAY = 24 * 60 * 60 * 1000
const NOW = Date.UTC(2026, 11, 31, 12)

let file: string
let log: string
let store: Store
let riot: ReturnType<typeof createFakeRiot>
let ask: ReturnType<typeof createAsk>
/** The own AI, once one is connected. */
let ownAi: AskedAi | null
let at = NOW
let enemy: string
let own: string
const accounts = new Map<string, { fake: FakePlayer; id: string }>()

async function play(who: string, championId: number, role: Role, games: number, wins: number, against = 412, daysAgo = 1) {
  const { fake, id } = accounts.get(who)!
  for (let n = 0; n < games; n++) {
    const text = riot.matchText(riot.play([fake], { championId, role, win: n < wins, against: { [role]: against }, startedAt: NOW - daysAgo * DAY - n * 60_000 }), 'KEY')
    await store.saveMatch(readMatch(text), text, [{ accountId: id, number: 1 }], NOW)
  }
}

async function team(kind: 'own' | 'enemy', name: string, players: [string, Role][]): Promise<string> {
  const teamId = await store.teams.save(
    { id: null, kind, name, region: 'euw1', players: players.map(([player, role]) => ({ id: null, name: `${player} Person`, me: false, role, substitute: false, riotIds: [`${player}#EUW`] })) },
    NOW,
  )
  const stored = (await store.teams.list()).find(({ id }) => id === teamId)!
  for (const [player] of players) {
    accounts.set(player, { fake: riot.player(player), id: stored.players.find(({ name }) => name === `${player} Person`)!.accounts[0]!.id })
  }
  return teamId
}

beforeEach(async () => {
  const folder = mkdtempSync(join(tmpdir(), 'ltp-ask-'))
  file = join(folder, 'planner.sqlite')
  log = join(folder, 'planner.log')
  openLog(log)
  const opened = openStore(file, 'drizzle')
  if (!opened.ok) throw new Error(opened.problem)
  store = opened.store
  riot = createFakeRiot()
  at = NOW
  await store.saveChampions('16.24.1', [[AATROX, 'Aatrox'], [DARIUS, 'Darius'], [LEE, 'Lee Sin'], [AHRI, 'Ahri'], [JINX, 'Jinx'], [ZED, 'Zed'], [YASUO, 'Yasuo']].map(([id, name]) => ({ id: id as number, key: name as string, name: name as string })), NOW)
  own = await team('own', '', [['Steinbock', 'TOP'], ['Gemse', 'MIDDLE']])
  enemy = await team('enemy', 'Alpenfalken', [['Granitkopf', 'TOP'], ['Lawine', 'JUNGLE']])
  await play('Steinbock', AATROX, 'TOP', 8, 3, DARIUS)
  await play('Gemse', AHRI, 'MIDDLE', 4, 2, ZED)
  await play('Granitkopf', DARIUS, 'TOP', 12, 9)
  await play('Granitkopf', YASUO, 'TOP', 3, 1, 412, 30)
  await play('Lawine', LEE, 'JUNGLE', 6, 3)
  const labels = {
    getLabels: async () => ({
      champions: [{ id: DARIUS, name: 'Darius', source: ['control-some', 'damage-physical', 'melee', 'front'], added: ['own1'], removed: [] }],
      own: [{ id: 'own1', name: 'Lawine likes it', meaning: '' }],
      given: [],
    }),
  }
  ownAi = null
  const clock = { now: () => at, wait: async () => {} }
  ask = createAsk({ store, data: createAskData({ store, labels, clock }), clock, ai: { connected: () => ownAi }, changed: () => {}, patience: 300 })
})
afterEach(() => {
  closeLog()
  store.close()
})

const text = async (german = false) => (await ask.getPrompt(enemy, [], german))!

it('@spec ASK-001.S1 has for each role the most played champions with games, win rate, recent games and labels', async () => {
  const written = await text()
  expect(written).toContain('Patch 16.24. Tournament draft.')
  expect(written).toContain('US\nTop (8 games stored)\n  Aatrox: 8 g, 38%, 8 recent')
  expect(written).toContain('Top (15 games stored)\n  Darius: 12 g, 75%, 12 recent | Some CC, AD, Frontline, their Jungle likes it\n  Yasuo: 3 g, 33%, 0 recent')
  expect(written).toContain('Jungle: nothing known')
  expect(written).not.toContain('Melee')
})

it('@spec ASK-001.S2 names our results into a champion they play, from 5 games on', async () => {
  const written = await text()
  expect(written).toContain('OUR RESULTS INTO THEIR CHAMPIONS (5 games or more)\nour Top Aatrox into Darius: 8 g, 38%')
  // Zed: only 4 games, and nobody of theirs plays it.
  expect(written).not.toContain('into Zed')
})

it('@spec POOL-012.S6 says which champions our player does not want, and that they are not to be suggested', async () => {
  const before = await text()
  expect(before).not.toMatch(/does not want|NOT WANTED/)
  // Nobody of the team is the player of the app yet, so the marks of the pool are nobody's.
  for (const id of [YASUO, AHRI]) await store.setPoolStatus(id, 'bad', NOW)
  expect(await text()).toBe(before)
  // The player of the app takes the bot lane, with an own account.
  accounts.set('Murmel', { fake: riot.player('Murmel'), id: await store.addAccount({ name: 'Murmel', tag: 'EUW', region: 'euw1', puuid: 'p-murmel' }, NOW) })
  await play('Murmel', YASUO, 'BOTTOM', 10, 7)
  await play('Murmel', JINX, 'BOTTOM', 5, 2)
  const team = (await store.teams.list()).find(({ id }) => id === own)!
  const players = team.players.map(({ id, name, role, substitute, accounts }) => ({ id, name, me: false, role, substitute, riotIds: accounts.map(({ name, tag }) => `${name}#${tag}`) }))
  await store.teams.save({ id: own, kind: 'own', name: '', region: 'euw1', players: [...players, { id: null, name: 'Murmel', me: true, role: 'BOTTOM', substitute: false, riotIds: [] }] }, NOW)
  const after = await text()
  // It stays in the data, where it says what was played. Ahri is not even played, and could be suggested all the same.
  expect(after).toContain('Bot (15 games stored)\n  Yasuo: 10 g, 70%, 10 recent | NOT WANTED\n  Jinx: 5 g, 40%, 5 recent\n')
  expect(after).toContain('- Never suggest these for our Bot, neither to pick nor to practise: Ahri, Yasuo. The player does not want them.')
  // The same champions of the others are theirs.
  expect(after).toMatch(/Ahri: 4 g, 50%, 4 recent\n/)
  expect(after).toMatch(/Yasuo: 3 g, 33%, 0 recent\n/)
  expect(after).not.toMatch(/murmel/i)
  // Parked is no sign of being bad at it.
  for (const id of [YASUO, AHRI]) await store.setPoolStatus(id, 'parked', NOW)
  expect(await text()).not.toMatch(/NOT WANTED|does not want/)
})

it('@spec ASK-001.S3 has the picks, bans and results of the games played, and what is gone', async () => {
  const fixtureId = await store.fixtures.add({ teamId: enemy, date: '2027-01-03', league: 'alpine', withDraft: true, fearless: true }, 'us', NOW)
  expect(await text()).toContain('fearless: a champion picked in an earlier game is gone for both teams. Match in 3 days.\nNo game played yet. No champion is gone.')
  await store.fixtures.saveGame(fixtureId, { number: 1, first: 'us', result: 'lost', roles: {}, log: [{ kind: 'ban', side: 'us', champion: ZED }, { kind: 'ban', side: 'them', champion: YASUO }, { kind: 'pick', side: 'us', champion: AHRI }, { kind: 'pick', side: 'them', champion: DARIUS }] }, NOW)
  const written = await text()
  expect(written).toContain('Game 1: we lost. Our picks: Ahri. Their picks: Darius.\nOur bans: Zed. Their bans: Yasuo.\nBans counted for their game only: those champions are open again unless they are gone.\nGone: Ahri, Darius. Never suggest these.')
  expect(written).toContain('  Darius: 12 g, 75%, 12 recent | Some CC, AD, Frontline, their Jungle likes it | GONE')
})

it('@spec ASK-001.S3 ASK-001.S5 says of a match that is over what was played, and that nothing is gone, unless it is live', async () => {
  const fixtureId = await store.fixtures.add({ teamId: enemy, date: '2026-12-20', league: 'alpine', withDraft: true, fearless: true }, 'us', NOW)
  expect(await text()).toContain('Patch 16.24. Tournament draft.\n\nDATA')
  await store.fixtures.saveGame(fixtureId, { number: 1, first: 'us', result: 'won', roles: {}, log: [{ kind: 'ban', side: 'us', champion: ZED }, { kind: 'pick', side: 'them', champion: DARIUS }] }, NOW)
  const written = await text()
  expect(written).toContain('Patch 16.24. Tournament draft.\nEarlier match against them:\nGame 1: we won. Our picks: none. Their picks: Darius.\nOur bans: Zed. Their bans: none.\n\nDATA')
  expect(written).not.toMatch(/gone|fearless|open again/i)
  await store.fixtures.setLive(fixtureId, NOW)
  const live = await text()
  expect(live).toContain('fearless')
  expect(live).toContain('Gone: Darius. Never suggest these.')
  expect(live).not.toContain('Earlier match')
})

it('@spec ASK-001.S8 knows removed accounts and the words of an entered name', async () => {
  const id = await store.addAccount({ name: 'Murmel', tag: 'EUW', region: 'euw1', puuid: 'p-murmel' }, NOW)
  await store.changeAccount(id, { removedAt: NOW }, NOW)
  await ask.setAsk(ALL_ASKED, "Does Murmel's old pool help Gemse against Lawines ganks? Every person has one, Person too.")
  expect(await text()).toContain("Does our team's old pool help our Mid against their Jungles ganks? Every person has one, our Top too.")
})

it('@spec ASK-004.S2 ASK-004.S7 knows the games of substitutes, and who has none', async () => {
  const stored = (await store.teams.list()).find((each) => each.id === enemy)!
  await store.teams.save(
    { id: enemy, kind: 'enemy', name: stored.name, region: 'euw1', players: [
      ...stored.players.map(({ id, name, role, accounts }) => ({ id, name, me: false, role, substitute: false, riotIds: accounts.map((each) => `${each.name}#${each.tag}`) })),
      { id: null, name: 'Ersatz', me: false, role: 'TOP' as const, substitute: true, riotIds: ['Ersatz#EUW'] },
      { id: null, name: 'Leer', me: false, role: 'BOTTOM' as const, substitute: false, riotIds: ['Leer#EUW'] },
    ] },
    NOW,
  )
  const added = (await store.teams.list()).find((each) => each.id === enemy)!.players.find(({ name }) => name === 'Ersatz')!
  accounts.set('Ersatz', { fake: riot.player('Ersatz'), id: added.accounts[0]!.id })
  await play('Ersatz', ZED, 'TOP', 3, 3)
  const { them } = (await ask.getAsk(enemy, []))!.players
  expect(them.find(({ name }) => name === 'Ersatz')).toMatchObject({ role: 'TOP', playing: false, record: { [ZED]: { games: 3, wins: 3 } } })
  expect(them.find(({ name }) => name === 'Leer')).toMatchObject({ role: 'BOTTOM', playing: true, games: 0, record: {} })
})

it('@spec ASK-005.S1 brings the oldest one back without costing another, until the next answer', async () => {
  for (let i = 1; i <= 5; i++) {
    at = NOW + i * DAY
    await ask.readAnswer(enemy, [], JSON.stringify({ ...good, summary: `Number ${i}` }))
  }
  const summaries = async () => (await ask.getAsk(enemy, []))!.analyses.map(({ answer }) => answer.summary.slice(-1))
  const oldest = (await ask.getAsk(enemy, []))!.analyses.at(-1)!.id
  await ask.removeAnalysis(oldest)
  at = NOW + 6 * DAY
  await ask.readAnswer(enemy, [], JSON.stringify({ ...good, summary: 'Number 6' }))
  await ask.restoreAnalysis(oldest)
  expect(await summaries()).toEqual(['6', '5', '4', '3', '2', '1'])
  at = NOW + 7 * DAY
  await ask.readAnswer(enemy, [], JSON.stringify({ ...good, summary: 'Number 7' }))
  expect(await summaries()).toEqual(['7', '6', '5', '4', '3'])
})

it('@spec ASK-001.S4 CNTR-019 has nothing of metabot.gg, whatever is stored of it', async () => {
  await ask.setAsk(ALL_ASKED, '')
  const before = await text()
  for (const [championId, opponentId] of [[DARIUS, AATROX], [AATROX, DARIUS]] as const) {
    await store.laneLeads.save(
      { championId, role: 'TOP', askedAt: NOW, loadedAt: NOW, patch: '16.24', elo: 'Emerald+', page: 'https://metabot.gg/en/league/champion/Darius/counters', missing: false },
      [{ championId, opponentId, games: 45_678, gold: 1_234, cs: 23.4, xp: -987 }],
      NOW,
    )
  }
  await store.recordSuccess('metabot', NOW)
  expect(await text()).toBe(before)
  expect(before).not.toMatch(/metabot|emerald/i)
  // Nothing that writes or reads the prompt knows where these numbers are.
  for (const file of ['src/core/ask.ts', 'src/main/ask.ts', 'src/main/askAnswer.ts', 'src/data/ask.ts']) {
    expect(readFileSync(file, 'utf8'), file).not.toMatch(/laneLeads|laneCounters|lanePair|metabot/)
  }
})

it('@spec ASK-001.S4 ASK-001.S8 has no name of anybody and no number of OP.GG or Lolalytics', async () => {
  // Numbers that would be seen at once.
  for (const source of ['opgg', 'lolalytics'] as const) {
    await store.savePublic(
      { source, championId: DARIUS, role: 'TOP', askedAt: NOW, loadedAt: NOW, patch: '16.24', games: 987_654, missing: false, newerSince: null },
      { values: [{ source, championId: AATROX, role: 'TOP', opponentId: DARIUS, opponentRole: 'TOP', games: 876_543, edge: 7.77 }], stats: [{ role: 'TOP', championId: DARIUS, games: 765_432, wins: 543_210 }] },
      NOW,
    )
  }
  await ask.setAsk(ALL_ASKED, 'Can Steinbock Person handle granitkopf#euw of the ALPENFALKEN, or Lawine?')
  const written = await text()
  expect(written).toContain('Our own question: Can our Top handle their Top of the their team, or their Jungle?')
  for (const name of ['Steinbock', 'Gemse', 'Granitkopf', 'Lawine', 'Alpenfalken', 'Person', 'EUW']) expect(written).not.toMatch(new RegExp(name, 'i'))
  for (const number of ['987654', '987', '876', '765', '543', '7.77', '71%', '71.0']) expect(written).not.toContain(number)
})

it('@spec ASK-002.S1 ASK-002.S3 starts with all four ticked, keeps the choice, and writes nothing without one', async () => {
  expect(await ask.getAsk(enemy, [])).toMatchObject({ asked: ALL_ASKED, question: '', analyses: [] })
  await ask.setAsk({ ...NONE, bans: true }, 'Why?')
  store.close()
  const again = openStore(file, 'drizzle')
  if (!again.ok) throw new Error(again.problem)
  store = again.store
  const clock = { now: () => at, wait: async () => {} }
  const labels = { getLabels: async () => ({ champions: [], own: [], given: [] }) }
  ask = createAsk({ store, data: createAskData({ store, labels, clock }), clock, ai: { connected: () => null }, changed: () => {} })
  expect(await ask.getAsk(enemy, [])).toMatchObject({ asked: { ...NONE, bans: true }, question: 'Why?' })
  await ask.setAsk(NONE, '  ')
  expect(await ask.getPrompt(enemy, [], false)).toBeNull()
})

it('@spec ASK-003.S2 ASK-003.S6 ASK-004.S1 ASK-004.S5 stores what can be read, five at most, with the games behind it', async () => {
  expect(await ask.readAnswer(enemy, [], '{"format":1}')).toMatchObject({ ok: false })
  expect((await ask.getAsk(enemy, []))!.analyses).toEqual([])
  for (let i = 1; i <= 6; i++) {
    at = NOW + i * DAY
    expect(await ask.readAnswer(enemy, [], JSON.stringify({ ...good, summary: `Number ${i}` }))).toMatchObject({ ok: true })
  }
  const page = (await ask.getAsk(enemy, []))!
  expect(page.analyses.map(({ answer }) => answer.summary)).toEqual([6, 5, 4, 3, 2].map((i) => `Number ${i}`))
  expect(page.analyses[0]).toMatchObject({ createdAt: at, games: { us: 12, them: 21 }, fresh: 0 })
  expect(page.players.them.find(({ role }) => role === 'TOP')).toMatchObject({ name: 'Granitkopf Person', playing: true, games: 15, record: { [DARIUS]: { games: 12, wins: 9 } } })
  await play('Lawine', LEE, 'JUNGLE', 2, 2)
  expect((await ask.getAsk(enemy, []))!.analyses[0]!.fresh).toBe(2)
})

it('@spec ASK-005.S1 ASK-005.S2 deletes and brings back, and goes with its team', async () => {
  await ask.readAnswer(enemy, [], JSON.stringify(good))
  const { id } = (await ask.getAsk(enemy, []))!.analyses[0]!
  await ask.removeAnalysis(id)
  expect((await ask.getAsk(enemy, []))!.analyses).toEqual([])
  await ask.restoreAnalysis(id)
  expect((await ask.getAsk(enemy, []))!.analyses).toMatchObject([{ id }])
  await ask.removeAnalysis(id)
  await ask.readAnswer(enemy, [], JSON.stringify(good))
  await store.teams.remove(enemy, NOW)
  await ask.restoreAnalysis(id)
  expect(await store.ask.analyses(own, enemy)).toEqual([])
  expect(await ask.getAsk(enemy, [])).toBeNull()
})

it('@spec ASK-005.S3 writes into the log only that a prompt was copied or an answer read, and how long it was', async () => {
  const written = await text()
  ask.promptCopied(written.length)
  const answer = JSON.stringify(good)
  await ask.readAnswer(enemy, [], answer)
  const lines = readFileSync(log, 'utf8')
  expect(lines).toContain(`ask  copied length=${written.length}`)
  expect(lines).toContain(`ask  read length=${answer.length}`)
  for (const secret of ['Darius', 'Their Top carries', 'Alpenfalken', 'Granitkopf']) expect(lines).not.toContain(secret)
})

describe('the own AI', () => {
  /** What was sent, and the way to let it answer. */
  let sent: string[]
  let reply: (answer: AiAnswer | Error) => void
  beforeEach(() => {
    sent = []
    ownAi = {
      model: 'my-model',
      chat: () => Promise.reject(new Error('This part has no chats.')),
      ask: (prompt, signal) => {
        sent.push(prompt)
        return new Promise((done, fail) => {
          signal.addEventListener('abort', () => fail(signal.reason as Error))
          reply = (answer) => (answer instanceof Error ? fail(answer) : done(answer))
        })
      },
    }
  })
  const page = async () => (await ask.getAsk(enemy, []))!
  /** Asks with what is shown, and waits for what becomes of the answer. */
  async function asked(answer: AiAnswer | Error) {
    await ask.askOwnAi(await text())
    reply(answer)
    await expect.poll(async () => (await page()).asking?.kind).not.toBe('writing')
    return page()
  }
  const whole = (value: unknown): AiAnswer => ({ text: typeof value === 'string' ? value : JSON.stringify(value), isCut: false, tokens: null })

  it('@spec ASK-008.S1 ASK-008.S2 ASK-008.S3 sends the shown text once, and stores the answer with the name of the model', async () => {
    expect(await page()).toMatchObject({ model: 'my-model', asking: null })
    // Only a text that the app wrote and showed is ever sent.
    await ask.askOwnAi('Some other text.')
    expect(sent).toEqual([])
    const shown = await text()
    await ask.askOwnAi(shown)
    await ask.askOwnAi(shown)
    expect(sent).toEqual([shown])
    expect((await page()).asking).toEqual({ kind: 'writing', model: 'my-model', since: NOW })
    // spec: ASK-008.S7
    expect(ask.isWriting()).toBe(true)
    // What is ticked meanwhile is for the next prompt.
    await ask.setAsk({ ...NONE, bans: true }, 'And Fiora?')
    reply(whole(`Sure.\n${JSON.stringify(good)}`))
    await expect.poll(async () => (await page()).asking).toBeNull()
    expect(ask.isWriting()).toBe(false)
    expect((await page()).analyses).toMatchObject([{ model: 'my-model', asked: ALL_ASKED, question: '', games: { us: 12, them: 21 }, answer: { summary: good.summary } }])
    // A pasted one has no name of a model.
    await ask.setAsk(ALL_ASKED, '')
    await ask.readAnswer(enemy, [], JSON.stringify(good))
    expect((await page()).analyses[0]).toMatchObject({ model: null })
  })

  it('@spec ASK-008.S4 keeps an answer in another form with what is missing, until one is read', async () => {
    const other = JSON.stringify({ ...good, bans: [] })
    expect(await asked(whole(other))).toMatchObject({ analyses: [], asking: { kind: 'notRead', text: other, problems: [{ kind: 'missing', list: 'bans' }] } })
    await ask.readAnswer(enemy, [], other)
    expect((await page()).asking).toMatchObject({ kind: 'notRead' })
    await ask.readAnswer(enemy, [], JSON.stringify(good))
    expect((await page()).asking).toBeNull()
  })

  it('@spec ASK-008.S4 ASK-008.S5 keeps what there is of an answer that was cut off, and reads it when all is there', async () => {
    expect((await asked({ text: JSON.stringify(good).slice(0, 90), isCut: true, tokens: null })).asking).toMatchObject({ kind: 'notRead', problems: [{ kind: 'cutOff' }] })
    expect(await asked({ text: `${JSON.stringify(good)} And one more thi`, isCut: true, tokens: null })).toMatchObject({ asking: null, analyses: [{}] })
  })

  it('@spec ASK-008.S5 says what went wrong, and that nothing came in time', async () => {
    expect((await asked(new AiError('credit'))).asking).toEqual({ kind: 'failed', model: 'my-model', problem: 'credit' })
    expect(ask.isWriting()).toBe(false)
    expect((await asked(new AiError('unexpected', 'Too odd.'))).asking).toEqual({ kind: 'failed', model: 'my-model', problem: 'unexpected', said: 'Too odd.' })
    await ask.askOwnAi(await text())
    expect((await page()).asking).toMatchObject({ kind: 'writing' })
    await expect.poll(async () => (await page()).asking).toEqual({ kind: 'failed', model: 'my-model', problem: 'timeout' })
    expect((await page()).analyses).toEqual([])
    // Cancelling takes the message away.
    await ask.cancelOwnAi(enemy)
    expect((await page()).asking).toBeNull()
  })

  it('@spec ASK-008.S2 stores nothing after "Cancel", and waits no more when the data is closed', async () => {
    await ask.askOwnAi(await text())
    await ask.cancelOwnAi(enemy)
    reply(whole(good))
    expect((await page()).asking).toBeNull()
    await ask.askOwnAi(await text())
    await ask.stop()
    reply(whole(good))
    expect(await page()).toMatchObject({ analyses: [], asking: null })
    expect(sent).toHaveLength(2)
  })

  it('stores nothing for a team that was deleted meanwhile', async () => {
    await ask.askOwnAi(await text())
    await store.teams.remove(enemy, NOW)
    reply(whole(good))
    await ask.stop()
    expect(await store.ask.analyses(own, enemy)).toEqual([])
  })

  it('@spec ASK-005.S3 ASK-007.S6 writes into the log only how long the texts were and what went wrong', async () => {
    const shown = await text()
    await asked(whole(good))
    await asked(new AiError('unexpected', 'Too odd.'))
    const lines = readFileSync(log, 'utf8')
    expect(lines).toContain(`ask  sent length=${shown.length}`)
    expect(lines).toContain('ask  unexpected')
    for (const secret of ['my-model', 'Too odd', 'Darius', 'Their Top carries', 'Alpenfalken']) expect(lines).not.toContain(secret)
  })
})
