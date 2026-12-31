import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Player } from '../pages/Player'
import { Profile } from '../pages/Profile'
import type { TeamPage } from '../Shell'
import { isProfile, type OpenPage, type TeamProps } from '../teams'
import { called } from './chosen'
import { isFocusLost } from './focus'
import { inTab, keyOf, opened, withoutTab, withTab } from './openPlayers'
import { OpensPlayers } from './PlayerName'

const frame = () => document.querySelector('.page')

/** What was clicked last on the page, and how far the page was scrolled. */
interface Left {
  clicked: Element | null
  top: number
}

/**
 * A page of the area Team. A player who was opened takes its place until "Back", or stands in a tab above it until that is closed.
 * spec: SCOUT-023.S2, SCOUT-023.S3
 */
export function TeamTabs({ page, sidebar, children, ...props }: TeamProps & { page: TeamPage; sidebar: HTMLElement | null; children: ReactNode }) {
  const { t } = useTranslation()
  const { view, onView } = props
  const { tabs, tab, player } = view
  const open = tab === null ? undefined : tabs[tab]
  const [said, say] = useState('')
  const row = useRef<HTMLElement>(null)
  const own = useRef<HTMLDivElement>(null)
  const isOwn = open === undefined && player === null
  const left = useRef<Left>({ clicked: null, top: 0 })
  useLayoutEffect(() => {
    left.current = { clicked: null, top: 0 }
  }, [page])
  useLayoutEffect(() => {
    if (!isOwn) return
    const { clicked, top } = left.current
    if (top > 0) frame()?.scrollTo({ top })
    // Whoever chose something in the sidebar stays there. New numbers can have replaced what was clicked.
    if (!clicked || !isFocusLost()) return
    const target = clicked.isConnected ? clicked : (document.getElementById(clicked.id) ?? own.current?.querySelector('h1'))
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
    if (isOwn) left.current = { clicked: null, top: frame()?.scrollTop ?? 0 }
    onView({ ...view, tab: next })
  }
  /** spec: SCOUT-023.S1, SCOUT-023.S3 */
  function openPlayer(next: OpenPage, asTab: boolean) {
    if (asTab) say(t('tabs.said', { name: next.name }))
    onView(asTab ? withTab(view, next) : opened(view, next))
  }
  const current = (is: boolean) => ({ type: 'button' as const, 'aria-current': is ? ('page' as const) : undefined })
  const close = (closed: number) => onView(withoutTab(view, closed))
  /** spec: SCOUT-023.S8 */
  const nameOf = (each: OpenPage) => (isProfile(each) ? t('profile.tab', { name: each.name }) : called(t, each))
  /** The page of a player or a profile, in its tab or in the place of the page. */
  function shown(each: OpenPage, onOpen: (next: OpenPage) => void, onClose: () => void, onKeep?: () => void) {
    const ways = { onClose, onKeep }
    return isProfile(each) ? (
      <Profile key={keyOf(each)} {...props} {...ways} open={each} onChange={onOpen} sidebar={sidebar} />
    ) : (
      <Player key={keyOf(each)} {...{ ...props, page }} {...ways} open={each} onOpen={onOpen} />
    )
  }
  return (
    <OpensPlayers value={openPlayer}>
      {tabs.length > 0 && (
        <nav ref={row} className="tabRow" aria-label={t('tabs.label')}>
          <button {...current(open === undefined)} onClick={() => show(null)}>
            {t(`nav.${page}`)}
          </button>
          {tabs.map((each, i) => (
            <span key={keyOf(each)}>
              <button {...current(each === open)} onClick={() => show(i)}>
                {nameOf(each)}
              </button>
              <button type="button" aria-label={t('tabs.close', { name: nameOf(each) })} onClick={() => close(i)}>
                ×
              </button>
            </span>
          ))}
        </nav>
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
      {open && shown(open, (next) => onView({ ...view, tabs: tabs.map((each) => (each === open ? next : each)) }), () => close(tab!))}
      {!open &&
        player &&
        shown(
          player,
          (next) => onView({ ...view, player: next }),
          () => onView({ ...view, player: null }),
          () => onView(inTab(view, player)),
        )}
    </OpensPlayers>
  )
}
