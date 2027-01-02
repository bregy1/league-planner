import { useEffect, useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { QUEUES, ROLES } from '../core/match'
import { type Account, type Champion, type Empty, type Filters, type ProfileChoice, type Scope, type Status, type SyncState } from '../core/types'
import { Artwork } from './Champion'
import { Choice } from './Choice'
import { PageName } from './PageName'
import { PeriodChoice, SeasonOffer } from './Period'
import type { StrengthsView } from './profile/AllAccounts'
import type { Page } from './Shell'
import { progress } from './SyncStatus'
import { stays } from './stays'
import { count, date } from './time'
import { useAnswer } from './useAnswer'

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
  /** Ticks this account alone. */
  onSelectOnly(id: string): void
}

/** What a page with own champions gets. */
export interface OpensChampions {
  /** Opens the page of the champion (STAT-015). It begins with these filters, or with those of the page it is opened from. */
  onChampion(champion: Champion, filters?: Filters): void
}

/** Missing pictures get another try with every answer of Data Dragon and with every update. */
export function pictureAttempt({ sources }: Status, { lastAt }: SyncState): string {
  return `${sources.find(({ source }) => source === 'dataDragon')?.lastSuccessAt} ${lastAt}`
}

export const ALL_FILTERS = ['period', 'queue', 'role'] as const satisfies (keyof Filters)[]

/** What a page of a profile gets. spec: SCOUT-037 */
export interface OfProfile {
  of: ProfileChoice
  bar: BarOfProfile
  /** Somebody else than the one using the app, so the texts do not say "my" or "your". */
  other: boolean
  /** An enemy, who gets no advice. spec: STAT-046.S11 */
  enemy: boolean
  /** At the last games. */
  gameTools?: ReactNode
  /** Profile or strengths. spec: STAT-039.S4 */
  strengths: StrengthsView
  /** The numbers stand on the page, at first or again after it was hidden. */
  onShown?(): void
}

/** What a profile changes at the head of a page. */
export type BarOfProfile = Pick<Props, 'page' | 'name' | 'inside' | 'onBack' | 'hints' | 'ownFilter' | 'ownProgress' | 'takesFocus' | 'of' | 'below'>

interface Props extends Pick<PageProps, 'accounts' | 'sync' | 'status' | 'locale' | 'filters' | 'onFilters'> {
  page: Page
  /** Whose profile this is. Without it, the own accounts. */
  of?: ProfileChoice
  /** See `PageName`. */
  name?: string
  /** Not on a profile of somebody else: the progress is that of the own accounts. */
  ownProgress?: boolean
  /** What is open inside this page, and the way back to where it was opened (STAT-015.S3, SET-034). */
  inside?: string
  onBack?(): void
  scope?: Empty | (Scope & { kind: 'numbers' })
  /** What a page without a scope says about its numbers. */
  hints?: string[]
  /** The filters this page uses. */
  filterBy?: readonly (keyof Filters)[]
  /** Another filter that only this page has. */
  ownFilter?: ReactNode
  /** Which games count, on a page where the filters do not decide it. */
  counted?: string
  /** Whose large picture leads into the page (STAT-021). */
  picture?: Champion | null
  /** The page was opened by a button that is gone now, so the keyboard goes on from the title. */
  takesFocus?: boolean
  /** Whose numbers these are, or the key numbers. */
  children?: ReactNode
  /** Between the head and the tabs. */
  below?: ReactNode
  /** Directly below the head. */
  tabs?: ReactNode
}

/** Name, whose games, and the filters this page uses. spec: STAT-001.S3, STAT-007, STAT-021 */
export function PageBar(props: Props) {
  const { page, name, ownProgress = true, inside, onBack, scope, hints = [], counted, sync, status, locale, filters, onFilters, picture, takesFocus = false, children, below, tabs } = props
  const { filterBy = ['period', 'queue'], ownFilter, accounts, of } = props
  const dated = filterBy.includes('period')
  /** spec: STAT-032 */
  const seasons =
    useAnswer(async () => (dated ? window.api.getSeasons(of) : null), [dated, of?.player, of?.off.join(), accounts, sync]) ?? null
  const period = { period: filters.period, seasons, locale, onChange: (next: Filters['period']) => onFilters({ ...filters, period: next }) }
  /** spec: STAT-002.S4 — Ranked 5s and tournament only with such a game, or while chosen. */
  const stored = new Set(accounts.flatMap((account) => account.queues))
  const queues = QUEUES.filter((queue) => queue === 'solo' || queue === 'flex' || queue === filters.queue || stored.has(queue))
  const { t } = useTranslation()
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    const { activeElement } = document
    // What was clicked can still have the focus, although its page is hidden.
    if (takesFocus && (activeElement === document.body || !activeElement?.checkVisibility())) heading.current?.focus({ preventScroll: true })
  }, [])
  return (
    <>
      {/* Beside the picture and not in it, so that it stays when the picture is gone. spec: SET-033.S5 */}
      <header ref={stays} className={children ? 'bar over' : 'bar'}>
        <div className="top">
          <PageName {...{ page, name, inside, onBack, heading }} />
          {scope?.kind === 'numbers' && (
            <p className="hint">
              {t('stat.accounts', { count: scope.accounts })},{' '}
              {counted ?? `${t('stat.games', count(locale, scope.games))} ${t('stat.since', { date: date(locale, scope.since) })}`}
            </p>
          )}
          {hints.map((hint) => (
            <p key={hint} className="hint">
              {hint}
            </p>
          ))}
          {ownProgress && sync.open > 0 && <p className="hint">{progress(t, sync, locale)}</p>}
          <div className="filters">
            {dated && <PeriodChoice {...period} />}
            {filterBy.includes('queue') && (
              <Choice
                label={t('filter.queue')}
                value={filters.queue ?? ''}
                options={[['', t('filter.queue.all')], ...queues.map((queue) => [queue, t(`queue.${queue}`)] as const)]}
                onChange={(queue) => onFilters({ ...filters, queue: queue || null })}
              />
            )}
            {filterBy.includes('role') && (
              <Choice
                label={t('filter.role')}
                value={filters.role ?? ''}
                options={[['', t('filter.role.all')], ...ROLES.map((role) => [role, t(`role.${role}`)] as const)]}
                onChange={(role) => onFilters({ ...filters, role: role || null })}
              />
            )}
            {ownFilter}
          </div>
        </div>
      </header>
      {children && (
        <div className="hero">
          {picture && <Artwork key={picture.id} champion={picture} attempt={pictureAttempt(status, sync)} />}
          {children}
        </div>
      )}
      {below}
      {tabs}
      {dated && <SeasonOffer {...period} player={of?.player ?? ''} />}
    </>
  )
}
