import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Player } from '../pages/Player'
import { Profile } from '../pages/Profile'
import type { Role } from '../../core/match'
import type { TeamPage } from '../Shell'
import { stays } from '../stays'
import { isProfile, type OpenPage, type TeamProps } from '../teams'
import { called } from './chosen'
import { isFocusLost } from './focus'
import { keyOf, makesRoom, opened, withoutTab, withTab } from './openPlayers'
import { OpensPlayers } from './PlayerName'

const frame = () => document.querySelector('.page')

/** What was clicked last on the page, and how far the page was scrolled. */
interface Left {
  clicked: Element | null
  top: number
}

interface Props extends TeamProps {
  page: TeamPage
  sidebar: HTMLElement | null
  /** Opens the counter pick against this champion. spec: STAT-042.S3 */
  onCounter(role: Role, enemy: number): void
  children: ReactNode
}

/**
 * A page of the area Team, which is the first tab, and the players that were opened, in tabs beside it.
 * spec: SCOUT-023.S2, SCOUT-023.S3, SCOUT-023.S9
 */
export function TeamTabs({ page, sidebar, onCounter, children, ...props }: Props) {
  const { t } = useTranslation()
  const { view, onView } = props
  const { tabs, tab } = view
  const open = tab === null ? undefined : tabs[tab]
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
  /** The page is shown again because of "Back". */
  const isBack = useRef(false)
  useLayoutEffect(() => {
    left.current = { clicked: null, top: 0 }
    setGone(undefined)
  }, [page])
  useLayoutEffect(() => {
    if (!isOwn) return
    const { clicked, top } = left.current
    const wasBack = isBack.current
    isBack.current = false
    if (top > 0) frame()?.scrollTo({ top })
    // Whoever chose something in the sidebar stays there. New numbers can have replaced what was clicked.
    if ((!clicked && !wasBack) || !isFocusLost()) return
    // Whoever came through the row of tabs has clicked nothing on the page.
    const other = clicked?.id ? document.getElementById(clicked.id) : null
    const target = clicked?.isConnected ? clicked : (other ?? own.current?.querySelector('h1') ?? row.current?.querySelector('[aria-current]'))
    if (target instanceof HTMLElement) target.focus({ preventScroll: true })
  }, [isOwn])

  // The button that closed a tab is gone. The page itself may have put the keyboard where it belongs already.
  const before = useRef(tabs.length)
  useLayoutEffect(() => {
    const closed = tabs.length < before.current
    before.current = tabs.length
    if (!closed || !isFocusLost()) return
    const next = row.current?.querySelector<HTMLElement>('[aria-current]') ?? own.current?.querySelector<HTMLElement>('h1')
    next?.focus()
  }, [tabs.length])

  function show(next: number | null) {
    setGone(undefined)
    if (isOwn) left.current = { clicked: null, top: frame()?.scrollTop ?? 0 }
    onView({ ...view, tab: next })
  }
  /** spec: SCOUT-023.S1, SCOUT-023.S3 */
  function openPlayer(next: OpenPage, behind: boolean) {
    const closed = makesRoom(view, next)
    setGone(closed && t('tabs.room', { name: nameOf(closed) }))
    say(behind ? t('tabs.said', { name: next.name }) : '')
    onView(behind ? withTab(view, next) : opened(view, next))
  }
  const current = (is: boolean) => ({ type: 'button' as const, 'aria-current': is ? ('page' as const) : undefined })
  function close(closed: number) {
    setGone(undefined)
    onView(withoutTab(view, closed))
  }
  /** spec: SCOUT-023.S8 */
  const nameOf = (each: OpenPage) => (isProfile(each) ? t('profile.tab', { name: each.name }) : called(t, each))
  const change = (next: OpenPage) => onView({ ...view, tabs: tabs.map((each) => (each === open ? next : each)) })
  function goBack() {
    isBack.current = true
    show(null)
  }
  const ways = { onBack: goBack, onClose: () => close(tab!) }
  return (
    <OpensPlayers value={openPlayer}>
      {tabs.length > 0 && (
        <nav ref={attach} className="tabRow" aria-label={t('tabs.label')}>
          <button {...current(open === undefined)} title={t(`nav.${page}`)} onClick={() => show(null)}>
            {t(`nav.${page}`)}
          </button>
          {tabs.map((each, i) => (
            <span key={keyOf(each)}>
              <button {...current(each === open)} title={nameOf(each)} onClick={() => show(i)}>
                {nameOf(each)}
              </button>
              <button type="button" aria-label={t('tabs.close', { name: nameOf(each) })} onClick={() => close(i)}>
                ×
              </button>
            </span>
          ))}
        </nav>
      )}
      {/* Always there, because a screen reader reads out only what changes inside it. */}
      {tabs.length > 0 && (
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
      {open &&
        (isProfile(open) ? (
          <Profile key={keyOf(open)} {...props} {...ways} page={page} open={open} onChange={change} sidebar={sidebar} onCounter={onCounter} />
        ) : (
          <Player key={keyOf(open)} {...props} {...ways} page={page} open={open} onOpen={change} />
        ))}
    </OpensPlayers>
  )
}
