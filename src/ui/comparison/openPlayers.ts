// What is open in tabs: players of the teams, games and new chats. spec: SCOUT-023, SCOUT-037, GAME-001, ASK-011
import type { MouseEvent } from 'react'
import { keyOfAbout } from '../../core/chat'
import { isChat, isGame, isProfile, type OpenPage, type TabView } from '../teams'

/** One of us is the same one against every enemy. A profile is not the page of the same person. spec: SCOUT-023.S8 */
export const keyOf = (open: OpenPage) => {
  if (isGame(open)) return `game ${open.nr}`
  if (isChat(open)) return `chat ${keyOfAbout(open.about)}`
  if (isProfile(open)) return `profile ${open.player}`
  return open.side === 'us' ? open.player : `${open.team} ${open.player}`
}
/** The same game of two players is two pages, because each has its own "me". */
const isSame = (a: OpenPage, b: OpenPage) => (isGame(a) && isGame(b) ? a.id === b.id && a.of?.player === b.of?.player : keyOf(a) === keyOf(b))

/** Five tabs with the one of the page itself. */
const MOST = 4

/** Which tab has to go when this one is opened: the last one, but not the page on which a game or "Ask AI" was clicked. Otherwise -1. spec: SCOUT-023.S9 */
function leaves({ tabs, tab }: TabView, open: OpenPage): number {
  if (tabs.length < MOST || tabs.some((each) => isSame(each, open))) return -1
  return 'from' in open && tab === MOST - 1 ? MOST - 2 : MOST - 1
}
export const makesRoom = (view: TabView, open: OpenPage): OpenPage | undefined => view.tabs[leaves(view, open)]

/** With Ctrl or the middle button: behind what is shown. Nothing is opened twice. spec: SCOUT-023.S3 */
export function withTab<View extends TabView>(view: View, open: OpenPage): View {
  const next = (each: OpenPage): OpenPage => {
    if (!isSame(each, open)) return each
    // The newest list has the newest games.
    if (isGame(open) && isGame(each)) return { ...each, list: open.list }
    if (!isProfile(open) || !isProfile(each)) return open
    // A profile that has a tab keeps its ticks and filters there (SCOUT-037.S8).
    return open.view === 'strengths' ? { ...each, view: open.view, filters: { ...each.filters, role: open.filters.role }, champion: null } : each
  }
  if (view.tabs.some((each) => isSame(each, open))) return { ...view, tabs: view.tabs.map(next) }
  const left = leaves(view, open)
  // What is shown can stand one place further to the left afterwards.
  const tab = view.tab !== null && left !== -1 && left < view.tab ? view.tab - 1 : view.tab
  return { ...view, tab, tabs: [...view.tabs.filter((_, i) => i !== left), open] }
}

/** With a click. spec: SCOUT-023.S1 */
export function opened<View extends TabView>(view: View, open: OpenPage): View {
  const next = withTab(view, open)
  return { ...next, tab: next.tabs.findIndex((each) => isSame(each, open)) }
}

/** The page itself takes the place of a tab that was open, or the tab from which it was opened. spec: GAME-001.S2 */
export function withoutTab<View extends TabView>(view: View, closed: number): View {
  const { tab } = view
  const gone = view.tabs[closed]!
  const tabs = view.tabs.filter((_, i) => i !== closed)
  const from = 'from' in gone ? tabs.findIndex((each) => keyOf(each) === gone.from) : -1
  const left = tab === closed ? (from === -1 ? null : from) : tab !== null && tab > closed ? tab - 1 : tab
  return { ...view, tabs, tab: left }
}

/** For a button that opens a tab: shown with a click, and behind the page with Ctrl or the middle button. */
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

/** The same anywhere on a row, in which a button is there for the keyboard. What else can be clicked in it does its own. */
export function opensRow({ onClick, onAuxClick, onMouseDown }: ReturnType<typeof opensPlayer>) {
  const only = (handler: (event: MouseEvent) => void) => (event: MouseEvent) => {
    if (!(event.target as Element).closest('button')) handler(event)
  }
  return { 'data-opens': true, onClick: only(onClick), onAuxClick: only(onAuxClick), onMouseDown: only(onMouseDown) }
}
