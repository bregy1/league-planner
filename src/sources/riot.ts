import { z } from 'zod'
import { DRAKES, LANES_OF_TOWERS, ROLES, type Course, type Kill, type Match, type Objective, type RankQueue, type Taken } from '../core/match'
import type { Standing, Standings } from '../core/live'
import type { Ban } from '../core/results'
import { regionOf, REGIONS, type Cluster, type RegionId } from '../core/regions'
import type { FetchedRanks } from '../core/types'
import { getText, parseJson, SourceError, type Fetch } from './http'
import { createLimiter, type Clock, type Limiter, type Priority } from './limiter'

type Host = string

export const riotAddress = (host: Host) => `https://${host}.api.riotgames.com`
/** spec: NFR-PRIV-001 — every address the app may ask at Riot. */
export const RIOT_ORIGINS = [...new Set(REGIONS.flatMap((region) => [region.id, region.cluster]))].map(riotAddress)

/** Riot IDs can be looked up at any of three addresses. */
const accountHost = (region: RegionId): Host => {
  const { cluster } = regionOf(region)
  return cluster === 'sea' ? 'asia' : cluster
}

/** The number of matches Riot lists in one request. */
export const LIST_SIZE = 100
/** Used when Riot asks to wait without saying how long. */
const DEFAULT_WAIT = 10

const platform = z.object({ id: z.string() })
const riotAccount = z.object({ puuid: z.string().min(1), gameName: z.string().min(1), tagLine: z.string().min(1) })
/** Riot's names of the queues with a rank. Entries of other queues are passed over, whatever is in them. */
const QUEUE_TYPES: Partial<Record<string, RankQueue>> = { RANKED_SOLO_5x5: 'solo', RANKED_FLEX_SR: 'flex', RANKED_PREMADE_5x5: 'fives' }
const entries = z.array(z.looseObject({ queueType: z.string() }))
const count = z.number().int().nonnegative().optional().catch(undefined)
const entry = z.object({ tier: z.string(), rank: z.string(), leaguePoints: z.number(), wins: count, losses: count })
const list = z.array(z.string())
const summoner = z.object({ summonerLevel: z.number().int().positive() })
const text = z.string().nullish().catch(null)
const spell = z.number().int().catch(0)
/** Whatever is missing of a player is not known, because the others are worth showing without it. */
const runningGame = z.object({
  gameId: z.union([z.number(), z.string()]),
  gameMode: z.string().catch(''),
  mapId: z.number().int().catch(0),
  // Left out for a custom game.
  gameQueueConfigId: z.number().int().nullish().catch(null),
  // 0 while it loads.
  gameStartTime: z.number().nullish().catch(null),
  participants: z
    .array(z.object({ puuid: text, riotId: text, teamId: z.number().int(), championId: z.number().int(), spell1Id: spell, spell2Id: spell, bot: z.boolean().nullish().catch(null) }))
    .min(1),
})
const masteries = z.array(z.object({ championId: z.number().int(), championPoints: z.number().int().nonnegative() }))
const amount = z.number().int().nonnegative()
const matchAnswer = z.object({
  metadata: z.object({ matchId: z.string().min(1) }),
  info: z.object({
    queueId: z.number().int(),
    // Riot sends an empty one for a game without.
    tournamentCode: z.string().optional().catch(undefined),
    gameStartTimestamp: z.number().int().positive(),
    gameEndTimestamp: z.number().optional(),
    gameDuration: z.number().nonnegative(),
    gameVersion: z.string(),
    endOfGameResult: z.string().optional(),
    participants: z
      .array(
        z.object({
          participantId: z.number().int(),
          puuid: z.string(),
          riotIdGameName: z.string().optional(),
          riotIdTagline: z.string().optional(),
          teamId: z.number().int(),
          teamPosition: z.string(),
          championId: z.number().int(),
          championName: z.string(),
          win: z.boolean(),
          kills: amount,
          deaths: amount,
          assists: amount,
          totalMinionsKilled: amount,
          neutralMinionsKilled: amount,
          visionScore: z.number().nonnegative(),
          // A match is worth having without it.
          summonerLevel: z.number().int().optional().catch(undefined),
          profileIcon: z.number().int().nonnegative().optional().catch(undefined),
          placement: z.number().int().nonnegative().optional().catch(undefined),
          gameEndedInEarlySurrender: z.boolean().optional(),
        }),
      )
      .min(1),
  }),
})

/** Whatever is missing or strange in it counts as no bans, because a match is worth having without them. */
const bansAnswer = z.object({
  info: z.object({
    teams: z.array(z.object({ teamId: z.number().int(), bans: z.array(z.object({ championId: z.number().int(), pickTurn: z.number().int() })) })),
  }),
})

const courseAnswer = z.object({
  metadata: z.object({ matchId: z.string().min(1) }),
  info: z.object({
    frames: z.array(
      z.object({
        timestamp: amount,
        participantFrames: z.record(
          z.string(),
          z.object({ participantId: z.number().int(), totalGold: z.number(), minionsKilled: amount, jungleMinionsKilled: amount, xp: amount, level: amount }),
        ),
        // Read apart from the rest: a kill in an unknown form must not cost the gold.
        events: z.unknown().optional(),
      }),
    ),
  }),
})

const events = z.array(z.looseObject({ type: z.string() }))
/** Riot's own numbers of the two sides, and its players 1 to 5 and 6 to 10. */
const [BLUE, RED] = [100, 200]
const MONSTERS: Record<string, Objective> = { BARON_NASHOR: 'baron', DRAGON: 'dragon', RIFTHERALD: 'riftHerald', HORDE: 'horde' }
const BUILDINGS: Record<string, Objective> = { TOWER_BUILDING: 'tower', INHIBITOR_BUILDING: 'inhibitor' }
const named = z.string().optional().catch(undefined)
const numbered = z.number().int().optional().catch(undefined)
const takenEvent = z.object({ timestamp: amount, killerId: numbered, killerTeamId: numbered, teamId: numbered, monsterType: named, monsterSubType: named, buildingType: named, laneType: named })
const killEvent = z.object({
  timestamp: amount,
  position: z.object({ x: z.number(), y: z.number() }),
  killerId: z.number().int(),
  victimId: z.number().int().positive(),
  assistingParticipantIds: z.array(z.number().int().positive()).optional(),
})

function valid<T>(schema: z.ZodType<T>, value: unknown): T {
  const answer = schema.safeParse(value)
  if (!answer.success) throw new SourceError('unexpected')
  return answer.data
}

const check = <T>(schema: z.ZodType<T>, text: string): T => valid(schema, parseJson(text))

/** Takes the values the statistics need out of Riot's answer. Everything else stays in the stored answer. */
export function readMatch(text: string): Match {
  const { metadata, info } = check(matchAnswer, text)
  const remake = info.participants.some((player) => player.gameEndedInEarlySurrender)
  const complete = !info.endOfGameResult || info.endOfGameResult === 'GameComplete'
  return {
    id: metadata.matchId,
    queueId: info.queueId,
    tournament: Boolean(info.tournamentCode),
    startedAt: info.gameStartTimestamp,
    // Riot: without an end time, the length is given in milliseconds.
    seconds: Math.round(info.gameEndTimestamp === undefined ? info.gameDuration / 1_000 : info.gameDuration),
    patch: info.gameVersion.split('.').slice(0, 2).join('.'),
    outcome: remake ? 'remake' : complete ? 'finished' : 'aborted',
    players: info.participants.map((player) => ({
      number: player.participantId,
      puuid: player.puuid,
      riotId: player.riotIdGameName ? `${player.riotIdGameName}#${player.riotIdTagline ?? ''}` : null,
      side: player.teamId,
      role: ROLES.find((role) => role === player.teamPosition) ?? null,
      championId: player.championId,
      championName: player.championName,
      win: player.win,
      kills: player.kills,
      deaths: player.deaths,
      assists: player.assists,
      cs: player.totalMinionsKilled + player.neutralMinionsKilled,
      vision: Math.round(player.visionScore),
      level: player.summonerLevel || null,
      // 0 is an icon like the others.
      icon: player.profileIcon ?? null,
      // 0 in every game without places.
      place: player.placement || null,
    })),
  }
}

/** spec: MATCH-009 */
export function readBans(text: string): Ban[] {
  const answer = bansAnswer.safeParse(parseJson(text))
  if (!answer.success) return []
  return answer.data.info.teams.flatMap(({ teamId, bans }) => bans.map(({ championId, pickTurn }) => ({ side: teamId, champion: championId, turn: pickTurn })))
}

/** spec: A-34 */
export function readCourse(text: string): Course & { matchId: string } {
  const { metadata, info } = check(courseAnswer, text)
  const numbers = Object.values(info.frames[0]?.participantFrames ?? {}).map(({ participantId }) => participantId)
  const minutes = info.frames.map(({ participantFrames }) => new Map(Object.values(participantFrames).map((f) => [f.participantId, f])))
  if (minutes.some((minute) => numbers.some((number) => !minute.has(number)))) throw new SourceError('unexpected')
  const players = numbers.map((number) => {
    const course = minutes.map((minute) => minute.get(number)!)
    return {
      number,
      gold: course.map(({ totalGold }) => totalGold),
      cs: course.map(({ minionsKilled, jungleMinionsKilled }) => minionsKilled + jungleMinionsKilled),
      xp: course.map(({ xp }) => xp),
      level: course.map(({ level }) => level),
    }
  })
  const kills = readKills(info.frames.map((frame) => frame.events))
  return { matchId: metadata.matchId, times: info.frames.map(({ timestamp }) => timestamp), players, ...(kills && { kills }), taken: readTaken(info.frames.map((frame) => frame.events)) }
}

/**
 * Every objective in the order they fell. Null when one of them cannot be read, because then the numbers would be wrong. Kinds the
 * app does not know are left out. spec: GAME-012.S2
 */
function readTaken(minutes: unknown[]): Taken[] | null {
  const taken: Taken[] = []
  for (const minute of minutes) {
    const list = events.safeParse(minute)
    if (!list.success) return null
    for (const event of list.data) {
      if (event.type !== 'ELITE_MONSTER_KILL' && event.type !== 'BUILDING_KILL') continue
      const read = takenEvent.safeParse(event)
      if (!read.success) return null
      const { timestamp: at, killerId = 0, killerTeamId, teamId, monsterType = '', monsterSubType = '', buildingType = '', laneType = '' } = read.data
      const isMonster = event.type === 'ELITE_MONSTER_KILL'
      const what = isMonster ? MONSTERS[monsterType] : BUILDINGS[buildingType]
      if (!what) continue
      // A tower can fall to minions. Then only the team that lost it is known.
      const side = killerId >= 1 && killerId <= 10 ? (killerId <= 5 ? BLUE : RED) : isMonster ? killerTeamId : teamId === BLUE ? RED : teamId === RED ? BLUE : undefined
      if (side !== BLUE && side !== RED) return null
      const kind = isMonster ? DRAKES.find((each) => what === 'dragon' && monsterSubType.startsWith(each)) : LANES_OF_TOWERS.find((each) => laneType.startsWith(each))
      taken.push({ at, what, side, ...(kind && { kind }) })
    }
  }
  return taken.sort((a, b) => a.at - b.at)
}

/** spec: ACC-018 — all of them or none: with some missing, every count would be wrong. */
function readKills(minutes: unknown[]): Kill[] | null {
  const kills: Kill[] = []
  for (const minute of minutes) {
    const list = events.safeParse(minute)
    if (!list.success) return null
    for (const event of list.data) {
      if (event.type !== 'CHAMPION_KILL') continue
      const read = killEvent.safeParse(event)
      if (!read.success) return null
      const { timestamp: at, position, killerId, victimId: victim, assistingParticipantIds: helpers = [] } = read.data
      kills.push({ at, x: position.x, y: position.y, killer: killerId > 0 ? killerId : null, victim, helpers })
    }
  }
  return kills.sort((a, b) => a.at - b.at)
}

export interface RiotAccount {
  puuid: string
  name: string
  tag: string
}

/** A player of a running game. Without a `puuid` Riot hides who it is, and its name is not read either. spec: LIVE-007 */
export interface RunningPlayer {
  puuid: string | null
  name: string | null
  tag: string
  side: number
  championId: number
  spells: [number, number]
  isBot: boolean
}
export interface RunningGame {
  id: string
  queueId: number | null
  mode: string
  map: number
  /** Null while it loads. */
  startedAt: number | null
  players: RunningPlayer[]
}

interface Options {
  /** Decides how much of the limit it may use. Without it: the player is waiting, so all of it. */
  priority?: Priority
  /** Gives up with the problem `limit` when it would take longer than this, in milliseconds. */
  patience?: number
  /** One try, for something the app can do without: a refusal says nothing about the key, and a limit is not waited for. */
  once?: boolean
  signal?: AbortSignal
}

interface Parts {
  fetch: Fetch
  clock: Clock
  /** Called when Riot asks for a break. */
  paused(): void
  address?: (host: Host) => string
}

/** spec: NFR-SEC-001 — the only place that sends the key. */
export function createRiot({ fetch, clock, paused, address = riotAddress }: Parts) {
  let key: string | null = null
  let rejected = false
  let pausedUntil = 0
  let limiters = new Map<Host, Limiter>()

  function limiterOf(host: Host): Limiter {
    const limiter = limiters.get(host) ?? createLimiter(clock)
    limiters.set(host, limiter)
    return limiter
  }

  const send = (host: Host, path: string, sentKey: string, signal?: AbortSignal) =>
    getText(fetch, address(host) + path, { headers: { 'X-Riot-Token': sentKey }, signal })

  /** spec: SET-003, ACC-011 — waits as long as the limits or Riot ask for, and stops once the key was rejected. */
  async function ask(host: Host, path: string, { priority = 'now', patience = Infinity, once = false, signal }: Options = {}): Promise<string> {
    for (;;) {
      const used = key
      if (used === null || rejected) throw new SourceError('rejected')
      const limiter = limiterOf(host)
      const pause = pausedUntil - clock.now()
      const wait = Math.max(pause, limiter.delay(priority))
      if (wait > patience) throw new SourceError('limit', Math.ceil(wait / 1_000))
      if (pause > 0) {
        await clock.wait(pause, signal)
        continue
      }
      await limiter.take(priority, signal)
      // While waiting, another request may have been refused, or the key replaced.
      if (used !== key || rejected || pausedUntil > clock.now()) continue
      try {
        const { body, headers } = await send(host, path, used, signal)
        limiter.learn(headers)
        return body
      } catch (error) {
        if (!(error instanceof SourceError)) throw error
        if (used !== key) continue
        if (error.problem === 'rejected') {
          if (once) throw new SourceError('unexpected')
          rejected = true
        }
        if (error.problem !== 'limit') throw error
        pausedUntil = Math.max(pausedUntil, clock.now() + (error.waitSeconds ?? DEFAULT_WAIT) * 1_000)
        paused()
        if (once) throw error
      }
    }
  }

  /** The ranks of all queues that have one, in one answer. */
  async function standings(region: RegionId, puuid: string, options?: Options): Promise<Standings> {
    const answer = check(entries, await ask(region, `/lol/league/v4/entries/by-puuid/${encodeURIComponent(puuid)}`, options))
    const found: Standings = {}
    for (const each of answer) {
      const queue = QUEUE_TYPES[each.queueType]
      if (!queue) continue
      const { tier, rank, leaguePoints, wins, losses } = valid(entry, each)
      found[queue] = { tier, division: rank, points: leaguePoints, wins: wins ?? null, losses: losses ?? null }
    }
    return found
  }

  async function account(host: Host, path: string, options?: Options): Promise<RiotAccount> {
    const { puuid, gameName, tagLine } = check(riotAccount, await ask(host, path, options))
    return { puuid, name: gameName, tag: tagLine }
  }

  return {
    /**
     * spec: SET-002 — resolves when Riot accepts the key, otherwise throws a SourceError.
     * It does not wait: a new key has limits of its own, and the player is watching.
     */
    async checkKey(candidate: string): Promise<void> {
      check(platform, (await send('euw1', '/lol/status/v4/platform-data', candidate)).body)
    },
    setKey(next: string | null): void {
      if (next !== key) {
        limiters = new Map()
        pausedUntil = 0
      }
      key = next
      rejected = false
    },
    isRejected: () => rejected,
    /** There is a key, and Riot did not refuse it. */
    canAsk: () => key !== null && !rejected,
    /** The time until which Riot asked to wait, or null. */
    waitingUntil: () => (pausedUntil > clock.now() ? pausedUntil : null),
    /** How long until the next match or course may be loaded, in milliseconds. */
    turnIn: (cluster: Cluster, priority: Priority) =>
      Math.max(pausedUntil - clock.now(), limiterOf(cluster).delay(priority)),
    /** How long it takes to load so many of them, in milliseconds. */
    timeFor: (cluster: Cluster, amount: number, priority: Priority) =>
      Math.max(0, pausedUntil - clock.now()) + limiterOf(cluster).timeFor(amount, priority),

    findAccount: (region: RegionId, name: string, tag: string, options?: Options) =>
      account(
        accountHost(region),
        `/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(name)}/${encodeURIComponent(tag)}`,
        options,
      ),
    accountOf: (region: RegionId, puuid: string, options?: Options) =>
      account(accountHost(region), `/riot/account/v1/accounts/by-puuid/${encodeURIComponent(puuid)}`, options),
    /** With the record of the season. spec: LIVE-002 */
    standings,
    async ranks(region: RegionId, puuid: string, options?: Options): Promise<FetchedRanks> {
      const ranks: FetchedRanks = {}
      for (const [queue, { wins, losses, ...rank }] of Object.entries(await standings(region, puuid, options)) as [RankQueue, Standing][]) {
        // spec: STAT-033.S2 — how many games, so that a reset is seen.
        ranks[queue] = { ...rank, ...(wins !== null && losses !== null && { games: wins + losses }) }
      }
      return ranks
    },
    /** spec: LIVE-001 — the game the player is in, or null. */
    async runningGame(region: RegionId, puuid: string, options?: Options): Promise<RunningGame | null> {
      let answer
      try {
        answer = check(runningGame, await ask(region, `/lol/spectator/v5/active-games/by-summoner/${encodeURIComponent(puuid)}`, options))
      } catch (error) {
        if (error instanceof SourceError && error.problem === 'notFound') return null
        throw error
      }
      return {
        ...{ id: String(answer.gameId), queueId: answer.gameQueueConfigId ?? null, mode: answer.gameMode, map: answer.mapId, startedAt: answer.gameStartTime || null },
        players: answer.participants.map(({ puuid, riotId, teamId, championId, spell1Id, spell2Id, bot }) => {
          // The last "#" divides them. Without an identity a name is not read, whatever stands there.
          const at = puuid && riotId ? riotId.lastIndexOf('#') : -1
          return {
            ...{ puuid: puuid || null, name: at > 0 ? riotId!.slice(0, at) : null, tag: at > 0 ? riotId!.slice(at + 1) : '' },
            ...{ side: teamId, championId, spells: [spell1Id, spell2Id], isBot: bot === true },
          }
        }),
      }
    },
    /** The level of the account now. */
    async level(region: RegionId, puuid: string, options?: Options): Promise<number> {
      return check(summoner, await ask(region, `/lol/summoner/v4/summoners/by-puuid/${encodeURIComponent(puuid)}`, options)).summonerLevel
    },
    /** spec: POOL-009 — the points of every champion the player has any with, in one answer. */
    async mastery(region: RegionId, puuid: string, options?: Options) {
      const path = `/lol/champion-mastery/v4/champion-masteries/by-puuid/${encodeURIComponent(puuid)}`
      const answer = check(masteries, await ask(region, path, options))
      return answer.map(({ championId, championPoints }) => ({ championId, points: championPoints }))
    },
    /** One page of the ranked matches of a player, newest first. `from` and `to` in milliseconds. */
    async rankedMatches(region: RegionId, puuid: string, start: number, options?: Options, { from, to }: { from?: number; to?: number } = {}): Promise<string[]> {
      const since = (from === undefined ? '' : `&startTime=${Math.floor(from / 1000)}`) + (to === undefined ? '' : `&endTime=${Math.floor(to / 1000)}`)
      const query = `type=ranked&start=${start}&count=${LIST_SIZE}${since}`
      const path = `/lol/match/v5/matches/by-puuid/${encodeURIComponent(puuid)}/ids?${query}`
      return check(list, await ask(regionOf(region).cluster, path, options))
    },
    /** spec: ACC-009.S4 — one page of the games with a tournament code, newest first. The ranked list does not have them. */
    async tournamentList(region: RegionId, puuid: string, start: number, options?: Options): Promise<string[]> {
      const path = `/lol/match/v5/matches/by-puuid/${encodeURIComponent(puuid)}/ids?type=tourney&start=${start}&count=${LIST_SIZE}`
      return check(list, await ask(regionOf(region).cluster, path, options))
    },
    /** spec: ACC-017 — one page of all matches of a player, newest first, whatever was played. */
    async everyMatch(region: RegionId, puuid: string, start: number, options?: Options): Promise<string[]> {
      const path = `/lol/match/v5/matches/by-puuid/${encodeURIComponent(puuid)}/ids?start=${start}&count=${LIST_SIZE}`
      return check(list, await ask(regionOf(region).cluster, path, options))
    },
    /** spec: MATCH-009 — games with a tournament code that began in this time, in milliseconds. */
    async tournamentGames(region: RegionId, puuid: string, { from, to }: { from: number; to: number }, options?: Options): Promise<string[]> {
      const query = `type=tourney&start=0&count=${LIST_SIZE}&startTime=${Math.floor(from / 1000)}&endTime=${Math.floor(to / 1000)}`
      return check(list, await ask(regionOf(region).cluster, `/lol/match/v5/matches/by-puuid/${encodeURIComponent(puuid)}/ids?${query}`, options))
    },
    /** Riot's complete answer for a match. */
    match: (region: RegionId, id: string, options?: Options) =>
      ask(regionOf(region).cluster, `/lol/match/v5/matches/${encodeURIComponent(id)}`, { priority: 'match', ...options }),
    /** What happened in a match, minute by minute. Asked for its kills alone it comes after everything else. spec: STAT-044.S6 */
    course: (region: RegionId, id: string, options?: Options) =>
      ask(regionOf(region).cluster, `/lol/match/v5/matches/${encodeURIComponent(id)}/timeline`, { priority: 'course', ...options }),
  }
}

export type Riot = ReturnType<typeof createRiot>
