import { useTranslation } from 'react-i18next'
import type { EmptyReason } from '../core/types'
import type { PageProps } from './PageBar'
import { progress } from './SyncStatus'

interface Props extends Pick<PageProps, 'sync' | 'locale' | 'onAdd' | 'onSelectAll' | 'onFilters'> {
  reason: EmptyReason
}

/** Says why there are no numbers, and what to do. spec: STAT-006, STAT-007.S6 */
export function NoNumbers({ reason, sync, locale, onAdd, onSelectAll, onFilters }: Props) {
  const { t } = useTranslation()
  const [label, act] = {
    noAccount: ['account.add', onAdd],
    noneTicked: ['stat.empty.tickAll', onSelectAll],
    notLoaded: ['sync.start', () => void window.api.update()],
    filtered: ['stat.empty.showAll', () => onFilters({ period: 'all', queue: null, role: null })],
    loading: [],
    noGames: [],
  }[reason] as [string, () => void] | []
  return (
    <section className="panel">
      <h2>{t(`stat.empty.${reason}.title`)}</h2>
      <p>{t(`stat.empty.${reason}`, { progress: sync.open > 0 ? progress(t, sync, locale) : '' })}</p>
      {label && (
        <button className="primary" type="button" onClick={act}>
          {t(label)}
        </button>
      )}
    </section>
  )
}
