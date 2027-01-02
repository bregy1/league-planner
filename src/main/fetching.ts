// What the status bar says is being fetched. spec: SET-028
import type { SharingProgress } from '../core/sharing'
import type { Fetching, SourceId } from '../core/types'
import type { Store } from '../data/store'
import type { DataDragon } from '../sources/dataDragon'
import type { ResultLoad } from './resultLoad'
import type { Sync } from './sync'
import type { TeamLoad } from './teamLoad'

interface Parts {
  store: Pick<Store, 'allAccounts' | 'progress' | 'teams' | 'guests'>
  sync: Pick<Sync, 'isFetching'>
  teamLoad: Pick<TeamLoad, 'fetching'>
  resultLoad: Pick<ResultLoad, 'fetching'>
  /** Loads that a player asked for, of own accounts or of those of a team or a guest: normals and kills. */
  accountLoads: { fetching(): string[] }[]
  /** Giving and taking with the shared database. */
  shared: { isRunning(): boolean; progress(): SharingProgress | null }
  /** The public sources that are being asked. */
  publicSources(): SourceId[]
}

/** The patch and the champions have no loader of their own, so the requests themselves say that they run. spec: SET-028.S3 */
export function watchGameData(dataDragon: DataDragon, begins: () => void) {
  let open = 0
  async function watched<T>(request: Promise<T>): Promise<T> {
    open++
    begins()
    try {
      return await request
    } finally {
      open--
    }
  }
  return {
    ...dataDragon,
    latestVersion: () => watched(dataDragon.latestVersion()),
    champions: (version: string) => watched(dataDragon.champions(version)),
    isFetching: () => open > 0,
  }
}

/**
 * One thing at a time: own accounts first, then teams and guests, then the others, then public numbers (SET-028.S4). It is asked for with every
 * renewal of the screens, so it reads the data only while something of a team or of a single account is on its way.
 */
export function createFetching({ store, sync, teamLoad, resultLoad, accountLoads, shared, publicSources }: Parts) {
  return async (): Promise<Fetching | null> => {
    if (sync.isFetching()) return { kind: 'own' }
    const asked = new Set(accountLoads.flatMap((load) => load.fetching()))
    const accounts = asked.size > 0 ? (await store.allAccounts()).filter(({ id }) => asked.has(id)) : []
    if (accounts.some(({ own }) => own)) return { kind: 'own' }
    const team = teamLoad.fetching()
    if (team) {
      const progress = await store.progress(team.accountIds)
      return team.kind === 'others' ? { kind: 'others', progress } : { kind: team.kind, name: team.name, progress }
    }
    const enemy = resultLoad.fetching()
    if (enemy !== null) return { kind: 'team', name: enemy, progress: null }
    if (asked.size > 0) {
      const of = (await store.teams.list()).find(({ players }) => players.some((player) => player.accounts.some(({ id }) => asked.has(id))))
      if (of) return { kind: 'team', name: of.name, progress: null }
      const guest = (await store.guests.list()).find(({ accounts }) => accounts.some(({ id }) => asked.has(id)))
      if (guest) return { kind: 'guest', name: guest.accounts[0]!.name, progress: null }
    }
    if (shared.isRunning()) return { kind: 'shared', progress: shared.progress() }
    const sources = [...new Set(publicSources())]
    return sources.length > 0 ? { kind: 'public', sources } : null
  }
}
