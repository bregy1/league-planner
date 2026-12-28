// What the screens may send, checked before it reaches the core.
import { z } from 'zod'
import { ROLES } from '../core/match'
import { REGION_IDS } from '../core/regions'
import { LEAGUES, TEAM_KINDS } from '../core/team'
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

const id = z.string().max(100)
/** Longer than anything allowed, so that the core can say what is wrong with it. */
const text = z.string().max(1_000)

/** spec: SCOUT-001 to SCOUT-020 */
export const teamInputs = {
  saveTeam: z.tuple([
    z.object({
      id: id.nullable(),
      kind: z.enum(TEAM_KINDS),
      name: text,
      league: z.enum(LEAGUES).nullable(),
      matchDay: text.nullable(),
      region: z.enum(REGION_IDS),
      players: z
        .array(
          z.object({
            id: id.nullable(),
            name: text,
            me: z.boolean(),
            role: z.enum(ROLES).nullable(),
            substitute: z.boolean(),
            riotIds: z.array(text).max(100),
          }),
        )
        .max(100),
    }),
  ]),
  getTeams: z.tuple([id.nullable()]),
  team: z.tuple([id]),
  setPlayerRole: z.tuple([id, z.enum(ROLES).nullable()]),
  correctRiotId: z.tuple([id, text]),
  getComparison: z.tuple([id.nullable(), z.array(id).max(20), z.array(championId).max(200)]),
  getFacts: z.tuple([id.nullable(), z.array(id).max(20)]),
}
