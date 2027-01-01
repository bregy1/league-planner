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
import { Overview } from './Overview'
import { Strengths } from './Strengths'

const VIEWS = ['profile', 'strengths'] as const

interface Props extends TeamProps {
  /** The page the tab stands beside. */
  page: TeamPage
  open: OpenProfile
  /** Something that the profile keeps has changed. */
  onChange(open: OpenProfile): void
  /** To the page; the tab stays. */
  onBack(): void
  /** The tab goes. */
  onClose(): void
  /** Where the accounts stand in the sidebar. */
  sidebar: HTMLElement | null
  /** Opens the counter pick against this champion. spec: STAT-042.S3 */
  onCounter(role: Role, enemy: number): void
}

/** SCR-profile: a player of a team, in the form of SCR-overview or of SCR-strengths. spec: SCOUT-037, STAT-039.S4 */
export function Profile(props: Props) {
  const { open, onClose, status, sync } = props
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

function Shown({ found, page, open, onChange, onBack, onClose, sidebar, onCounter, status, sync, locale }: Props & { found: PlayerProfile }) {
  const { t } = useTranslation()
  const now = useNow()
  const { off, filters, champion } = open
  // The same list as long as nothing changes, because the pages ask anew for another one.
  const accounts = useMemo(() => found.accounts.map((account) => ({ ...account, selected: !off.includes(account.id) })), [found, off])
  const wayBack = useWayBack(champion !== null)
  /** Set when the profile begins with a champion open, after another tab: then nothing else remembers where it was. */
  const scrollTo = useRef(champion?.top)
  function restore() {
    if (scrollTo.current === undefined) return
    document.querySelector('.page')!.scrollTop = scrollTo.current
    scrollTo.current = undefined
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
  /** spec: SCOUT-037.S8, SCOUT-023.S2 */
  const top: BarOfProfile = {
    ...{ ...bar, takesFocus: true, name: undefined, inside: found.name, onBack },
    // spec: SCOUT-008.S6 — how old what is shown is.
    hints: found.lookedAt === null ? [] : [t('teams.box.checked', { ago: ago(t, found.lookedAt, now) })],
    beside: (
      <span className="toggle" role="group" aria-label={t('strengths.pages')}>
        {VIEWS.map((view) => (
          <button key={view} type="button" aria-pressed={view === open.view} onClick={() => onChange({ ...open, view })}>
            {t(`strengths.view.${view}`)}
          </button>
        ))}
      </span>
    ),
    ownFilter: (
      <button type="button" aria-label={t('player.close')} title={t('player.close')} onClick={onClose}>
        <span aria-hidden="true">×</span>
      </button>
    ),
  }
  /** spec: SCOUT-037.S3 */
  function openChampion(next: Champion, first = filters) {
    wayBack.main.current = document.querySelector('.page')
    wayBack.leave()
    onChange({ ...open, champion: { champion: next, filters: first, top: wayBack.main.current!.scrollTop } })
  }
  return (
    <>
      {sidebar && createPortal(<Accounts accounts={accounts} queue={(champion ?? open).filters.queue} onSelect={select} />, sidebar)}
      {champion && (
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
          profile={{ of, bar, other }}
        />
      )}
      {/* It stays behind the page of a champion, so that it is as it was left afterwards. */}
      <Activity mode={champion ? 'hidden' : 'visible'}>
        {open.view === 'strengths' ? (
          <Strengths {...forPage} onChampion={openChampion} onCounter={onCounter} profile={{ of, bar: top, other, onShown: restore }} />
        ) : (
          <Overview {...forPage} onChampion={openChampion} profile={{ of, bar: top, other, onShown: restore }} />
        )}
      </Activity>
    </>
  )
}
