import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { oneKind, type Damage, type DraftAdvice, type Step } from '../../core/advice'
import type { FixtureGame, Side } from '../../core/fixture'
import { ROLES, type Role } from '../../core/match'
import type { Lane } from '../../core/team'
import type { Champion } from '../../core/types'
import { Artwork, Portrait } from '../Champion'
import { Choice } from '../Choice'
import { wholeNumber } from '../time'
import { Tip } from '../Tip'
import { PER_SIDE, type Slot } from './entry'
import { Face } from './Face'
import { chances, damageShares, who } from './words'

interface Common {
  side: Side
  /** Whose turn it is, and the place that was clicked. */
  turn: Step | null
  slot: Slot | null
  onSlot(slot: Slot): void
  attempt: string
}

interface BansProps extends Common {
  game: FixtureGame
  championOf(id: number): Champion
  /** `at`: the place in the log. */
  onRemove(at: number): void
}

/** The five bans of a side. A click on one takes it back, a click on an empty place enters there next. spec: DRAFT-009 */
export function Bans({ side, turn, slot, game, championOf, onSlot, onRemove, attempt }: BansProps) {
  const { t } = useTranslation()
  const isNow = turn?.kind === 'ban' && turn.side === side
  const entered: (number | null)[] = game.log.flatMap((entry, at) => (entry.kind === 'ban' && entry.side === side ? [at] : []))
  // One that was taken back leaves its place open.
  if (isNow) entered.splice(turn.number - 1, 0, null)
  const places = Array.from({ length: PER_SIDE }, (_, i) => entered[i] ?? null)
  return (
    <div className={`bans ${side}`} role="group" aria-label={t(`match.bans.${side}`)}>
      {places.map((at, i) => {
        if (at === null) {
          return (
            <button
              key={i}
              type="button"
              className="ban"
              aria-current={isNow && i === turn.number - 1 ? 'step' : undefined}
              aria-label={t('match.ban.empty', { n: i + 1 })}
              title={t('match.ban.enter')}
              onClick={() => onSlot(isNow && slot ? slot : { kind: 'ban', side })}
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
    </div>
  )
}

interface FiveProps extends Common {
  advice: DraftAdvice
  onRemove(champion: Champion): void
  onRole(champion: Champion, role: Role): void
  /** Below the five. */
  children: ReactNode
  locale: string
}

/** The five picks of a side by role. spec: DRAFT-010, DRAFT-015, DRAFT-016 */
export function Five({ side, advice, turn, slot, onSlot, onRemove, onRole, children, attempt, locale }: FiveProps) {
  const { t } = useTranslation()
  const isNow = (role: Role) => turn?.kind === 'pick' && turn.side === side && (slot?.role ?? role) === role
  const damage = advice.damage[side]
  return (
    <div className={`team ${side}`} role="group" aria-label={t(`match.picks.${side}`)}>
      {advice.places[side].map(({ role, player, champion, pick, unsure, likely }) =>
        champion ? (
          <div key={role} className="slot" data-role={role}>
            <Artwork key={champion.id} champion={champion} attempt={attempt} />
            <span className="caption">
              <b>{champion.name}</b>
              <small>
                {who(t, { player, role })} · {t('match.pick.number', { n: wholeNumber(locale, pick!) })}
              </small>
            </span>
            <span className="tools">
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
            </span>
          </div>
        ) : (
          <button key={role} type="button" className="slot" data-role={role} aria-current={isNow(role) ? 'step' : undefined} onClick={() => onSlot({ kind: 'pick', side, role })}>
            <span className="caption">
              <b>{t(`role.${role}`)}</b>
              {player && <small>{player.name}</small>}
              {side === 'them' && likely.length > 0 && (
                <span className="guess">
                  <span className="said">{t('match.probably')}</span>
                  {chances(t, locale, likely, 3).named.map(({ champion, share }) => (
                    <span key={champion.id}>
                      <Face champion={champion} attempt={attempt} /> {share}
                    </span>
                  ))}
                </span>
              )}
            </span>
          </button>
        ),
      )}
      {damage && <Kind damage={damage} locale={locale} />}
      {children}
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
    <div className="substitutes">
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
    </div>
  )
}
