import { openStore } from '../../src/data/store'
import type { RegionId } from '../../src/core/regions'
import { readCourse, readMatch } from '../../src/sources/riot'
import type { FakePlayer, FakeRiot, GameOptions } from '../fakeRiot'
import { connect, dataFile, GOOD_KEY, launch, newFolder, startFakeRiot, updated } from './helpers'

/** Writes accounts and matches straight into the data file, as if they had been loaded before. The app must be closed. */
export async function seed(folder: string, riot: FakeRiot, players: FakePlayer[], matchIds: string[], withGold = true) {
  const opened = openStore(dataFile(folder), 'drizzle')
  if (!opened.ok) throw new Error(opened.problem)
  const { store } = opened
  const now = Date.now()
  const accounts = new Map<string, string>()
  for (const player of players) {
    const puuid = riot.puuid(player, GOOD_KEY)
    const { name, tag, server } = player
    const id = await store.addAccount({ name, tag, region: server as RegionId, puuid }, now)
    await store.changeAccount(id, { checkedAt: now, nameCheckedAt: now }, now)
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

/** Starts the app with these games already loaded. The newest one is the last. */
export async function withGames(games: GameOptions[], names = ['Bregy']) {
  const riot = await startFakeRiot()
  const folder = newFolder()
  const players = names.map((name) => riot.player(name))
  const ids = games.map((game, i) =>
    riot.play([players[i % players.length]!], { startedAt: Date.now() - (games.length - i) * HOUR, ...game }),
  )
  const first = await launch(folder, riot.url)
  await connect(first.page)
  await first.stop()
  await seed(folder, riot, players, ids)
  const running = await launch(folder, riot.url)
  await updated(running.page)
  const stop = async ({ keepRiot = false } = {}) => {
    await running.stop()
    if (!keepRiot) riot.close()
  }
  return { riot, folder, players, app: running.app, page: running.page, stop }
}
