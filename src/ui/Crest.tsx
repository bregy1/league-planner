/** By the name of the tier in small letters. */
const EMBLEMS = import.meta.glob<string>('./ranks/*.webp', { eager: true, query: '?url', import: 'default' })

/** The emblem Riot gives a tier. The name of the tier stands next to it. spec: STAT-024.S1 */
export function Crest({ tier }: { tier: string }) {
  const emblem = EMBLEMS[`./ranks/${tier.toLowerCase()}.webp`]
  return emblem ? <img className="crest" src={emblem} alt="" /> : null
}
