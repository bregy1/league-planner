// Which players are open in tabs. spec: SCOUT-023, SCOUT-037
import type { MouseEvent } from 'react'
import { isProfile, type OpenPage, type TeamView } from '../teams'

/** One of us is the same one against every enemy. A profile is not the page of the same person. spec: SCOUT-023.S8 */
export const keyOf = (open: OpenPage) => {
  if (isProfile(open)) return `profile ${open.player}`
  return open.side === 'us' ? open.player : `${open.team} ${open.player}`
}
const samePlayer = (a: OpenPage, b: OpenPage) => keyOf(a) === keyOf(b)

/** Five tabs with the one of the page itself. */
const MOST = 4

/** Whose tab has to go when this one is opened: the last one. spec: SCOUT-023.S9 */
export const makesRoom = ({ tabs }: TeamView, open: OpenPage): OpenPage | undefined => (tabs.some((each) => samePlayer(each, open)) ? undefined : tabs[MOST - 1])

/** With Ctrl or the middle button: behind what is shown. Nobody is opened twice. spec: SCOUT-023.S3 */
export function withTab(view: TeamView, open: OpenPage): TeamView {
  const there = view.tabs.some((each) => samePlayer(each, open))
  const next = (each: OpenPage): OpenPage => {
    if (!samePlayer(each, open)) return each
    if (!isProfile(open) || !isProfile(each)) return open
    // A profile that has a tab keeps its ticks and filters there (SCOUT-037.S8).
    return open.view === 'strengths' ? { ...each, view: open.view, filters: { ...each.filters, role: open.filters.role }, champion: null } : each
  }
  return { ...view, tabs: there ? view.tabs.map(next) : [...view.tabs.slice(0, MOST - 1), open] }
}

/** With a click. spec: SCOUT-023.S1 */
export function opened(view: TeamView, open: OpenPage): TeamView {
  const next = withTab(view, open)
  return { ...next, tab: next.tabs.findIndex((each) => samePlayer(each, open)) }
}

/** The page itself takes the place of a tab that was open. */
export function withoutTab(view: TeamView, closed: number): TeamView {
  const { tab, tabs } = view
  const left = tab === null || tab === closed ? null : tab > closed ? tab - 1 : tab
  return { ...view, tabs: tabs.filter((_, i) => i !== closed), tab: left }
}

/** For a button that opens a player: shown with a click, and behind the page with Ctrl or the middle button. */
export const opensPlayer = (open: (behind: boolean) => void) => ({
  onClick: ({ ctrlKey, metaKey }: MouseEvent) => open(ctrlKey || metaKey),
  onAuxClick: ({ button }: MouseEvent) => {
    if (button === 1) open(true)
  },
  // Else the middle button starts to scroll the page.
  onMouseDown: (event: MouseEvent) => {
    if (event.button === 1) event.preventDefault()
  },
})
