// The icon of a player. spec: STAT-031
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import { createPictures } from '../../src/main/pictures'
import { createDataDragon } from '../../src/sources/dataDragon'
import { SourceError } from '../../src/sources/http'
import { createWorld, DAY, HOUR, KEY } from './world'

it('@spec STAT-031.S1 STAT-031.S4 takes the icon of the newest match, also for matches stored before, without asking Riot', async () => {
  const world = createWorld()
  try {
    await world.service.submitKey(KEY)
    const player = world.riot.player('Rowan')
    // 0 is an icon like the others.
    player.icon = 4
    world.riot.play([player], { startedAt: world.now() - 2 * DAY })
    player.icon = 0
    world.riot.play([player], { startedAt: world.now() - HOUR })
    const [id] = await world.add('Rowan#EUW')
    const icon = async () => (await world.state()).accounts[0]!.icon
    expect(await icon()).toBe(0)

    // As after an update of the app: the level is known, the icon is not.
    await world.store.changeAccount(id!, { icon: null }, world.now())
    world.riot.requests.length = 0
    expect(await world.store.fillLevels(world.now())).toBe(true)
    expect(await icon()).toBe(0)
    expect(world.riot.requests).toEqual([])
    expect(await world.store.fillLevels(world.now())).toBe(false)
  } finally {
    await world.close()
  }
})

it('@spec STAT-031.S2 STAT-031.S3 fetches an icon once and keeps it, and a missing one is no fault of Data Dragon', async () => {
  const world = createWorld()
  const folder = mkdtempSync(join(tmpdir(), 'ltp-icons-'))
  try {
    await world.store.saveChampions('16.24.1', [{ id: 1, key: 'C1', name: 'C1' }], 1)
    const fetched = vi.fn(async (_version: string, id: number) => {
      if (id === 9999) throw new SourceError('rejected')
      return new Uint8Array([1, 2, 3])
    })
    const dataDragon = { profileIcon: fetched } as unknown as ReturnType<typeof createDataDragon>
    const clock = { now: world.now, wait: () => Promise.resolve() }
    const pictures = () => createPictures({ folder, store: world.store, dataDragon, clock, changed: () => {} })

    expect(await pictures().get('icon', 29)).toHaveLength(3)
    expect(existsSync(join(folder, 'icon-29.png'))).toBe(true)
    // After a restart, and without internet, it is there all the same.
    expect(await pictures().get('icon', 29)).toHaveLength(3)
    expect(fetched).toHaveBeenCalledTimes(1)

    expect(await pictures().get('icon', 9999)).toBeNull()
    expect((await world.store.sources()).find(({ source }) => source === 'dataDragon')?.lastError ?? null).toBeNull()
  } finally {
    rmSync(folder, { recursive: true, force: true })
    await world.close()
  }
})
