import { useDeferredValue, useEffect, useRef, useState, type ButtonHTMLAttributes, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { Role } from '../../core/match'
import { smurfPlayer } from '../../core/smurf'
import type { ChampionUse, Lane, LanePlayer, OnlyMastery } from '../../core/team'
import type { Look, OpenWho } from '../analysis/words'
import { Choice } from '../Choice'
import { PlayerIcon } from '../PlayerIcon'
import { PlayerSmurfLabel } from '../Smurf'
import type { Marked, Order, Side } from '../teams'
import { count } from '../time'
import { Tip } from '../Tip'
import { useNow } from '../useNow'
import { RankName } from '../RankName'
import { usesOf } from './chosen'
import { isMarked } from './marks'
import { opensPlayer } from './openPlayers'
import { Use, type Row } from './Use'

/** So many champions of each of ten players are there at once, more than are seen without scrolling. */
const FIRST = 8
/** The pointer rests, and does not only pass by. */
const RESTS = 150

/** The ID of the button of a player or of one of their champions, so that the keyboard finds back to it. */
const idOf = (player: string, champion: number | null) => (champion === null ? `who-${player}` : `who-${player}-${champion}`)

/** The line that has the pointer or the keyboard. */
export interface Pointed {
  team: 0 | 1
  champion: number
}

/** Both players of one role beside each other. spec: SCOUT-012.S15, SCOUT-012.S16 */
interface Beside {
  /** The share of the games that fills the bar. */
  full: number
  pointed: Pointed | null
  onPointer(pointed: Pointed | null): void
  onKeyboard(pointed: Pointed | null): void
}

interface SideProps {
  lane: Lane
  side: Side
  /** It is not known yet who plays here. */
  open: boolean
  onPlay(role: Role, side: Side, player: { id: string; name: string }): void
}

export interface HalfProps extends SideProps {
  /** The place in the teams of the page. */
  team: 0 | 1
  look: Look
  marked: Marked
  order: Order
  /** Without it the player is one of ten. */
  beside?: Beside
  onOpen: OpenWho
  attempt: string
  locale: string
}

/** All champions in the order that was chosen. spec: SCOUT-012.S2, SCOUT-012.S12, SCOUT-012.S13 */
function rowsOf(uses: (ChampionUse & Pick<Row, 'held'>)[], only: OnlyMastery[], order: Order): Row[] {
  const rows = [...uses.map((use): Row => ({ champion: use.champion, mastery: use.mastery, use, held: use.held })), ...only.map((each): Row => ({ ...each, use: null }))]
  return order === 'games' ? rows : rows.sort((a, b) => (b.mastery ?? 0) - (a.mastery ?? 0))
}

/** One player: who, and below that what they play. */
export function Half({ lane, side, team, look, open, marked, order, beside, onPlay, onOpen, attempt, locale }: HalfProps) {
  const { t } = useTranslation()
  const now = useNow()
  const player = lane[side]
  const [last, setLast] = useState<number | null>(null)
  const list = useRef<HTMLUListElement>(null)
  const rows = rowsOf(usesOf(lane, side), player?.onlyMastery ?? [], order)
  // Ten players have hundreds of lines, so those in sight come first and the others a moment later. spec: NFR-PERF-001
  const isComplete = useDeferredValue(true, beside !== undefined)
  const shown = isComplete ? rows : rows.slice(0, FIRST)
  const stop = shown.find(({ champion }) => champion.id === last) ?? shown[0]
  // Another order begins at its top, and what is looked for is seen. spec: SCOUT-012.S11, SCOUT-012.S13
  useEffect(() => {
    if (!list.current) return
    list.current.scrollTop = 0
    if (marked !== 'all') reveal(list.current, '.ov-use:not(.faded)')
  }, [order, marked, isComplete])

  /** The champion that has the pointer or the keyboard on the other side. */
  const twin = beside?.pointed && beside.pointed.team !== team ? beside.pointed.champion : null

  // What stands out is seen as well, also in a long list. spec: SCOUT-012.S16
  useEffect(() => {
    if (twin === null) return
    const timer = setTimeout(() => list.current && reveal(list.current, '.twin'), RESTS)
    return () => clearTimeout(timer)
  }, [twin])

  /** For the button of the player, or of a champion of theirs. */
  const opens = (champion: number | null) => {
    const { id, name } = player!
    const button = idOf(id, champion)
    return { id: button, ...opensPlayer((tab) => onOpen({ id, name, role: lane.role }, team, champion, button, tab)) }
  }
  return (
    <>
      <div className={`ov-player ${look}`}>
        {player ? <Who player={player} opens={opens(null)} attempt={attempt} locale={locale} /> : <b>{t(open ? 'comparison.open' : 'comparison.nobody')}</b>}
        <PlayerSmurfLabel smurf={smurfPlayer(player?.accounts ?? [])} />
        <Stand {...{ lane, side, open, onPlay }} />
        {look !== 'us' && player?.also && <Also also={player.also} locale={locale} />}
      </div>
      {/* spec: SCOUT-012.S7 */}
      {!player || shown.length === 0 ? (
        <p className={`ov-list none ${look}`}>{t(whyEmpty(player, open))}</p>
      ) : (
        <>
          {beside && <Heads />}
          <ul key={player.id} ref={list} className={`ov-list ${look}`} aria-label={t(look === 'us' ? 'comparison.list.us' : 'comparison.list.them', { name: player.name })} onKeyDown={move}>
            {shown.map((row) => {
              const { champion, mastery, use } = row
              const here = { team, champion: champion.id }
              return (
                <li
                  key={champion.id}
                  onMouseEnter={() => beside?.onPointer(here)}
                  onMouseLeave={() => beside?.onPointer(null)}
                  onFocus={({ target }) => target.matches(':focus-visible') && beside?.onKeyboard(here)}
                  onBlur={() => beside?.onKeyboard(null)}
                >
                  <Use
                    {...{ row, now, attempt, locale }}
                    byMastery={player.stage === 'mastery'}
                    faded={!isMarked(use ?? { games: 0, mastery, oneTrick: false, both: false }, marked)}
                    twin={twin === champion.id}
                    full={beside?.full}
                    button={{
                      ...opens(champion.id),
                      // One tab stop for the whole list; the arrow keys move inside. spec: NFR-ACC-001.S1
                      tabIndex: row === stop ? 0 : -1,
                      onFocus: () => setLast(champion.id),
                    }}
                  />
                </li>
              )
            })}
          </ul>
        </>
      )}
    </>
  )
}

/** What the columns are. Every line says it in words to a screen reader. spec: SCOUT-012.S15 */
function Heads() {
  const { t } = useTranslation()
  return (
    <div className="ov-heads" aria-hidden="true">
      <span className="ov-name">{t('player.name')}</span>
      <span>{t('player.games')}</span>
      <span className="ov-share">{t('player.share')}</span>
      <span>{t('over.won')}</span>
      <span>
        <span className="ov-long">{t('player.mastery')}</span>
        <span className="ov-short">◆</span>
      </span>
    </div>
  )
}

/** Scrolls to the first of these lines. The page stays where it is. */
function reveal(list: HTMLElement, lines: string) {
  const row = list.querySelector(lines)?.getBoundingClientRect()
  const box = list.getBoundingClientRect()
  if (row) list.scrollTop += Math.min(0, row.top - box.top) + Math.max(0, row.bottom - box.bottom)
}

function whyEmpty(player: LanePlayer | null, open: boolean) {
  if (!player) return open ? 'comparison.open.text' : 'comparison.nobody.text'
  // Riot may know no mastery either.
  return player.stage === 'mastery' ? 'comparison.nothing.yet' : 'comparison.nothing'
}

function move(event: KeyboardEvent<HTMLUListElement>) {
  const { key, target, currentTarget, ctrlKey, altKey, metaKey } = event
  if (ctrlKey || altKey || metaKey || !(target instanceof Element)) return
  const rows = [...currentTarget.children]
  const row = rows.findIndex((each) => each.contains(target))
  const next = { ArrowUp: row - 1, ArrowDown: row + 1, Home: 0, End: rows.length - 1 }[key]
  if (next === undefined) return
  event.preventDefault()
  rows[next]?.querySelector('button')!.focus()
}

/** Rank and games, without saying who is better. spec: SCOUT-012.S3 */
function Who({ player, opens, attempt, locale }: { player: LanePlayer; opens: ButtonHTMLAttributes<HTMLButtonElement>; attempt: string; locale: string }) {
  const { t } = useTranslation()
  const { name, accounts, substitute, captain, stage, gamesInRole, few } = player
  const games = t('stat.games', count(locale, gamesInRole))
  return (
    <Tip className="ov-who" text={t('over.open')} {...opens}>
      <b>
        <PlayerIcon {...{ accounts, name, attempt }} />
        {name} {captain && <small className="captain">{t('teams.captain')}</small>}
      </b>
      {substitute && <small>{t('comparison.substitute')}</small>}
      <small>
        <RankName rank={accounts[0]?.rank} /> · {stage === 'mastery' ? t('comparison.games.follow') : few && gamesInRole > 0 ? t('comparison.games.few', { games }) : games}
      </small>
    </Tip>
  )
}

/** The way to a substitute and back. spec: SCOUT-020 */
function Stand({ lane, side, open, onPlay }: SideProps) {
  const { t } = useTranslation()
  const now = lane[side]
  const choice = lane.choice[side]
  const others = choice.filter(({ id }) => id !== now?.id)
  const [other] = others
  if (!other) return null
  if (others.length === 1) {
    const text = t('comparison.substitute.play', { name: other.name })
    // The list begins with the player of the first line-up.
    const short = t(now && other === choice[0] ? 'comparison.substitute.or' : 'comparison.substitute.short', { name: other.name })
    return (
      <Tip className="ov-stand" label={`${short}. ${text}`} text={text} onClick={() => onPlay(lane.role, side, other)}>
        {short}
      </Tip>
    )
  }
  return (
    <Choice
      className="ov-stand"
      label={t('comparison.substitute.choose', { role: t(`role.${lane.role}`) })}
      value={now?.id ?? ''}
      options={[...(now ? [] : [['', t(open ? 'comparison.open' : 'comparison.nobody')] as const]), ...choice.map(({ id, name, captain }) => [id, captain ? `${name}, ${t('teams.captain')}` : name] as const)]}
      onChange={(id) => onPlay(lane.role, side, choice.find((each) => each.id === id)!)}
    />
  )
}

/** spec: SCOUT-012.S5 */
function Also({ also: { role, champion, games }, locale }: { also: NonNullable<LanePlayer['also']>; locale: string }) {
  const { t } = useTranslation()
  return (
    <Tip className="ov-also" text={t('comparison.also.meaning', count(locale, games))}>
      {t('comparison.also', { role: t(`role.${role}`), champion: champion.name })}
    </Tip>
  )
}
