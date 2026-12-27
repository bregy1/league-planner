import { openStore } from '../../src/data/store'
import type { RegionId } from '../../src/core/regions'
import { readCourse, readMatch } from '../../src/sources/riot'
import type { FakePlayer, FakeRiot } from '../fakeRiot'
import { dataFile, GOOD_KEY } from './helpers'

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
