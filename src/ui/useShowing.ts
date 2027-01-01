// Tells the app core whose pages are open, so that their new games are looked for, and what several can work on right now.
// spec: SCOUT-008, SCOUT-051, TEAM-011.S3
import { useEffect } from 'react'
import type { OpenPage } from '../core/entry'

interface Shown {
  teams: string[]
  players: string[]
  page: OpenPage
}

/** Every page that is open at the moment: one behind a tab stays open while the player of the tab is shown. */
const open = new Set<Shown>()

let isToTell = false
/**
 * Once for all that changes in one go, so that the same page never counts as left in between. Also once at the start: before the
 * page was loaded anew, something else may have been open.
 */
export function tellShown(): void {
  if (isToTell) return
  isToTell = true
  queueMicrotask(() => {
    isToTell = false
    tell()
  })
}
function tell(): void {
  const all = (of: 'teams' | 'players') => [...new Set([...open].flatMap((shown) => shown[of]))]
  // Refused only while there is no data, and then there is nothing to refresh.
  const page = [...open].findLast((shown) => shown.page)?.page ?? null
  void window.api.showing(all('teams'), all('players'), page).catch(() => {})
}

/** While the caller is on the page, these teams and players count as opened. `page`: a match, or the notes about an enemy. */
export function useShowing(teams: string[], players: string[] = [], page: OpenPage = null): void {
  useEffect(() => {
    if (teams.length === 0 && players.length === 0 && !page) return
    const shown = { teams, players, page }
    open.add(shown)
    tellShown()
    return () => {
      open.delete(shown)
      tellShown()
    }
  }, [teams.join(), players.join(), JSON.stringify(page)])
}
