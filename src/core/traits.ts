// What a champion can do in a fight, worked out from what Riot's client says about it. spec: SCOUT-062, A-121

/** What the page shows about a team, in this order. */
export const BRINGS = ['fight', 'front', 'catch', 'afar', 'split', 'protect'] as const
export type Brings = (typeof BRINGS)[number]
/** `late`: a carry that gets strong late. Only the plan asks for it. */
export const TRAITS = [...BRINGS, 'late'] as const
export type Trait = (typeof TRAITS)[number]

/** spec: SCOUT-038 — as the source names it. */
export type DamageKind = 'physical' | 'magic' | 'mixed'

/** A label that was given ("yes") or taken away ("no") by hand. spec: SCOUT-039 */
export interface LabelChange {
  championId: number
  label: string
  value: 'yes' | 'no'
}

/** What the client says about a champion. The ratings go from 0 to 3. */
export interface Kit {
  championId: number
  tags: string[]
  damage: number
  durability: number
  crowdControl: number
  ranged: boolean
  /** Not there in what was stored by an earlier version of the app. */
  /** '': the source was asked and did not say. Null: stored before it was asked for. */
  damageKind?: DamageKind | '' | null
}

/** By champion. One that is missing is one about which nothing is known (SCOUT-062.S2). */
export type Traits = ReadonlyMap<number, ReadonlySet<Trait>>

const RULES: Record<Trait, (kit: Kit, has: (...tags: string[]) => boolean) => boolean> = {
  // Riot's word for it, or somebody close up who dives in or holds others for long.
  fight: ({ crowdControl, durability, ranged }, has) =>
    has('Initiator') || (has('Dive') && crowdControl >= 2) || (!ranged && crowdControl === 3 && durability >= 2),
  front: ({ durability }, has) => durability === 3 || has('Durable'),
  // There is no tag for it: holds one from afar and has the damage for it.
  catch: ({ damage, crowdControl, ranged }, has) =>
    ranged && ((has('Burst') && crowdControl >= 2) || (has('Crowd Control') && crowdControl === 3 && damage >= 2)),
  afar: (_, has) => has('Long Range'),
  // Wins alone against one. Those who dive or stand in front go with the others.
  split: (_, has) => has('Duelist') && !has('Dive', 'Durable', 'Shapeshift', 'Battlecaster'),
  protect: (_, has) => has('Ally Protection'),
  late: (_, has) => has('Hypercarry'),
}

/** What the rules get wrong, because the source has no word for it or no tags at all. Looked through by hand, patch 16.24. */
const CORRECTED: Record<number, { add?: Trait[]; drop?: Trait[] }> = {
  // Without any tag in the source.
  5: { add: ['fight'] }, // Xin Zhao
  102: { add: ['fight'] }, // Shyvana
  904: { add: ['split'] }, // Zaahen
  // Start a fight with the ultimate.
  1: { add: ['fight'] }, // Annie
  9: { add: ['fight'] }, // Fiddlesticks
  85: { add: ['fight'], drop: ['catch'] }, // Kennen
  127: { add: ['fight'] }, // Lissandra
  150: { add: ['fight'] }, // Gnar
  240: { add: ['fight'] }, // Kled
  518: { add: ['fight'] }, // Neeko
  // Keep others from starting one.
  78: { drop: ['fight'] }, // Poppy
  201: { add: ['protect'], drop: ['fight'] }, // Braum
  // A tank, with a 2 in the source.
  113: { add: ['front'] }, // Sejuani
  // Hooks, kicks and grabs.
  19: { add: ['catch'], drop: ['split'] }, // Warwick
  53: { add: ['catch'] }, // Blitzcrank
  64: { add: ['catch'], drop: ['split'] }, // Lee Sin
  72: { add: ['catch'] }, // Skarner
  90: { add: ['catch'] }, // Malzahar
  111: { add: ['catch'] }, // Nautilus
  254: { add: ['catch'] }, // Vi
  412: { add: ['catch'] }, // Thresh
  432: { add: ['catch'] }, // Bard
  555: { add: ['catch'] }, // Pyke
  // Hold an area and not one player.
  34: { drop: ['catch'] }, // Anivia
  69: { drop: ['catch'] }, // Cassiopeia
  // Known for their range, or for a side lane.
  43: { add: ['afar'] }, // Karma
  51: { add: ['afar'], drop: ['catch'] }, // Caitlyn
  76: { add: ['afar'] }, // Nidalee
  75: { add: ['split'] }, // Nasus
  164: { add: ['split'] }, // Camille
  // Bot carries that grow with their items.
  18: { add: ['late'] }, // Tristana
  145: { add: ['late'] }, // Kai'Sa
  221: { add: ['late'], drop: ['catch'] }, // Zeri
  498: { add: ['late'], drop: ['catch'] }, // Xayah
}

/** Null when nothing is known: no tags in the source, and nobody has filled it in here. */
export function traitsOf(kit: Kit): ReadonlySet<Trait> | null {
  const corrected = CORRECTED[kit.championId]
  if (kit.tags.length === 0 && !corrected) return null
  const has = (...tags: string[]) => tags.some((tag) => kit.tags.includes(tag))
  const found = TRAITS.filter((trait) => (RULES[trait](kit, has) || corrected?.add?.includes(trait)) && !corrected?.drop?.includes(trait))
  return new Set(found)
}

/** A change by hand wins over the source and the corrections. spec: SCOUT-039 */
export function traitsByChampion(kits: Kit[], changes: LabelChange[] = []): Traits {
  const found = new Map(
    kits.flatMap((kit) => {
      const traits = traitsOf(kit)
      return traits ? [[kit.championId, new Set(traits)] as const] : []
    }),
  )
  for (const { championId, label, value } of changes) {
    const trait = TRAITS.find((each) => each === label)
    if (!trait) continue
    const traits = found.get(championId) ?? new Set<Trait>()
    found.set(championId, traits)
    if (value === 'yes') traits.add(trait)
    else traits.delete(trait)
  }
  return found
}
