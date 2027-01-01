import { Fragment, type ReactNode, type Ref } from 'react'
import { useTranslation } from 'react-i18next'
import type { QueueName } from '../core/match'
import type { Account, SourceStatus, Status, SyncState, UpdateState } from '../core/types'
import { Accounts } from './Accounts'
import { KeyForm } from './KeyForm'
import { PageSymbol } from './PageSymbol'
import { SyncStatus } from './SyncStatus'
import { ago, wholeNumber } from './time'
import { UpdateReady } from './Updates'
import { useNow } from './useNow'

/** spec: SCOUT-021 */
export const TEAM_PAGES = ['teams', 'facts', 'synergies', 'matches', 'labels', 'maths'] as const
export type TeamPage = (typeof TEAM_PAGES)[number]
export type SoloPage = 'overview' | 'strengths' | 'pool' | 'counter' | 'blind' | 'reality'
export type Page = SoloPage | TeamPage | 'settings'
export type Area = 'solo' | 'team'

/** The sidebar: the pages of each area, by group. */
const GROUPS: Record<Area, { name: string; pages: readonly Page[] }[]> = {
  solo: [
    { name: 'analyse', pages: ['overview', 'strengths'] },
    { name: 'champions', pages: ['pool', 'counter', 'blind'] },
    { name: 'me', pages: ['reality'] },
  ],
  team: [
    { name: 'prepare', pages: ['teams', 'facts', 'synergies', 'matches'] },
    { name: 'library', pages: ['labels', 'maths'] },
  ],
}

interface Props {
  page: Page
  /** A player in a tab or the live match has taken its place, so no page is the open one. */
  inTab: boolean
  /** A page was chosen here, and not by a button inside a page. */
  onPage(page: Page): void
  area: Area
  /** Opens the page shown there last. */
  onArea(area: Area): void
  /** The entry of the live match, above the pages of the area Team. spec: MATCH-013 */
  live: ReactNode
  status: Status
  sync: SyncState
  update: UpdateState
  /** The own AI is answering. */
  aiWriting: boolean
  locale: string
  accounts: Account[]
  /** The queue filter of the page. spec: ACC-007 */
  queue: QueueName | null
  highlighted: string | null
  keyRejected: boolean
  alwaysAskKey: boolean
  /** The entry about the ended key was clicked. spec: SET-003.S2 */
  onKey(): void
  onSelect(ids: string[]): void
  onAdd(): void
  /** Lies over the bottom of any page. */
  notice: ReactNode
  /** The part that scrolls. */
  main: Ref<HTMLElement>
  /** Where an open profile puts the accounts of its player. */
  profileAccounts: Ref<HTMLDivElement>
  children: ReactNode
}

/** SCR-shell. spec: SET-003, SET-005, SET-012, SET-030, SCOUT-021, ASK-008 */
export function Shell(props: Props) {
  const { page, inTab, onPage, area, onArea, live, status, sync, update, aiWriting, locale, accounts, queue, highlighted, keyRejected, alwaysAskKey, onKey, onSelect, onAdd, notice, main, profileAccounts, children } = props
  const { t } = useTranslation()
  // Said once: by the notice, or by the entry about the key. spec: SET-003.S1
  const sources = keyRejected ? status.sources.filter(({ source }) => source !== 'riot') : status.sources
  const entry = (target: Page, className?: string) => (
    <button
      key={target}
      className={className}
      type="button"
      data-page={target}
      aria-current={page === target && !inTab ? 'page' : undefined}
      onClick={() => onPage(target)}
    >
      <PageSymbol page={target} />
      <span>{t(`nav.${target}`)}</span>
    </button>
  )
  return (
    <div className="shell" data-area={area}>
      <nav className="side" aria-label={t('nav.label')}>
        <div className="areas" role="group" aria-label={t('nav.area')}>
          {(['solo', 'team'] as const).map((each) => (
            <button key={each} type="button" aria-pressed={area === each} onClick={() => onArea(each)}>
              {t(`nav.${each}`)}
            </button>
          ))}
        </div>
        {area === 'team' && live}
        {GROUPS[area].map(({ name, pages }) => (
          <Fragment key={name}>
            <h2>{t(`nav.${name}`)}</h2>
            {pages.map((each) => entry(each, 'nav'))}
          </Fragment>
        ))}
        {area === 'solo' ? (
          <Accounts accounts={accounts} queue={queue} highlighted={highlighted} onSelect={onSelect} onAdd={onAdd} />
        ) : (
          // spec: SCOUT-021.S2
          <div ref={profileAccounts} className="profileAccounts" />
        )}
      </nav>
      <main ref={main} className="page" data-page={page}>
        {keyRejected && alwaysAskKey && (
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
        {keyRejected && !alwaysAskKey && (
          <button type="button" className="source keyHint" data-state="failing" onClick={onKey}>
            {t('key.hint')}
          </button>
        )}
        {sources.map((source) => (
          <SourceLine key={source.source} source={source} />
        ))}
        <SyncStatus sync={sync} locale={locale} />
        <UpdateReady update={update} aiWriting={aiWriting} />
        <span className="statusLinks">
          <button type="button" disabled={sync.running} onClick={() => void window.api.update()}>
            {t('sync.start')}
          </button>
          {entry('settings')}
        </span>
      </footer>
    </div>
  )
}

function SourceLine({ source }: { source: SourceStatus }) {
  const { t } = useTranslation()
  const now = useNow()
  const at = source.state === 'failing' ? source.lastErrorAt : source.lastSuccessAt
  const name = t(`source.${source.source}`)
  const line = t(`source.line.${source.state}`, { reason: t(`problem.${source.lastError}`), ago: at === null ? '' : ago(t, at, now) })
  // spec: SET-005.S4 — in a narrow window only the name of a source without a problem is seen.
  return (
    <span className="source" data-state={source.state} title={`${name} ${line}`}>
      {name}
      <span className="how">
        {' '}
        {line}
        {source.state === 'failing' &&
          source.lastSuccessAt !== null &&
          t('source.line.lastSuccess', { ago: ago(t, source.lastSuccessAt, now) })}
      </span>
    </span>
  )
}
