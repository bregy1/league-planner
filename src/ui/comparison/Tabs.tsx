import { Activity, useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { subjectName } from '../chat/subject'
import { ChatTab } from '../pages/AskAi'
import { GamePage } from '../pages/GamePage'
import { Player } from '../pages/Player'
import { Profile } from '../pages/Profile'
import type { Role } from '../../core/match'
import type { Account, Status, SyncState } from '../../core/types'
import type { Page, TeamPage } from '../Shell'
import { stays } from '../stays'
import { isChat, isGame, isProfile, type OpenGame, type OpenPage, type OpenPlayer, type OpenProfile, type TabView, type TeamProps } from '../teams'
import { called } from './chosen'
import { isFocusLost } from './focus'
import { keyOf, makesRoom, opened, withoutTab, withTab } from './openPlayers'
import { OpensTabs } from './PlayerName'

const frame = () => document.querySelector('.page')

/** "Ahri vs Zed" and "9/2/8": one matchup is played often. spec: GAME-001.S8 */
function partsOfGame(t: TFunction, { id, list }: OpenGame): [name: string, score: string] {
  const { champion, enemy, score } = list.find((game) => game.id === id)!
  return [enemy === null ? champion : t('game.tab', { name: champion, enemy }), [score.kills, score.deaths, score.assists].join('/')]
}

/** In a narrow tab the champions are cut and never the score, which tells two games apart. */
const GameName = ({ parts: [name, score] }: { parts: [string, string] }) => (
  <span className="gameTab">
    <span>{name}</span> <span>{score}</span>
  </span>
)

/** What was clicked last on the page, and how far the page was scrolled. */
interface Left {
  clicked: Element | null
  top: number
}

interface Props<View extends TabView> {
  page: Page
  view: View
  onView(view: View): void
  /** The pages of another area or the settings are shown: then there is nothing to see of the tabs, and the page decides by itself. */
  shown?: boolean
  /** New whenever something was loaded. */
  accounts: Account[]
  status: Status
  sync: SyncState
  locale: string
  /** To connect an own AI. */
  onOwnAi(): void
  /** A player. Behind: a game or a chat that was opened from this profile is in front. */
  render?(open: OpenPlayer | OpenProfile, does: { behind: boolean; onClose(): void; onChange(open: OpenPage): void }): ReactNode
  children: ReactNode
}

/** So that a tab is the same one whichever game is in it. */
let games = 0

/**
 * A page, which is the first tab, and the players, games and chats that were opened, in tabs beside it.
 * spec: SCOUT-023.S2, SCOUT-023.S3, SCOUT-023.S9, GAME-001, ASK-011
 */
export function PageTabs<View extends TabView>({ page, view, onView, shown = true, accounts, status, sync, locale, onOwnAi, render, children }: Props<View>) {
  const { t, i18n } = useTranslation()
  const { tabs, tab } = view
  const open = tab === null || !shown ? undefined : tabs[tab]
  const [said, say] = useState('')
  /** Whose tab had to go. */
  const [gone, setGone] = useState<string>()
  const row = useRef<HTMLElement>(null)
  const attach = useCallback((nav: HTMLElement | null) => {
    row.current = nav
    const end = stays(nav)
    // With something to undo, React does not say that the row is gone.
    return () => {
      row.current = null
      end?.()
    }
  }, [])
  const own = useRef<HTMLDivElement>(null)
  const isOwn = open === undefined
  const left = useRef<Left>({ clicked: null, top: 0 })
  const front = open && keyOf(open)
  // A profile that waited behind a game has everything on it already. A new one goes there by itself once its numbers have come.
  useLayoutEffect(() => {
    if (open && isProfile(open) && open.top > 0) frame()?.scrollTo({ top: open.top })
  }, [front])
  useLayoutEffect(() => {
    left.current = { clicked: null, top: 0 }
    setGone(undefined)
  }, [page])
  useLayoutEffect(() => {
    if (!isOwn || !shown) return
    const { clicked, top } = left.current
    if (top > 0) frame()?.scrollTo({ top })
    // Whoever chose something in the sidebar stays there. New numbers can have replaced what was clicked.
    if (!clicked || !isFocusLost()) return
    // Whoever came through the row of tabs has clicked nothing on the page.
    const other = clicked.id ? document.getElementById(clicked.id) : null
    const target = clicked.isConnected ? clicked : (other ?? own.current?.querySelector('h1') ?? row.current?.querySelector('[aria-current]'))
    if (target instanceof HTMLElement) target.focus({ preventScroll: true })
  }, [isOwn])

  // The button that closed a tab is gone. The page itself may have put the keyboard where it belongs already.
  const before = useRef(tabs.length)
  useLayoutEffect(() => {
    const closed = tabs.length < before.current
    before.current = tabs.length
    if (!closed || !isFocusLost()) return
    const next = row.current?.querySelector<HTMLElement>('[aria-current]') ?? own.current?.querySelector<HTMLElement>('h1')
    next?.focus({ preventScroll: true })
  }, [tabs.length])

  /** A profile comes back as far down as it was left. spec: GAME-001.S2 */
  const leave = (): View => (open && isProfile(open) ? { ...view, tabs: tabs.map((each) => (each === open ? { ...open, top: frame()?.scrollTop ?? 0 } : each)) } : view)
  function show(next: number | null) {
    setGone(undefined)
    if (isOwn) left.current = { clicked: null, top: frame()?.scrollTop ?? 0 }
    if (next !== tab) onView({ ...leave(), tab: next })
  }
  /** spec: SCOUT-023.S1, SCOUT-023.S3, GAME-001.S1 */
  function openTab(asked: OpenPage, behind: boolean) {
    const from = open ? keyOf(open) : null
    const next = isGame(asked) ? { ...asked, nr: ++games, from } : isChat(asked) ? { ...asked, from } : asked
    const closed = makesRoom(view, next)
    setGone(closed && t('tabs.room', { name: nameOf(closed) }))
    say(behind ? t('tabs.said', { name: isGame(next) || isChat(next) ? nameOf(next) : next.name }) : '')
    onView(behind ? withTab(view, next) : opened(leave(), next))
  }
  // Whoever had to wait for an answer first still opens it beside the tabs that are there by then.
  const latest = useRef(openTab)
  useLayoutEffect(() => {
    latest.current = openTab
  })
  const [opens] = useState(() => (asked: OpenPage, behind: boolean) => latest.current(asked, behind))
  const current = (is: boolean) => ({ type: 'button' as const, 'aria-current': is ? ('page' as const) : undefined })
  function close(closed: number) {
    setGone(undefined)
    onView(withoutTab(view, closed))
  }
  /** spec: SCOUT-023.S8 */
  function nameOf(each: OpenPage): string {
    if (isGame(each)) return partsOfGame(t, each).join(' ')
    if (isChat(each)) return t('chat.tab', { name: subjectName(t, i18n.language, each.subject) })
    return isProfile(each) ? t('profile.tab', { name: each.name }) : called(t, each)
  }
  const change = (before: OpenPage) => (next: OpenPage) => onView({ ...view, tabs: tabs.map((each) => (each === before ? next : each)) })
  /** With an open game or chat that leads back to it. spec: GAME-001.S2 */
  const waits = (each: OpenPage) => tabs.some((other) => 'from' in other && other.from === keyOf(each))
  return (
    <OpensTabs value={opens}>
      {shown && tabs.length > 0 && (
        <nav ref={attach} className="tabRow" aria-label={t('tabs.label')}>
          <button {...current(open === undefined)} title={t(`nav.${page}`)} onClick={() => show(null)}>
            {t(`nav.${page}`)}
          </button>
          {/* spec: SET-034.S4 */}
          {tabs.map((each, i) => (
            <span key={keyOf(each)}>
              <button {...current(each === open)} title={nameOf(each)} onClick={() => show(i)}>
                {isGame(each) ? <GameName parts={partsOfGame(t, each)} /> : nameOf(each)}
              </button>
              <button type="button" aria-label={t('tabs.close', { name: nameOf(each) })} onClick={() => close(i)}>
                <span aria-hidden="true">×</span>
              </button>
            </span>
          ))}
        </nav>
      )}
      {/* Always there, because a screen reader reads out only what changes inside it. */}
      {shown && tabs.length > 0 && (
        <p className="tabGone" role="status">
          {gone}
        </p>
      )}
      <span className="said" role="status">
        {said}
      </span>
      {/* It stays there below an open player, so that it is as it was left afterwards. */}
      <div
        ref={own}
        className="tabbed"
        hidden={!isOwn}
        onClickCapture={({ target }) => {
          // A card of a player opens with a click anywhere on it; the keyboard goes on at the name.
          const clicked = (target as Element).closest('button') ?? (target as Element).closest('[data-opens]')?.querySelector('button')
          left.current = { clicked: clicked ?? null, top: frame()?.scrollTop ?? 0 }
        }}
      >
        {children}
      </div>
      {tabs.map((each, i) => !isGame(each) && !isChat(each) && (each === open || waits(each)) && render?.(each, { behind: each !== open, onClose: () => close(i), onChange: change(each) }))}
      {/* They stay, so that one can look from one to the other and everything is as it was. spec: GAME-001.S8 */}
      {tabs.filter(isGame).map((each) => (
        <Activity key={keyOf(each)} mode={each === open ? 'visible' : 'hidden'}>
          <GamePage {...{ accounts, status, sync, locale }} open={each} onOpen={change(each)} />
        </Activity>
      ))}
      {tabs.filter(isChat).map((each) => (
        <Activity key={keyOf(each)} mode={each === open ? 'visible' : 'hidden'}>
          <ChatTab {...{ accounts, status, locale }} open={each} onSettings={onOwnAi} />
        </Activity>
      ))}
    </OpensTabs>
  )
}

interface TeamTabsProps extends TeamProps {
  page: TeamPage
  accounts: Account[]
  sidebar: HTMLElement | null
  /** Opens the counter pick against this champion. spec: STAT-042.S3 */
  onCounter(role: Role, enemy: number): void
  onOwnAi(): void
  children: ReactNode
}

/** The tabs of the area Team. */
export function TeamTabs({ page, accounts, sidebar, onCounter, onOwnAi, children, ...props }: TeamTabsProps) {
  return (
    <PageTabs
      {...{ ...props, page, accounts, onOwnAi }}
      render={(open, { behind, onClose, onChange }) =>
        isProfile(open) ? (
          <Profile key={keyOf(open)} {...props} {...{ behind, onClose, onChange, page, open, sidebar, onCounter }} />
        ) : (
          <Player key={keyOf(open)} {...props} {...{ onClose, page, open }} onOpen={onChange} />
        )
      }
    >
      {children}
    </PageTabs>
  )
}
