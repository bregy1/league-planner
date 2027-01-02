// A stand-in for Riot and Data Dragon. It keeps to Riot's rules strictly, so that breaking a limit shows up in a test.

export interface FakePlayer {
  id: string
  name: string
  tag: string
  server: string
  /** In solo queue. */
  rank?: { tier: string; rank: string; leaguePoints: number; wins?: number; losses?: number }
  /** By Riot's names of the other queues. */
  otherRanks?: Record<string, { tier: string; rank: string; leaguePoints: number; wins?: number; losses?: number }>
  /** Of the account. Without one it is an old account. */
  level?: number
  /** Number of the icon. */
  icon?: number
  /** Mastery points by champion number. Without them the player has none. */
  mastery?: Record<number, number>
}

interface FakeEntry {
  player?: FakePlayer
  role: string
  championId: number
  championName: string
  kills: number
  deaths: number
  assists: number
  cs: number
  vision: number
  /** Gold at 15 minutes. */
  gold: number
}

interface FakeMatch {
  id: string
  number: number
  server: string
  queue: number
  startedAt: number
  seconds: number
  patch: string
  blueWins: boolean
  remake: boolean
  result: string
  entries: FakeEntry[]
  bans: [number[], number[]]
  objectives: Objectives | undefined
  more: Record<string, unknown>[]
  /** Riot IDs stay in a match as they were when it was played. */
  names: Map<string, string>
}

/** Of both sides, the blue one first, as in Riot's answer. */
type Objectives = [Record<string, { first: boolean; kills: number }>, Record<string, { first: boolean; kills: number }>]
/** The same by Riot's names, and who was first. */
type Race = Record<string, { blue: number; red: number; first?: 'blue' | 'red' }>
/** How many objectives of each kind a team took. One that is missing is left out of the answer. */
export interface Took {
  dragon?: number
  horde?: number
  riftHerald?: number
  baron?: number
}

export interface GameOptions {
  queue?: number
  startedAt?: number
  minutes?: number
  win?: boolean
  remake?: boolean
  result?: string
  role?: string
  kills?: number
  deaths?: number
  assists?: number
  cs?: number
  vision?: number
  /** Difference to the lane opponent at 15 minutes. */
  gold?: number
  patch?: string
  championId?: number
  /** Champions of the enemies, by their role. */
  against?: Record<string, number>
  /** Champions and roles of all own players, in their order. Without them only the first one has given values. */
  champions?: number[]
  roles?: string[]
  server?: string
  number?: number
  /** Banned champions of both sides in their order, the blue one first. -1 for none. */
  bans?: [number[], number[]]
  /** Without this and `took` the answer says nothing about objectives. */
  objectives?: Objectives | Race
  /** What both sides took, the blue one first, and nobody was first. */
  took?: [Took, Took]
  /** Further numbers in Riot's answer for the first players, or `undefined` for one that it leaves out. */
  more?: Record<string, unknown>[]
  /** Of all ten players at 15 minutes, in place of `gold`. */
  golds?: number[]
  /** Only in Arena: the place of every player. There are as many players as places. */
  places?: number[]
}

/** A player of a running game. Without a `player` it is a stranger that Riot knows, and with `hidden` Riot does not say who it is. */
export interface FakeLivePlayer {
  player?: FakePlayer
  hidden?: boolean
  champion: number
  /** Flash and Ignite without a wish. */
  spells?: [number, number]
}
export interface FakeLiveGame {
  id: number
  server: string
  queue: number | undefined
  mode: string
  map: number
  /** 0 while it loads. */
  startedAt: number
  /** The blue side first. */
  sides: [FakeLivePlayer[], FakeLivePlayer[]]
}

/** An Arena game in which the first player and the partners behind reach this place. */
export function arenaGame(place: number, size: 2 | 3 = 3): GameOptions {
  const teams = size === 3 ? 6 : 8
  const others = Array.from({ length: teams }, (_, i) => i + 1).filter((each) => each !== place)
  return { queue: size === 3 ? 1750 : 1700, role: '', minutes: 20, places: [place, ...others].flatMap((each) => Array.from({ length: size }, () => each)) }
}

function objectivesOf({ objectives, took }: GameOptions): Objectives | undefined {
  if (Array.isArray(objectives)) return objectives
  const side = (i: 0 | 1) => {
    if (!objectives) return Object.fromEntries(Object.entries(took![i]).map(([kind, kills]) => [kind, { first: false, kills: kills as number }]))
    return Object.fromEntries(Object.entries(objectives).map(([kind, { blue, red, first }]) => [kind, { first: first === (i ? 'red' : 'blue'), kills: i ? red : blue }]))
  }
  return objectives || took ? [side(0), side(1)] : undefined
}

export interface Answer {
  status: number
  body: string | Buffer
  headers: Record<string, string>
}

const ROLES = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY']
const CLUSTERS: Record<string, string> = { euw1: 'europe', eun1: 'europe', na1: 'americas', kr: 'asia', oc1: 'sea' }
const LIMITS = [
  { count: 20, seconds: 1 },
  { count: 100, seconds: 120 },
]
export const CHAMPIONS = [
  { id: 'Aatrox', key: '266', name: 'Aatrox' },
  { id: 'Ahri', key: '103', name: 'Ahri' },
  { id: 'Darius', key: '122', name: 'Darius' },
  { id: 'MonkeyKing', key: '62', name: 'Wukong' },
  { id: 'JarvanIV', key: '59', name: 'Jarvan IV' },
  { id: 'Leblanc', key: '7', name: 'LeBlanc' },
  { id: 'Nunu', key: '20', name: 'Nunu & Willump' },
  { id: 'Jinx', key: '222', name: 'Jinx' },
  { id: 'Thresh', key: '412', name: 'Thresh' },
  { id: 'LeeSin', key: '64', name: 'Lee Sin' },
]
/** The queue of a game with a tournament code. */
export const TOURNAMENT = 3130
/** Only in games that ask for them. */
const MORE_CHAMPIONS = [
  { id: 'Yasuo', key: '157', name: 'Yasuo' },
  { id: 'Zed', key: '238', name: 'Zed' },
  { id: 'Sylas', key: '517', name: 'Sylas' },
  { id: 'Viktor', key: '112', name: 'Viktor' },
  { id: 'Lux', key: '99', name: 'Lux' },
  { id: 'Syndra', key: '134', name: 'Syndra' },
  { id: 'Leona', key: '89', name: 'Leona' },
]
export const ALL_CHAMPIONS = [...CHAMPIONS, ...MORE_CHAMPIONS]
/** All white, which is the hardest ground for the bright texts of the app. */
const JPEG = Buffer.from(
  '/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBT/wAARCAAIAAgDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD9U6KKKAP/2Q==',
  'base64',
)
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
)

export function createFakeRiot(now: () => number = Date.now) {
  const players: FakePlayer[] = []
  const matches = new Map<string, FakeMatch>()
  const windows = new Map<string, { start: number; count: number }>()
  let lastNumber = 7_000_000_000

  const fake = {
    keys: new Set<string>(),
    /** The current patch according to Data Dragon. */
    patch: '16.24.1',
    requests: [] as { host: string; path: string; key?: string; at: number }[],
    /** Requests that broke Riot's limits. */
    overLimit: 0,
    /** Damage to champions by champion number: physical, magic and true. Without a wish it is the same for everybody. */
    damage: new Map<number, [number, number, number]>(),
    /** Kills in the course of every match, as Riot writes them. */
    kills: [] as { type: 'CHAMPION_KILL'; timestamp: number; killerId: number; victimId: number; position: { x: number; y: number }; assistingParticipantIds?: number[] }[],
    /** Other events in the course of every match, such as objectives, as Riot writes them. */
    fallen: [] as { type: string; timestamp: number }[],
    /** The games that run at the moment. */
    live: [] as FakeLiveGame[],
    /** Answers a request differently, for faults. */
    fault: undefined as ((host: string, path: string) => Partial<Answer> | undefined) | undefined,

    player(name: string, tag = 'EUW', server = 'euw1', rank?: FakePlayer['rank']): FakePlayer {
      const player = { id: `p${players.length}`, name, tag, server, rank }
      players.push(player)
      return player
    },

    /** Adds a match that the given players played, the first one with the given values. */
    play(own: FakePlayer[], options: GameOptions = {}): string {
      const server = options.server ?? own[0]?.server ?? 'euw1'
      const number = options.number ?? ++lastNumber
      const role = options.roles?.[0] ?? options.role ?? 'TOP'
      const roles = [...new Set([role, ...(options.roles ?? []), ...ROLES])].slice(0, 5)
      const entries = Array.from({ length: options.places?.length ?? 10 }, (_, index): FakeEntry => {
        const first = index === 0
        const mine = options.champions?.[index] ?? (first ? options.championId : undefined)
        const wanted = index > 4 ? options.against?.[roles[index % 5]!] : mine
        const usual = CHAMPIONS[(number + index) % CHAMPIONS.length]!
        const champion = ALL_CHAMPIONS.find(({ key }) => Number(key) === wanted) ?? usual
        return {
          player: own[index],
          role: role === '' ? '' : roles[index % 5]!,
          championId: wanted ?? Number(champion.key),
          championName: champion.id,
          kills: (first ? options.kills : undefined) ?? (number + index) % 9,
          deaths: (first ? options.deaths : undefined) ?? (number + index) % 6,
          assists: (first ? options.assists : undefined) ?? (number + index) % 11,
          cs: (first ? options.cs : undefined) ?? 150 + ((number + index) % 60),
          vision: (first ? options.vision : undefined) ?? 20,
          gold: options.golds?.[index] ?? 5_000 + (first ? (options.gold ?? 0) : 0),
        }
      })
      const id = `${server.toUpperCase()}_${number}`
      matches.set(id, {
        id,
        number,
        server,
        queue: options.queue ?? 420,
        startedAt: options.startedAt ?? now() - 3_600_000,
        seconds: (options.minutes ?? 30) * 60,
        patch: options.patch ?? '16.24',
        blueWins: options.win ?? true,
        remake: options.remake ?? false,
        result: options.result ?? 'GameComplete',
        entries,
        bans: options.bans ?? [[], []],
        objectives: objectivesOf(options),
        // The upper half has won, as Riot sees it.
        more: options.places?.map((placement, i) => ({ placement, win: placement <= Math.max(...options.places!) / 2, ...options.more?.[i] })) ?? options.more ?? [],
        names: new Map(own.map((player) => [player.id, `${player.name}#${player.tag}`])),
      })
      return id
    },

    /** A game begins. Everybody without a player of their own gets one, so that Riot can be asked about them. */
    startLive(blue: FakeLivePlayer[], red: FakeLivePlayer[], options: Partial<Omit<FakeLiveGame, 'sides'>> = {}): FakeLiveGame {
      const server = options.server ?? blue.concat(red).find(({ player }) => player)?.player?.server ?? 'euw1'
      const known = (players: FakeLivePlayer[]) => players.map((each) => ({ ...each, player: each.player ?? fake.player(`Stranger ${players.length}${++lastNumber}`, 'X', server) }))
      const game: FakeLiveGame = { id: ++lastNumber, queue: 420, mode: 'CLASSIC', map: 11, startedAt: now() - 30_000, ...options, server, sides: [known(blue), known(red)] }
      fake.live.push(game)
      return game
    },
    endLive: () => void fake.live.splice(0),

    /** Riot no longer has this match. */
    forget: (id: string) => matches.delete(id),
    remove: (player: FakePlayer) => players.splice(players.indexOf(player), 1),

    /** Player IDs differ from key to key. */
    puuid: (player: FakePlayer, key: string) => `${player.id}-for-${key.slice(-4)}`.padEnd(78, 'x'),

    matchText(id: string, key: string): string {
      const match = matches.get(id)!
      const participants = match.entries.map((entry, index) => {
        const [gameName = `Stranger ${index}`, tagLine = 'X'] =
          (entry.player && match.names.get(entry.player.id))?.split('#') ?? []
        return {
          participantId: index + 1,
          puuid: entry.player ? fake.puuid(entry.player, key) : `stranger-${index}-${match.id}`,
          riotIdGameName: gameName,
          riotIdTagline: tagLine,
          teamId: index < 5 ? 100 : 200,
          teamPosition: entry.role,
          individualPosition: entry.role || 'Invalid',
          championId: entry.championId,
          championName: entry.championName,
          win: index < 5 === match.blueWins,
          kills: entry.kills,
          deaths: entry.deaths,
          assists: entry.assists,
          totalMinionsKilled: entry.cs - 10,
          neutralMinionsKilled: 10,
          visionScore: entry.vision,
          summonerLevel: entry.player?.level ?? 400,
          profileIcon: entry.player?.icon ?? 29,
          gameEndedInEarlySurrender: match.remake,
          goldEarned: 11_000,
          physicalDamageDealtToChampions: fake.damage.get(entry.championId)?.[0] ?? 10_000,
          magicDamageDealtToChampions: fake.damage.get(entry.championId)?.[1] ?? 5_000,
          trueDamageDealtToChampions: fake.damage.get(entry.championId)?.[2] ?? 1_000,
          ...match.more[index],
        }
      })
      return JSON.stringify({
        metadata: { dataVersion: '2', matchId: match.id, participants: participants.map((p) => p.puuid) },
        info: {
          endOfGameResult: match.result,
          gameCreation: match.startedAt - 60_000,
          gameStartTimestamp: match.startedAt,
          gameEndTimestamp: match.startedAt + match.seconds * 1_000,
          gameDuration: match.seconds,
          gameVersion: `${match.patch}.555.1234`,
          gameMode: 'CLASSIC',
          queueId: match.queue,
          tournamentCode: match.queue === TOURNAMENT ? 'EUW-TEST-CODE' : '',
          platformId: match.server.toUpperCase(),
          participants,
          teams: match.bans.map((bans, i) => ({ teamId: 100 + 100 * i, bans: bans.map((championId, turn) => ({ championId, pickTurn: 2 * turn + i + 1 })), objectives: match.objectives?.[i] })),
        },
      })
    },

    /** The course of a match. Like at Riot, the minutes are never exact, and the end is a frame of its own. */
    courseText(id: string, key: string): string {
      const match = matches.get(id)!
      const minutes = Math.floor(match.seconds / 60)
      const times = [...Array.from({ length: minutes + 1 }, (_, minute) => minute * 60_000 + minute * 17), match.seconds * 1_000 + 300]
      const frames = times.map((timestamp) => ({
        timestamp,
        participantFrames: Object.fromEntries(
          match.entries.map((entry, index) => {
            const minute = timestamp / 60_000
            const frame = {
              participantId: index + 1,
              // Exact at 15 minutes and different at every other one.
              totalGold: entry.gold + (Math.round(minute) - 15) * (300 + index),
              currentGold: 100,
              minionsKilled: Math.floor(minute * 6),
              jungleMinionsKilled: index,
              xp: Math.floor(minute * 400),
              level: Math.min(18, 1 + Math.floor(minute / 2)),
            }
            return [String(index + 1), frame]
          }),
        ),
        events: [...fake.kills, ...fake.fallen].filter((event) => event.timestamp <= timestamp && event.timestamp > timestamp - 60_017),
      }))
      return JSON.stringify({
        metadata: { dataVersion: '2', matchId: id, participants: match.entries.map((_, index) => `x${index}-${key.length}`) },
        info: { endOfGameResult: match.result, frameInterval: 60_000, gameId: match.number, frames },
      })
    },

    /** Matches whose course was asked for. */
    courseRequests: () =>
      fake.requests.flatMap(({ path }) => /^\/lol\/match\/v5\/matches\/(\w+_\d+)\/timeline$/.exec(path)?.[1] ?? []),

    /** Paths of the matches that were asked for. */
    matchRequests: () =>
      fake.requests.flatMap(({ path }) => /^\/lol\/match\/v5\/matches\/(\w+_\d+)$/.exec(path)?.[1] ?? []),

    handle(host: string, path: string, key?: string): Answer {
      fake.requests.push({ host, path, key, at: now() })
      const answer = respond(host, path, key)
      return { ...answer, headers: { 'content-type': 'application/json', ...answer.headers } }
    },

    dragon(path: string): Answer {
      const send = (status: number, body: unknown) => ({ status, body: JSON.stringify(body), headers: {} })
      const fault = fake.fault?.('dragon', path)
      if (fault) return { ...send(503, {}), ...fault }
      if (path === '/api/versions.json') return send(200, [fake.patch, '16.23.1'])
      if (path === `/cdn/${fake.patch}/data/en_US/champion.json`) {
        return send(200, { data: Object.fromEntries(ALL_CHAMPIONS.map((champion) => [champion.id, champion])) })
      }
      const picture = /^\/cdn\/([\d.]+)\/img\/champion\/(\w+)\.png$/.exec(path)
      if (picture && (picture[1] === '16.24.1' || picture[1] === fake.patch) && ALL_CHAMPIONS.some(({ id }) => id === picture[2])) {
        return { status: 200, body: PNG, headers: { 'content-type': 'image/png' } }
      }
      // Every icon below 6000; a higher one is newer than the patch.
      const icon = /^\/cdn\/16\.24\.1\/img\/profileicon\/(\d+)\.png$/.exec(path)
      if (icon && Number(icon[1]) < 6000) return { status: 200, body: PNG, headers: { 'content-type': 'image/png' } }
      const artwork = /^\/cdn\/img\/champion\/splash\/(\w+)_0\.jpg$/.exec(path)
      if (artwork && ALL_CHAMPIONS.some(({ id }) => id === artwork[1])) {
        return { status: 200, body: JPEG, headers: { 'content-type': 'image/jpeg' } }
      }
      return send(403, {})
    },
  }

  function respond(host: string, path: string, key?: string): Answer {
    const headers: Record<string, string> = {}
    const send = (status: number, body: unknown = {}, more = {}) => ({
      status,
      body: JSON.stringify(body),
      headers: { ...headers, ...more },
    })
    if (!key || !fake.keys.has(key)) return send(401)

    const counts = LIMITS.map(({ count, seconds }) => {
      const name = `${host} ${key} ${seconds}`
      const running = windows.get(name)
      const window = running && now() < running.start + seconds * 1_000 ? running : { start: now(), count: 0 }
      window.count++
      windows.set(name, window)
      return { over: window.count > count, text: `${window.count}:${seconds}`, end: window.start + seconds * 1_000 }
    })
    headers['x-app-rate-limit'] = LIMITS.map(({ count, seconds }) => `${count}:${seconds}`).join(',')
    headers['x-app-rate-limit-count'] = counts.map(({ text }) => text).join(',')
    const over = counts.filter((count) => count.over)
    if (over.length > 0) {
      fake.overLimit++
      const wait = Math.ceil((Math.max(...over.map(({ end }) => end)) - now()) / 1_000)
      return send(429, {}, { 'retry-after': String(wait) })
    }

    const fault = fake.fault?.(host, path)
    if (fault) return { ...send(fault.status ?? 503), ...fault }

    const url = new URL(path, 'https://riot.example')
    const part = (prefix: string) => (url.pathname.startsWith(prefix) ? url.pathname.slice(prefix.length).split('/') : null)
    const byPuuid = (puuid = '') => players.find((player) => fake.puuid(player, key) === decodeURIComponent(puuid))
    const account = (player: FakePlayer) =>
      send(200, { puuid: fake.puuid(player, key), gameName: player.name, tagLine: player.tag })
    const cluster = Object.values(CLUSTERS).includes(host)

    if (url.pathname === '/lol/status/v4/platform-data') return send(200, { id: host.toUpperCase() })
    let rest
    if (cluster && host !== 'sea' && (rest = part('/riot/account/v1/accounts/by-riot-id/'))) {
      const wanted = rest.map(decodeURIComponent).join('#').toLowerCase()
      const player = players.find(({ name, tag }) => `${name}#${tag}`.toLowerCase() === wanted)
      return player ? account(player) : send(404)
    }
    if (cluster && (rest = part('/riot/account/v1/accounts/by-puuid/'))) {
      const player = byPuuid(rest[0])
      return player ? account(player) : send(400)
    }
    if ((rest = part('/lol/league/v4/entries/by-puuid/'))) {
      const player = byPuuid(rest[0])
      if (!player || player.server !== host) return send(400)
      const ranks = Object.entries({ ...player.otherRanks, ...(player.rank && { RANKED_SOLO_5x5: player.rank }) })
      return send(200, ranks.map(([queueType, rank]) => ({ queueType, ...rank })))
    }
    if ((rest = part('/lol/summoner/v4/summoners/by-puuid/'))) {
      const player = byPuuid(rest[0])
      if (!player || player.server !== host) return send(400)
      return send(200, { puuid: rest[0], profileIconId: player.icon ?? 29, revisionDate: now(), summonerLevel: player.level ?? 400 })
    }
    if ((rest = part('/lol/spectator/v5/active-games/by-summoner/'))) {
      const player = byPuuid(rest[0])
      if (!player || player.server !== host) return send(400)
      const game = fake.live.find(({ sides }) => sides.flat().some((each) => each.player === player))
      if (!game) return send(404, { httpStatus: 404, errorCode: 'NOT_FOUND', message: 'spectator game info isn\'t found' })
      const participants = game.sides.flatMap((side, i) =>
        side.map(({ player: each, hidden, champion, spells = [4, 14] }) => ({
          // Riot writes the champion where the name would be.
          ...(hidden ? { puuid: null, riotId: ALL_CHAMPIONS.find(({ key }) => Number(key) === champion)?.name ?? 'Champion' } : { puuid: fake.puuid(each!, key), riotId: `${each!.name}#${each!.tag}` }),
          ...{ teamId: 100 + 100 * i, championId: champion, spell1Id: spells[0], spell2Id: spells[1], bot: false, profileIconId: each!.icon ?? 29, perks: {} },
        })),
      )
      return send(200, {
        ...{ gameId: game.id, mapId: game.map, gameMode: game.mode, gameType: 'MATCHED', gameQueueConfigId: game.queue, platformId: host.toUpperCase(), participants },
        ...{ gameStartTime: game.startedAt, gameLength: game.startedAt ? Math.round((now() - game.startedAt) / 1000) : 0, bannedChampions: [] },
      })
    }
    if ((rest = part('/lol/champion-mastery/v4/champion-masteries/by-puuid/'))) {
      const player = byPuuid(rest[0])
      if (!player || player.server !== host) return send(400)
      const points = Object.entries(player.mastery ?? {})
      return send(200, points.map(([id, championPoints]) => ({ puuid: rest![0], championId: Number(id), championLevel: 7, championPoints })))
    }
    if (cluster && (rest = part('/lol/match/v5/matches/by-puuid/'))) {
      const player = byPuuid(rest[0])
      if (!player) return send(400)
      const [start, count] = [Number(url.searchParams.get('start')), Number(url.searchParams.get('count') ?? 20)]
      if (count > 100) return send(400)
      const type = url.searchParams.get('type')
      const [from, to] = [Number(url.searchParams.get('startTime') ?? 0), Number(url.searchParams.get('endTime') ?? Infinity)]
      const ids = [...matches.values()]
        .filter((match) => CLUSTERS[match.server] === host && match.entries.some((entry) => entry.player === player))
        .filter(({ queue }) => (type === 'ranked' ? queue === 420 || queue === 440 || queue === 710 : type === 'tourney' ? queue === TOURNAMENT : true))
        .filter(({ startedAt }) => startedAt >= from * 1000 && startedAt < to * 1000)
        .sort((a, b) => b.startedAt - a.startedAt || b.number - a.number)
        .map((match) => match.id)
      return send(200, ids.slice(start, start + count))
    }
    if (cluster && (rest = part('/lol/match/v5/matches/'))) {
      const match = matches.get(rest[0]!)
      if (!match || CLUSTERS[match.server] !== host) return send(404)
      return { ...send(200), body: rest[1] === 'timeline' ? fake.courseText(match.id, key) : fake.matchText(match.id, key) }
    }
    return send(404)
  }

  return fake
}

export type FakeRiot = ReturnType<typeof createFakeRiot>
