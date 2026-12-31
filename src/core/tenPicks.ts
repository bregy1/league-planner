// How the game is won with the ten champions that were picked. spec: SCOUT-026
import type { AdviceInput, DraftAdvice, MatchupOf, Place } from './advice'
import { matchupsOf, isKnown } from './advice'
import { round, sideOf } from './compare'
import { laneState, type Laning, type Picks } from './laning'
import { ROLES, type Role } from './match'
import { planOf, type Ahead, type FoundPlan, type PlanSide, type Who } from './plan'
import type { Trait, Traits } from './traits'

export interface PlansOfTen {
  ours: FoundPlan
  theirs: FoundPlan
}

/** Somebody who has picked. Without a player the champion gives the name (SCOUT-026.S10). */
const whoOf = ({ role, player, champion }: Place): Who => ({ id: player?.id ?? null, name: player?.name ?? champion!.name, role })

/** By how much the first champion wins more often against the second one than both do in general. Both sources of the same number, so that it does not matter who asks. */
export function between(matchup: MatchupOf, role: Role, one: number, two: number): number | null {
  const [there, back] = [matchup(one, role)(two, role), matchup(two, role)(one, role)]
  const known = [there, back === null ? null : -back].flatMap((points) => points ?? [])
  return known.length === 0 ? null : known.reduce((sum, points) => sum + points, 0) / known.length
}

type Input = Pick<AdviceInput, 'lanes' | 'values' | 'strength' | 'champions' | 'now' | 'ownResults'>

/** Null as long as a place is open. */
export function plansOfTen(input: Input, places: DraftAdvice['places'], traits: Traits, laning: Laning): PlansOfTen | null {
  if ([...places.us, ...places.them].some(({ champion }) => !champion)) return null
  const matchup = matchupsOf(input.values)

  /** How well the player plays the pick, as long as they know it. spec: SCOUT-026.S9 */
  function played(side: 'us' | 'them', { role, champion }: Place): number {
    const player = input.lanes.find((lane) => lane.role === role)?.[side]
    if (!player || !input.ownResults) return 0
    // Nothing is gone any more: these are the picks. And both teams are seen in the same way.
    const { uses, estimates, average } = sideOf(player, role, { ...input, gone: new Set() }, false)
    const use = uses.find((each) => each.champion.id === champion!.id)
    const estimate = estimates.get(champion!.id)
    return use && isKnown(use) && estimate !== undefined ? estimate - average - (input.strength.of(champion!.id, role) ?? 0) : 0
  }
  const [ourPicks, theirPicks] = [places.us, places.them].map((side) => Object.fromEntries(side.map(({ role, champion }) => [role, champion!.id]))) as [Picks, Picks]
  /** Who is behind on the map is never ahead here, whatever the other numbers say. spec: SCOUT-026.S9 */
  function onMap(role: Role, side: 'us' | 'them', points: number): number {
    const { call } = laneState(laning, role === 'UTILITY' ? 'BOTTOM' : role, ourPicks, theirPicks)
    const behind = side === 'us' ? call === 'losing' || call === 'hard-losing' : call === 'winning' || call === 'hard-winning'
    return behind ? Math.min(points, 0) : points
  }
  const lanes = ROLES.flatMap((role): Record<'us' | 'them', Ahead>[] => {
    const [ours, theirs] = [places.us, places.them].map((side) => side.find((place) => place.role === role)!) as [Place, Place]
    const [mine, other] = [ours, theirs].map(({ champion }) => input.strength.of(champion!.id, role))
    const matched = between(matchup, role, ours.champion!.id, theirs.champion!.id)
    // Without any public number nothing is said about the lane.
    if (matched === null && (mine === null || other === null)) return []
    const points = round((mine ?? 0) + played('us', ours) - (other ?? 0) - played('them', theirs) + (matched ?? 0))
    const ahead = (place: Place, points: number): Ahead => ({ who: whoOf(place), champion: place.champion!, points })
    // Never "-0", which would be shown with a sign.
    return [{ us: ahead(ours, onMap(role, 'us', points)), them: ahead(theirs, onMap(role, 'them', 0 - points)) }]
  })
  const sideOfPlan = (side: 'us' | 'them'): PlanSide => ({
    can: (trait: Trait) => places[side].filter(({ champion }) => traits.get(champion!.id)?.has(trait)).map(whoOf),
    lanes: lanes.map((lane) => lane[side]),
  })
  const [us, them] = [sideOfPlan('us'), sideOfPlan('them')]
  return { ours: planOf(us, them, true), theirs: planOf(them, us, false) }
}
