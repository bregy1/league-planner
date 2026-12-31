// The labels of every champion, what was changed by hand, and the own labels. spec: SCOUT-038 to SCOUT-041
import { KIT_NAMES, newestKits, type DatedKit } from '../core/kits'
import { BUILT_IN, changedBy, labelsOf, MEANING_LENGTH, nameProblem, sourceLabels, type NameProblem } from '../core/labels'
import type { LabelsPage } from '../core/types'
import type { Store } from '../data/store'
import type { Clock } from '../sources/limiter'

const sourcedOf = async (store: Store, shipped: DatedKit[]) => new Map(newestKits(await store.kits(), shipped).map((kit) => [kit.championId, sourceLabels(kit)]))

/** What each champion has now, for everything that asks what it can do. spec: SCOUT-038, SCOUT-039 */
export async function championLabels(store: Store, shipped: DatedKit[]): Promise<(championId: number) => ReadonlySet<string>> {
  const source = await sourcedOf(store, shipped)
  const changes = await store.labelChanges()
  const found = new Map<number, ReadonlySet<string>>()
  return (championId) => {
    const known = found.get(championId)
    if (known) return known
    const of = (value: 'yes' | 'no') => changes.filter((change) => change.championId === championId && change.value === value).map(({ label }) => label)
    const labels = labelsOf({ source: source.get(championId) ?? null, added: of('yes'), removed: of('no') })
    found.set(championId, labels)
    return labels
  }
}

export function createLabels({ store, clock, shipped }: { store: Store; clock: Clock; shipped: DatedKit[] }) {
  const sourced = () => sourcedOf(store, shipped)

  return {
    /** Every champion of the patch and every one that came with the app, by name. spec: SCOUT-038.S1 */
    async getLabels(): Promise<LabelsPage> {
      const source = await sourced()
      const changes = await store.labelChanges()
      const names = new Map(shipped.map(({ championId }) => [championId, KIT_NAMES.get(championId)!]))
      for (const { id, name } of await store.championList()) names.set(id, name)
      const of = (id: number, value: 'yes' | 'no') => changes.filter((change) => change.championId === id && change.value === value).map(({ label }) => label)
      return {
        champions: [...names]
          .map(([id, name]) => ({ id, name, source: source.get(id) ?? sourceLabels(undefined, id), added: of(id, 'yes'), removed: of(id, 'no') }))
          .toSorted((a, b) => a.name.localeCompare(b.name)),
        own: await store.ownLabels(),
        given: changes.filter(({ value }) => value === 'yes').map(({ championId, label }) => ({ championId, label })),
      }
    },

    /** spec: SCOUT-039 */
    async setLabel(championId: number, label: string, has: boolean): Promise<void> {
      if (!BUILT_IN.includes(label) && !(await store.ownLabels()).some(({ id }) => id === label)) throw new Error('No such label')
      const changes = (await store.labelChanges()).filter((change) => change.championId === championId)
      const of = (value: 'yes' | 'no') => changes.filter((change) => change.value === value).map((change) => change.label)
      const before = { source: (await sourced()).get(championId) ?? sourceLabels(undefined, championId), added: of('yes'), removed: of('no') }
      const after = changedBy(before, label, has)
      const now = new Map([...after.added.map((each) => [each, 'yes'] as const), ...after.removed.map((each) => [each, 'no'] as const)])
      const gone = changes.filter((change) => !now.has(change.label)).map((change) => [change.label, null] as const)
      const set = [...now].filter(([each, value]) => !changes.some((change) => change.label === each && change.value === value))
      await store.setLabels(championId, [...gone, ...set], clock.now())
    },

    resetLabels: (): Promise<void> => store.resetLabels(clock.now()),

    /** Null as ID makes a new one. spec: SCOUT-041 */
    async saveOwnLabel(id: string | null, name: string, meaning: string): Promise<{ id: string } | { problem: NameProblem }> {
      const own = await store.ownLabels()
      // spec: SCOUT-041.S5 — what came with the app is not to be renamed, and not to be deleted.
      if (id !== null && !own.some((each) => each.id === id)) throw new Error('No own label')
      // Against the names that came with the app the page looks, which has their words.
      const problem = nameProblem(name, own.filter((each) => each.id !== id).map((each) => each.name))
      if (problem) return { problem }
      return { id: await store.saveOwnLabel({ id, name: name.trim(), meaning: meaning.trim().slice(0, MEANING_LENGTH) }, clock.now()) }
    },

    async deleteOwnLabel(id: string): Promise<void> {
      if (!(await store.ownLabels()).some((each) => each.id === id)) throw new Error('No own label')
      await store.deleteOwnLabel(id, clock.now())
    },
  }
}

export type LabelService = ReturnType<typeof createLabels>
