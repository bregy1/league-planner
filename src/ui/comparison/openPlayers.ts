// Which players are open, in the place of a page or in tabs. spec: SCOUT-023, SCOUT-037
import type { MouseEvent } from 'react'
import { isProfile, type OpenPage, type TeamView } from '../teams'

/** One of us is the same one against every enemy. A profile is not the page of the same person. spec: SCOUT-023.S8 */
export const keyOf = (open: OpenPage) => {
  if (isProfile(open)) return `profile ${open.player}`
  return open.side === 'us' ? open.player : `${open.team} ${open.player}`
}
const samePlayer = (a: OpenPage, b: OpenPage) => keyOf(a) === keyOf(b)

/** With Ctrl or the middle button. The page stays, and nobody is opened twice. spec: SCOUT-023.S3 */
export function withTab(view: TeamView, open: OpenPage): TeamView {
  const there = view.tabs.some((each) => samePlayer(each, open))
  // A profile that has a tab keeps its ticks and filters there (SCOUT-037).
  const next = (each: OpenPage) => (samePlayer(each, open) && !isProfile(open) ? open : each)
  return { ...view, tabs: there ? view.tabs.map(next) : [...view.tabs, open] }
}

/** Goes on in a tab: "Keep open in a tab", or somebody who has one already. */
export function inTab(view: TeamView, open: OpenPage): TeamView {
  const next = withTab(view, open)
  return { ...next, player: null, tab: next.tabs.findIndex((each) => samePlayer(each, open)) }
}

/** spec: SCOUT-023.S1 */
export const opened = (view: TeamView, open: OpenPage): TeamView =>
  view.tabs.some((each) => samePlayer(each, open)) ? inTab(view, open) : { ...view, player: open, tab: null }

/** The page itself takes the place of a tab that was open. */
export function withoutTab(view: TeamView, closed: number): TeamView {
  const { tab, tabs } = view
  const left = tab === null || tab === closed ? null : tab > closed ? tab - 1 : tab
  return { ...view, tabs: tabs.filter((_, i) => i !== closed), tab: left }
}

/** For a button that opens a player: here with a click, and in a tab with Ctrl or the middle button. */
export const opensPlayer = (open: (tab: boolean) => void) => ({
  onClick: ({ ctrlKey, metaKey }: MouseEvent) => open(ctrlKey || metaKey),
  onAuxClick: ({ button }: MouseEvent) => {
    if (button === 1) open(true)
  },
  // Else the middle button starts to scroll the page.
  onMouseDown: (event: MouseEvent) => {
    if (event.button === 1) event.preventDefault()
  },
})
