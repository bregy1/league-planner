import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { oneKind, type Damage, type DraftAdvice, type Place, type Step } from '../../core/advice'
import type { FixtureGame, Side } from '../../core/fixture'
import { ROLES, type Role } from '../../core/match'
import type { Lane } from '../../core/team'
import type { Champion } from '../../core/types'
import { Filled } from '../analysis/words'
import { Artwork, Portrait } from '../Champion'
import { Choice } from '../Choice'
import { PlayerName } from '../comparison/PlayerName'
import { count, wholeNumber } from '../time'
import { Tip } from '../Tip'
import { inOrder, type Slot } from './entry'
import { Face } from './Face'
import { chances, damageShares, who } from './words'
import { Entering, useCanEnter } from './writer'

/** So many champions of an open role are named. */
const SHOWN = 3

interface Common {
  side: Side
  /** Whose turn it is, and the place that was clicked. */
  turn: Step | null
  slot: Slot | null
  onSlot(slot: Slot): void
  attempt: string
}

/** The number of the place that is next for this side, or 0. */
const nextOf = (kind: Step['kind'], side: Side, turn: Step | null) => (turn?.kind === kind && turn.side === side ? turn.number : 0)

interface BansProps extends Common {
  game: FixtureGame
  championOf(id: number): Champion
  /** `at`: the place in the log. */
  onRemove(at: number): void
}

/** The five bans of a side. A click on one takes it back, a click on the first empty place enters there next. spec: DRAFT-009 */
export function Bans({ side, turn, slot, game, championOf, onSlot, onRemove, attempt }: BansProps) {
  const { t } = useTranslation()
  const now = nextOf('ban', side, turn)
  const entered = game.log.flatMap((entry, at) => (entry.kind === 'ban' && entry.side === side ? [at] : []))
  const places = inOrder(entered, now)
  return (
    <Entering className={`bans ${side}`} label={t(`match.bans.${side}`)}>
      {places.map((at, i) => {
        if (at === null) {
          return (
            <button
              key={i}
              type="button"
              className="ban"
              aria-current={i === now - 1 ? 'step' : undefined}
              aria-label={t('match.ban.empty', { n: i + 1 })}
              title={t('match.ban.enter')}
              disabled={i !== places.indexOf(null)}
              onClick={() => onSlot(now && slot ? slot : { kind: 'ban', side })}
            />
          )
        }
        const { champion: id } = game.log[at]!
        const champion = id === null ? null : championOf(id)
        const label = champion ? t('match.ban.set', { champion: champion.name }) : t('match.ban.none')
        return (
          <button key={i} type="button" className={champion ? 'ban set' : 'ban'} aria-label={label} title={label} onClick={() => onRemove(at)}>
            {champion ? <Portrait champion={champion} attempt={attempt} /> : <span aria-hidden="true">{t('source.none')}</span>}
          </button>
        )
      })}
    </Entering>
  )
}

interface FiveProps extends Common {
  advice: DraftAdvice
  /** The order in which was picked is known. */
  ordered: boolean
  lanes: Lane[]
  onRemove(champion: Champion): void
  onRole(champion: Champion, role: Role): void
  /** Below the five. */
  children: ReactNode
  locale: string
}

/** The five picks of a side in the order in which they were made, or by role where it is not known. spec: DRAFT-009.S7, DRAFT-009.S9, DRAFT-010, DRAFT-016 */
export function Five({ side, advice, ordered, lanes, turn, slot, onSlot, onRemove, onRole, children, attempt, locale }: FiveProps) {
  const { t } = useTranslation()
  const now = nextOf('pick', side, turn)
  const picked = advice.places[side].filter(({ champion }) => champion).toSorted((a, b) => (ordered ? a.pick! - b.pick! : 0))
  const places = inOrder(picked, now)
  const damage = advice.damage[side]
  const canEnter = useCanEnter()
  return (
    <div className="team" role="group" aria-label={t(`match.picks.${side}`)}>
      {places.map((place, i) => {
        if (!place) {
          // Only the first open one: the picks are kept one after the other, without gaps.
          return (
            <button
              key={`open ${i}`}
              type="button"
              className="slot"
              aria-current={i === now - 1 ? 'step' : undefined}
              title={t('match.pick.enter')}
              disabled={i !== places.indexOf(null) || !canEnter}
              onClick={() => onSlot(now && slot ? slot : { kind: 'pick', side })}
            >
              <span className="caption">
                <b>{t('match.pick.open', { n: wholeNumber(locale, i + 1) })}</b>
              </span>
            </button>
          )
        }
        const { role, player, unsure } = place
        const champion = place.champion!
        return (
          <div key={champion.id} className="slot" data-role={role}>
            <Artwork champion={champion} attempt={attempt} />
            <span className="caption">
              <b>{champion.name}</b>
              <small>
                <Filled text={who(t, { player: player && '{who}', role })} parts={{ who: player && <PlayerName {...{ player, role, side }} champion={champion.id} /> }} />
                {ordered && ` · ${t('match.pick.number', { n: wholeNumber(locale, i + 1) })}`}
              </small>
            </span>
            <Entering className="tools">
              {unsure && (
                <Tip className="unsure" text={t('match.role.unsure.meaning')} label={t('match.role.unsure.label', { champion: champion.name, role: t(`role.${role}`) })} onClick={() => onRole(champion, role)}>
                  {t('match.role.unsure')}
                </Tip>
              )}
              <button type="button" className="off" aria-label={t('match.pick.off', { champion: champion.name })} title={t('match.pick.off', { champion: champion.name })} onClick={() => onRemove(champion)}>
                <span aria-hidden="true">×</span>
              </button>
              <Choice
                label={t('match.role.of', { champion: champion.name })}
                value={role}
                options={ROLES.map((each) => [each, t(`role.${each}`)] as const)}
                onChange={(next) => onRole(champion, next)}
                opensFirst
              />
            </Entering>
          </div>
        )
      })}
      {side === 'them' && <StillOpen places={advice.places.them} {...{ lanes, attempt, locale }} />}
      {damage && <Kind damage={damage} locale={locale} />}
      {children}
    </div>
  )
}

interface StillOpenProps {
  places: Place[]
  lanes: Lane[]
  attempt: string
  locale: string
}

/** Who of them picks later, and what that probably is. Our own side has the advice for it. spec: DRAFT-015 */
function StillOpen({ places, lanes, attempt, locale }: StillOpenProps) {
  const { t } = useTranslation()
  const open = places.filter(({ champion }) => !champion)
  if (!open.some(({ player }) => player)) return null
  /** As much as is known: chances, or else what the player plays most. spec: DRAFT-015.S3 */
  function guess({ role, likely }: Place) {
    const { named } = chances(t, locale, likely, SHOWN)
    if (named.length > 0) return { said: t('match.probably'), shown: named.map(({ champion, share }) => ({ champion, text: share })) }
    const played = lanes.find((lane) => lane.role === role)?.theirs ?? []
    const gamesOf = ({ id }: Champion) => played.find(({ champion }) => champion.id === id)?.games
    const shown = likely.slice(0, SHOWN).map(({ champion }) => {
      const games = gamesOf(champion)
      // None as long as only the mastery is known.
      return { champion, text: games ? t('advice.guess.games', count(locale, games)) : '' }
    })
    return { said: t('match.mostly'), shown }
  }
  return (
    <div className="still">
      <h2>{t('match.still')}</h2>
      <ul>
        {open.map((place) => {
          const { said, shown } = guess(place)
          return (
            <li key={place.role} data-role={place.role}>
              <span className="whose">
                {t(`role.${place.role}`)} {place.player && (
                  <small>
                    <PlayerName player={place.player} role={place.role} side="them" />
                  </small>
                )}
              </span>
              {shown.length === 0 ? (
                <span className="dim">{t('source.none')}</span>
              ) : (
                <span className="guess">
                  <span className="said">{said}</span>
                  {shown.map(({ champion, text }) => (
                    <span key={champion.id}>
                      <Face champion={champion} attempt={attempt} /> {text}
                    </span>
                  ))}
                </span>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** spec: DRAFT-016 */
function Kind({ damage, locale }: { damage: Damage; locale: string }) {
  const { t } = useTranslation()
  const [physical, magic, real] = damageShares(t, locale, damage)
  const only = oneKind(damage)
  return (
    <div className="kind">
      <span className="lengths" aria-hidden="true">
        {(['physical', 'magic', 'real'] as const).map((kind) => (
          <i key={kind} className={kind} style={{ width: `${100 * damage[kind]}%` }} />
        ))}
      </span>
      <Tip className="term" text={t('match.damage.meaning')}>
        {t('match.damage', { physical, magic, real })}
      </Tip>
      {only && <b>{t(`match.damage.${only}`)}</b>}
    </div>
  )
}

interface SubstitutesProps {
  side: Side
  lanes: Lane[]
  /** The players chosen for this match. */
  lineup: string[]
  onPlayer(choice: { id: string }[], player: string): void
}

/** Who plays, for roles that several players can take. spec: SCOUT-020.S3 */
export function Substitutes({ side, lanes, lineup, onPlayer }: SubstitutesProps) {
  const { t } = useTranslation()
  const several = lanes.filter(({ choice }) => choice[side].length > 1)
  if (several.length === 0) return null
  return (
    <Entering className="substitutes">
      <h2>{t('match.who.plays')}</h2>
      {several.map(({ role, choice }) => {
        const players = choice[side]
        return (
          <label key={role}>
            {t(`role.${role}`)}
            <Choice
              label={t(`match.who.${side}`, { role: t(`role.${role}`) })}
              value={(players.find(({ id }) => lineup.includes(id)) ?? players[0]!).id}
              options={players.map(({ id, name, captain }) => [id, captain ? `${name}, ${t('teams.captain')}` : name] as const)}
              onChange={(player) => onPlayer(players, player)}
              opensFirst
            />
          </label>
        )
      })}
    </Entering>
  )
}
