import { Fragment, useContext, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { GameDetail, GamePlayer } from '../../core/game'
import type { Taken } from '../../core/match'
import { minuteOf } from '../../core/minutes'
import { eventsOf, happenedIn, type Deciding, type Event, type Story } from '../../core/moments'
import { placeOf } from '../../core/places'
import { Portrait } from '../Champion'
import { OpensMaths } from '../maths/opens'
import { percent } from '../matches/words'
import { decimal } from '../time'
import type { MinutesOfGame } from './useMinutes'

interface Props {
  game: GameDetail
  me: GamePlayer
  moments: Deciding[]
  story: Story | null
  happened: NonNullable<MinutesOfGame['happened']>
  again(): void
  /** The moment that is pointed at, here or on the graph. */
  marked: number | null
  onMark(moment: number | null): void
  attempt: string
  locale: string
}

const clock = (at: number) => `${Math.floor(at / 60_000)}:${String(Math.floor(at / 1_000) % 60).padStart(2, '0')}`
const teamOf = (own: boolean) => (own ? 'gd-us' : 'gd-them')

/** The few minutes that decided the game, and what happened in them. Make it anew for another game. spec: GAME-010 to GAME-013 */
export function Moments({ game, me, moments, story, happened, again, marked, onMark, attempt, locale }: Props) {
  const { t } = useTranslation()
  const openMaths = useContext(OpensMaths)
  const id = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  /** spec: GAME-012.S5 */
  const [open, setOpen] = useState<readonly number[]>([])
  const toggle = (i: number) => setOpen((now) => (now.includes(i) ? now.filter((each) => each !== i) : [...now, i]))
  const gold = (n: number) => decimal(locale, n, 0, true)
  const chance = (n: number) => percent(t, locale, n)
  const isMine = ({ side }: { side: number }) => side === me.side
  const won = game.won === me.side
  const { kills, taken, state } = happened

  /** Turrets and voidgrubs can be several. */
  function nameOf({ what, kind }: Pick<Taken, 'what' | 'kind'>, count = 1): string {
    if (count > 1) return t(`moments.taken.${what}.more`, { n: count })
    if (what === 'dragon') return t(`moments.taken.dragon.${kind ?? 'any'}`)
    return what === 'tower' && kind ? t('moments.taken.tower.lane', { lane: t(`moments.lane.${kind}`) }) : t(`moments.taken.${what}`)
  }
  const chip = (each: Taken, count: number, key: string | number) => (
    <span key={key} className={`dm-taken ${teamOf(isMine(each))}`}>
      <span className="said">{t(isMine(each) ? 'game.own' : 'game.enemy')}: </span>
      {nameOf(each, count)}
    </span>
  )
  /** All of one kind together, in the order the first of them fell. */
  function chips(all: Taken[]) {
    const kinds = new Map<string, Taken[]>()
    for (const each of all) {
      const key = `${each.what}-${each.side}`
      kinds.set(key, [...(kinds.get(key) ?? []), each])
    }
    return [...kinds].map(([key, [first, ...more]]) => chip(first!, 1 + more.length, key))
  }

  const row = (moment: Deciding, i: number) => {
    const fell = happenedIn(moment, kills ?? [], taken, game.players, me.side)
    const events = eventsOf(fell)
    const isOpen = open.includes(i)
    const team = teamOf(moment.gold > 0)
    const [low, high] = [moment.before, moment.after].sort((a, b) => a - b) as [number, number]
    return (
      <Fragment key={moment.start}>
        <tr className={`${team}${marked === i ? ' dm-marked' : ''}`} onPointerEnter={() => onMark(i)} onPointerLeave={() => onMark(null)} onClick={() => toggle(i)}>
          <th scope="row">
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={isOpen ? `${id}-${i}` : undefined}
              // The row takes the click as well.
              onClick={(event) => {
                event.stopPropagation()
                toggle(i)
              }}
              onFocus={() => onMark(i)}
              onBlur={() => onMark(null)}
            >
              <span className="dm-number">{i + 1}</span>
              {t(moment.toEnd ? 'moments.minutes.end' : 'moments.minutes', { from: minuteOf({ at: moment.start }), to: minuteOf({ at: moment.end }) })}
            </button>
            {story?.snowball === i && (
              <span className={`dm-snowball ${teamOf(won)}`} title={t('moments.snowball.meaning')}>
                {t('moments.snowball')}
              </span>
            )}
          </th>
          <td className="dm-kills">
            {kills ? (
              <>
                <b className="mono gd-us">{fell.mine}</b> : <b className="mono gd-them">{fell.theirs}</b>
              </>
            ) : (
              t('source.none')
            )}
          </td>
          <td className="dm-what">
            <div>
              {fell.place && <span>{t(`moments.place.${fell.place}`)}</span>}
              {chips(fell.taken)}
            </div>
          </td>
          <td className={`number ${team}`}>{gold(moment.gold)}</td>
          <td className={`number ${moment.lead === 0 ? '' : teamOf(moment.lead > 0)}`}>{gold(moment.lead)}</td>
          <td className="dm-chance">
            <span className="mono">{t('moments.chance.change', { before: chance(moment.before), after: chance(moment.after) })}</span>
            <span className="dm-track" aria-hidden="true">
              <i style={{ insetInlineStart: `${100 * low}%`, width: `${100 * (high - low)}%` }} />
            </span>
          </td>
        </tr>
        {isOpen && (
          <tr className="dm-open" id={`${id}-${i}`}>
            <td colSpan={6}>{events.length > 0 ? <Events {...{ events, game, me, attempt }} nameOf={(each, count) => chip(each, count, 'it')} /> : <p>{t(kills ? 'moments.nothing' : 'moments.unknown')}</p>}</td>
          </tr>
        )}
      </Fragment>
    )
  }
  const side = (own: boolean) => (own ? 'own' : 'enemy')
  const missing = t(kills ? 'moments.objectives' : taken.length > 0 ? 'game.value.kills' : 'moments.both')
  return (
    <section className="dm-box" aria-labelledby={`${id}-title`}>
      <h3 ref={heading} id={`${id}-title`} tabIndex={-1}>{t('moments.title')}</h3>
      {story && (
        <p className="dm-story">
          {t(`moments.story.${story.kind}.${side(won)}`, { minute: story.minute })}
          {story.lost && ` ${t(won ? 'moments.comeback' : 'moments.thrown', { chance: chance(story.lost.chance), minute: story.lost.minute })}`}
        </p>
      )}
      {moments.length === 0 ? (
        <p className="dm-story">{t('moments.none')}</p>
      ) : (
        <>
          {state !== 'known' && (
            <div className="dm-missing">
              <p role="status">{t(`moments.missing.${state}`, { what: missing })}</p>
              {state === 'failed' && (
                <button
                  type="button"
                  onClick={() => {
                    // The button goes, and the keyboard stays in the box.
                    heading.current?.focus({ preventScroll: true })
                    again()
                  }}
                >
                  {t('data.tryAgain')}
                </button>
              )}
            </div>
          )}
          <div className="dm-scroll">
            <table className="games dm-table" aria-labelledby={`${id}-title`}>
              <thead>
                <tr>
                  <th scope="col">{t('game.lead.minute')}</th>
                  <th scope="col">{t('game.value.kills')}</th>
                  <th scope="col">{t('moments.what')}</th>
                  <th scope="col" className="number">
                    {t('game.short.gold')}
                  </th>
                  <th scope="col" className="number">
                    {t('moments.after')}
                  </th>
                  <th scope="col">{t('moments.chance')}</th>
                </tr>
              </thead>
              <tbody>{moments.map(row)}</tbody>
            </table>
          </div>
        </>
      )}
      <p className="hint">
        {t('moments.knows')}{' '}
        <button className="link" type="button" onClick={() => openMaths('moments')}>
          {t('moments.maths')}
        </button>
      </p>
    </section>
  )
}

interface EventsProps {
  events: Event[]
  game: GameDetail
  me: GamePlayer
  attempt: string
  nameOf(taken: Taken, count: number): React.ReactNode
}

/** spec: GAME-012.S1, GAME-012.S2 */
function Events({ events, game, me, attempt, nameOf }: EventsProps) {
  const { t } = useTranslation()
  const who = (number: number) => {
    const player = game.players.find((each) => each.number === number)
    return (
      player && (
        <span className={`dm-who ${teamOf(player.side === me.side)}${player === me ? ' dm-me' : ''}`} title={player.champion.name}>
          <Portrait champion={player.champion} attempt={attempt} />
          {player.champion.name}
        </span>
      )
    )
  }
  return (
    <ol className="dm-events">
      {events.map((event, i) => (
        <li key={i} className={event.kind === 'kill' && [event.kill.killer, event.kill.victim, ...event.kill.helpers].includes(me.number) ? 'dm-mine' : undefined}>
          <span className="mono">{clock(event.at)}</span>
          {event.kind === 'taken' ? (
            <span className="dm-fell">{nameOf(event.taken, event.count)}</span>
          ) : (
            <>
              {event.kill.killer === null ? <span className="dm-who">{t('moments.noKiller')}</span> : who(event.kill.killer)}
              <span className="dm-helpers" title={event.kill.helpers.map((number) => game.players.find((each) => each.number === number)?.champion.name).join(', ')}>
                {event.kill.helpers.length > 0 && t('moments.helpers', { n: event.kill.helpers.length })}
              </span>
              <span className="dm-kill">
                <span aria-hidden="true">›</span>
                <span className="said">{t('moments.killed')}</span>
              </span>
              {who(event.kill.victim)}
              <span className="dm-place">{t(`moments.place.${placeOf(event.kill, me.side)}`)}</span>
            </>
          )}
        </li>
      ))}
    </ol>
  )
}
