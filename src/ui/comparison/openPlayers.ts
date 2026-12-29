// Which players are open, in the place of the overview or in tabs. spec: SCOUT-023
import type { MouseEvent } from 'react'
import type { OpenPlayer, TeamView } from '../teams'

/** One of us is the same one against every enemy. */
export const keyOf = ({ side, team, player }: OpenPlayer) => (side === 'us' ? player : `${team} ${player}`)
const samePlayer = (a: OpenPlayer, b: OpenPlayer) => keyOf(a) === keyOf(b)

/** With Ctrl or the middle button. The page stays, and nobody is opened twice. spec: SCOUT-023.S3 */
export function withTab(view: TeamView, open: OpenPlayer): TeamView {
  const there = view.tabs.some((each) => samePlayer(each, open))
  return { ...view, tabs: there ? view.tabs.map((each) => (samePlayer(each, open) ? open : each)) : [...view.tabs, open] }
}

/** Goes on in a tab: "Keep open in a tab", or somebody who has one already. */
export function inTab(view: TeamView, open: OpenPlayer): TeamView {
  const next = withTab(view, open)
  return { ...next, player: null, tab: next.tabs.findIndex((each) => samePlayer(each, open)) }
}

/** spec: SCOUT-023.S1 */
export const opened = (view: TeamView, open: OpenPlayer): TeamView =>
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
