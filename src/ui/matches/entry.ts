// What the player enters in a draft, and how the page shows it before the app core has answered. spec: DRAFT-009, MATCH-005
import type { DraftAdvice, Place, Step } from '../../core/advice'
import { goneBefore, nextStep, takenIn, type Fixture, type FixtureGame, type Side } from '../../core/fixture'
import type { Role } from '../../core/match'
import type { Champion } from '../../core/types'

/** Where the next champion goes when the player has clicked a place. */
export interface Slot {
  kind: Step['kind']
  side: Side
  /** The place in the log of an entry that was taken back, so that the next one takes over its number. */
  at?: number
}

const countOf = ({ log }: FixtureGame, { kind, side }: Pick<Slot, 'kind' | 'side'>) => log.filter((entry) => entry.kind === kind && entry.side === side).length
/** Bans, and picks, of one side in a game. */
export const PER_SIDE = 5

/** Whose turn it is: the clicked place first, then the order. Null when everything is entered. spec: DRAFT-009.S3 */
export function turnOf(game: FixtureGame, slot: Slot | null): Step | null {
  if (!slot) return nextStep(game)
  const before = slot.at === undefined ? game : { ...game, log: game.log.slice(0, slot.at) }
  return { kind: slot.kind, side: slot.side, number: countOf(before, slot) + 1 }
}

/** Null when there is no place left for it. `champion`: null is a ban that is not used (DRAFT-009.S6). */
export function withEntry(game: FixtureGame, slot: Slot | null, champion: number | null): { game: FixtureGame; at: number } | null {
  const place = slot ?? nextStep(game)
  if (!place || countOf(game, place) >= PER_SIDE || (champion === null && place.kind === 'pick')) return null
  const at = Math.min(slot?.at ?? game.log.length, game.log.length)
  return { game: { ...game, log: game.log.toSpliced(at, 0, { kind: place.kind, side: place.side, champion }) }, at }
}

/** Without one entry. Its place is the next one to fill. spec: DRAFT-009.S5 */
export function withoutEntry(game: FixtureGame, at: number): { game: FixtureGame; slot: Slot } | null {
  const entry = game.log[at]
  if (!entry) return null
  const { [entry.champion ?? 0]: _, ...roles } = game.roles
  return { game: { ...game, log: game.log.toSpliced(at, 1), roles }, slot: { kind: entry.kind, side: entry.side, at } }
}

/**
 * The five places of a side in the order in which they were filled, whatever role it is. `now`: the number of the place
 * that is next, or 0. One that was taken back leaves its place open, so that the later ones stay where they are.
 * spec: DRAFT-009.S7
 */
export function inOrder<T>(entered: T[], now: number): (T | null)[] {
  const places: (T | null)[] = [...entered]
  if (now > 0) places.splice(now - 1, 0, null)
  return Array.from({ length: PER_SIDE }, (_, i) => places[i] ?? null)
}

const byRole = (places: Place[]) => new Map(places.map((place) => [place.role, place]))

/** Those who stand somewhere stay there. New ones go to whom most probably plays them, until the app core has answered. */
function placed(places: Place[], picks: Champion[], hand: FixtureGame['roles'], taken: ReadonlySet<number>): Place[] {
  const roles = byRole(places)
  const found = new Map<Role, number>()
  const isPlaced = (pick: number) => [...found.values()].includes(pick)
  const put = (pick: number, role: Role | undefined) => role && !found.has(role) && !isPlaced(pick) && found.set(role, pick)
  picks.forEach(({ id }, pick) => put(pick, hand[id]))
  picks.forEach(({ id }, pick) => put(pick, places.find(({ champion }) => champion?.id === id)?.role))
  picks.forEach(({ id }, pick) => {
    const chance = (role: Role) => roles.get(role)!.likely.find(({ champion }) => champion.id === id)?.chance ?? 0
    const [most] = places.flatMap(({ role }) => (found.has(role) ? [] : role)).toSorted((a, b) => chance(b) - chance(a))
    put(pick, most)
  })
  return places.map((place) => {
    const pick = found.get(place.role)
    const likely = place.likely.filter(({ champion }) => !taken.has(champion.id))
    if (pick === undefined) return { ...place, champion: null, pick: null, fixed: false, unsure: false, likely }
    const champion = picks[pick]!
    const fixed = hand[champion.id] === place.role
    return { ...place, champion, pick: pick + 1, fixed, unsure: place.unsure && !fixed && place.champion?.id === champion.id, likely }
  })
}

/**
 * The last advice with everything that was entered since. What it says about a champion that is taken now is left out
 * until the next answer. `known`: the match as the advice knows it.
 */
export function withEntered(advice: DraftAdvice, known: Fixture, fixture: Fixture, number: number, championOf: (id: number) => Champion): DraftAdvice {
  const [before, game] = [known, fixture].map(({ games }) => games.find((each) => each.number === number)) as [FixtureGame | undefined, FixtureGame]
  if (before && before.log === game.log && before.roles === game.roles && before.first === game.first && known.fearless === fixture.fearless) return advice
  const taken = takenIn(fixture, number)
  const isLeft = ({ champion }: { champion: Champion }) => !taken.has(champion.id)
  const of = (kind: Step['kind'], side: Side) => game.log.filter((entry) => entry.kind === kind && entry.side === side).map(({ champion }) => (champion === null ? null : championOf(champion)))
  const picked = (side: Side) => of('pick', side).filter((champion) => champion !== null)
  const places = {
    us: placed(advice.places.us, picked('us'), game.roles, taken),
    them: placed(advice.places.them, picked('them'), game.roles, taken),
  }
  const isOpen = (side: Side, role: Role) => places[side].some((place) => place.role === role && !place.champion)
  /** What it says about when to pick holds until one of the two in the role has picked, or the champion is gone. */
  const isStill = ({ role, when, champion }: DraftAdvice['early'][number]) => {
    const theirs = places.them.find((place) => place.role === role)!.champion
    return isOpen('us', role) && (when === 'answer' ? theirs?.id === champion.id : !theirs && !taken.has(champion.id))
  }
  const blind = () => {
    if (!advice.blind || places.us.filter(({ champion }) => !champion).length < 2) return null
    const lanes = advice.blind.lanes
      .filter(({ role }) => isOpen('us', role) && isOpen('them', role))
      .map((lane) => ({ ...lane, bans: lane.bans.filter(isLeft) }))
    const proposed = advice.blind.proposed && lanes.some(({ role }) => role === advice.blind!.proposed!.role) ? advice.blind.proposed : null
    return lanes.length > 0 ? { ...advice.blind, lanes, proposed } : null
  }
  return {
    ...advice,
    ...{ next: nextStep(game), after: nextStep(game, 1), places },
    bans: { us: of('ban', 'us'), them: of('ban', 'them') },
    gone: goneBefore(fixture, number).map(championOf),
    picks: advice.picks
      .filter(({ role, best }) => isOpen('us', role) && (!best || isLeft(best)))
      .map((row) => ({ ...row, close: row.close.filter(isLeft), options: row.options.filter(isLeft), behind: row.behind && isLeft(row.behind) ? row.behind : null })),
    ban: advice.ban.filter((row) => isLeft(row) && isOpen('them', row.role)),
    strong: advice.strong.filter(isLeft),
    blind: blind(),
    comp: advice.comp.filter((row) => isLeft(row) && isOpen('them', row.role)),
    risk: advice.risk.filter((row) => isLeft(row) && isOpen('us', row.role)),
    early: places.us.filter(({ champion }) => !champion).length < 2 ? [] : advice.early.filter(isStill),
    damage: { us: picked('us').length > 1 ? advice.damage.us : null, them: picked('them').length > 1 ? advice.damage.them : null },
  }
}

/** "kaisa" finds Kai'Sa. */
const plain = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

/** The whole name first, then names that begin with the text, then those that contain it. */
export function championsLike(champions: Champion[], text: string): Champion[] {
  const wanted = plain(text)
  if (!wanted) return []
  const rank = ({ name }: Champion) => (plain(name) === wanted ? 0 : plain(name).startsWith(wanted) ? 1 : 2)
  return champions.filter(({ name }) => plain(name).includes(wanted)).toSorted((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
}

/** What Enter takes: the first one that is left. A whole name that is gone is never swapped for another champion. spec: DRAFT-009.S4 */
export function firstLeft(found: Champion[], text: string, taken: ReadonlySet<number>): Champion | null {
  const [first] = found
  if (first && plain(first.name) === plain(text) && taken.has(first.id)) return null
  return found.find(({ id }) => !taken.has(id)) ?? null
}

/** One decimal each, so that the parts add up to the total as it is shown. Null stays: nothing is known. spec: DRAFT-012.S5 */
export function addUp(parts: (number | null)[], total: number): (number | null)[] {
  const tenths = parts.map((part) => (part === null ? null : Math.round(part * 10)))
  let off = Math.round(total * 10) - tenths.reduce<number>((sum, part) => sum + (part ?? 0), 0)
  while (off !== 0 && tenths.some((part) => part !== null)) {
    const step = Math.sign(off)
    // The one that was rounded furthest the other way.
    const lost = tenths.map((part, i) => (part === null ? -Infinity : step * (parts[i]! * 10 - part)))
    tenths[lost.indexOf(Math.max(...lost))]! += step
    off -= step
  }
  // "+ 0" keeps "-0" away.
  return tenths.map((part) => (part === null ? null : part / 10 + 0))
}
