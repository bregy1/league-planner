import type { ChampionUse, LanePlayer } from '../../core/team'
import type { Marked, Order } from '../teams'
import { isMarked } from './marks'
import type { Row } from './Use'

/** The champions that are looked for, in the order that was chosen. spec: SCOUT-012.S2, SCOUT-012.S11 to SCOUT-012.S13 */
export function rowsOf(uses: (ChampionUse & Pick<Row, 'held'>)[], player: LanePlayer | null, marked: Marked, order: Order): Row[] {
  const all: Row[] = [
    ...uses.map((use) => ({ champion: use.champion, mastery: use.mastery, use, held: use.held, both: use.both })),
    ...(player?.onlyMastery ?? []).map((each) => ({ ...each, use: null })),
    // spec: SCOUT-012.S18 — a champion of another role is good to know, and no champion of this one.
    ...(marked === 'all' ? [] : (player?.elsewhere ?? [])).map(({ games, role, ...each }) => ({ ...each, use: null, elsewhere: games > 0 ? { games, role } : undefined })),
  ]
  const rows = all.filter(({ use, mastery, both }) => isMarked(use ?? { games: 0, mastery, oneTrick: false, both: both === 'sure' ? both : null }, marked))
  if (order === 'mastery') rows.sort((a, b) => (b.mastery ?? 0) - (a.mastery ?? 0))
  // spec: SCOUT-012.S19 — what one of them has hardly played is there as well, below and paler.
  const isSure = ({ both }: Row) => both === 'sure'
  return marked === 'both' ? [...rows.filter(isSure), ...rows.filter((row) => !isSure(row)).map((row) => ({ ...row, pale: true }))] : rows
}
