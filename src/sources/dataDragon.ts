import { z } from 'zod'
import { getBytes, getJson, SourceError, type Fetch } from './http'

export const DATA_DRAGON_URL = 'https://ddragon.leagueoflegends.com'

// Newest first. Very old entries have other names, so only the first one is checked.
const versions = z.tuple([z.string().regex(/^\d+\.\d+\.\d+$/)]).rest(z.unknown())
const champions = z.object({
  data: z.record(
    z.string(),
    // Data Dragon calls the number "key" and the word in the addresses "id".
    z.object({ id: z.string().regex(/^\w+$/), key: z.string().regex(/^\d+$/), name: z.string().min(1) }),
  ),
})
const PNG = [0x89, 0x50, 0x4e, 0x47]
const JPEG = [0xff, 0xd8, 0xff]

export interface ChampionInfo {
  id: number
  key: string
  name: string
}

export function createDataDragon(fetch: Fetch, baseUrl = DATA_DRAGON_URL) {
  /** Refuses an answer that does not begin like the expected kind of picture. */
  async function pictureAt(path: string, beginning: number[]): Promise<Uint8Array> {
    const { body } = await getBytes(fetch, baseUrl + path)
    if (!beginning.every((byte, index) => body[index] === byte)) throw new SourceError('unexpected')
    return body
  }

  return {
    async latestVersion(): Promise<string> {
      const answer = versions.safeParse(await getJson(fetch, `${baseUrl}/api/versions.json`))
      if (!answer.success) throw new SourceError('unexpected')
      return answer.data[0]
    },
    async champions(version: string): Promise<ChampionInfo[]> {
      const answer = champions.safeParse(await getJson(fetch, `${baseUrl}/cdn/${version}/data/en_US/champion.json`))
      if (!answer.success) throw new SourceError('unexpected')
      return Object.values(answer.data.data).map(({ id, key, name }) => ({ id: Number(key), key: id, name }))
    },
    /** The icon of a player, as in the League client. spec: STAT-031 */
    profileIcon: (version: string, id: number) => pictureAt(`/cdn/${version}/img/profileicon/${id}.png`, PNG),
    portrait: (version: string, key: string) => pictureAt(`/cdn/${version}/img/champion/${key}.png`, PNG),
    /** The large picture. Its address has no version. */
    artwork: (key: string) => pictureAt(`/cdn/img/champion/splash/${key}_0.jpg`, JPEG),
  }
}

export type DataDragon = ReturnType<typeof createDataDragon>
