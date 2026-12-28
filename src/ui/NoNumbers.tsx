import { useTranslation } from 'react-i18next'
import type { Champion, EmptyReason } from '../core/types'
import type { PageProps } from './PageBar'
import { progress } from './SyncStatus'

interface Props extends Pick<PageProps, 'sync' | 'locale' | 'filters' | 'onAdd' | 'onSelectAll' | 'onFilters'> {
  reason: EmptyReason
  /** Whose page is empty. */
  champion?: Champion
}

/** Says why there are no numbers, and what to do. spec: STAT-006, STAT-007.S6, STAT-016.S3 */
export function NoNumbers({ reason, champion, sync, locale, filters, onAdd, onSelectAll, onFilters }: Props) {
  const { t } = useTranslation()
  const showAll = ['stat.empty.showAll', () => onFilters({ period: 'all', queue: null, role: null })]
  const filtered = filters.period !== 'all' || filters.queue !== null || filters.role !== null
  const text = reason === 'champion' ? 'champion.empty' : `stat.empty.${reason}`
  const [label, act] = {
    noAccount: ['account.add', onAdd],
    noneTicked: ['stat.empty.tickAll', onSelectAll],
    notLoaded: ['sync.start', () => void window.api.update()],
    filtered: showAll,
    // The champion may also have been played by accounts that are not ticked.
    champion: filtered ? showAll : [],
    loading: [],
    noGames: [],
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
