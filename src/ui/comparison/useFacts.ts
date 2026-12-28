import { useEffect } from 'react'
import type { Facts, FactsPage, Lane } from '../../core/team'
import type { OpenPlayer, TeamProps } from '../teams'
import { useAnswer } from '../useAnswer'

const lineupOf = ({ lineups }: TeamProps['view'], team: string | null) => (team !== null && lineups[team]) || []

/**
 * What the app core says about the chosen team, or the next one. The substitutes belong to a team, but which one is shown
 * without a choice, only the answer says. Then it is asked again with them. Undefined until the first answer.
 */
export function useFacts({ status, sync, view, onView }: TeamProps): Facts | undefined {
  const asked = view.team
  const ask = async () => {
    const page = await window.api.getFacts(asked, lineupOf(view, asked))
    if (page.kind === 'noTeam' || page.team.id === asked || !view.lineups[page.team.id]) return page
    return window.api.getFacts(page.team.id, lineupOf(view, page.team.id))
  }
  const answer = useAnswer(async () => ({ asked, page: await ask() }), [asked, view.lineups, sync, status])
  // The chosen team was deleted, so the next one takes its place.
  const lost = answer !== undefined && asked !== null && answer.asked === asked && !(answer.page.kind === 'facts' && answer.page.team.id === asked)
  useEffect(() => {
    if (lost) onView({ ...view, team: null })
  }, [lost])
  return lost ? undefined : answer?.page
}

export interface PlayerPage {
  page: FactsPage
  /** The one in which the player stands. */
  lane: Lane
}

/** One player and both teams around them. Null: the player or the enemy team is not there any more. spec: SCOUT-023 */
export function usePlayer({ status, sync, view }: TeamProps, { team, player, side }: OpenPlayer): PlayerPage | null | undefined {
  const ask = async (): Promise<PlayerPage | null> => {
    const lineup = lineupOf(view, team)
    const placed = async (ids: string[]) => {
      const page = await window.api.getFacts(team, ids)
      if (page.kind === 'noTeam' || page.team.id !== team) return null
      const lane = page.lanes.find(({ choice }) => choice[side].some(({ id }) => id === player))
      return lane ? { page, lane } : null
    }
    const found = await placed(lineup)
    if (!found || found.lane[side]?.id === player) return found
    // Somebody else plays there at the moment. This page is about this player all the same (SCOUT-020).
    const others = found.lane.choice[side].map(({ id }) => id)
    const instead = await placed([...lineup.filter((id) => !others.includes(id)), player])
    return instead?.lane[side]?.id === player ? instead : null
  }
  return useAnswer(ask, [team, player, side, view.lineups, sync, status])
}
