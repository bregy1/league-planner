// How one team wins against the other, as far as the champions they play say it. spec: SCOUT-026, research in notes/2026-12-29
import { round } from './compare'
import type { Role } from './match'
import { BRINGS, type Brings, type Trait } from './traits'
import type { Champion } from './types'

/** In the order of the table: of two plans with as many signs the first one is the plan (SCOUT-026.S2). */
export const PLANS = ['fight', 'carry', 'catch', 'afar', 'side', 'lane'] as const
export type PlanKind = (typeof PLANS)[number]

/** A player of one of the teams, for the name with a link. */
export interface Who {
  /** Null: nobody is known in this role. Then `name` is the champion. */
  id: string | null
  name: string
  role: Role
}

/** What the plan needs to know about a team. */
export interface PlanSide {
  /** Whose champion can do it. */
  can(trait: Trait): Who[]
  /** How far each lane is ahead, those without a number left out. Seen from this team. */
  lanes: Ahead[]
}
export interface Ahead {
  who: Who
  /** What they have picked. */
  champion: Champion
  /** With one decimal (SCOUT-027). */
  points: number
}

export interface Plan {
  kind: PlanKind
  /** Whom it is about: the carry, the one in the side lane, or the one of the lane. Null for the others. */
  who: Who | null
}

/** One sentence. "mine": of the team whose plan it is. */
export type PlanReason =
  | { kind: 'fights'; mine: number; theirs: number }
  | { kind: 'can'; trait: Trait; who: Who[] }
  /** Nobody of the other team can do it. */
  | { kind: 'nobody'; trait: Brings }
  /** One of the other team starts fights. */
  | { kind: 'only'; who: Who }
  | ({ kind: 'ahead' | 'split' } & Ahead)
  /** The other team leads in it by two players or more (SCOUT-026.S5). */
  | { kind: 'care'; trait: Brings }

export interface FoundPlan {
  /** False: not all needed signs hold, and this is what comes closest to a plan (SCOUT-026.S3). */
  clear: boolean
  /** Null: nothing comes close either. */
  plan: Plan | null
  /** At most three. */
  reasons: PlanReason[]
  /** What to do when it fails. Null when no other plan holds. */
  otherwise: Plan | null
}

/** More cannot be read at a glance. */
const MOST = 3
/** spec: SCOUT-027.S1 — from so many points on a lane is ahead. */
export const LANE_AHEAD = 1
/** spec: SCOUT-026.S5, SCOUT-028.S3 */
export const LEADS = 2

interface Sign {
  holds: boolean
  /** Left out when another sign of the plan says the same. */
  says?: PlanReason
}
interface Row {
  plan: Plan
  /** Somebody of this team can do it at all. Without them it is not even close to a plan (SCOUT-026.S3). */
  able: boolean
  needed: Sign[]
  more: Sign[]
}

/** The table of SCOUT-026. */
function rowsOf(mine: PlanSide, theirs: PlanSide): Row[] {
  const atLeast = (trait: Trait, players: number): Sign => {
    const who = mine.can(trait)
    return { holds: who.length >= players, says: { kind: 'can', trait, who } }
  }
  const nobody = (trait: Brings): Sign => ({ holds: theirs.can(trait).length === 0, says: { kind: 'nobody', trait } })
  const [fights, theirFights] = [mine.can('fight'), theirs.can('fight')]
  const fewFights: Sign = { holds: theirFights.length <= 1, says: theirFights[0] ? { kind: 'only', who: theirFights[0] } : { kind: 'nobody', trait: 'fight' } }
  const laneOf = (role: Role) => mine.lanes.find(({ who }) => who.role === role)
  const isAhead = (lane: Ahead | undefined): lane is Ahead => lane !== undefined && lane.points >= LANE_AHEAD
  const ahead = (lane: Ahead | undefined): Sign => (isAhead(lane) ? { holds: true, says: { kind: 'ahead', ...lane } } : { holds: false })

  const carry = mine.can('late').find(({ role }) => role === 'BOTTOM') ?? null
  const byPoints = mine.lanes.toSorted((a, b) => b.points - a.points)
  const pushers = mine.can('split')
  const side = byPoints.find((lane) => isAhead(lane) && pushers.some(({ role }) => role === lane.who.role))
  const [best, second] = byPoints
  const isClear = best !== undefined && best.points >= 2 && (!second || round(best.points - second.points) >= 1)
  return [
    {
      plan: { kind: 'fight', who: null },
      able: fights.length > 0,
      needed: [
        { holds: fights.length >= 2 && fights.length > theirFights.length, says: { kind: 'fights', mine: fights.length, theirs: theirFights.length } },
        atLeast('front', 1),
      ],
      more: [nobody('front'), nobody('protect'), { holds: fights.length >= 3 }],
    },
    {
      plan: { kind: 'carry', who: carry },
      able: carry !== null,
      needed: [{ holds: carry !== null, says: { kind: 'can', trait: 'late', who: carry ? [carry] : [] } }, atLeast('protect', 1), atLeast('front', 1)],
      more: [fewFights, nobody('catch'), ahead(laneOf('BOTTOM'))],
    },
    {
      plan: { kind: 'catch', who: null },
      able: mine.can('catch').length > 0,
      needed: [atLeast('catch', 2), nobody('protect')],
      more: [nobody('front'), { holds: mine.can('catch').length >= 3 }],
    },
    {
      plan: { kind: 'afar', who: null },
      able: mine.can('afar').length > 0,
      needed: [atLeast('afar', 2), fewFights],
      more: [{ holds: mine.can('afar').length >= 3 }, atLeast('protect', 1)],
    },
    {
      plan: { kind: 'side', who: side?.who ?? null },
      able: side !== undefined,
      needed: [side ? { holds: true, says: { kind: 'split', ...side } } : { holds: false }],
      more: [fewFights, nobody('split')],
    },
    {
      plan: { kind: 'lane', who: best?.who ?? null },
      able: isClear,
      needed: [isClear ? ahead(best) : { holds: false }],
      more: best?.who.role === 'JUNGLE' ? [] : [ahead(laneOf('JUNGLE'))],
    },
  ]
}

const holding = (signs: Sign[]) => signs.filter(({ holds }) => holds).length

/** spec: SCOUT-026.S3 */
const isClose = ({ able, needed }: Row) => able && holding(needed) > 0

/** spec: SCOUT-026.S1, S2, S3, S5 — `warn`: with a warning about what the other team does better. */
export function planOf(mine: PlanSide, theirs: PlanSide, warn: boolean): FoundPlan {
  const rows = rowsOf(mine, theirs)
    .filter(isClose)
    .map((row) => ({ ...row, lacks: row.needed.length - holding(row.needed), signs: holding(row.needed) + holding(row.more) }))
  // The sorting keeps the order of the table where both numbers are the same.
  const [first, second] = rows.toSorted((a, b) => a.lacks - b.lacks || b.signs - a.signs)
  const clear = first?.lacks === 0
  const [worst] = BRINGS.map((trait) => ({ trait, lead: theirs.can(trait).length - mine.can(trait).length })).toSorted((a, b) => b.lead - a.lead)
  const care: PlanReason[] = warn && worst!.lead >= LEADS ? [{ kind: 'care', trait: worst!.trait }] : []
  const reasons = (first ? [...first.needed, ...first.more] : []).flatMap(({ holds, says }) => (holds && says ? [says] : []))
  return {
    clear,
    plan: first?.plan ?? null,
    reasons: [...reasons.slice(0, MOST - care.length), ...care],
    otherwise: clear && second?.lacks === 0 ? second.plan : null,
  }
}
