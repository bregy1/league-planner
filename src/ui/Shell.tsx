import type { ReactNode, Ref } from 'react'
import { useTranslation } from 'react-i18next'
import type { QueueName } from '../core/match'
import type { Sharing } from '../core/sharing'
import type { Account, Fetching, Status, SyncState, UpdateState } from '../core/types'
import { Accounts } from './Accounts'
import { FetchingSign, useSteady } from './FetchingSign'
import { ForOthersLater, ForOthersQuestion } from './ForOthers'
import { KeyForm } from './KeyForm'
import { PageSymbol } from './PageSymbol'
import { SourcesEntry } from './SourcesEntry'
import { SyncStatus } from './SyncStatus'
import { wholeNumber } from './time'
import { UpdateReady } from './Updates'

/** spec: SCOUT-021 */
export const TEAM_PAGES = ['teams', 'facts', 'synergies', 'matches', 'labels', 'ai', 'docs', 'about'] as const
export type TeamPage = (typeof TEAM_PAGES)[number]
export type SoloPage = 'overview' | 'guests' | 'strengths' | 'pool' | 'counter' | 'blind' | 'live' | 'modes' | 'reality'
export type Page = SoloPage | TeamPage | 'settings'
export type Area = 'solo' | 'team'
const LIBRARY: readonly Page[] = ['docs', 'about']
/** These stand in the sidebar of both areas, and opening one leaves the area as it is. spec: SET-031.S4, ASK-012.S2 */
const IN_BOTH: readonly Page[] = ['ai', ...LIBRARY, 'settings']
/** The area that is in front once `page` is opened from `now`. */
export const areaOf = (page: Page, now: Area): Area => (IN_BOTH.includes(page) ? now : TEAM_PAGES.some((each) => each === page) ? 'team' : 'solo')

/** The pages of each area, with a thin line between two groups. */
const GROUPS: Record<Area, readonly (readonly Page[])[]> = {
  solo: [
    ['overview', 'guests', 'strengths', 'modes', 'reality'],
    ['pool', 'counter', 'blind', 'live'],
    ['ai'],
  ],
  team: [['teams', 'facts', 'synergies', 'matches'], ['ai']],
}
/** Their numbers change with the ticked accounts, in a chat those of "My profile". spec: SCOUT-021.S4 */
const COUNT_ACCOUNTS: readonly Page[] = ['overview', 'strengths', 'pool', 'counter', 'blind', 'live', 'modes', 'reality', 'ai']

interface Props {
  page: Page
  /** A player in a tab or the live match has taken its place, so no page is the open one. */
  inTab: boolean
  /** A guest is in front: the sidebar has their accounts, and the page their colour. spec: LOOK-002.S3 */
  ofGuest: boolean
  /** A page was chosen here, and not by a button inside a page. */
  onPage(page: Page): void
  area: Area
  /** Opens the page shown there last. */
  onArea(area: Area): void
  /** The entry of the live match, above the pages of the area Team. spec: MATCH-013 */
  live: ReactNode
  status: Status
  /** spec: SET-028 */
  fetching: Fetching | null
  /** The entry of the sources was clicked. spec: SET-005.S5 */
  onSources(): void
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
  /** Null without a code. */
  sharing: Sharing | null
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

/** SCR-shell. spec: SET-003, SET-005, SET-012, SET-028, SET-030, SCOUT-021, ASK-008 */
export function Shell(props: Props) {
  const { page, inTab, ofGuest, onPage, area, onArea, live, status, fetching, onSources, sync, update, aiWriting, locale, accounts, queue, highlighted, keyRejected, alwaysAskKey, sharing, onKey, onSelect, onAdd, notice, main, profileAccounts, children } = props
  const { t } = useTranslation()
  // Held here, because the sign changes its place with the progress it stands beside.
  const shown = useSteady(fetching)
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
        {/* spec: SCOUT-021.S3 */}
        <div className="sideBox ofArea">
          <div className="areas" role="group" aria-label={t('nav.area')}>
            {(['solo', 'team'] as const).map((each) => (
              <button key={each} type="button" aria-pressed={area === each} onClick={() => onArea(each)}>
                {t(`nav.${each}`)}
              </button>
            ))}
          </div>
          {area === 'team' && live}
          {GROUPS[area].map((pages) => (
            <div key={pages[0]} className="navGroup">
              {pages.map((each) => entry(each, 'nav'))}
            </div>
          ))}
        </div>
        {area === 'team' || ofGuest ? (
          // spec: SCOUT-021.S2
          <div ref={profileAccounts} className="profileAccounts" />
        ) : (
          COUNT_ACCOUNTS.includes(page) && <Accounts accounts={accounts} queue={queue} highlighted={highlighted} onSelect={onSelect} onAdd={onAdd} />
        )}
        <div className="sideBox library">
          <h2>{t('nav.library')}</h2>
          {(area === 'team' ? (['labels', ...LIBRARY] as const) : LIBRARY).map((each) => entry(each, 'nav'))}
        </div>
      </nav>
      <main ref={main} className="page" data-page={ofGuest ? 'guests' : page}>
        {keyRejected && alwaysAskKey && (
          <section className="panel ended">
            <h2 role="alert">{t('key.expired')}</h2>
            <KeyForm focus={false} />
          </section>
        )}
        {children}
      </main>
      <div className="notices">
        {notice}
        <ForOthersQuestion forOthers={sharing?.forOthers} locale={locale} />
      </div>
      <footer className="status" aria-label={t('status.label')}>
        {/* Beside the buttons, not around them: they stay where they are when this takes two lines. spec: SET-028.S5 */}
        <div className="statusFacts">
          <span>{status.patch ? t('status.patch', { patch: status.patch }) : t('status.patch.unknown')}</span>
          <span>{t('status.matches', { count: status.storedMatches, n: wholeNumber(locale, status.storedMatches) })}</span>
          {keyRejected && !alwaysAskKey && (
            <button type="button" className="source keyHint" data-state="failing" onClick={onKey}>
              {/* spec: TEAM-014 */}
              {t(sharing !== null && sharing.problem === null ? 'key.hint.shared' : 'key.hint')}
            </button>
          )}
          {/* Said once: by the notice, or by the entry about the key. spec: SET-003.S1 */}
          <SourcesEntry sources={status.sources} withoutRiot={keyRejected} onOpen={onSources} />
          <SyncStatus sync={sync} locale={locale} sign={shown && <FetchingSign shown={shown} locale={locale} />} waitsSince={sharing?.waitsSince ?? null} />
          <ForOthersLater forOthers={sharing?.forOthers} locale={locale} />
          <UpdateReady update={update} aiWriting={aiWriting} locale={locale} />
        </div>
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
