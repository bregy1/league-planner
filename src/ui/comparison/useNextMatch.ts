import { useEffect } from 'react'
import type { NextMatch, NoMatch } from '../../core/team'
import type { TeamProps, TeamView } from '../teams'
import { useAnswer } from '../useAnswer'

type Series = TeamView['series'][string]
export const FIRST_SERIES: Series = { gone: [], lineup: [] }

/**
 * What the app core says about the chosen team, or the next one. The marks belong to a team, but which one is shown
 * without a choice, only the answer says. Then it is asked again with them. Undefined until the first answer.
 */
export function useNextMatch<Page extends NextMatch & { kind: string }>(
  { status, sync, view, onView }: TeamProps,
  get: (team: string | null, series: Series) => Promise<Page | NoMatch>,
): Page | NoMatch | undefined {
  const asked = view.team
  const ask = async () => {
    const of = (id: string | null) => get(id, (id !== null && view.series[id]) || FIRST_SERIES)
    const page = await of(asked)
    return 'team' in page && page.team.id !== asked && view.series[page.team.id] ? of(page.team.id) : page
  }
  const answer = useAnswer(async () => ({ asked, page: await ask() }), [asked, view.series, sync, status])
  // The chosen team was deleted, so the next one takes its place.
  const lost = answer !== undefined && asked !== null && answer.asked === asked && !('team' in answer.page && answer.page.team.id === asked)
  useEffect(() => {
    if (lost) onView({ ...view, team: null, chosen: null })
  }, [lost])
  return lost ? undefined : answer?.page
}
