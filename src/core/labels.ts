// The labels of the champions: what comes from the source, what was changed by hand, and what to suggest. spec: SCOUT-038 to SCOUT-041
import { TRAITS, traitsOf, type Kit } from './traits'

/** Of each of these a champion has exactly one. spec: SCOUT-039.S6 */
export const ONE_OF: readonly (readonly string[])[] = [
  ['control-strong', 'control-some', 'control-little'],
  ['damage-physical', 'damage-magic', 'damage-mixed'],
  ['ranged', 'melee'],
]

/** Riot's words that become a label as they are. */
const TAGS: Record<string, string[]> = {
  burst: ['Burst'],
  dive: ['Dive'],
  mobile: ['Mobile'],
  area: ['AoE'],
  sustained: ['Sustained Damage', 'Damage-over-Time'],
  heal: ['Self Healing'],
  stealth: ['Stealth'],
}

/**
 * Champions that snowball their lane, by champion. Riot says nothing about it, so the app proposes these; tested once
 * with stored matches (notes/2026-12-31-laning-tested.md). spec: SCOUT-042.S11
 */
export const SNOWBALL: ReadonlySet<number> = new Set([
  119, 55, 429, 58, 80, 7, 76, 60, // Draven, Katarina, Kalista, Renekton, Pantheon, LeBlanc, Nidalee, Elise
  64, 107, 121, 238, 91, 246, 84, 39, // Lee Sin, Rengar, Kha'Zix, Zed, Talon, Qiyana, Akali, Irelia
  114, 92, 122, 2, 126, 236, 360, 18, // Fiora, Riven, Darius, Olaf, Jayce, Lucian, Samira, Tristana
  895, 555, 11, 23, 120, 28, 203, 105, // Nilah, Pyke, Master Yi, Tryndamere, Hecarim, Evelynn, Kindred, Fizz
])

/**
 * Champions that stop somebody who jumps at them or their carry, by champion. Riot's words say nothing about it, so the app
 * proposes these, by what their kits do. spec: SCOUT-053.S1
 */
export const ANTI_DIVE: ReadonlySet<number> = new Set([
  711, 127, 90, 34, 134, 163, 268, 45, // Vex, Lissandra, Malzahar, Anivia, Syndra, Taliyah, Azir, Veigar
  69, 3, 78, 79, 98, 57, 498, 67, // Cassiopeia, Galio, Poppy, Gragas, Shen, Maokai, Xayah, Vayne
  40, 117, 902, 412, 12, 201, 44, 888, // Janna, Lulu, Milio, Thresh, Alistar, Braum, Taric, Renata Glasc
  223, 26, 25, // Tahm Kench, Zilean, Morgana
])

/** What Riot's words leave out. It stands beside them, so that an update of the source does not take it away. spec: SCOUT-053.S2 */
const LEFT_OUT: Record<number, string[]> = {
  950: ['burst'], // Naafiri
  143: ['area'], // Zyra
}

/** The labels that come with the app. Each has a name and a meaning in the texts. */
export const BUILT_IN: readonly string[] = [...ONE_OF.flat(), ...TRAITS, ...Object.keys(TAGS), 'snowball', 'antidive']

/** What the source says, with the corrections of the traits. Null: nothing. spec: SCOUT-038.S1, SCOUT-038.S5 */
export function sourceLabels(kit: Kit | undefined, championId = kit?.championId): string[] | null {
  // The proposals of the app stand there also before the source said anything.
  const proposed = championId === undefined ? [] : [...(SNOWBALL.has(championId) ? ['snowball'] : []), ...(ANTI_DIVE.has(championId) ? ['antidive'] : [])]
  if (!kit) return proposed.length > 0 ? proposed : null
  return [
    ...proposed,
    kit.crowdControl === 3 ? 'control-strong' : kit.crowdControl === 2 ? 'control-some' : 'control-little',
    ...(kit.damageKind ? [`damage-${kit.damageKind}`] : []),
    kit.ranged ? 'ranged' : 'melee',
    ...(traitsOf(kit) ?? []),
    ...Object.entries(TAGS).flatMap(([label, words]) => (words.some((word) => kit.tags.includes(word)) || LEFT_OUT[kit.championId]?.includes(label) ? [label] : [])),
  ]
}

/** What was changed by hand for one champion. */
export interface Hand {
  added: string[]
  removed: string[]
}
export interface Labelled extends Hand {
  source: string[] | null
}

const groupOf = (label: string) => ONE_OF.find((group) => group.includes(label)) ?? []

/** Whether the label can be taken away. One of which there is exactly one only as far as it was given by hand. spec: SCOUT-039.S6 */
export const isTakeable = ({ source, added }: Labelled, label: string) => groupOf(label).length === 0 || (added.includes(label) && !source?.includes(label))

/** What a champion has: the source without what was taken away, and what was given. What was given replaces its likes. */
export function labelsOf({ source, added, removed }: Labelled): Set<string> {
  const replaced = new Set([...removed, ...added.flatMap(groupOf)])
  return new Set([...(source ?? []).filter((label) => !replaced.has(label)), ...added])
}

/**
 * The changes by hand after a label was given or taken away. What the source says already is no change. One of a kind
 * is never taken away, so that there is always one: without the given one the one of the source is there again. spec: SCOUT-039
 */
export function changedBy({ source, added, removed }: Labelled, label: string, has: boolean): Hand {
  const others = has ? groupOf(label) : []
  const without = (labels: string[]) => labels.filter((each) => each !== label && !others.includes(each))
  const said = source?.includes(label) ?? false
  return {
    added: [...without(added), ...(has && !said ? [label] : [])],
    removed: [...without(removed), ...(!has && said && groupOf(label).length === 0 ? [label] : [])],
  }
}

interface Named {
  id: number
  name: string
}
export type Candidate = Named & Labelled

/** More than this is a list to read and not a suggestion. */
const MOST = 8
/** So many of the labels that were given last to others stand first. */
const RECENT = 2

const byName = (a: string, b: string) => a.localeCompare(b)

/**
 * spec: SCOUT-040.S1, SCOUT-040.S5 — first the two given last to other champions, then what the champions most like
 * this one have most often; among those who share fewer labels only as far as there is room left.
 * `given`: what was given by hand, the latest last.
 */
export function suggestLabels(champion: Candidate, all: Candidate[], given: { championId: number; label: string }[], nameOf: (label: string) => string | undefined): string[] {
  const has = labelsOf(champion)
  const closed = new Set([...has, ...champion.removed, ...[...has].flatMap(groupOf)])
  const found: string[] = []
  const offer = (label: string) => {
    if (nameOf(label) !== undefined && !closed.has(label) && !found.includes(label)) found.push(label)
  }
  for (const { championId, label } of given.toReversed()) if (championId !== champion.id && found.length < RECENT) offer(label)

  const others = all.filter(({ id }) => id !== champion.id).map(labelsOf)
  const shared = others.map((labels) => [...labels].filter((label) => has.has(label)).length)
  for (const likeness of [...new Set(shared)].sort((a, b) => b - a)) {
    const often = new Map<string, number>()
    others.forEach((labels, i) => {
      if (shared[i] === likeness) for (const label of labels) often.set(label, (often.get(label) ?? 0) + 1)
    })
    const ordered = [...often].filter(([label]) => nameOf(label) !== undefined).sort(([a, n], [b, m]) => m - n || byName(nameOf(a)!, nameOf(b)!))
    for (const [label] of ordered) offer(label)
    if (found.length >= MOST) break
  }
  return found.slice(0, MOST)
}

/** spec: SCOUT-040.S2, SCOUT-040.S5 — those without the label who share the most labels with those that have it. */
export function suggestChampions(label: string, all: Candidate[]): number[] {
  const labelled = all.map((champion) => ({ champion, labels: labelsOf(champion) }))
  /** How many of those that have the label have each other one. */
  const often = new Map<string, number>()
  for (const { labels } of labelled) if (labels.has(label)) for (const each of labels) often.set(each, (often.get(each) ?? 0) + 1)
  if (often.size === 0) return []
  return labelled
    .filter(({ champion, labels }) => !labels.has(label) && !champion.removed.includes(label))
    .map(({ champion, labels }) => ({ champion, shared: [...labels].reduce((sum, each) => sum + (often.get(each) ?? 0), 0) }))
    .sort((a, b) => b.shared - a.shared || byName(a.champion.name, b.champion.name))
    .slice(0, MOST)
    .map(({ champion }) => champion.id)
}

export const NAME_LENGTH = 30
export const MEANING_LENGTH = 200
export type NameProblem = 'empty' | 'long' | 'taken'

/** spec: SCOUT-041.S2, SCOUT-041.S6 — `taken`: the names of the other labels. */
export function nameProblem(name: string, taken: string[]): NameProblem | null {
  const wanted = name.trim().toLocaleLowerCase()
  if (wanted === '') return 'empty'
  if (name.trim().length > NAME_LENGTH) return 'long'
  return taken.some((each) => each.toLocaleLowerCase() === wanted) ? 'taken' : null
}
