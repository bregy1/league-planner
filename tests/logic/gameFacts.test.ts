// What no table of a game has, for an AI. spec: ASK-010.S1
import { describe, expect, it } from 'vitest'
import { GAME_NUMBERS, type GameDetail, type GameNumber, type GamePlayer } from '../../src/core/game'
import { gameFacts, placeName, type MoreOfGame } from '../../src/core/gameFacts'
import { ROLES } from '../../src/core/match'
import type { Minutes } from '../../src/core/minutes'

const WORDS = ['our', 'their'] as const
const CHAMPIONS = ['Aatrox', 'Lee Sin', 'Ahri', 'Jinx', 'Thresh', 'Darius', 'Wukong', 'Zed', 'Yasuo', 'Lux']
const NONE = Object.fromEntries(GAME_NUMBERS.map((name) => [name, null])) as Record<GameNumber, number | null>
const players: GamePlayer[] = CHAMPIONS.map((name, i) => ({ number: i + 1, side: i < 5 ? 100 : 200, role: ROLES[i % 5]!, name: `Somebody ${i + 1}`, champion: { id: i + 1, name }, numbers: NONE }))
const game: GameDetail = { seconds: 1_620, startedAt: 0, queue: 'solo', outcome: 'finished', me: 3, won: 100, players, usual: null }
const me = players[2]!
/** Ahri leads by 40 a minute, and at minute 20 the others win one fight for 2,500. */
const times = Array.from({ length: 28 }, (_, minute) => minute * 60_000)
const minutes: Minutes = {
  state: 'stored',
  course: {
    times,
    players: players.map(({ number }) => ({ number, gold: times.map((_, i) => 500 + 300 * i + (number === 3 ? 40 * i : 0) - (number <= 5 && i >= 20 ? 500 : 0)), xp: times.map(() => 0), cs: times.map(() => 0), level: times.map(() => 1) })),
  },
  happened: { state: 'known', kills: [], taken: [] },
}
const more: MoreOfGame = {
  teams: [
    { side: 100, bans: ['Yasuo'], objectives: { dragon: { count: 3, first: true }, baron: { count: 0, first: false } } },
    { side: 200, bans: ['Lux'], objectives: { dragon: { count: 1, first: false }, baron: { count: 1, first: true } } },
  ],
  kills: [
    { at: 185_000, x: 7_400, y: 7_400, killer: 3, victim: 8, helpers: [2] },
    { at: 1_170_000, x: 5_000, y: 10_400, killer: 7, victim: 2, helpers: [] },
    { at: 1_185_000, x: 800, y: 800, killer: null, victim: 1, helpers: [] },
  ],
  taken: [{ at: 300_000, what: 'dragon', side: 100, kind: 'FIRE' }, { at: 1_190_000, what: 'baron', side: 200 }],
}
const facts = (given: { minutes?: Minutes | null; more?: MoreOfGame | null; me?: GamePlayer }) => Object.fromEntries(gameFacts(game, given.me ?? me, given.minutes ?? null, given.more ?? null, WORDS))

const MOMENTS = 'moments that changed the chance to win most, worked out from team gold'

describe('the facts of a game', () => {
  it('@spec ASK-010.S1 names the place of a kill from the view of my team', () => {
    const at = (x: number, y: number, side = 100) => placeName({ x, y }, side, WORDS)
    expect(at(5_000, 10_400)).toBe('Baron pit')
    expect(at(9_850, 4_400)).toBe('drake pit')
    expect(at(7_400, 7_400)).toBe('mid')
    expect(at(1_200, 11_000)).toBe('top')
    expect(at(11_500, 1_400)).toBe('bot')
    expect(at(800, 800)).toBe('our base')
    expect(at(14_000, 14_000)).toBe('their base')
    expect(at(800, 800, 200)).toBe('their base')
    expect(at(3_800, 7_600)).toBe('our jungle top side')
    expect(at(3_800, 7_600, 200)).toBe('their jungle top side')
    expect(at(11_000, 7_400)).toBe('their jungle bot side')
  })

  it('@spec ASK-010.S1 has the moments of the page, with what fell in them', () => {
    const [moment, ...others] = facts({ minutes, more })[MOMENTS] as Record<string, unknown>[]
    expect(others).toEqual([])
    expect(moment).toEqual({ 'from minute': 19, 'to minute': 20, 'team gold': -2_460, 'lead after it': -1_700, 'chance to win before': '58%', after: '33%', kills: { our: 0, their: 1 }, took: ['their Baron'] })
    expect((facts({ minutes, more: { ...more, kills: more.kills!.slice(0, 2) } })[MOMENTS] as object[])[0]).toMatchObject({ kills: { our: 0, their: 1 }, where: 'Baron pit' })
    // Of a game whose kills nobody knows.
    expect((facts({ minutes })[MOMENTS] as object[])[0]).not.toHaveProperty('kills')
    expect(facts({ minutes, me: { ...me, role: null } })).toHaveProperty(['lanes'])
    const aram = { ...game, players: players.map((player) => ({ ...player, role: null })) }
    expect(Object.fromEntries(gameFacts(aram, aram.players[2]!, minutes, more, WORDS))).not.toHaveProperty([MOMENTS])
  })

  it('@spec ASK-010.S1 has lanes and own lane of a game with its minutes', () => {
    const found = facts({ minutes })
    expect(found.lanes).toMatchObject({ 'at minute': 15, mid: { gold: 600, we: 'ahead' }, top: { gold: 0, we: 'even' }, 'bot and support': { we: 'even' } })
    expect(found['own lane by minute']).toContainEqual(expect.objectContaining({ minute: 10, gold: 400, cs: 0, xp: 0 }))
    expect(found).not.toHaveProperty('kills')
  })

  it('@spec ASK-010.S1 has objectives, bans and kills with time, place and who was in it', () => {
    const found = facts({ more })
    expect(found.objectives).toEqual({ our: { barons: 0, drakes: 3, 'first of': ['drakes'] }, their: { barons: 1, drakes: 1, 'first of': ['barons'] } })
    expect(found.bans).toEqual({ our: ['Yasuo'], their: ['Lux'] })
    expect(found.kills).toEqual(['3:05 our Ahri + our Lee Sin > their Zed, mid', '19:30 their Wukong > our Lee Sin, Baron pit', '19:45 no champion > our Aatrox, our base'])
    expect(found['objectives by time']).toEqual(['5:00 our infernal drake', '19:50 their Baron'])
    // For Zed everything is the other way round.
    const theirs = facts({ more, me: players[7] })
    expect(theirs.bans).toEqual({ our: ['Lux'], their: ['Yasuo'] })
    expect((theirs.kills as string[])[2]).toBe('19:45 no champion > their Aatrox, their base')
  })

  it('@spec ASK-010.S1 has nothing of what is not stored, and no name of a player', () => {
    expect(facts({})).toEqual({})
    expect(facts({ more: { teams: [], kills: null, taken: [] } })).toEqual({})
    expect(facts({ more: { teams: more.teams.map(({ side }) => ({ side, bans: [], objectives: {} })), kills: [], taken: [] } })).toEqual({})
    expect(JSON.stringify(facts({ minutes, more }))).not.toMatch(/Somebody|null/)
  })
})
