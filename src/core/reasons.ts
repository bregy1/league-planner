// The few sentences that say why a champion is recommended, the most important first. spec: DRAFT-012.S6, SCOUT-029.S4
import type { Option } from './advice'
import { round } from './compare'
import { CLEAR_LANE } from './draft'
import type { Role } from './match'
import type { Champion } from './types'

/** From so many points on something is worth a sentence. */
const COUNTS = 1
/** More cannot be read while a draft is running. */
const MOST = 3

/** What speaks against a champion, or asks for care. */
export const CARE = ['playsBadly', 'weak', 'hard', 'blind', 'loses']

export type Reason =
  | { kind: 'plays' | 'playsBadly' | 'strong' | 'weak' | 'blind' | 'small' | 'even' }
  /** Picked enemies only, the one that counts most first. */
  | { kind: 'good' | 'hard'; enemies: { champion: Champion; role: Role }[] }

/** The same before the draft, when nobody has picked: the enemies are what the opponent of the role probably takes. */
export type EarlyReason =
  | { kind: 'plays' | 'playsBadly' | 'strong' | 'weak' }
  /** Too few games to say more, or nothing that stands out. */
  | { kind: 'few' | 'plain' }
  | { kind: 'good' | 'hard' | 'loses'; enemies: Champion[] }

type Sized<T> = { size: number; reason: T }
const bySize = <T>(all: Sized<T>[]) => all.filter(({ size }) => size >= COUNTS).sort((a, b) => b.size - a.size).map(({ reason }) => reason)

/** `role`: the one it is recommended for. Its opponent decides whether it is a blind pick. */
export function reasonsOf({ plays, strong, against }: Pick<Option, 'plays' | 'strong' | 'against'>, role: Role): Reason[] {
  const picked = against.flatMap(({ role, picked, value }) => (picked && value !== null ? [{ champion: picked, role, value }] : []))
  const enemies = (sign: 1 | -1) => {
    const found = picked.filter(({ value }) => sign * value >= COUNTS).sort((a, b) => sign * (b.value - a.value))
    return { size: sign * found.reduce((sum, { value }) => sum + value, 0), enemies: found.slice(0, 2).map(({ champion, role }) => ({ champion, role })) }
  }
  const [good, hard] = [enemies(1), enemies(-1)]
  // spec: SCOUT-034.S4
  const played = plays ?? 0
  const forIt = bySize<Reason>([
    { size: played, reason: { kind: 'plays' } },
    { size: strong, reason: { kind: 'strong' } },
    { size: good.size, reason: { kind: 'good', enemies: good.enemies } },
  ])
  const [worst] = bySize<Reason>([
    { size: -played, reason: { kind: 'playsBadly' } },
    { size: -strong, reason: { kind: 'weak' } },
    { size: hard.size, reason: { kind: 'hard', enemies: hard.enemies } },
  ])
  const isBlind = against.some((enemy) => enemy.role === role && !enemy.picked)
  const care: Reason[] = [...(worst ? [worst] : []), ...(isBlind ? [{ kind: 'blind' } as const] : [])]
  if (forIt.length > 0) return [...forIt.slice(0, MOST - care.length), ...care]
  // Only what is true: without a single advantage nothing is said about advantages.
  const sum = played + strong + against.reduce((all, { value }) => all + (value ?? 0), 0)
  if (!worst && sum > 0) return [{ kind: 'small' }, ...care]
  return care.length > 0 ? care : [{ kind: 'even' }]
}

/**
 * `foes`: what the opponent of the role probably takes, with the matchup of the champion in points. Nothing speaks for a
 * champion with `held`, so only the warnings are left of it. spec: SCOUT-029.S4, POOL-012.S6
 */
export function reasonsBefore({ plays, strong, known, held }: Pick<Option, 'plays' | 'strong' | 'known' | 'held'>, foes: { champion: Champion; points: number }[]): EarlyReason[] {
  const sorted = foes.toSorted((a, b) => b.points - a.points)
  const worst = sorted.at(-1)
  // It has to be said, however much speaks for the champion.
  const loses: EarlyReason[] = worst && round(worst.points) <= -CLEAR_LANE ? [{ kind: 'loses', enemies: [worst.champion] }] : []
  if (!known) return held ? loses : [{ kind: 'few' }, ...loses]
  const good = sorted.filter(({ points }) => points >= COUNTS).slice(0, 2)
  const played = plays ?? 0
  const forIt = bySize<EarlyReason>([
    { size: played, reason: { kind: 'plays' } },
    { size: strong, reason: { kind: 'strong' } },
    { size: sorted[0]?.points ?? 0, reason: { kind: 'good', enemies: good.map(({ champion }) => champion) } },
  ])
  const against = bySize<EarlyReason>([
    { size: -played, reason: { kind: 'playsBadly' } },
    { size: -strong, reason: { kind: 'weak' } },
    { size: worst && loses.length === 0 ? -worst.points : 0, reason: { kind: 'hard', enemies: worst ? [worst.champion] : [] } },
  ])
  const care = [...against.slice(0, 1), ...loses]
  if (held) return care
  const found = [...forIt.slice(0, MOST - care.length), ...care]
  return found.length > 0 ? found : [{ kind: 'plain' }]
}
