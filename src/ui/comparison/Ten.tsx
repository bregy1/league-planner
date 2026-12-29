import { useState, type ButtonHTMLAttributes, type KeyboardEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { AnalysisPage } from '../../core/analysis'
import { ONLY_MASTERY } from '../../core/compare'
import type { Role } from '../../core/match'
import type { ChampionUse, Lane, LanePlayer, OnlyMastery } from '../../core/team'
import { FEW } from '../../core/types'
import { lookOf, type Look, type OpenWho } from '../analysis/words'
import { Portrait } from '../Champion'
import { Choice } from '../Choice'
import { MARKED, ORDERS, type Marked, type Order, type Side } from '../teams'
import { count, day } from '../time'
import { Tip } from '../Tip'
import { useNow } from '../useNow'
import { points, show } from '../values'
import { isOpen, rankName, usesOf } from './chosen'
import { HIGH, isHigh, isMany, isMarked, shownOf } from './marks'
import { opensPlayer } from './openPlayers'

/** spec: SCOUT-012.S2 */
const MOST = 6
/** So many champions without a ranked game are seen at once. spec: SCOUT-012.S12 */
const MOST_BY_MASTERY = 2

/** The ID of the button of a player or of one of their champions, so that the keyboard finds back to it. */
const idOf = (player: string, champion: number | null) => (champion === null ? `who-${player}` : `who-${player}-${champion}`)

interface Props {
  page: AnalysisPage
  marked: Marked
  onMarked(marked: Marked): void
  /** All champions are shown, not only the most played. */
  all: boolean
  onAll(all: boolean): void
  order: Order
  onOrder(order: Order): void
  onOpen: OpenWho
  onPlay(role: Role, side: Side, player: { id: string; name: string }): void
  attempt: string
  locale: string
}

/** Five roles from top to support, with the player of the first team above. spec: SCOUT-012 */
export function Ten({ page, marked: chosen, onMarked, all, onAll, order, onOrder, onPlay, ...props }: Props) {
  const { t } = useTranslation()
  const { locale } = props
  const { teams } = page
  const more = page.lanes.some((lane) => teams.some(({ side }) => usesOf(lane, side).length > MOST || (lane[side]?.onlyMastery.length ?? 0) > MOST_BY_MASTERY))
  const isAlone = teams.length === 1
  // What both teams play is a question for two teams.
  const marks = MARKED.filter((each) => !isAlone || each !== 'both')
  const marked = marks.includes(chosen) ? chosen : 'all'
  return (
    <section className="ov-ten" aria-label={t(isAlone ? 'comparison.board.alone' : 'comparison.board')}>
      <div className="ov-marks" role="group" aria-label={t('over.marks')}>
        <span className="dim" aria-hidden="true">
          {t('over.marks')}
        </span>
        {marks.map((each) => (
          <button key={each} type="button" aria-pressed={marked === each} onClick={() => onMarked(each)}>
            {t(`over.marks.${each}`)}
          </button>
        ))}
        <span className="dim ov-order" aria-hidden="true">
          {t('only.order')}
        </span>
        <span className="choice" role="group" aria-label={t('only.order')}>
          {ORDERS.map((each) => (
            <button key={each} type="button" aria-pressed={order === each} onClick={() => onOrder(each)}>
              {t(`only.order.${each}`)}
            </button>
          ))}
        </span>
        {more && (
          <button type="button" className="ov-all" aria-expanded={all} onClick={() => onAll(!all)}>
            {all ? t('comparison.all.fewer', { n: MOST }) : t('comparison.all')}
          </button>
        )}
      </div>
      <div className="ov-lanes">
        {page.lanes.map((lane) => (
          <section key={lane.role} className="ov-lane" aria-label={t(`role.${lane.role}`)} data-alone={isAlone || undefined}>
            <header>
              <h2>{t(`role.${lane.role}`)}</h2>
            </header>
            {teams.map(({ side }, i) => (
              <Half key={side} {...{ lane, side, all, marked, order, onPlay }} team={i as 0 | 1} look={lookOf(teams, i)} open={isOpen(page, lane, side)} {...props} />
            ))}
          </section>
        ))}
      </div>
      <p className="ov-key">
        <span>
          <b className="ov-tag solid">{t('over.otp')}</b> {t('over.otp.legend')}
        </span>
        <span>{t('over.mastery.legend')}</span>
        {!isAlone && <span>{t('comparison.legend.both')}</span>}
        <span>{t('over.few.legend', { few: FEW })}</span>
        <span>{t('only.legend', { n: points(t, locale, ONLY_MASTERY) })}</span>
        <span>{t('over.winRate.legend')}</span>
        <span>{t('over.open.legend')}</span>
      </p>
    </section>
  )
}

interface SideProps extends Pick<Props, 'onPlay'> {
  lane: Lane
  side: Side
  /** It is not known yet who plays here. */
  open: boolean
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

interface HalfProps extends SideProps, Pick<Props, 'all' | 'marked' | 'order' | 'onOpen' | 'attempt' | 'locale'> {
  /** The place in the teams of the page. */
  team: 0 | 1
  look: Look
}

/** One row of a player: a champion that was played, or one that is known by its mastery only. */
type Row = { champion: ChampionUse['champion']; mastery: number | null; use: ChampionUse | null }

/** In the order that was chosen, and not more than fit. spec: SCOUT-012.S2, SCOUT-012.S12, SCOUT-012.S13 */
function rowsOf(uses: ChampionUse[], only: OnlyMastery[], order: Order, marked: Marked, all: boolean): Row[] {
  const played = uses.map((use): Row => ({ champion: use.champion, mastery: use.mastery, use }))
  const rest = only.map((each): Row => ({ ...each, use: null }))
  if (order === 'mastery') {
    const rows = [...played, ...rest].sort((a, b) => (b.mastery ?? 0) - (a.mastery ?? 0))
    return all ? rows : rows.slice(0, MOST)
  }
  if (all) return [...played, ...rest]
  const shown = shownOf(uses, MOST, marked)
  return [...played.filter(({ use }) => shown.includes(use!)), ...rest.slice(0, MOST_BY_MASTERY)]
}

/** One player: who, and below that what they play. */
function Half({ lane, side, team, look, open, all, marked, order, onPlay, onOpen, attempt, locale }: HalfProps) {
  const { t } = useTranslation()
  const player = lane[side]
  const [last, setLast] = useState<number | null>(null)
  const shown = rowsOf(usesOf(lane, side), player?.onlyMastery ?? [], order, marked, all)
  const stop = shown.find(({ champion }) => champion.id === last) ?? shown[0]
  /** For the button of the player, or of a champion of theirs. */
  const opens = (champion: number | null) => {
    const { id, name } = player!
    const button = idOf(id, champion)
    return { id: button, ...opensPlayer((tab) => onOpen({ id, name, role: lane.role }, team, champion, button, tab)) }
  }
  return (
    <>
      <div className={`ov-player ${look}`}>
        {player ? <Who player={player} opens={opens(null)} locale={locale} /> : <b>{t(open ? 'comparison.open' : 'comparison.nobody')}</b>}
        <Stand {...{ lane, side, open, onPlay }} />
        {look !== 'us' && player?.also && <Also also={player.also} locale={locale} />}
      </div>
      {/* spec: SCOUT-012.S7 */}
      {!player || shown.length === 0 ? (
        <p className={`ov-list none ${look}`}>{t(whyEmpty(player, open))}</p>
      ) : (
        <ul className={`ov-list ${look}`} aria-label={t(look === 'us' ? 'comparison.list.us' : 'comparison.list.them', { name: player.name })} onKeyDown={move}>
          {shown.map((row) => {
            const { champion, mastery, use } = row
            const button = {
              ...opens(champion.id),
              // One tab stop for the whole list; the arrow keys move inside. spec: NFR-ACC-001.S1
              tabIndex: row === stop ? 0 : -1,
              onFocus: () => setLast(champion.id),
            }
            const faded = !isMarked(use ?? { games: 0, mastery, oneTrick: false, both: false }, marked)
            return use ? (
              <Use key={champion.id} {...{ use, button, faded, attempt, locale }} byMastery={player.stage === 'mastery'} />
            ) : (
              <ByMastery key={champion.id} {...{ champion, button, faded, attempt, locale }} mastery={mastery!} />
            )
          })}
        </ul>
      )}
    </>
  )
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
function Who({ player, opens, locale }: { player: LanePlayer; opens: ButtonHTMLAttributes<HTMLButtonElement>; locale: string }) {
  const { t } = useTranslation()
  const { name, accounts, substitute, captain, stage, gamesInRole, few } = player
  const games = t('stat.games', count(locale, gamesInRole))
  return (
    <Tip className="ov-who" text={t('over.open')} {...opens}>
      <b>
        {name} {captain && <small className="captain">{t('teams.captain')}</small>}
      </b>
      {substitute && <small>{t('comparison.substitute')}</small>}
      <small>
        {rankName(t, accounts[0]?.rank)} · {stage === 'mastery' ? t('comparison.games.follow') : few && gamesInRole > 0 ? t('comparison.games.few', { games }) : games}
      </small>
    </Tip>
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

interface RowProps extends Pick<Props, 'attempt' | 'locale'> {
  button: ButtonHTMLAttributes<HTMLButtonElement>
  faded: boolean
}
interface UseProps extends RowProps {
  use: ChampionUse
  /** The games are still to come (SCOUT-013). */
  byMastery: boolean
}

/** A number that stands out is brighter and heavier. spec: SCOUT-012.S10 */
const Strong = ({ high, children }: { high: boolean; children: ReactNode }) => (high ? <b>{children}</b> : children)

/** One champion of a player, the picture as large as its share. spec: SCOUT-012.S1, SCOUT-012.S4, SCOUT-012.S9 */
function Use({ use, button, byMastery, faded, attempt, locale }: UseProps) {
  const { t } = useTranslation()
  const { champion, games, winRate, share, both, oneTrick, isNew } = use
  const about = useAbout(use, byMastery, locale)
  const percent = (value: number | null) => show(t, locale, 'winRate', value, 0)
  const few = use.few && !byMastery
  const size = Math.round(Math.min(38, 22 + 28 * share))
  const mastery = points(t, locale, use.mastery)
  const played = t('stat.games', count(locale, games))
  const spoken = [
    champion.name,
    oneTrick && t('over.otp.spoken'),
    !byMastery && played,
    !byMastery && t('comparison.use.won', { share: percent(winRate) }),
    use.mastery !== null && t('comparison.use.mastery', { n: mastery }),
  ]
  const look = ['ov-use', few && 'few', both && 'both', faded && 'faded']
  return (
    <li>
      <Tip className={look.filter(Boolean).join(' ')} label={spoken.filter(Boolean).join(', ')} text={about} {...button}>
        <span className="ov-face" style={{ width: size, height: size }}>
          <Portrait champion={champion} attempt={attempt} />
        </span>
        <span className="ov-text">
          <span className="ov-name">
            <span>{champion.name}</span>
            {oneTrick && <span className="ov-tag solid">{t('over.otp')}</span>}
            {isNew && <span className="ov-tag">{t('comparison.mark.new')}</span>}
            {both && <span className="ov-tag">⇄</span>}
          </span>
          {!byMastery && (
            <span>
              <Strong high={isMany(use)}>{played}</Strong> · {percent(winRate)}
            </span>
          )}
          {use.mastery !== null && (
            <span>
              <Strong high={isHigh(use)}>◆ {mastery}</Strong>
            </span>
          )}
        </span>
      </Tip>
    </li>
  )
}

/** A champion without a ranked game: nobody knows in which role. spec: SCOUT-012.S12, SCOUT-012.S14 */
function ByMastery({ champion, mastery, button, faded, attempt, locale }: RowProps & OnlyMastery) {
  const { t } = useTranslation()
  const shown = points(t, locale, mastery)
  return (
    <li>
      <Tip
        className={`ov-use only ${faded ? 'faded' : ''}`}
        label={[champion.name, t('only.none'), t('comparison.use.mastery', { n: shown })].join(', ')}
        text={t('only.meaning')}
        {...button}
      >
        <span className="ov-face" style={{ width: 24, height: 24 }}>
          <Portrait champion={champion} attempt={attempt} />
        </span>
        <span className="ov-text">
          <span className="ov-name">
            <span>{champion.name}</span>
          </span>
          <span>{t('only.none')}</span>
          <span>
            <Strong high={isHigh({ mastery })}>◆ {shown}</Strong>
          </span>
        </span>
      </Tip>
    </li>
  )
}

/** What the marks of a champion mean, and when it was played. */
export function useAbout(use: ChampionUse, byMastery: boolean, locale: string): string {
  const { t } = useTranslation()
  const now = useNow()
  const { share, both, few, isNew, oneTrick, last14Days, lastPlayedAt } = use
  const last = lastPlayedAt !== null && t('comparison.use.last', { day: day(t, locale, lastPlayedAt, now) })
  const parts = byMastery
    ? [t('over.byMastery')]
    : [
        t('over.share', { share: show(t, locale, 'winRate', 100 * share, 0) }),
        last14Days > 0 ? t('comparison.use.recent', count(locale, last14Days)) : last,
        oneTrick && t('over.otp.meaning', { mastery: points(t, locale, HIGH.mastery) }),
        isNew && t('comparison.mark.new.meaning'),
        few && t('comparison.mark.few.meaning', { few: FEW }),
      ]
  return [...parts, both && t('comparison.mark.both.meaning')].filter(Boolean).join(' ')
}
