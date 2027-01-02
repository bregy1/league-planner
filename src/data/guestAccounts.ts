// Which accounts belong to a guest. In a file of its own, because the teams need it as well.
import { eq } from 'drizzle-orm'
import { account, guest, guestAccount } from './schema'
import type { Tx } from './teams'

const linkOf = (tx: Tx, accountId: string) => tx.select().from(guestAccount).where(eq(guestAccount.accountId, accountId)).get()

/** It is no account of a guest any more, and a guest without one is none. spec: LOOK-003.S3 */
export function leaveGuests(tx: Tx, accountId: string): void {
  const link = linkOf(tx, accountId)
  if (!link) return
  tx.delete(guestAccount).where(eq(guestAccount.id, link.id)).run()
  const left = tx.select({ id: guestAccount.id }).from(guestAccount).where(eq(guestAccount.guestId, link.guestId)).get()
  if (!left) tx.delete(guest).where(eq(guest.id, link.guestId)).run()
}

/** Another row stands for the person from now on. One that is shown in the sidebar is no guest. */
export function moveGuest(tx: Tx, oldId: string, newId: string, at: number): void {
  const link = linkOf(tx, oldId)
  if (!link) return
  const next = tx.select({ own: account.own, removedAt: account.removedAt }).from(account).where(eq(account.id, newId)).get()
  if (!next || (next.own && next.removedAt === null) || linkOf(tx, newId)) return leaveGuests(tx, oldId)
  tx.update(guestAccount).set({ accountId: newId, updatedAt: at }).where(eq(guestAccount.id, link.id)).run()
}
