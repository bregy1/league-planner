import { useTranslation } from 'react-i18next'
import { QUEUES, ROLES } from '../core/match'
import { PERIODS, type Account, type Empty, type Filters, type Scope, type Status, type SyncState } from '../core/types'
import { Choice } from './Choice'
import { progress } from './SyncStatus'
import { count, date } from './time'

/** What every page with numbers gets. */
export interface PageProps {
  accounts: Account[]
  sync: SyncState
  status: Status
  locale: string
  filters: Filters
  onFilters(filters: Filters): void
  onAdd(): void
  onSelectAll(): void
}

/** Missing pictures get another try with every answer of Data Dragon and with every update. */
export function pictureAttempt({ sources }: Status, { lastAt }: SyncState): string {
  return `${sources.find(({ source }) => source === 'dataDragon')?.lastSuccessAt} ${lastAt}`
}

interface Props extends Pick<PageProps, 'sync' | 'locale' | 'filters' | 'onFilters'> {
  title: string
  scope: Empty | (Scope & { kind: 'numbers' })
  withRole?: boolean
}

/** Title, whose games, and the filters this page uses. spec: STAT-001.S3, STAT-007 */
export function PageBar({ title, scope, sync, locale, filters, onFilters, withRole = false }: Props) {
  const { t } = useTranslation()
  return (
    <header className="bar">
      <h1>{title}</h1>
      {scope.kind === 'numbers' && (
        <p className="hint">
          {t('stat.accounts', { count: scope.accounts })}, {t('stat.games', count(locale, scope.games))}{' '}
          {t('stat.since', { date: date(locale, scope.since) })}
        </p>
      )}
      {sync.open > 0 && <p className="hint">{progress(t, sync, locale)}</p>}
      <div className="filters">
        <Choice
          label={t('filter.period')}
          value={filters.period}
          options={PERIODS.map((period) => [period, t(`filter.period.${period}`)])}
          onChange={(period) => onFilters({ ...filters, period })}
        />
        <Choice
          label={t('filter.queue')}
          value={filters.queue ?? ''}
          options={[['', t('filter.queue.all')], ...QUEUES.map((queue) => [queue, t(`queue.${queue}`)] as const)]}
          onChange={(queue) => onFilters({ ...filters, queue: queue || null })}
        />
        {withRole && (
          <Choice
            label={t('filter.role')}
            value={filters.role ?? ''}
            options={[['', t('filter.role.all')], ...ROLES.map((role) => [role, t(`role.${role}`)] as const)]}
            onChange={(role) => onFilters({ ...filters, role: role || null })}
          />
        )}
      </div>
    </header>
  )
}
