// Tells the app core whose pages are open, so that their new games are looked for. spec: SCOUT-008, SCOUT-051
import { useEffect } from 'react'

interface Shown {
  teams: string[]
  players: string[]
}

/** Every page that is open at the moment: one behind a tab stays open while the player of the tab is shown. */
const open = new Set<Shown>()

function tell(): void {
  const all = (of: keyof Shown) => [...new Set([...open].flatMap((shown) => shown[of]))]
  // Refused only while there is no data, and then there is nothing to refresh.
  void window.api.showing(all('teams'), all('players')).catch(() => {})
}

/** While the caller is on the page, these teams and players count as opened. */
export function useShowing(teams: string[], players: string[] = []): void {
  useEffect(() => {
    if (teams.length === 0 && players.length === 0) return
    const shown = { teams, players }
    open.add(shown)
    tell()
    return () => {
      open.delete(shown)
      tell()
    }
  }, [teams.join(), players.join()])
}
