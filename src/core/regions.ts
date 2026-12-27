/** Riot's servers, the names players use for them, and the address group that holds their matches. */
export const REGIONS = [
  { id: 'euw1', name: 'EUW', cluster: 'europe' },
  { id: 'eun1', name: 'EUNE', cluster: 'europe' },
  { id: 'tr1', name: 'TR', cluster: 'europe' },
  { id: 'ru', name: 'RU', cluster: 'europe' },
  { id: 'me1', name: 'ME', cluster: 'europe' },
  { id: 'na1', name: 'NA', cluster: 'americas' },
  { id: 'br1', name: 'BR', cluster: 'americas' },
  { id: 'la1', name: 'LAN', cluster: 'americas' },
  { id: 'la2', name: 'LAS', cluster: 'americas' },
  { id: 'kr', name: 'KR', cluster: 'asia' },
  { id: 'jp1', name: 'JP', cluster: 'asia' },
  { id: 'oc1', name: 'OCE', cluster: 'sea' },
  { id: 'sg2', name: 'SG', cluster: 'sea' },
  { id: 'tw2', name: 'TW', cluster: 'sea' },
  { id: 'vn2', name: 'VN', cluster: 'sea' },
] as const

export type RegionId = (typeof REGIONS)[number]['id']
export type Cluster = (typeof REGIONS)[number]['cluster']

export const REGION_IDS = REGIONS.map((region) => region.id) as [RegionId, ...RegionId[]]

export function regionOf(id: RegionId) {
  return REGIONS.find((region) => region.id === id)!
}
