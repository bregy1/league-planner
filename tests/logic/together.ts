// Several whole apps and one shared database: what the tests about sharing do with them.
import { expect } from 'vitest'
import { OWNER_LOGIN, type Neon } from '../sharedNeon'
import type { World } from './world'

/** `owner`: the app that makes the tables and the codes. */
export function together(neon: () => Neon, owner: () => World) {
  let codes: Record<string, string> = {}
  return {
    codeOf: (name: string): string => codes[name]!,
    /** Makes the tables and a code for each, as the owner does once. */
    async setUp(...names: string[]): Promise<void> {
      codes = {}
      const { sharing } = owner()
      const opened = await sharing.openOwner(OWNER_LOGIN)
      if (!opened.ok || !(await sharing.setUpTables()).ok) throw new Error('No tables')
      for (const name of names) {
        const made = await sharing.makeCodeFor({ name })
        if (!made.ok) throw new Error(made.reason)
        codes[name] = made.code
      }
      await sharing.closeOwner()
    },
    /** Enters the code, like the app does. */
    async join(world: World, name: string): Promise<void> {
      expect(await world.sharing.enterCode(codes[name]!)).toEqual({ ok: true, name })
      world.exchange.begin()
      await world.idle()
    },
    async exchange(world: World): Promise<void> {
      await world.exchange.run(true)
      await world.idle()
    },
    /** Time goes by, also for the shared database, which has a clock of its own. */
    async pass(ms: number): Promise<void> {
      owner().pass(ms)
      const columns = { account: ['looked_at', 'named_at'], request: ['asked_at', 'taken_until', 'done_at'], entry: ['made_at', 'deleted_at', 'written_at'], writer: ['held_at'] }
      for (const [table, times] of Object.entries(columns)) {
        await neon().owner(`alter table ltp.${table} disable trigger user`)
        await neon().owner(`update ltp.${table} set ${times.map((time) => `${time} = ${time} - $1::float8 * interval '1 millisecond'`).join()}`, [ms])
        await neon().owner(`alter table ltp.${table} enable trigger user`)
      }
    },
    count: async (table: string) => Number((await neon().owner<{ n: string }>(`select count(*)::text as n from ltp.${table}`))[0]!.n),
  }
}
