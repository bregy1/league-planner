import Database from 'better-sqlite3'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { KIT_NAMES, KITS, newestKits } from '../../src/core/kits'
import { ANTI_DIVE, BUILT_IN, changedBy, isTakeable, labelsOf, nameProblem, ONE_OF, sourceLabels, suggestChampions, suggestLabels, type Candidate } from '../../src/core/labels'
import { BRINGS, traitsByChampion, type Kit } from '../../src/core/traits'
import { labelInputs } from '../../src/main/inputs'
import { createLabels } from '../../src/main/labels'
import { createWorld, DAY, KEY, type World } from './world'

const [AHRI, LEONA, XIN_ZHAO] = [103, 89, 5]
/** A champion that is newer than the list of the app. */
const NEWCOMER = { id: 5_000, key: 'Newcomer', name: 'Newcomer' }

let world: World
beforeEach(() => {
  world = createWorld({ withSources: true, withKits: true, shipped: KITS })
})
afterEach(() => world.close())

const labels = () => createLabels({ store: world.store, clock: { now: world.now, wait: async () => {} }, shipped: KITS })
const rowOf = async (id: number) => (await labels().getLabels()).champions.find((champion) => champion.id === id)!
const has = async (id: number) => [...labelsOf(await rowOf(id))].sort()
const traits = async () => traitsByChampion(newestKits(await world.store.kits(), KITS), await world.store.labelChanges())

describe('the labels of the champions', () => {
  it('@spec SCOUT-038.S1 every champion that came with the app has its labels, also before anything was asked for', async () => {
    world.offline = true
    const { champions, own, given } = await labels().getLabels()
    expect(world.fetch).not.toHaveBeenCalled()
    expect([own, given]).toEqual([[], []])
    expect(champions.length).toBeGreaterThan(170)
    expect(champions.map(({ id }) => id).toSorted((a, b) => a - b)).toEqual(KITS.map(({ championId }) => championId))
    for (const champion of champions) {
      expect(champion.name, `${champion.id}`).toBe(KIT_NAMES.get(champion.id))
      // Exactly one of each kind, and nothing that is not a label of the app.
      expect(ONE_OF.map((group) => champion.source!.filter((label) => group.includes(label)).length), champion.name).toEqual([1, 1, 1])
      expect(champion.source!.filter((label) => !BUILT_IN.includes(label))).toEqual([])
    }
    expect(await has(LEONA)).toEqual(['control-strong', 'damage-magic', 'fight', 'front', 'melee'])
    // With the correction of the traits, as everywhere else.
    expect(await has(XIN_ZHAO)).toEqual(['control-some', 'damage-physical', 'fight', 'melee'])
    expect(await has(AHRI)).toEqual(['burst', 'catch', 'control-some', 'damage-magic', 'mobile', 'ranged'])
  })

  it('@spec SCOUT-038.S1 takes its further labels from the words of the source', () => {
    const kit: Kit = { championId: 5_001, tags: [], damage: 2, durability: 2, crowdControl: 1, ranged: true, damageKind: 'mixed' }
    expect(sourceLabels({ ...kit, tags: ['AoE', 'Damage-over-Time'] })).toEqual(['control-little', 'damage-mixed', 'ranged', 'area', 'sustained'])
    expect(sourceLabels({ ...kit, tags: ['Sustained Damage', 'Self Healing'] })).toEqual(['control-little', 'damage-mixed', 'ranged', 'sustained', 'heal'])
    expect(sourceLabels({ ...kit, tags: ['Dive', 'Stealth'] })).toEqual(['control-little', 'damage-mixed', 'ranged', 'dive', 'stealth'])
  })

  it('@spec SCOUT-038.S5 says nothing about a champion that the source does not know, and takes what is added', async () => {
    await world.store.saveChampions('16.24.1', [NEWCOMER], world.now())
    expect(await rowOf(NEWCOMER.id)).toMatchObject({ source: null, added: [], removed: [] })
    await labels().setLabel(NEWCOMER.id, 'front', true)
    await labels().setLabel(NEWCOMER.id, 'control-some', true)
    expect(await has(NEWCOMER.id)).toEqual(['control-some', 'front'])
    expect([...(await traits()).get(NEWCOMER.id)!]).toEqual(['front'])
  })

  it('@spec SCOUT-053.S1 27 champions have "Anti-dive" at the start, and it is given and taken like every other label', async () => {
    const names = [
      ...['Alistar', 'Anivia', 'Azir', 'Braum', 'Cassiopeia', 'Galio', 'Gragas', 'Janna', 'Lissandra', 'Lulu', 'Malzahar', 'Maokai', 'Milio', 'Morgana'],
      ...['Poppy', 'Renata Glasc', 'Shen', 'Syndra', 'Tahm Kench', 'Taliyah', 'Taric', 'Thresh', 'Vayne', 'Veigar', 'Vex', 'Xayah', 'Zilean'],
    ]
    expect([...ANTI_DIVE].map((id) => KIT_NAMES.get(id)).sort()).toEqual(names)
    const { champions } = await labels().getLabels()
    expect(champions.filter((champion) => labelsOf(champion).has('antidive')).map(({ name }) => name).sort()).toEqual(names)
    const [VEX] = ANTI_DIVE
    await labels().setLabel(VEX!, 'antidive', false)
    await labels().setLabel(AHRI, 'antidive', true)
    expect([await has(VEX!), await has(AHRI)].map((each) => each.includes('antidive'))).toEqual([false, true])
  })

  it('@spec SCOUT-053.S2 Naafiri has "Burst" and Zyra has "AoE", and what was changed by hand for them stays', async () => {
    const [NAAFIRI, ZYRA] = [950, 143]
    expect(await has(NAAFIRI)).toEqual(['burst', 'control-little', 'damage-physical', 'melee', 'mobile'])
    expect(await has(ZYRA)).toContain('area')
    // An update of the source, whose words still leave it out, and then one that says it itself.
    for (const [patch, tags] of [['17.1', ['Mobile']], ['17.2', ['Mobile', 'Burst']]] as const) {
      await world.store.saveKit({ championId: NAAFIRI, tags: [...tags], damage: 3, durability: 1, crowdControl: 1, ranged: false, damageKind: 'physical' }, patch, world.now())
      expect((await rowOf(NAAFIRI)).source!.filter((label) => label === 'burst'), patch).toEqual(['burst'])
    }
    await labels().setLabel(NAAFIRI, 'burst', false)
    await labels().setLabel(ZYRA, 'heal', true)
    expect(await has(NAAFIRI)).not.toContain('burst')
    expect(await has(ZYRA)).toEqual(expect.arrayContaining(['area', 'heal']))
    // Given by hand before the app knew it: it is there once, and can still be taken away.
    expect([...labelsOf({ source: (await rowOf(ZYRA)).source, added: ['area'], removed: [] })].filter((label) => label === 'area')).toEqual(['area'])
  })

  it('reads the kind of damage from the source, and takes it from the list of the app for what was stored without it', async () => {
    const stored = { championId: AHRI, tags: ['Burst'], damage: 3, durability: 1, crowdControl: 2, ranged: true, damageKind: null, patch: '16.24' }
    expect(newestKits([stored], KITS).find(({ championId }) => championId === AHRI)).toEqual({ ...stored, damageKind: 'magic' })
    await world.store.saveKit(stored, '16.24', world.now())
    expect(await has(AHRI)).toContain('damage-magic')
    await world.service.submitKey(KEY)
    await world.update()
    world.riot.patch = '17.1.1'
    world.pass(DAY)
    await world.update()
    world.kitLoad.start()
    await world.idle()
    expect((await world.store.kits()).find(({ championId }) => championId === AHRI)).toMatchObject({ patch: '17.1', damageKind: 'magic' })
  })
})

describe('a change by hand', () => {
  const kit = (patch: string, change: Partial<Kit>) => world.store.saveKit({ ...KITS.find(({ championId }) => championId === LEONA)!, ...change }, patch, world.now())

  it('@spec SCOUT-039.S6 one of its kind takes the place of the one before', async () => {
    await labels().setLabel(LEONA, 'control-some', true)
    expect(await has(LEONA)).toEqual(['control-some', 'damage-magic', 'fight', 'front', 'melee'])
    await labels().setLabel(LEONA, 'control-little', true)
    expect(await rowOf(LEONA)).toMatchObject({ added: ['control-little'], removed: [] })
    // The one of the source again: nothing is changed by hand any more.
    await labels().setLabel(LEONA, 'control-strong', true)
    expect(await rowOf(LEONA)).toMatchObject({ added: [], removed: [] })
    await labels().setLabel(LEONA, 'ranged', true)
    expect(await has(LEONA)).not.toContain('melee')
    // Taken away, the one of the source comes back.
    await labels().setLabel(LEONA, 'ranged', false)
    expect(await has(LEONA)).toContain('melee')
  })

  it('@spec SCOUT-039.S6 the one of the source cannot be taken away, so that there is always one', async () => {
    const before = await rowOf(LEONA)
    for (const label of ['control-strong', 'damage-magic', 'melee']) await labels().setLabel(LEONA, label, false)
    expect(await rowOf(LEONA)).toEqual(before)
    // A new patch says what was given by hand, and it is taken away then.
    await labels().setLabel(LEONA, 'control-some', true)
    await kit('17.1', { crowdControl: 2 })
    expect(isTakeable(await rowOf(LEONA), 'control-some')).toBe(false)
    await labels().setLabel(LEONA, 'control-some', false)
    expect(await rowOf(LEONA)).toMatchObject({ added: [], removed: [] })
    expect(await has(LEONA)).toContain('control-some')
    await labels().setLabel(LEONA, 'control-little', true)
    expect(isTakeable(await rowOf(LEONA), 'control-little')).toBe(true)
    expect(isTakeable(await rowOf(LEONA), 'front')).toBe(true)
    expect(isTakeable(await rowOf(LEONA), 'melee')).toBe(false)
  })

  it('@spec SCOUT-039.S2 stays with a new patch, and everything else follows the source', async () => {
    await labels().setLabel(LEONA, 'front', false)
    await labels().setLabel(LEONA, 'damage-mixed', true)
    await kit('17.1', { durability: 3, damageKind: 'physical', crowdControl: 1, tags: ['Initiator', 'Stealth'] })
    expect(await has(LEONA)).toEqual(['control-little', 'damage-mixed', 'fight', 'melee', 'stealth'])
    expect((await traits()).get(LEONA)).toEqual(new Set(['fight']))
  })

  it('@spec SCOUT-039.S3 can be taken back for one label or for all', async () => {
    const before = [await rowOf(LEONA), await rowOf(AHRI)]
    await labels().setLabel(LEONA, 'front', false)
    await labels().setLabel(LEONA, 'late', true)
    await labels().setLabel(AHRI, 'control-little', true)
    // Put back, and taken away again what was only given by hand.
    await labels().setLabel(LEONA, 'front', true)
    await labels().setLabel(LEONA, 'late', false)
    expect(await rowOf(LEONA)).toEqual(before[0])
    expect(await world.store.labelChanges()).toEqual([{ championId: AHRI, label: 'control-little', value: 'yes' }])
    await labels().setLabel(LEONA, 'front', false)
    await labels().resetLabels()
    expect([await rowOf(LEONA), await rowOf(AHRI)]).toEqual(before)
    expect(await world.store.labelChanges()).toEqual([])
  })

  it('@spec SCOUT-039.S3 keeps what was taken back as taken back, with its time, to be brought together later', async () => {
    const { id } = (await labels().saveOwnLabel(null, 'Gank setup', '')) as { id: string }
    await labels().setLabel(LEONA, 'front', false)
    await labels().setLabel(LEONA, id, true)
    world.pass(DAY)
    await labels().setLabel(LEONA, 'front', true)
    await labels().deleteOwnLabel(id)
    await labels().setLabel(AHRI, 'front', true)
    world.pass(DAY)
    await labels().resetLabels()
    expect([await world.store.labelChanges(), await world.store.ownLabels()]).toEqual([[], []])
    const db = new Database(join(dirname(world.keyFile), 'planner.sqlite'), { readonly: true })
    expect(db.prepare('select champion_id, label, value, updated_at from champion_label order by champion_id, label = ?').all(id)).toEqual([
      { champion_id: LEONA, label: 'front', value: 'none', updated_at: world.now() - DAY },
      { champion_id: LEONA, label: id, value: 'none', updated_at: world.now() - DAY },
      { champion_id: AHRI, label: 'front', value: 'none', updated_at: world.now() },
    ])
    expect(db.prepare('select id, deleted, updated_at from own_label').all()).toEqual([{ id, deleted: 1, updated_at: world.now() - DAY }])
    db.close()
    // Given again, the same row says so.
    await labels().setLabel(AHRI, 'front', true)
    expect(await world.store.labelChanges()).toEqual([{ championId: AHRI, label: 'front', value: 'yes' }])
  })

  it('@spec SCOUT-039.S4 changes what a champion can do, and without a change nothing', async () => {
    expect(await traits()).toEqual(traitsByChampion(KITS))
    // The new labels of the source are no abilities of a team.
    await labels().setLabel(LEONA, 'dive', true)
    expect(await traits()).toEqual(traitsByChampion(KITS))
    expect(BRINGS).toEqual(['fight', 'front', 'catch', 'afar', 'split', 'protect'])
    await labels().setLabel(LEONA, 'fight', false)
    await labels().setLabel(AHRI, 'protect', true)
    expect([(await traits()).get(LEONA)!.has('fight'), (await traits()).get(AHRI)!.has('protect')]).toEqual([false, true])
  })

  it('@spec SCOUT-039.S5 SCOUT-041.S1 is still there after the app was closed', async () => {
    const { id } = (await labels().saveOwnLabel(null, 'Gank setup', 'Makes a gank easy.')) as { id: string }
    await labels().setLabel(LEONA, id, true)
    await labels().setLabel(LEONA, 'front', false)
    await world.restart()
    expect((await labels().getLabels()).own).toEqual([{ id, name: 'Gank setup', meaning: 'Makes a gank easy.' }])
    expect(await rowOf(LEONA)).toMatchObject({ added: [id], removed: ['front'] })
  })
})

describe('own labels', () => {
  const save = (name: string, id: string | null = null, meaning = '') => labels().saveOwnLabel(id, name, meaning)

  it('@spec SCOUT-041.S1 SCOUT-041.S2 SCOUT-041.S6 has a name of 1 to 30 characters that no other has', async () => {
    const first = (await save('  Gank setup  ')) as { id: string }
    expect((await labels().getLabels()).own).toEqual([{ id: first.id, name: 'Gank setup', meaning: '' }])
    expect(await save('GANK SETUP')).toEqual({ problem: 'taken' })
    expect(await save('   ')).toEqual({ problem: 'empty' })
    expect(await save('x'.repeat(31))).toEqual({ problem: 'long' })
    expect(await save('x'.repeat(30))).toHaveProperty('id')
    expect((await labels().getLabels()).own).toHaveLength(2)
    // The names that came with the app are the words of the page.
    expect(nameProblem('front LINE', ['Front line'])).toBe('taken')
  })

  it('@spec SCOUT-041.S3 SCOUT-041.S4 keeps its champions when renamed, and they lose it when it is deleted', async () => {
    const { id } = (await save('Gank setup')) as { id: string }
    await labels().setLabel(LEONA, id, true)
    await labels().setLabel(AHRI, id, true)
    await labels().setLabel(AHRI, 'front', true)
    expect(await save('Easy gank', id, 'Holds still.')).toEqual({ id })
    expect((await labels().getLabels()).own).toEqual([{ id, name: 'Easy gank', meaning: 'Holds still.' }])
    expect([await has(LEONA), await has(AHRI)].map((all) => all.includes(id))).toEqual([true, true])
    await labels().deleteOwnLabel(id)
    expect((await labels().getLabels()).own).toEqual([])
    expect(await world.store.labelChanges()).toEqual([{ championId: AHRI, label: 'front', value: 'yes' }])
    await expect(labels().setLabel(LEONA, id, true)).rejects.toThrow()
  })

  it('@spec SCOUT-041.S5 is the only kind that can be renamed or deleted', async () => {
    await labels().setLabel(AHRI, 'front', true)
    await expect(labels().deleteOwnLabel('front')).rejects.toThrow()
    await expect(save('Mine', 'front')).rejects.toThrow()
    expect((await labels().getLabels()).own).toEqual([])
    expect(await has(AHRI)).toContain('front')
  })

  it('takes only values of the right kind from the page', () => {
    expect(labelInputs.setLabel.safeParse([89, 'front', true]).success).toBe(true)
    for (const wrong of [[-1, 'front', true], [89, '', true], [89, 'front', 'yes'], [89, 'front']]) expect(labelInputs.setLabel.safeParse(wrong).success, `${wrong}`).toBe(false)
    expect(labelInputs.saveOwnLabel.safeParse([null, '', '']).success).toBe(true)
  })
})

describe('suggestions', () => {
  const champion = (id: number, name: string, source: string[] | null, removed: string[] = []): Candidate => ({ id, name, source, added: [], removed })
  const nameOf = (id: string) => id.toUpperCase()
  const all = [
    champion(1, 'Aa', ['x', 'y']),
    champion(2, 'Bb', ['x', 'y', 'near', 'also']),
    champion(3, 'Cc', ['x', 'y', 'near']),
    champion(4, 'Dd', ['x', 'far']),
    champion(5, 'Ee', ['other']),
    champion(6, 'Ff', null),
  ]

  it('@spec SCOUT-040.S1 first the two given last to others, then what those most alike have most often', () => {
    const given = [
      { championId: 5, label: 'old' },
      { championId: 4, label: 'x' },
      { championId: 4, label: 'second' },
      { championId: 5, label: 'first' },
      { championId: 1, label: 'own' },
    ]
    // Not its own last one, and none it has.
    expect(suggestLabels(all[0]!, all, given, nameOf)).toEqual(['first', 'second', 'near', 'also', 'far', 'other'])
    // Ties by name.
    expect(suggestLabels(all[0]!, [all[0]!, champion(7, 'Gg', ['x', 'd', 'b', 'c', 'a', 'e', 'f', 'g', 'h', 'i'])], [], nameOf)).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'])
  })

  it('@spec SCOUT-040.S1 offers the most common ones for a champion about which nothing is known', () => {
    expect(suggestLabels(all[5]!, all, [], nameOf)).toEqual(['x', 'y', 'near', 'also', 'far', 'other'])
  })

  it('@spec SCOUT-040.S2 champions without the label that share the most with those that have it', () => {
    expect(suggestChampions('near', all)).toEqual([1, 4, 5, 6])
    expect(suggestChampions('nobody', all)).toEqual([])
    // Ties by name.
    expect(suggestChampions('far', [champion(1, 'Zz', ['x']), champion(2, 'Mm', ['x']), champion(3, 'Aa', ['x', 'far'])])).toEqual([2, 1])
  })

  it('@spec SCOUT-040.S5 never offers what was taken away by hand', () => {
    const taken = champion(1, 'Aa', ['x', 'y'], ['near'])
    expect(suggestLabels(taken, [taken, ...all.slice(1)], [{ championId: 2, label: 'near' }], nameOf)).not.toContain('near')
    expect(suggestChampions('near', [taken, ...all.slice(1)])).not.toContain(1)
  })

  it('replaces the others of a kind only by what was given', () => {
    const leona = { source: ['control-strong', 'front'], added: [], removed: [] }
    expect(changedBy(leona, 'front', false)).toEqual({ added: [], removed: ['front'] })
    expect(changedBy(leona, 'control-strong', false)).toEqual({ added: [], removed: [] })
    expect([...labelsOf({ ...leona, ...changedBy(leona, 'control-some', true) })].sort()).toEqual(['control-some', 'front'])
  })
})
