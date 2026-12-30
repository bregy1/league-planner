import { useEffect } from 'react'
import { OWN_TEAM, type AnalysisPage, type TeamChoices } from '../../core/analysis'
import type { Lane } from '../../core/team'
import type { OpenPlayer, TeamProps } from '../teams'
import { useAnswer } from '../useAnswer'

/** Substitutes concern their own team only, so all of them can be named at once. */
const lineupOf = ({ lineups }: TeamProps['view']) => Object.values(lineups).flat()

export interface Analysed {
  choices: TeamChoices
  /** Null: neither of the teams is there. */
  page: AnalysisPage | null
}

/** What the app core says about the chosen teams, and which ones there are. Undefined until the first answer. spec: SCOUT-025 */
export function useAnalysis({ status, sync, view, onView }: TeamProps): Analysed | undefined {
  const { analysed, hidden, lineups, ownResults } = view
  const answer = useAnswer(async () => {
    const [choices, page] = await Promise.all([window.api.getTeamChoices(), window.api.getAnalysis(analysed.filter((id) => id !== hidden), lineupOf(view), ownResults)])
    return { analysed, choices, page }
  }, [analysed, hidden, lineups, ownResults, sync, status])
  // A chosen team was deleted, so the other one stays alone.
  const left = answer?.analysed === analysed ? analysed.filter((id) => id === OWN_TEAM || answer.choices.teams.some((team) => team.id === id)) : analysed
  const isLost = left.length < analysed.length
  useEffect(() => {
    if (isLost) onView({ ...view, analysed: left.length > 0 ? left : [OWN_TEAM], hidden: null, poolOf: 0 })
  }, [isLost])
  return isLost ? undefined : answer
}

export interface PlayerPage {
  page: AnalysisPage
  /** The one in which the player stands. */
  lane: Lane
}

/** One player, with the own team and the enemy they were opened with. Null: the player is not there any more. One of us stays without the enemy. spec: SCOUT-023 */
export function usePlayer({ status, sync, view }: TeamProps, { team, player, side }: OpenPlayer): PlayerPage | null | undefined {
  const ask = async (): Promise<PlayerPage | null> => {
    const lineup = lineupOf(view)
    const placed = async (ids: string[]) => {
      // This page is about results, so they always count (SCOUT-034.S3).
      const page = await window.api.getAnalysis(team === null ? [OWN_TEAM] : [OWN_TEAM, team], ids, true)
      if (!page || (side === 'them' && !page.teams.some(({ id }) => id === team))) return null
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
