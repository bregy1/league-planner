import { Activity, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import type { Role } from '../../core/match'
import type { Champion, Profile as PlayerProfile } from '../../core/types'
import { Accounts } from '../Accounts'
import type { BarOfProfile, PageProps } from '../PageBar'
import { PageName } from '../PageName'
import type { TeamPage } from '../Shell'
import type { OpenProfile, TeamProps } from '../teams'
import { ago } from '../time'
import { useAnswer } from '../useAnswer'
import { useNow } from '../useNow'
import { useShowing } from '../useShowing'
import { useWayBack } from '../useWayBack'
import { ChampionPage } from './ChampionPage'
import { GamePage, type OpenGame } from './GamePage'
import { Overview } from './Overview'
import { Strengths } from './Strengths'

interface Props extends TeamProps {
  /** The page the tab stands beside. */
  page: TeamPage
  open: OpenProfile
  /** Something that the profile keeps has changed. */
  onChange(open: OpenProfile): void
  /** The tab goes. */
  onClose(): void
  /** Where the accounts stand in the sidebar. */
  sidebar: HTMLElement | null
  /** Opens the counter pick against this champion. spec: STAT-042.S3 */
  onCounter(role: Role, enemy: number): void
}

/** SCR-profile: a player of a team, in the form of SCR-overview or of SCR-strengths. spec: SCOUT-037, STAT-039.S4 */
export function Profile({ onClose, ...props }: Props) {
  const { open, status, sync } = props
  const { t } = useTranslation()
  const found = useAnswer(() => window.api.getProfile(open.player), [status, sync])
  // spec: SCOUT-008.S1
  useShowing([], [open.player])
  useLayoutEffect(() => {
    document.querySelector('.page')?.scrollTo({ top: 0 })
  }, [])
  if (found === undefined) return null
  if (found === null) {
    return (
      <section className="panel">
        <h2>{t('player.gone.title')}</h2>
        <p>{t('profile.gone')}</p>
        <button className="primary" type="button" onClick={onClose}>
          {t('player.close')}
        </button>
      </section>
    )
  }
  return <Shown {...props} found={found} />
}

function Shown({ found, page, open, onChange, sidebar, onCounter, status, sync, locale }: Omit<Props, 'onClose'> & { found: PlayerProfile }) {
  const { t } = useTranslation()
  const now = useNow()
  const { off, filters, champion, game } = open
  // The same list as long as nothing changes, because the pages ask anew for another one.
  const accounts = useMemo(() => found.accounts.map((account) => ({ ...account, selected: !off.includes(account.id) })), [found, off])
  const wayBack = useWayBack(champion !== null)
  const gameBack = useWayBack(game !== null)
  /** Set when the profile begins with a champion or a game open, after another tab: then nothing else remembers where it was. */
  const scrollTo = useRef((champion ?? game)?.top)
  /** The same for the page of the champion, when a game is open over it. */
  const championTo = useRef(champion && game ? game.top : undefined)
  function restore(to: { current: number | undefined }) {
    if (to.current === undefined) return
    document.querySelector('.page')!.scrollTop = to.current
    to.current = undefined
  }
  // The tab says the same.
  useEffect(() => {
    if (found.name !== open.name) onChange({ ...open, name: found.name })
  }, [found.name])

  const select = (ids: string[]) => onChange({ ...open, off: found.accounts.map(({ id }) => id).filter((id) => !ids.includes(id)) })
  const forPage: PageProps = {
    ...{ accounts, sync, status, locale, filters },
    onFilters: (next) => onChange({ ...open, filters: next }),
    // Nothing is added from a profile.
    onAdd: () => {},
    onSelectAll: () => onChange({ ...open, off: [] }),
    onSelectOnly: (id) => select([id]),
  }
  const of = { player: open.player, off }
  const other = !found.me
  const bar: BarOfProfile = { page, name: found.name, ownProgress: found.me, of }
  /** In a tab, so without a way back. spec: SCOUT-037.S8, SET-034.S1 */
  const top: BarOfProfile = {
    ...{ ...bar, takesFocus: true },
    // spec: SCOUT-008.S6 — how old what is shown is.
    hints: found.lookedAt === null ? [] : [t('teams.box.checked', { ago: ago(t, found.lookedAt, now) })],
  }
  const strengths = { shown: open.view === 'strengths', show: (shown: boolean) => onChange({ ...open, view: shown ? 'strengths' : 'profile' }) }
  const shown = { of, bar: top, other, strengths, onShown: () => restore(scrollTo) }
  /** spec: SCOUT-037.S3 */
  function openChampion(next: Champion, first = filters) {
    wayBack.main.current = document.querySelector('.page')
    wayBack.leave()
    onChange({ ...open, champion: { champion: next, filters: first, top: wayBack.main.current!.scrollTop } })
  }
  /** spec: GAME-001.S2 */
  function openGame(next: OpenGame) {
    gameBack.main.current = document.querySelector('.page')
    gameBack.leave()
    onChange({ ...open, game: { ...next, top: gameBack.main.current!.scrollTop } })
  }
  return (
    <>
      {sidebar && createPortal(<Accounts accounts={accounts} queue={(champion ?? open).filters.queue} onSelect={select} />, sidebar)}
      {game && (
        <GamePage
          {...{ of, accounts, status, sync, locale }}
          open={game}
          onOpen={(next) => onChange({ ...open, game: { ...game, ...next } })}
          from={page}
          name={champion?.champion.name ?? found.name}
          onBack={() => onChange({ ...open, game: null })}
        />
      )}
      {champion && (
        <Activity mode={game ? 'hidden' : 'visible'}>
          <ChampionPage
            key={champion.champion.id}
            {...forPage}
            champion={champion.champion}
            from={page}
            onBack={() => onChange({ ...open, champion: null })}
            filters={champion.filters}
            onFilters={(next) => onChange({ ...open, champion: { ...champion, filters: next } })}
            opponents={open.opponents}
            onOpponents={(opponents) => onChange({ ...open, opponents })}
            profile={{ of, bar, other, strengths, onShown: () => restore(championTo) }}
            onGame={openGame}
          />
        </Activity>
      )}
      {/* It stays behind the page of a champion, so that it is as it was left afterwards. */}
      <Activity mode={champion || game ? 'hidden' : 'visible'}>
        {strengths.shown ? (
          <Strengths {...forPage} onChampion={openChampion} onCounter={onCounter} profile={shown} />
        ) : (
          <Overview {...forPage} onChampion={openChampion} onGame={openGame} profile={shown} />
        )}
      </Activity>
    </>
  )
}
