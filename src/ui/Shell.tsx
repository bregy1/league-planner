import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Account, Champion, SourceStatus, Status, SyncState } from '../core/types'
import { Accounts } from './Accounts'
import { KeyForm } from './KeyForm'
import { SyncStatus } from './SyncStatus'
import { ago, wholeNumber } from './time'
import { useNow } from './useNow'

export type Page = 'overview' | 'statistics' | 'champion' | 'pool' | 'matchups' | 'counter' | 'bans' | 'settings'

interface Props {
  page: Page
  onPage(page: Page): void
  /** The champion opened last (STAT-015.S3). */
  champion: Champion | null
  status: Status
  sync: SyncState
  locale: string
  accounts: Account[]
  highlighted: string | null
  keyRejected: boolean
  onSelect(ids: string[]): void
  onAdd(): void
  /** Lies over the bottom of any page. */
  notice: ReactNode
  children: ReactNode
}

/** SCR-shell. spec: SET-003, SET-005 */
export function Shell(props: Props) {
  const { page, onPage, champion, status, sync, locale, accounts, highlighted, keyRejected, onSelect, onAdd, notice, children } = props
  const { t } = useTranslation()
  const link = (target: Page) => ({
    type: 'button' as const,
    'aria-current': page === target ? ('page' as const) : undefined,
    onClick: () => onPage(target),
  })
  return (
    <div className="shell">
      <nav className="side" aria-label={t('nav.label')}>
        <h2>{t('nav.analyse')}</h2>
        <button className="nav" {...link('overview')}>
          {t('nav.overview')}
        </button>
        <button className="nav" {...link('statistics')}>
          {t('nav.statistics')}
        </button>
        <h2>{t('nav.champions')}</h2>
        <button className="nav" {...link('pool')}>
          {t('nav.pool')}
        </button>
        {champion && (
          <button className="nav sub" {...link('champion')}>
            {champion.name}
          </button>
        )}
        <button className="nav" {...link('matchups')}>
          {t('nav.matchups')}
        </button>
        <h2>{t('nav.inGame')}</h2>
        <button className="nav" {...link('counter')}>
          {t('nav.counter')}
        </button>
        <button className="nav" {...link('bans')}>
          {t('nav.bans')}
        </button>
        <Accounts accounts={accounts} highlighted={highlighted} onSelect={onSelect} onAdd={onAdd} />
      </nav>
      <main className="page">
        {keyRejected && (
          <section className="panel ended">
            <h2 role="alert">{t('key.expired')}</h2>
            <KeyForm focus={false} />
          </section>
        )}
        {children}
      </main>
      {notice}
      <footer className="status" aria-label={t('status.label')}>
        <span>{status.patch ? t('status.patch', { patch: status.patch }) : t('status.patch.unknown')}</span>
        <span>{t('status.matches', { count: status.storedMatches, n: wholeNumber(locale, status.storedMatches) })}</span>
        {status.sources.map((source) => (
          <SourceLine key={source.source} source={source} />
        ))}
        <SyncStatus sync={sync} locale={locale} />
        <span className="statusLinks">
          <button type="button" disabled={sync.running} onClick={() => void window.api.update()}>
            {t('sync.start')}
          </button>
          <button {...link('settings')}>{t('nav.settings')}</button>
        </span>
      </footer>
    </div>
  )
}

function SourceLine({ source }: { source: SourceStatus }) {
  const { t } = useTranslation()
  const now = useNow()
  const at = source.state === 'failing' ? source.lastErrorAt : source.lastSuccessAt
  return (
    <span className="source" data-state={source.state}>
      {t(`source.line.${source.state}`, {
        name: t(`source.${source.source}`),
        reason: t(`problem.${source.lastError}`),
        ago: at === null ? '' : ago(t, at, now),
      })}
      {source.state === 'failing' &&
        source.lastSuccessAt !== null &&
        t('source.line.lastSuccess', { ago: ago(t, source.lastSuccessAt, now) })}
    </span>
  )
}
