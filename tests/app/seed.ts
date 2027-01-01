import { openStore } from '../../src/data/store'
import type { RegionId } from '../../src/core/regions'
import type { ChampionTier } from '../../src/core/strong'
import { readCourse, readMatch } from '../../src/sources/riot'
import { ALL_CHAMPIONS, type FakePlayer, type FakeRiot, type GameOptions } from '../fakeRiot'
import { connect, dataFile, GOOD_KEY, launch, newFolder, startFakeRiot, updated } from './helpers'

/** Writes accounts and matches straight into the data file, as if they had been loaded before. The app must be closed. */
export async function seed(folder: string, riot: FakeRiot, players: FakePlayer[], matchIds: string[], withGold = true, isTicked = true) {
  const opened = openStore(dataFile(folder), 'drizzle')
  if (!opened.ok) throw new Error(opened.problem)
  const { store } = opened
  const now = Date.now()
  const accounts = new Map<string, string>()
  for (const player of players) {
    const puuid = riot.puuid(player, GOOD_KEY)
    const { name, tag, server } = player
    const id = await store.addAccount({ name, tag, region: server as RegionId, puuid }, now)
    // Long enough ago that the app looks for new games by itself when it starts. spec: ACC-008
    await store.changeAccount(id, { checkedAt: now - 3 * HOUR, nameCheckedAt: now, selected: isTicked }, now)
    accounts.set(puuid, id)
  }
  for (const id of matchIds) {
    const text = riot.matchText(id, GOOD_KEY)
    const match = readMatch(text)
    const links = match.players.flatMap(({ puuid, number }) => {
      const accountId = accounts.get(puuid)
      return accountId ? [{ accountId, number }] : []
    })
    await store.saveMatch(match, text, links, now)
    if (withGold) await store.saveCourse(id, readCourse(riot.courseText(id, GOOD_KEY)), now)
  }
  store.close()
}

const HOUR = 3_600_000

interface Seeding {
  /** What Riot is asked for, before the games are written. */
  before?(riot: Awaited<ReturnType<typeof startFakeRiot>>): void
  /** False: the course of these games was never loaded, so there is no gold and nobody knows who was ganked. */
  withGold?: boolean
  /** False: no account is ticked, so nothing is shown and nobody is asked yet. */
  isTicked?: boolean
}
/** Starts the app with these games already loaded, each account having one in turn. The newest one is the last. */
export async function withGames(games: GameOptions[], who: (string | (Partial<FakePlayer> & { name: string }))[] = ['Birke'], { before, withGold, isTicked }: Seeding = {}) {
  const riot = await startFakeRiot()
  before?.(riot)
  const folder = newFolder()
  const players = who.map((each) => (typeof each === 'string' ? riot.player(each) : Object.assign(riot.player(each.name), each)))
  const ids = games.map((game, i) =>
    riot.play([players[i % players.length]!], { startedAt: Date.now() - (games.length - i) * HOUR, ...game }),
  )
  const first = await launch(folder, riot.url)
  await connect(first.page)
  await first.stop()
  await seed(folder, riot, players, ids, withGold, isTicked)
  const running = await launch(folder, riot.url)
  await updated(running.page)
  const stop = async ({ keepRiot = false } = {}) => {
    await running.stop()
    if (!keepRiot) riot.close()
  }
  return { riot, folder, players, app: running.app, page: running.page, stop }
}

const ROLES = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'] as const
type Role = (typeof ROLES)[number]
/** An own champion in its role, with the points of both sources against some opponents. */
export type PublicPairs = [champion: number, role: Role, edges: Record<number, [opgg: number, lolalytics: number]>][]

/** Public numbers as if they had been loaded `ago` before now. All champions win half of their games in general. */
interface PublicOptions {
  ago?: number
  patch?: string
  /** The same for both sources, or one number for each. */
  games?: number | [opgg: number, lolalytics: number]
  /** Other numbers of games against single champions. */
  against?: Record<number, number>
  /** Win rate in percent of everybody with single champions; all others win half. */
  rates?: Record<number, number>
  /** The champions of each role, the most played first. Without it all of them in every role. */
  played?: Partial<Record<Role, number[]>>
  /** Matchups of a champion with champions of other roles, the same in both sources. */
  across?: Record<number, [opponent: number, role: Role, edge: number][]>
  /** The champions of a role from the first place on, as OP.GG rates them. Without it all are average. */
  rated?: Partial<Record<Role, FakeRated[]>>
}
/** Place before, null when it was not listed, and the rates in percent. */
export type FakeRated = [champion: number, tier: number, before: number | null, pick: number, ban: number]
export async function seedPublic(folder: string, pairs: PublicPairs, { ago = HOUR, patch = '16.24', games = 9_000, against = {}, played, rates = {}, across = {}, rated = {} }: PublicOptions = {}) {
  const opened = openStore(dataFile(folder), 'drizzle')
  if (!opened.ok) throw new Error(opened.problem)
  const { store } = opened
  const at = Date.now() - ago
  const counted = Array.isArray(games) ? games : [games, games]
  const load = { askedAt: at, loadedAt: at, patch, games: counted[0]!, missing: false, newerSince: null }
  const stats = ROLES.flatMap((role) =>
    (played ? (played[role] ?? []) : ALL_CHAMPIONS.map(({ key }) => Number(key))).map((championId, i) => ({ role, championId, games: 10_000 - i * 100, wins: ((10_000 - i * 100) * (rates[championId] ?? 50)) / 100 })),
  )
  const tiers = stats.map(({ role, championId, games, wins }, i): ChampionTier => {
    const place = rated[role]?.findIndex(([id]) => id === championId) ?? -1
    const [, tier, rankBefore, pick, ban] = rated[role]?.[place] ?? [championId, 4, 100 + i, 3, 1]
    return { patch, role, championId, games, wins, tier, rank: place < 0 ? 100 + i : place + 1, rankBefore, pickRate: pick / 100, banRate: ban / 100 }
  })
  await store.savePublic({ ...load, source: 'opgg', championId: 0, role: 'TOP' }, { stats, tiers }, at)
  for (const [championId, role, edges] of pairs) {
    for (const [i, source] of (['opgg', 'lolalytics'] as const).entries()) {
      const values = Object.entries(edges).map(([id, edge]) => ({ source, championId, role, opponentId: Number(id), opponentRole: role, games: against[Number(id)] ?? counted[i]!, edge: edge[i]! }))
      const others = (across[championId] ?? []).map(([opponentId, opponentRole, edge]) => ({ source, championId, role, opponentId, opponentRole, games: counted[i]!, edge }))
      await store.savePublic({ ...load, games: counted[i]!, source, championId, role }, { values: [...values, ...others] }, at)
    }
  }
  store.close()
}
