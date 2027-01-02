// What Riot says of a player and of the lane opponent, for the page Strengths.
import type { GameOptions } from '../fakeRiot'

/** One side of a lane. Without a value it is that of `LEVEL`. */
export interface LaneSide {
  /** The lane clearly won. */
  lane?: boolean
  takedowns?: number
  cs10?: number
  /** In the whole game. */
  cs?: number
  solo?: number
  vision?: number
  wards?: number
  cleared?: number
  deaths?: number
  /** From 0 to 1. */
  share?: number
  /** In how many of the four drakes of the own team. Of the other objectives both always have two of five. */
  drakes?: number
  /** Wards of every kind. */
  placed?: number
}
/** What both teams take in each game. */
export const TOOK: GameOptions['took'] = [{ dragon: 4, horde: 3, riftHerald: 1, baron: 1 }, { dragon: 4, horde: 3, riftHerald: 1, baron: 1 }]
const LEVEL: Required<LaneSide> = { lane: false, takedowns: 4, cs10: 70, cs: 200, solo: 2, vision: 24, wards: 2, cleared: 3, deaths: 5, share: 0.5, drakes: 2, placed: 10 }

function asRiotSays(side: LaneSide): Record<string, unknown> {
  const { lane, takedowns, cs10, cs, solo, vision, wards, cleared, deaths, share, drakes, placed } = { ...LEVEL, ...side }
  return {
    ...{ deaths, visionScore: vision, wardsPlaced: placed, totalMinionsKilled: cs, neutralMinionsKilled: 0 },
    challenges: {
      ...{ laningPhaseGoldExpAdvantage: lane ? 1 : 0, takedownsFirstXMinutes: takedowns, laneMinionsFirst10Minutes: cs10, jungleCsBefore10Minutes: 0 },
      ...{ soloKills: solo, controlWardsPlaced: wards, wardTakedowns: cleared, killParticipation: share },
      ...{ dragonTakedowns: drakes, voidMonsterKill: 2, baronTakedowns: 1 },
    },
  }
}

/** The numbers go up and down from game to game, and over five games they are those that were asked for. */
const WAVE = [-2, 1, 0, 2, -1]
/** The first player and the lane opponent, who are at the first and at the sixth place. */
export function lanes(n: number, mine: LaneSide = {}, theirs: LaneSide = {}): Record<string, unknown>[] {
  const wave = (side: LaneSide, by: number): LaneSide => {
    const all = { ...LEVEL, ...side }
    return { ...side, cs10: all.cs10 + 3 * by, cs: all.cs + 8 * by, takedowns: all.takedowns + by, solo: Math.max(0, all.solo + Math.sign(by)), deaths: all.deaths + by, vision: all.vision + 2 * by, share: all.share + by / 20, drakes: Math.min(4, Math.max(0, all.drakes + Math.sign(by))), placed: all.placed + by }
  }
  return Array.from({ length: 6 }, (_, i) => (i === 0 ? asRiotSays(wave(mine, WAVE[n % 5]!)) : i === 5 ? asRiotSays(wave(theirs, WAVE[(n + 2) % 5]!)) : {}))
}

/** So many games in one role, every second one won. */
export const laneGames = (count: number, game: GameOptions = {}, mine: LaneSide = {}, theirs: LaneSide = {}): GameOptions[] =>
  Array.from({ length: count }, (_, n) => ({ role: 'MIDDLE', championId: 103, win: n % 2 === 0, minutes: 30, took: TOOK, more: lanes(n, mine, theirs), ...game }))
