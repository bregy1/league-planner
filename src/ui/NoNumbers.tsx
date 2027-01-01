import { useTranslation } from 'react-i18next'
import type { Champion, EmptyReason } from '../core/types'
import type { PageProps } from './PageBar'
import { progress } from './SyncStatus'

interface Props extends Pick<PageProps, 'sync' | 'locale' | 'filters' | 'onAdd' | 'onSelectAll' | 'onFilters'> {
  /** `noOpponent`: there are games, but on SCR-strengths nobody to compare them with. spec: STAT-039.S6 */
  reason: EmptyReason | 'noOpponent'
  /** Whose page is empty. */
  champion?: Champion
  /** Of a player of a team, for whom nothing is added or checked here (SCOUT-037.S7). */
  ofProfile?: boolean
}

/** Says why there are no numbers, and what to do. spec: STAT-006, STAT-007.S6, STAT-016.S3 */
export function NoNumbers({ reason, champion, ofProfile = false, sync, locale, filters, onAdd, onSelectAll, onFilters }: Props) {
  const { t } = useTranslation()
  const showAll = ['stat.empty.showAll', () => onFilters({ period: 'all', queue: null, role: null })]
  const filtered = filters.period !== 'all' || filters.queue !== null || filters.role !== null
  const theirs = ofProfile && ['noAccount', 'loading', 'noGames'].includes(reason)
  const text = reason === 'champion' ? 'champion.empty' : `${theirs ? 'profile' : 'stat'}.empty.${reason}`
  const [label, act] = {
    noAccount: ofProfile ? [] : ['account.add', onAdd],
    noneTicked: ['stat.empty.tickAll', onSelectAll],
    notLoaded: ['sync.start', () => void window.api.update()],
    waits: ['sync.start', () => void window.api.update()],
    filtered: showAll,
    // The champion may also have been played by accounts that are not ticked.
    champion: filtered ? showAll : [],
    loading: [],
    noGames: [],
    noOpponent: [],
  }[reason] as [string, () => void] | []
  return (
    <section className="panel">
      <h2>{t(`${text}.title`, { name: champion?.name })}</h2>
      <p>{t(text, { name: champion?.name, progress: sync.open > 0 ? progress(t, sync, locale) : '' })}</p>
      {label && (
        <button className="primary" type="button" onClick={act}>
          {t(label)}
        </button>
      )}
    </section>
  )
}
