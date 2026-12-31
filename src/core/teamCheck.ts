// What a team of champions should have, and what is missing. Without points: no effect was found. spec: SYN-007
import type { Role } from './match'

export const TEAM_CHECKS = ['cc', 'starts', 'front', 'range', 'damage'] as const
export type TeamCheck = (typeof TEAM_CHECKS)[number]

/** The label that fills each check. */
export const CHECK_LABELS: Record<Exclude<TeamCheck, 'damage'>, string> = { cc: 'control-strong', starts: 'fight', front: 'front', range: 'afar' }
/** From so many champions of one kind of damage on it is said. spec: SYN-007.S2 */
export const SAME_DAMAGE = 4

export interface Checked {
  check: TeamCheck
  ok: boolean
  /** The champions that bring it, or that deal the one kind of damage. */
  champions: number[]
  /** Only for the damage, and only when it is missing. */
  kind: 'physical' | 'magic' | null
  /** The open roles that can still bring what is missing. spec: SYN-007.S1 */
  canStill: Role[]
}

/**
 * `team`: the champions picked so far with their labels. `open`: the roles without a pick. A check that is switched off
 * is not made (SYN-007.S3). Every known champion has labels, so one without any is unknown and could bring it (SYN-007.S5).
 */
export function checkTeam(team: { champion: number; labels: ReadonlySet<string> }[], open: Role[] = [], off: ReadonlySet<TeamCheck> = new Set()): Checked[] {
  return TEAM_CHECKS.filter((check) => !off.has(check)).map((check) => {
    if (check === 'damage') {
      const of = (kind: 'physical' | 'magic') => team.filter(({ labels }) => labels.has(`damage-${kind}`)).map(({ champion }) => champion)
      const kind = (['physical', 'magic'] as const).find((each) => of(each).length >= SAME_DAMAGE) ?? null
      return { check, ok: kind === null, champions: kind ? of(kind) : [], kind, canStill: kind ? open : [] }
    }
    const champions = team.filter(({ labels }) => labels.has(CHECK_LABELS[check])).map(({ champion }) => champion)
    const ok = champions.length > 0 || team.some(({ labels }) => labels.size === 0)
    return { check, ok, champions, kind: null, canStill: ok ? [] : open }
  })
}
