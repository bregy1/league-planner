import { Activity, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import type { Role } from '../../core/match'
import type { Champion, Profile as PlayerProfile } from '../../core/types'
import { Accounts } from '../Accounts'
import { AddGuestAccount } from '../guests/Dialogs'
import { GuestBar, LoadGold } from '../guests/GuestBar'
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
import { Overview } from './Overview'
import { Strengths } from './Strengths'

interface Props extends Pick<TeamProps, 'status' | 'sync' | 'locale'> {
  /** The page the tab stands beside. A guest always looks like the page of the guests. spec: LOOK-002 */
  page: TeamPage | 'guests'
  open: OpenProfile
  /** It waits, as it was left, while a game that was opened from it is shown. spec: GAME-001.S2 */
  behind: boolean
  /** Something that the profile keeps has changed. */
  onChange(open: OpenProfile): void
  /** The tab goes. */
  onClose(): void
  /** Where the accounts stand in the sidebar. */
  sidebar: HTMLElement | null
  /** Opens the counter pick against this champion. spec: STAT-042.S3 */
  onCounter(role: Role, enemy: number): void
}

/** SCR-profile: a player of a team or a guest, in the form of SCR-overview or of SCR-strengths. spec: SCOUT-037, STAT-039.S4, LOOK-002 */
export function Profile({ onClose, ...props }: Props) {
  const { open, behind, status, sync } = props
  const { t } = useTranslation()
  const found = useAnswer(() => window.api.getProfile(open.player), [status, sync])
  // spec: SCOUT-008.S1. A guest is not open while a game or chat is in front, else they would never be deleted. spec: LOOK-004.S2
  useShowing([], behind && props.page === 'guests' ? [] : [open.player])
  useLayoutEffect(() => {
    if (!behind) document.querySelector('.page')?.scrollTo({ top: 0 })
  }, [])
  if (found === undefined) return null
  if (found === null) {
    return behind ? null : (
      <section className="panel">
        <h2>{t('player.gone.title')}</h2>
        <p>{t(props.page === 'guests' ? 'guests.goneNow' : 'profile.gone')}</p>
        <button className="primary" type="button" onClick={onClose}>
          {t('player.close')}
        </button>
      </section>
    )
  }
  return <Shown {...props} onClose={onClose} found={found} />
}

function Shown({ found, page, open, behind, onChange, onClose, sidebar, onCounter, status, sync, locale }: Props & { found: PlayerProfile }) {
  const { t } = useTranslation()
  const now = useNow()
  const { guest } = found
  const [adding, setAdding] = useState(false)
  const { off, filters, champion } = open
  // The same list as long as nothing changes, because the pages ask anew for another one.
  const accounts = useMemo(() => found.accounts.map((account) => ({ ...account, selected: !off.includes(account.id) })), [found, off])
  const wayBack = useWayBack(champion !== null)
  /** After another tab nothing else remembers how far it was scrolled. spec: GAME-001.S2 */
  const scrollTo = useRef((champion ?? open).top || undefined)
  /** The same for the page of the champion. */
  const championTo = useRef((champion && open.top) || undefined)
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
  const [other, enemy] = [!found.me, !found.me && !found.ours && !guest]
  const bar: BarOfProfile = { page, name: found.name, ownProgress: found.me, of }
  /** In a tab, so without a way back. spec: SCOUT-037.S8, SET-034.S1 */
  const top: BarOfProfile = {
    ...{ ...bar, takesFocus: true },
    // spec: SCOUT-008.S6 — how old what is shown is.
    hints: found.lookedAt === null ? [] : [t('teams.box.checked', { ago: ago(t, found.lookedAt, now) })],
    below: guest && <GuestBar id={open.player} name={found.name} guest={guest} locale={locale} onDeleted={onClose} />,
  }
  const strengths = { shown: open.view === 'strengths', show: (shown: boolean) => onChange({ ...open, view: shown ? 'strengths' : 'profile' }) }
  const gameTools = guest && <LoadGold id={open.player} gold={guest.gold} locale={locale} />
  const shown = { of, bar: top, other, enemy, strengths, gameTools, onShown: () => restore(scrollTo) }
  /** spec: LOOK-006 */
  const ofGuest = guest ? { onAdd: () => setAdding(true), onTakeOut: (id: string) => void window.api.removeGuestAccount(open.player, id) } : undefined
  /** spec: SCOUT-037.S3 */
  function openChampion(next: Champion, first = filters) {
    wayBack.main.current = document.querySelector('.page')
    wayBack.leave()
    onChange({ ...open, champion: { champion: next, filters: first, top: wayBack.main.current!.scrollTop } })
  }
  return (
    <>
      {sidebar && !behind && createPortal(<Accounts accounts={accounts} queue={(champion ?? open).filters.queue} onSelect={select} ofGuest={ofGuest} />, sidebar)}
      {adding && !behind && <AddGuestAccount guest={{ id: open.player, name: found.name }} region={found.accounts[0]!.region} onClose={() => setAdding(false)} />}
      {champion && (
        <Activity mode={behind ? 'hidden' : 'visible'}>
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
            profile={{ of, bar, other, enemy, strengths, onShown: () => restore(championTo) }}
          />
        </Activity>
      )}
      {/* It stays behind the page of a champion, so that it is as it was left afterwards. */}
      <Activity mode={champion || behind ? 'hidden' : 'visible'}>
        {strengths.shown ? (
          <Strengths {...forPage} onChampion={openChampion} onCounter={onCounter} profile={shown} />
        ) : (
          <Overview {...forPage} onChampion={openChampion} profile={shown} />
        )}
      </Activity>
    </>
  )
}
