// What the screens may send, checked before it reaches the core.
import { z } from 'zod'
import { ROLES } from '../core/match'
import { GOAL, MARKS, MATCHUP_NOTE_LENGTH, NOTE_LENGTH, POOL_STATUSES, PUBLIC_SOURCES } from '../core/types'

const championId = z.number().int().positive()

/** spec: POOL-004, POOL-005, POOL-007.S5 */
export const poolInputs = {
  rateChampion: z.tuple([championId, z.number().int().min(1).max(5).nullable()]),
  setPoolStatus: z.tuple([championId, z.enum(POOL_STATUSES).nullable()]),
  savePlan: z.tuple([championId, z.number().int().min(GOAL.least).max(GOAL.most), z.string().max(NOTE_LENGTH)]),
}

/** spec: CNTR-005 to CNTR-010, CNTR-013 */
export const counterInputs = {
  getCounterPick: z.tuple([z.enum(ROLES).nullable(), championId.nullable(), z.boolean()]),
  getMatchups: z.tuple([championId.nullable(), z.boolean()]),
  setMark: z.tuple([championId, championId, z.enum(MARKS).nullable()]),
  saveMatchupNote: z.tuple([championId, championId, z.string().max(MATCHUP_NOTE_LENGTH)]),
  openSource: z.tuple([z.enum(PUBLIC_SOURCES)]),
}
