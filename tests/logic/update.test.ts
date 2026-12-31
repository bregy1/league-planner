import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createUpdates, type Updater } from '../../src/main/update'

const SECOND = 1_000
const HOUR = 3_600_000

/** A stand-in for the library that looks at GitHub. */
function standIn() {
  const world = {
    /** The newer version that is published. */
    newer: null as string | null,
    offline: false,
    looks: 0,
    installed: 0,
    installFails: false,
    /** Ends the download that runs. */
    arrive: () => {},
    break: (() => {}) as (error: Error) => void,
  }
  const updater: Updater = {
    async check() {
      world.looks++
      if (world.offline) throw new Error('offline')
      if (world.newer === null) return null
      const loaded = new Promise<void>((resolve, reject) => {
        world.arrive = resolve
        world.break = reject
      })
      return { version: world.newer, loaded }
    },
    install() {
      if (world.installFails) throw new Error('blocked')
      world.installed++
    },
  }
  return { world, updater }
}

let steps: string[]
let errors: unknown[]
let release: () => void

/** Matches that are being loaded when "Restart" is pressed. */
function loads(running: boolean) {
  let stored = () => {}
  const current = running ? new Promise<void>((resolve) => (stored = resolve)) : Promise.resolve()
  return {
    stored,
    hold: async () => {
      steps.push('hold')
      await current
      steps.push('stored')
      return release
    },
  }
}

function start({ running = false, installed = true } = {}) {
  const { world, updater } = standIn()
  const { hold, stored } = loads(running)
  const load = vi.fn(async () => updater)
  const updates = createUpdates({
    version: '0.1.0',
    load: installed ? load : null,
    hold,
    changed: () => {},
    failed: (error) => errors.push(error),
    loaded: () => steps.push('loaded'),
    now: Date.now,
  })
  updates.start()
  return { world, updates, load, stored }
}

const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms)

beforeEach(() => {
  vi.useFakeTimers({ now: 1_000_000 })
  steps = []
  errors = []
  release = vi.fn()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('when it looks', () => {
  it('@spec SET-024.S1 looks 30 seconds after the start and then every 6 hours', async () => {
    const { world } = start()
    await pass(29 * SECOND)
    expect(world.looks).toBe(0)
    await pass(SECOND)
    expect(world.looks).toBe(1)
    await pass(6 * HOUR)
    expect(world.looks).toBe(2)
    await pass(6 * HOUR)
    expect(world.looks).toBe(3)
  })

  it('@spec SET-024.S5 started from the source it never looks, also not when asked', async () => {
    const { world, updates, load } = start({ installed: false })
    await pass(24 * HOUR)
    await updates.check()
    expect(load).not.toHaveBeenCalled()
    expect(world.looks).toBe(0)
    expect(updates.state()).toMatchObject({ looks: false, version: '0.1.0', checkedAt: null })
  })
})

describe('a newer version', () => {
  it('@spec SET-024.S1 is loaded in the background, then offered, and nothing restarts by itself', async () => {
    const { world, updates } = start()
    world.newer = '1.2.0'
    await pass(30 * SECOND)
    expect(updates.state()).toMatchObject({ busy: 'loading', loading: '1.2.0', ready: null })
    world.arrive()
    await pass(0)
    expect(updates.state()).toMatchObject({ busy: null, ready: '1.2.0', newest: false })
    await pass(24 * HOUR)
    world.arrive()
    await pass(0)
    expect(world.installed).toBe(0)
    expect(steps).not.toContain('hold')
  })

  it('@spec SET-024.S1 the same version found again stays ready', async () => {
    const { world, updates } = start()
    world.newer = '1.2.0'
    await pass(30 * SECOND)
    world.arrive()
    await pass(0)
    await pass(6 * HOUR)
    // It is there already, so the library answers at once.
    world.arrive()
    await pass(0)
    expect(updates.state()).toMatchObject({ busy: null, ready: '1.2.0' })
    expect(steps).toEqual(['loaded'])
  })

  it('@spec SET-024.S2 the restart waits until the current match is stored', async () => {
    const { world, updates, stored } = start({ running: true })
    world.newer = '1.2.0'
    await pass(30 * SECOND)
    world.arrive()
    await pass(0)
    const restarting = updates.restart()
    await pass(0)
    expect(updates.state().busy).toBe('restarting')
    expect(world.installed).toBe(0)
    // A second click does nothing.
    await updates.restart()
    stored()
    await restarting
    expect(steps).toEqual(['loaded', 'hold', 'stored'])
    expect(world.installed).toBe(1)
    expect(release).not.toHaveBeenCalled()
  })

  it('@spec SET-024.S2 when the installer cannot be started, loading goes on', async () => {
    const { world, updates } = start()
    world.newer = '1.2.0'
    world.installFails = true
    await pass(30 * SECOND)
    world.arrive()
    await pass(0)
    await updates.restart()
    expect(release).toHaveBeenCalledOnce()
    expect(updates.state()).toMatchObject({ busy: null, ready: '1.2.0', failed: true })
    expect(errors).toHaveLength(1)
  })

  it('there is nothing to restart for before it has arrived', async () => {
    const { world, updates } = start()
    world.newer = '1.2.0'
    await pass(30 * SECOND)
    await updates.restart()
    expect(steps).toEqual([])
  })
})

describe('nothing to say', () => {
  it('@spec SET-024.S4 without a newer version only the time of the look is noted', async () => {
    const { updates } = start()
    expect(updates.state()).toEqual({ version: '0.1.0', looks: true, checkedAt: null, busy: null, loading: null, ready: null, newest: false, failed: false })
    await pass(30 * SECOND)
    expect(updates.state()).toMatchObject({ checkedAt: Date.now(), newest: true, ready: null, failed: false })
  })

  it('@spec SET-024.S4 without a connection the look by itself says nothing and goes into the log', async () => {
    const { world, updates } = start()
    world.offline = true
    await pass(30 * SECOND)
    expect(updates.state()).toMatchObject({ failed: false, checkedAt: null, busy: null, ready: null })
    expect(errors).toHaveLength(1)
  })

  it('@spec SET-024.S4 "Check now" says when it did not work, until it works again', async () => {
    const { world, updates } = start()
    world.offline = true
    await updates.check()
    expect(updates.state()).toMatchObject({ failed: true, busy: null })
    world.offline = false
    await updates.check()
    expect(updates.state()).toMatchObject({ failed: false, newest: true, checkedAt: Date.now() })
  })

  it('@spec SET-024.S4 a click while it looks by itself is one look, and its failure is told', async () => {
    const { world, updates } = start()
    world.offline = true
    vi.advanceTimersByTime(30 * SECOND)
    await updates.check()
    expect(world.looks).toBe(1)
    expect(updates.state().failed).toBe(true)
  })

  it('@spec SET-024.S4 a download that breaks off says nothing by itself', async () => {
    const { world, updates } = start()
    world.newer = '1.2.0'
    await pass(30 * SECOND)
    world.break(new Error('cut off'))
    await pass(0)
    expect(updates.state()).toMatchObject({ busy: null, loading: null, ready: null, failed: false })
    expect(errors).toHaveLength(1)
  })
})
