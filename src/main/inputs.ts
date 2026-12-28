// What the screens may send, checked before it reaches the core.
import { z } from 'zod'
import { GOAL, NOTE_LENGTH, POOL_STATUSES } from '../core/types'

const championId = z.number().int().positive()

/** spec: POOL-004, POOL-005, POOL-007.S5 */
export const poolInputs = {
  rateChampion: z.tuple([championId, z.number().int().min(1).max(5).nullable()]),
  setPoolStatus: z.tuple([championId, z.enum(POOL_STATUSES).nullable()]),
  savePlan: z.tuple([championId, z.number().int().min(GOAL.least).max(GOAL.most), z.string().max(NOTE_LENGTH)]),
}
