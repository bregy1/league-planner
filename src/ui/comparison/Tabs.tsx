import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Player } from '../pages/Player'
import type { TeamPage } from '../Shell'
import type { OpenPlayer, TeamProps } from '../teams'
import { called } from './chosen'
import { isFocusLost } from './focus'
import { withoutTab } from './openPlayers'

/** A page of the area Team, and above it the players who were opened in tabs. They stay until they are closed. spec: SCOUT-023.S3 */
export function TeamTabs({ page, children, ...props }: TeamProps & { page: TeamPage; children: ReactNode }) {
  const { t } = useTranslation()
  const { view, onView } = props
  const { tabs, tab } = view
  const open = tab === null ? undefined : tabs[tab]
  const row = useRef<HTMLElement>(null)
  const own = useRef<HTMLDivElement>(null)
  // The button that closed a tab is gone. The page itself may have put the keyboard where it belongs already.
  const before = useRef(tabs.length)
  useLayoutEffect(() => {
    const closed = tabs.length < before.current
    before.current = tabs.length
    if (!closed || !isFocusLost()) return
    const next = row.current?.querySelector<HTMLElement>('[aria-current]') ?? own.current?.querySelector<HTMLElement>('h1')
    next?.focus()
  }, [tabs.length])

  const isOwn = open === undefined
  const show = (next: number | null) => onView({ ...view, tab: next })
  const current = (is: boolean) => ({ type: 'button' as const, 'aria-current': is ? ('page' as const) : undefined })
  const close = (closed: number) => onView(withoutTab(view, closed))
  return (
    <>
      {tabs.length > 0 && (
        <nav ref={row} className="tabRow" aria-label={t('tabs.label')}>
          <button {...current(isOwn)} onClick={() => show(null)}>
            {t(`nav.${page}`)}
          </button>
          {tabs.map((each, i) => (
            <span key={keyOf(each)}>
              <button {...current(each === open)} onClick={() => show(i)}>
                {called(t, each)}
              </button>
              <button type="button" aria-label={t('tabs.close', { name: called(t, each) })} onClick={() => close(i)}>
                ×
              </button>
            </span>
          ))}
        </nav>
      )}
      {/* It stays there below an open tab, so that it is as it was left afterwards. */}
      <div ref={own} className="tabbed" hidden={!isOwn}>
        {children}
      </div>
      {open && (
        <Player
          key={keyOf(open)}
          {...props}
          open={open}
          onOpen={(next) => onView({ ...view, tabs: tabs.map((each) => (each === open ? next : each)) })}
          onClose={() => close(tab!)}
        />
      )}
    </>
  )
}

const keyOf = ({ team, player }: OpenPlayer) => `${team} ${player}`
