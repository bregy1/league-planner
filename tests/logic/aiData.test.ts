// The texts that stand before the first question to the own AI, from plain data. spec: ASK-010
import { describe, expect, it } from 'vitest'
import { chatText, firstMessage, type ChatData, type GameData, type MatchData, type ProfileData, type TeamData } from '../../src/core/aiData'
import type { PromptData, PromptLane } from '../../src/core/ask'
import { keyOfAbout } from '../../src/core/chat'
import { GAME_NUMBERS, GAME_VALUE_NAMES, type GameDetail, type GameNumber, type GamePlayer, type UsualNumbers } from '../../src/core/game'
import { ROLES } from '../../src/core/match'
import type { Minutes } from '../../src/core/minutes'
import type { StrengthRow } from '../../src/core/strengths'
import type { Group, RecentGame } from '../../src/core/types'

const same = (text: string) => text
const textOf = (about: ChatData | null, { patch = '16.24' as string | null, german = false } = {}) => chatText(about, { patch, german }, same)

const CHAMPIONS = ['Aatrox', 'Lee Sin', 'Ahri', 'Jinx', 'Thresh', 'Darius', 'Wukong', 'Zed', 'Yasuo', 'Lux']
const NONE = Object.fromEntries(GAME_NUMBERS.map((name) => [name, null])) as Record<GameNumber, number | null>
/** Ten players, five a side in their lanes. I am the Mid of the first side. */
const players: GamePlayer[] = CHAMPIONS.map((name, i) => ({
  number: i + 1,
  side: i < 5 ? 100 : 200,
  role: ROLES[i % 5]!,
  name: `Somebody ${i + 1}`,
  champion: { id: i + 1, name },
  numbers: { ...NONE, kills: i, deaths: 2, assists: 3, gold: 10_000 + i, cs: 200 + i, damage: 20_000 + i, taken: 15_000 + i, vision: 20 + i },
}))
const game = (more: Partial<GameDetail> = {}): GameDetail => ({ seconds: 1_620, startedAt: new Date(2026, 11, 27, 18).getTime(), queue: 'solo', outcome: 'finished', me: 3, won: 100, players, usual: null, ...more })
const usual = (value: number | null) => Object.fromEntries(GAME_VALUE_NAMES.map((name) => [name, { total: { games: 7, value }, minute: { games: 7, value } }])) as UsualNumbers
const ofGame = (more: Partial<GameDetail> = {}, rest: Partial<GameData> = {}): GameData => ({ kind: 'game', whose: 'me', game: game(more), minutes: null, more: null, ...rest })
/** My team leads early and then falls behind. */
const times = Array.from({ length: 28 }, (_, minute) => minute * 60_000)
const course: Minutes = {
  state: 'stored',
  course: {
    times,
    players: players.map(({ number, side }) => ({ number, gold: times.map((_, i) => 500 + (side === 100 ? (i <= 10 ? 10 * i : -20 * (i - 10)) : 0)), xp: times.map(() => 0), cs: times.map(() => 0), level: times.map(() => 1) })),
  },
  happened: { state: 'known', kills: [], taken: [] },
}

describe('the text about a game', () => {
  it('@spec ASK-010.S1 has queue, length, result and the ten players with role, champion and numbers', () => {
    const text = textOf(ofGame())
    expect(text).toContain('Solo queue, played 2026-12-27 18:00, 27 minutes, won.')
    expect(text).toContain('I am our Mid, Ahri, 2/2/3, against Wukong'.replace('Wukong', 'Zed'))
    expect(text).toContain('? is not known')
    expect(text).toContain('Mid (me): Ahri, 2/2/3, 10002, 202, 20002, 15002, 22')
    expect(text).toContain('Mid (lane opponent): Zed, 7/2/3, 10007, 207, 20007, 15007, 27')
    const [ours, theirs] = text.split('THEIR TEAM')
    for (const name of CHAMPIONS.slice(0, 5)) expect(ours).toContain(`: ${name},`)
    for (const name of CHAMPIONS.slice(5)) expect(theirs).toContain(`: ${name},`)
    expect(text).not.toContain('Somebody')
  })

  it('@spec ASK-010.S1 says won, lost, remake and aborted', () => {
    expect(textOf(ofGame({ won: 200 }))).toContain('27 minutes, lost.')
    expect(textOf(ofGame({ outcome: 'remake' }))).toContain('27 minutes, a remake, so it does not count.')
    const aborted = textOf(ofGame({ outcome: 'aborted', won: null }))
    expect(aborted).toContain('27 minutes, aborted, so it does not count.')
    expect(aborted).not.toMatch(/\b(won|lost)\./)
  })

  it('@spec ASK-010.S1 puts "?" for a number that is not known, never 0', () => {
    const unknown = players.map((player) => ({ ...player, numbers: NONE }))
    const text = textOf(ofGame({ players: unknown }))
    expect(text).toContain('Mid (me): Ahri, ?/?/?, ?, ?, ?, ?, ?')
    expect(text).not.toMatch(/\b0\b|NaN|null|undefined/)
  })

  it('@spec ASK-010.S1 has no lanes without roles', () => {
    const text = textOf(ofGame({ queue: 'aram', players: players.map((player) => ({ ...player, role: null })) }, { minutes: course }))
    expect(text).toContain('ARAM, played')
    expect(text).toContain('I play Ahri, 2/2/3.')
    expect(text).toContain('no role (me): Ahri,')
    expect(text).not.toContain('against')
    expect(text).not.toContain('(lane opponent)')
    expect(text).toContain('GOLD LEAD OF OUR TEAM BY MINUTE')
    expect(text).not.toContain('LANE OPPONENT BY MINUTE')
  })

  it('@spec ASK-010.S1 has the gold lead of my team and my lane every five minutes, when the minutes are stored', () => {
    const text = textOf(ofGame({}, { minutes: course }))
    expect(text).toContain('GOLD LEAD OF OUR TEAM BY MINUTE\n5: +250, 10: +500, 15: -500, 20: -1000, 25: -1500, end (27): -1700\n')
    expect(text).toContain('MY GOLD LEAD OVER MY LANE OPPONENT BY MINUTE\n5: +50, 10: +100, 15: -100, 20: -200, 25: -300, end (27): -340\n')
    expect(text).toContain('Largest lead of our team: 500 at minute 10.')
    expect(text).toContain('Largest lead of their team: 1700 at the end (27).')
    expect(text).not.toContain('is not known.\n\nWHAT')
    expect(text).not.toContain('How the gold moved')
  })

  it.each([null, { state: 'open' }, { state: 'gone' }, { state: 'noKey' }, { state: 'failed' }] as (Minutes | null)[])('@spec ASK-010.S1 says that the minutes are not known (%j)', (minutes) => {
    const text = textOf(ofGame({}, { minutes }))
    expect(text).toContain('How the gold moved over the minutes is not known.')
    expect(text).not.toContain('BY MINUTE')
  })

  it('@spec ASK-010.S1 says what is usual for me with the champion, or that it is not known', () => {
    const text = textOf(ofGame({ usual: usual(5) }))
    expect(text).toContain('WHAT IS USUAL FOR ME (average of my other games with Ahri in this role)')
    expect(text).toContain('deaths: 2.0 in this game, usually 5.0 (7 games)')
    expect(text).toContain('gold per minute: 370 in this game, usually 5 (7 games)')
    for (const none of [null, usual(null)]) {
      const without = textOf(ofGame({ usual: none }))
      expect(without).toContain('What is usual for me with this champion is not known.')
      expect(without).not.toContain('usually')
    }
  })

  it('@spec ASK-010.S1 says "the player" and not "I" about a game of somebody else', () => {
    for (const about of [ofGame({ usual: usual(5) }, { whose: 'player', minutes: course }), ofGame({}, { whose: 'player' })]) {
      const text = textOf(about)
      expect(text).toContain('It is not the one who asks.')
      expect(text).toContain('The player is the Mid of their team, Ahri')
      expect(text).toContain('Mid (the player): Ahri')
      expect(text).not.toMatch(/\bI am\b|\(me\)|\bFOR ME\b|\bMY\b|usual for me|\bmy\b/)
    }
  })

  it('@spec ASK-010.S8 says that nothing is known when I am not among the players', () => {
    expect(textOf(ofGame({ me: 99 }))).toContain('Nothing is known about the players of this game.')
  })
})

const group = (key: string, name: string | null, games: number, gold: number | null = 250): Group => ({ key, champion: name ? { id: games, name } : null, games, winRate: 58.4, kda: 3, score: { kills: 5, deaths: 3, assists: 7.25 }, gold })
const measure = (more: Partial<StrengthRow> & Pick<StrengthRow, 'measure' | 'verdict'>): StrengthRow => ({ games: 30, mine: 1, theirs: 2, against: 'opponents', gap: 0, distance: 0, range: null, worth: null, change: null, ...more })
const recent = (win: boolean, more: Partial<RecentGame> = {}): RecentGame => ({
  ...{ id: 'x', win, champion: { id: 1, name: 'Ahri' }, opponent: { id: 2, name: 'Zed' }, role: 'MIDDLE' as const },
  ...{ kills: 4, deaths: 1, assists: 9, kda: 13, cs: 8.25, vision: 1, gold: -420, lp: null, queue: 'solo' as const, place: null, accountId: 'a', startedAt: 0 },
  ...more,
})
const profile = (more: Partial<ProfileData> = {}): ProfileData => ({
  ...{ kind: 'profile', whose: 'me', period: 'days30', queue: 'solo', rank: { tier: 'DIAMOND', division: 'II', points: 47 }, games: 12, wins: 7 },
  roles: [group('MIDDLE', null, 12)],
  champions: [group('1', 'Ahri', 9), group('2', 'Zed', 3, null)],
  strengths: {
    role: 'MIDDLE',
    games: 30,
    measures: [
      measure({ measure: 'soloKills', verdict: 'strength', mine: 1.4, theirs: 0.9, against: 'usual' }),
      measure({ measure: 'deaths', verdict: 'weakness', mine: 6, theirs: 4.5 }),
      measure({ measure: 'killShare', verdict: 'even', mine: 52, theirs: 50 }),
      measure({ measure: 'vision', verdict: 'few', mine: 9.99, theirs: 9.98 }),
    ],
  },
  recent: [recent(true), recent(false, { opponent: null, cs: null, gold: null })],
  ...more,
})

describe('the review of a game', () => {
  it('@spec ASK-015.S1 ASK-015.S2 ASK-015.S4 asks for its points in their order, in simple words, and only when it is asked for', () => {
    const text = textOf(ofGame())
    const points = ['1. Result:', '2. Lanes:', '3. Turning point:', '4. The pick:', '5. Best pick:', '6. Roaming and tempo:', '7. Work on:']
    const places = points.map((point) => text.indexOf(point))
    expect(places).toEqual(places.toSorted((a, b) => a - b))
    expect(places[0]).toBeGreaterThan(text.indexOf('HOW TO ANSWER'))
    expect(text).toContain('When it asks for something else, answer only that')
    expect(text).toContain('do not guess')
    expect(text).toContain('very simple words')
    expect(text).toContain('"The player" is me, who asks.')
    expect(textOf(ofGame({}, { whose: 'player' }))).toContain('4. The pick:')
    expect(textOf(ofGame({}, { whose: 'player' }))).not.toContain('is me, who asks')
    for (const about of [null, profile(), team('us'), match()]) expect(textOf(about)).not.toContain('review of the game')
  })

  it('@spec ASK-010.S1 has what no table has as JSON, with the words of both teams', () => {
    const more = { teams: [100, 200].map((side) => ({ side, bans: ['Lux'], objectives: { dragon: { count: side / 100, first: side === 200 } } })), kills: [{ at: 185_000, x: 7_400, y: 7_400, killer: 3, victim: 8, helpers: [] }], taken: [] }
    const jsonOf = (text: string) => JSON.parse(/MORE ABOUT THE GAME[^\n]*\n(\{[^]*?\})\n\n/.exec(text)![1]!) as Record<string, unknown>
    const mine = jsonOf(textOf(ofGame({}, { minutes: course, more })))
    expect(Object.keys(mine)).toEqual(['lanes', 'own lane by minute', 'objectives', 'bans', 'kills'])
    expect(mine.kills).toEqual(['3:05 our Ahri > their Zed, mid'])
    expect(mine.objectives).toEqual({ our: { drakes: 1, 'first of': [] }, their: { drakes: 2, 'first of': ['drakes'] } })
    expect(jsonOf(textOf(ofGame({}, { whose: 'player', more }))).kills).toEqual(['3:05 allied Ahri > enemy Zed, mid'])
    expect(textOf(ofGame())).not.toContain('MORE ABOUT')
  })
})

describe('the text about a profile', () => {
  it('@spec ASK-010.S2 has period, queue, games, rank, roles, champions, what goes better and worse, and the last games', () => {
    const text = textOf(profile())
    expect(text).toContain('Last 30 days, solo queue: 12 games, 58% won.')
    expect(text).toContain('Rank in solo queue: Diamond II, 47 LP.')
    expect(text).toContain('Roles: Mid 12 games, 58%.')
    expect(text).toContain('Ahri: 9 games, 58%, 5.0/3.0/7.3, +250')
    expect(text).toContain('Zed: 3 games, 58%, 5.0/3.0/7.3, ?')
    expect(text).toContain('AGAINST THE LANE OPPONENTS AS MID (30 games, averages for one game: mine to theirs')
    expect(text).toContain('Better: solo kills 1.4 to 0.9 usual in this role.')
    expect(text).toContain('Worse: deaths 6.0 to 4.5.')
    expect(text).toContain('About even: kill participation 52% to 50%.')
    expect(text).not.toContain('9.9')
    expect(text).toContain('LAST 2 GAMES')
    expect(text).toMatch(/\d{4}-\d\d-\d\d \d\d:\d\d, won, Ahri Mid, into Zed, 4\/1\/9, 8\.3, -420/)
    expect(text).toContain('lost, Ahri Mid, no lane opponent, 4/1/9, ?, ?')
  })

  it.each([
    ['days30', 'Last 30 days'],
    ['days60', 'Last 60 days'],
    ['season', 'This season'],
    ['all', 'All stored games'],
    [[2025, 2026], 'Season 2025, 2026'],
  ] as const)('@spec ASK-010.S2 ASK-011.S3 names the period %j', (period, words) => {
    expect(textOf(profile({ period: period as ProfileData['period'] }))).toContain(`${words}, solo queue: 12 games`)
  })

  it.each([
    ['solo', 'solo queue'],
    ['flex', 'flex queue'],
    ['fives', 'ranked 5s'],
    ['tournament', 'tournament game'],
    [null, 'all counted queues together'],
  ] as const)('@spec ASK-010.S2 ASK-011.S3 names the queue %s', (queue, words) => {
    expect(textOf(profile({ queue }))).toContain(`Last 30 days, ${words}: 12 games`)
  })

  it('@spec ASK-010.S2 leaves out the division from Master on, and the rank when there is none', () => {
    expect(textOf(profile({ rank: { tier: 'MASTER', division: 'I', points: 120 } }))).toContain('Rank in solo queue: Master, 120 LP.')
    expect(textOf(profile({ rank: null }))).not.toContain('Rank in')
  })

  it('@spec ASK-010.S2 says when nothing is known about the lane, and names twelve champions at most', () => {
    expect(textOf(profile({ strengths: null }))).toContain('Nothing is known about the lane opponents.')
    const few = profile()
    expect(textOf(profile({ strengths: { ...few.strengths!, measures: [measure({ measure: 'cs10', verdict: 'few' })] } }))).toContain('Too few games to say anything.')
    const many = textOf(profile({ champions: Array.from({ length: 14 }, (_, i) => group(`${i}`, `Champ${i}`, 20 - i)) }))
    expect(many).toContain('CHAMPIONS (most played, 12 of 14:')
    expect(many).toContain('Champ11:')
    expect(many).not.toContain('Champ12:')
  })

  it('@spec ASK-010.S2 says "the player" about another player', () => {
    const text = textOf(profile({ whose: 'player' }))
    expect(text).toContain('It is not the one who asks.')
    expect(text).toContain("the player's to theirs")
    expect(text).not.toMatch(/\bmine\b|\bI\b(?!,)/)
  })
})

const lane = (name: string, labels: string[] = []): PromptLane => ({ games: 30, champions: [{ name, games: 20, wins: 11, recent: 4, labels }] })
const five = (name: string) => [lane(name, ['Frontline', 'own words']), null, null, null, null]
const team = (side: 'us' | 'them', more: Partial<TeamData['data']> = {}): TeamData => ({ kind: 'team', side, data: { match: null, teams: { us: [], them: [], [side]: five('Darius') }, unwanted: null, ...more } })
const EMPTY: PromptData = { patch: '16.24', match: null, teams: { us: five('Aatrox'), them: five('Darius') }, into: [], unwanted: null }
const match = (more: Partial<PromptData> = {}): MatchData => ({ kind: 'match', data: { ...EMPTY, ...more } })

describe('the text about a team or a match', () => {
  it.each([
    ['us', 'OUR TEAM.'],
    ['them', 'THEIR TEAM (an enemy of our team).'],
  ] as const)('@spec ASK-010.S3 has per role the champions with games, win rate, recent games and labels (%s)', (side, head) => {
    const text = textOf(team(side))
    expect(text).toContain(head)
    expect(text).toContain('Per champion: games, win rate, games in the last 14 days | labels. Most played only.')
    expect(text).toContain('Top (30 games stored)\n  Darius: 20 g, 55%, 4 recent | Frontline, own words')
    for (const role of ['Jungle', 'Mid', 'Bot', 'Support']) expect(text).toContain(`${role}: nothing known`)
  })

  it('@spec ASK-010.S3 ASK-010.S5 puts the labels through the cleaner', () => {
    const text = chatText(match(), { patch: null, german: false }, (label) => label.replace('own words', 'CLEARED'))
    expect(text).toContain('Frontline, CLEARED')
    expect(text).not.toContain('own words')
  })

  it('@spec ASK-010.S3 says what our player does not want', () => {
    const text = textOf(team('us', { unwanted: { role: 'TOP', champions: ['Darius'] } }))
    expect(text).toContain('4 recent | Frontline, own words | NOT WANTED')
    expect(text).toContain('- Never suggest these for our Top, neither to pick nor to practise: Darius.')
  })

  it('@spec ASK-010.S4 has both teams and our results, with games played and without', () => {
    const into = [{ role: 'TOP' as const, ours: 'Aatrox', theirs: 'Darius', games: 6, wins: 2 }]
    const coming = textOf(match({ into, match: { daysLeft: 3, past: false, fearless: true, games: [] } }))
    expect(coming).toContain('MATCH\nPatch 16.24. Tournament draft, fearless')
    expect(coming).toContain('Match in 3 days.')
    expect(coming).toContain('No game played yet. No champion is gone.')
    expect(coming).toContain('OUR TEAM\nTop (30 games stored)\n  Aatrox:')
    expect(coming).toContain('THEIR TEAM\nTop (30 games stored)\n  Darius:')
    expect(coming).toContain('our Top Aatrox into Darius: 6 g, 33%')
    expect(coming).not.toContain('The patch now is')
    const played = textOf(match({ match: { daysLeft: 0, past: false, fearless: true, games: [{ number: 1, result: 'won', picks: { us: ['Ahri'], them: ['Zed'] }, bans: { us: ['Lux'], them: [] } }] } }))
    expect(played).toContain('Match today.')
    expect(played).toContain('Game 1: we won. Our picks: Ahri. Their picks: Zed.')
    expect(played).toContain('Gone: Ahri, Zed. Never suggest these.')
    const past = textOf(match({ match: { daysLeft: -9, past: true, fearless: true, games: [{ number: 1, result: 'lost', picks: { us: ['Ahri'], them: ['Zed'] }, bans: { us: [], them: [] } }] } }))
    expect(past).toContain('Earlier match against them:\nGame 1: we lost.')
    expect(past).not.toMatch(/gone|Match (in|today)/i)
  })
})

const ALL: [string, ChatData | null][] = [
  ['nothing', null],
  ['game', ofGame()],
  ['profile', profile()],
  ['team', team('them')],
  ['match', match()],
]

describe('every text', () => {
  it('@spec ASK-010.S7 about nothing is only the rules for the answer', () => {
    expect(textOf(null)).toBe(
      [
        'You help a League of Legends player (Diamond+).',
        'The patch now is 16.24.',
        '',
        'HOW TO ANSWER',
        'Short, high-elo terms, no basics. The most important thing first.',
        '',
        'RULES',
        '- Do not make up numbers, and say when you are not sure or when the patch matters.',
        '- Write short paragraphs, lists with "- " and **bold** words. No headings, tables, links or code.',
        '- Answer in English.',
        '',
        'QUESTION',
      ].join('\n'),
    )
  })

  it.each(ALL)('@spec ASK-009.S2 ASK-010.S5 about %s forbids made-up numbers, names the patch, and ends before the question', (_kind, about) => {
    const text = textOf(about)
    expect(text).toContain('Do not make up numbers')
    expect(text.match(/16\.24/g)).toHaveLength(1)
    expect(text.endsWith('\nQUESTION')).toBe(true)
    expect(firstMessage(text, 'Why?')).toBe(`${text}\nWhy?`)
    if (about) expect(text).toContain('Players only as roles')
    expect(text).not.toMatch(/undefined|NaN|null|\[object|—/)
  })

  it.each(ALL)('@spec ASK-010.S7 about %s asks for German with the terms of the game in English', (_kind, about) => {
    expect(textOf(about, { german: true })).toContain('- Answer in German. Game terms, champion names and roles ("our Mid") stay English.')
    expect(textOf(about, { german: true })).not.toContain('Answer in English.')
    expect(textOf(about)).toContain('- Answer in English.')
    expect(textOf(about)).not.toContain('German')
  })

  it.each(ALL)('@spec ASK-014.S1 ASK-015.S3 about %s names its look-ups only when somebody answers them, and asks for next questions', (kind, about) => {
    const [with_, without] = [true, false].map((lookUps) => chatText(about, { patch: '16.24', german: false, lookUps }, same)) as [string, string]
    expect(without).not.toMatch(/look-?up/i)
    if (!about) return expect(with_).toBe(without)
    expect(with_).toContain('LOOK-UPS\n')
    expect(with_.includes('"what":"pool"')).toBe(kind === 'match' || kind.includes('team') || about.kind === 'team')
    expect(with_.includes('"what":"champion"')).toBe('whose' in about)
    for (const text of [with_, without]) expect(text).toContain('NEXT: <question>')
  })

  it('@spec ASK-011.S4 has the same words for the same thing', () => {
    const filters = { period: 'all' as const, queue: null, role: null }
    expect(keyOfAbout({ kind: 'profile', filters, of: null })).toBe(keyOfAbout({ kind: 'profile', filters: { ...filters, period: 'days30' }, of: null }))
    const keys = [
      keyOfAbout({ kind: 'nothing' }),
      keyOfAbout({ kind: 'profile', filters, of: null }),
      keyOfAbout({ kind: 'profile', filters, of: { player: 'p', off: [] } }),
      keyOfAbout({ kind: 'game', id: 'p', of: null }),
      keyOfAbout({ kind: 'team', team: 'p', lineup: [] }),
      keyOfAbout({ kind: 'match', team: 'p', fixture: null, lineup: [] }),
      keyOfAbout({ kind: 'match', team: 'p', fixture: 'f', lineup: [] }),
    ]
    expect(new Set(keys).size).toBe(keys.length)
  })
})
