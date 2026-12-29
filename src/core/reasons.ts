// The few sentences that say why a champion is recommended, the most important first. spec: DRAFT-012.S6
import type { Option } from './advice'
import type { Role } from './match'
import type { Champion } from './types'

/** From so many points on something is worth a sentence. */
const COUNTS = 1
/** More cannot be read while a draft is running. */
const MOST = 3

/** What speaks against a champion, or asks for care. */
export const CARE = ['playsBadly', 'weak', 'hard', 'blind']

export type Reason =
  | { kind: 'plays' | 'playsBadly' | 'strong' | 'weak' | 'blind' | 'small' | 'even' }
  /** Picked enemies only, the one that counts most first. */
  | { kind: 'good' | 'hard'; enemies: { champion: Champion; role: Role }[] }

/** `role`: the one it is recommended for. Its opponent decides whether it is a blind pick. */
export function reasonsOf({ plays, strong, against }: Pick<Option, 'plays' | 'strong' | 'against'>, role: Role): Reason[] {
  const picked = against.flatMap(({ role, picked, value }) => (picked && value !== null ? [{ champion: picked, role, value }] : []))
  const enemies = (sign: 1 | -1) => {
    const found = picked.filter(({ value }) => sign * value >= COUNTS).sort((a, b) => sign * (b.value - a.value))
    return { size: sign * found.reduce((sum, { value }) => sum + value, 0), enemies: found.slice(0, 2).map(({ champion, role }) => ({ champion, role })) }
  }
  const [good, hard] = [enemies(1), enemies(-1)]
  type Sized = { size: number; reason: Reason }
  const bySize = (all: Sized[]) => all.filter(({ size }) => size >= COUNTS).sort((a, b) => b.size - a.size).map(({ reason }) => reason)
  const forIt = bySize([
    { size: plays, reason: { kind: 'plays' } },
    { size: strong, reason: { kind: 'strong' } },
    { size: good.size, reason: { kind: 'good', enemies: good.enemies } },
  ])
  const [worst] = bySize([
    { size: -plays, reason: { kind: 'playsBadly' } },
    { size: -strong, reason: { kind: 'weak' } },
    { size: hard.size, reason: { kind: 'hard', enemies: hard.enemies } },
  ])
  const isBlind = against.some((enemy) => enemy.role === role && !enemy.picked)
  const care: Reason[] = [...(worst ? [worst] : []), ...(isBlind ? [{ kind: 'blind' } as const] : [])]
  if (forIt.length > 0) return [...forIt.slice(0, MOST - care.length), ...care]
  // Only what is true: without a single advantage nothing is said about advantages.
  const sum = plays + strong + against.reduce((all, { value }) => all + (value ?? 0), 0)
  if (!worst && sum > 0) return [{ kind: 'small' }, ...care]
  return care.length > 0 ? care : [{ kind: 'even' }]
}
