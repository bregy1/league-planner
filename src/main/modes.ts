// The page of normals, ARAM and Arena. spec: MODE-001 to MODE-006
import type { DatedKit } from '../core/kits'
import { modesOf, SHOWN_MODES } from '../core/modes'
import { filterGames, type Game, type OtherGame } from '../core/stats'
import type { Filters, ModesPage, NormalsState } from '../core/types'
import type { AccountRow, Store } from '../data/store'
import type { Clock } from '../sources/limiter'
import { championLabels } from './labels'
import { isOwnShown } from './roster'

interface Parts {
  store: Store
  clock: Clock
  /** How far the loading of these accounts is. */
  loading(accounts: AccountRow[]): Promise<NormalsState>
  shipped: DatedKit[]
}

export const createModes = ({ store, clock, loading, shipped }: Parts) => ({
  async getModes(period: Filters['period']): Promise<ModesPage> {
    const accounts = (await store.accounts()).filter(isOwnShown)
    const ticked = accounts.filter(({ selected }) => selected)
    if (ticked.length === 0) return { accounts: 0, modes: null, reason: accounts.length === 0 ? 'noAccount' : 'noneTicked', normals: null, names: {} }
    const ids = ticked.map(({ id }) => id)
    const season = await store.currentSeason()
    const inPeriod = <T extends Game | OtherGame>(games: T[]) => filterGames(games, { period, queue: null, role: null }, clock.now(), season)
    const all = await store.modeGames(ids)
    const ranked = inPeriod(await store.games(ids)).filter(({ queue }) => queue !== 'tournament')
    const modes = modesOf(inPeriod(all), ranked, await championLabels(store, shipped))
    return {
      accounts: ticked.length,
      modes,
      // Modes that come and go are stored as well, and are not shown here.
      reason: modes ? null : all.some(({ queue }) => SHOWN_MODES.some((mode) => mode === queue)) ? 'filtered' : 'nothing',
      normals: await loading(ticked),
      names: Object.fromEntries((await store.ownLabels()).map(({ id, name }) => [id, name])),
    }
  },
})

export type ModesService = ReturnType<typeof createModes>
