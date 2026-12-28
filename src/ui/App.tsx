import { useCallback, useEffect, useRef, useState } from 'react'
import type { AppState, Champion, Filters } from '../core/types'
import { AddAccount } from './AddAccount'
import { FIRST_COUNTER_VIEW } from './counters'
import { FIRST_POOL_VIEW } from './MyChampions'
import { Bans } from './pages/Bans'
import { ChampionPage } from './pages/ChampionPage'
import { CounterPick } from './pages/CounterPick'
import { DataProblem } from './pages/DataProblem'
import { MatchupsPage } from './pages/MatchupsPage'
import { Overview } from './pages/Overview'
import { Pool } from './pages/Pool'
import { Settings } from './pages/Settings'
import { Setup } from './pages/Setup'
import { FIRST_VIEW, Statistics } from './pages/Statistics'
import { Shell, type Page } from './Shell'
import { Unsaved } from './Unsaved'
import { useEntries } from './useEntries'

const HIGHLIGHT_TIME = 8_000
/** spec: STAT-007.S1 */
const FIRST_FILTERS: Filters = { period: 'season', queue: null, role: null }

export function App() {
  const [state, setState] = useState<AppState>()
  const [page, setPage] = useState<Page>('overview')
  const [filters, setFilters] = useState(FIRST_FILTERS)
  const [view, setView] = useState(FIRST_VIEW)
  const [poolView, setPoolView] = useState(FIRST_POOL_VIEW)
  const [counterView, setCounterView] = useState(FIRST_COUNTER_VIEW)
  const entries = useEntries()
  const [champion, setChampion] = useState<Champion | null>(null)
  const [adding, setAdding] = useState(false)
  const [highlighted, setHighlighted] = useState<string | null>(null)

  const latest = useRef(0)
  const refresh = useCallback(async () => {
    const request = ++latest.current
    const answer = await window.api.getState()
    if (request === latest.current) setState(answer)
  }, [])
  useEffect(() => {
    void refresh()
    return window.api.onChange(() => void refresh())
  }, [refresh])
  useEffect(() => {
    if (highlighted === null) return
    const timer = setTimeout(() => setHighlighted(null), HIGHLIGHT_TIME)
    return () => clearTimeout(timer)
  }, [highlighted])

  if (!state) return null
  if (state.kind === 'dataProblem') return <DataProblem {...state} />
  const ready = state
  const { keyEnd, keyRejected, locale, status, accounts, sync, storage } = ready
  if (keyEnd === null) return <Setup onSaved={() => setAdding(accounts.length === 0)} />

  function select(ids: string[]) {
    void window.api.selectAccounts(ids)
    // The tick follows the click at once; the numbers follow as soon as the choice is stored.
    latest.current++
    setState({ ...ready, accounts: accounts.map((account) => ({ ...account, selected: ids.includes(account.id) })) })
  }
  const add = () => setAdding(true)
  const forPage = {
    ...{ accounts, sync, status, locale, filters },
    onFilters: setFilters,
    onAdd: add,
    onSelectAll: () => select(accounts.map(({ id }) => id)),
    onChampion(opened: Champion) {
      setChampion(opened)
      setPage('champion')
    },
  }
  const forCounters = { ...forPage, view: counterView, onView: setCounterView, entries, onPool: () => setPage('pool') }
  function showChampions() {
    setView({ ...view, grouping: 'champion', champion: null })
    setPage('statistics')
  }
  return (
    <Shell
      page={page}
      onPage={setPage}
      champion={champion}
      status={status}
      sync={sync}
      locale={locale}
      accounts={accounts}
      highlighted={highlighted}
      keyRejected={keyRejected}
      onSelect={select}
      onAdd={add}
      notice={<Unsaved entries={entries} />}
    >
      {page === 'overview' && <Overview {...forPage} onAllChampions={showChampions} />}
      {page === 'statistics' && <Statistics {...forPage} view={view} onView={setView} />}
      {page === 'champion' && champion && (
        <ChampionPage
          key={champion.id}
          {...forPage}
          champion={champion}
          opponents={view.opponents}
          onOpponents={(opponents) => setView({ ...view, opponents })}
        />
      )}
      {page === 'pool' && <Pool {...forPage} view={poolView} onView={setPoolView} />}
      {page === 'matchups' && <MatchupsPage {...forCounters} />}
      {page === 'counter' && <CounterPick {...forCounters} />}
      {page === 'bans' && <Bans {...forCounters} />}
      {page === 'settings' && (
        <Settings keyEnd={keyEnd} keyRejected={keyRejected} sources={status.sources} storage={storage} locale={locale} />
      )}
      {adding && (
        <AddAccount
          onAdded={(id, existed) => setHighlighted(existed ? id : null)}
          onClose={() => setAdding(false)}
        />
      )}
    </Shell>
  )
}
