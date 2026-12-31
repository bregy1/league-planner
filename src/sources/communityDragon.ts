import { z } from 'zod'
import type { DamageKind, Kit } from '../core/traits'
import { getJson, SourceError, type Fetch, type Request } from './http'

export const COMMUNITY_DRAGON_URL = 'https://raw.communitydragon.org'

const FOLDER = '/latest/plugins/rcp-be-lol-game-data/global/default/v1/champions'

const rating = z.number().int().min(0).max(3)
/** Empty where Riot has given none. */
const tag = z.string().max(100)
/** Any other word of the source, or none, leaves the kind of damage unknown: '', so that it is not asked for again. */
const DAMAGE: Record<string, DamageKind> = { kPhysical: 'physical', kMagic: 'magic', kMixed: 'mixed' }
const champion = z.object({
  id: z.number().int(),
  tacticalInfo: z.object({ attackType: z.enum(['melee', 'ranged']), damageType: z.string().max(100).optional() }),
  playstyleInfo: z.object({ damage: rating, durability: rating, crowdControl: rating }),
  championTagInfo: z.object({ championTagPrimary: tag, championTagSecondary: tag }),
})

/** A public copy of the files of Riot's client. */
export function createCommunityDragon(fetch: Fetch, program: string, baseUrl = COMMUNITY_DRAGON_URL) {
  return {
    /** What the client says about how a champion plays. */
    async kit(championId: number, { signal }: Request = {}): Promise<Kit> {
      const headers = { 'user-agent': program }
      const answer = champion.safeParse(await getJson(fetch, `${baseUrl}${FOLDER}/${championId}.json`, { headers, ...(signal && { signal }) }))
      if (!answer.success || answer.data.id !== championId) throw new SourceError('unexpected')
      const { playstyleInfo, championTagInfo, tacticalInfo } = answer.data
      const tags = [championTagInfo.championTagPrimary, championTagInfo.championTagSecondary].filter((each) => each !== '')
      return { championId, tags, ...playstyleInfo, ranged: tacticalInfo.attackType === 'ranged', damageKind: DAMAGE[tacticalInfo.damageType ?? ''] ?? ('' as const) }
    },
  }
}

export type CommunityDragon = ReturnType<typeof createCommunityDragon>
