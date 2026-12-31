import { useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { AHEAD, bestForThem, LIKELY, WORTH_A_BAN, type BanAdvice, type DraftAdvice, type Option, type RoleAdvice, type Step } from '../../core/advice'
import { round } from '../../core/compare'
import type { DraftPage, Fixture, FixtureGame, Side } from '../../core/fixture'
import { laneState, type Laning, type Picks } from '../../core/laning'
import type { Role } from '../../core/match'
import { CARE, reasonsOf, type Reason } from '../../core/reasons'
import { FEW } from '../../core/stats'
import type { ComparisonPage } from '../../core/team'
import type { Champion, OwnLabel } from '../../core/types'
import { Artwork, Portrait } from '../Champion'
import { Filled } from '../analysis/words'
import { PlayerName } from '../comparison/PlayerName'
import { LaneOfPick } from '../lanes/LaneMap'
import { PlayerInText } from '../lanes/PlayerInText'
import type { TeamProps } from '../teams'
import { count, decimal, wholeNumber } from '../time'
import { Tip } from '../Tip'
import { points as mastery, Points } from '../values'
import { addUp } from './entry'
import { fitOf, TheirFit, Together } from './Fits'
import { laneOf, placeOf } from './asked'
import { blindOfGame, BlindRow, Comp, EARLY_KINDS, Kinds, LATE_KINDS, Protect, Strong } from './Phases'
import { chances, counteredShare, percent, points, record, who } from './words'

interface Props extends Pick<TeamProps, 'onPage'> {
  advice: DraftAdvice
  page: DraftPage
  fixture: Fixture
  turn: Step
  game: FixtureGame
  /** The current one. */
  patch: string | null
  /** Chooses the lane of ours that is picked blind. */
  onBlind(role: Role): void
  attempt: string
  locale: string
  /** For the lane a pick would complete. spec: SCOUT-042.S10 */
  laning: Laning
  picks: Record<Side, Picks>
}
interface PartProps extends Pick<Props, 'advice' | 'attempt' | 'locale'> {
  comparison: ComparisonPage
}

/** Bans that are shown below the large one. */
const MOST = { bans: 5, risks: 4, likely: 4, played: 3, close: 3 }

/** What to do now, or what they do. spec: DRAFT-012 to DRAFT-015, DRAFT-018 to DRAFT-021 */
export function Advice({ advice, page: { comparison, own, strongPatch, ownLabels }, fixture, turn, game, patch, onBlind, onPage, attempt, locale, laning, picks }: Props) {
  const { t } = useTranslation()
  if (!comparison) {
    return (
      <section className="none">
        <p>{own ? t('advice.noTeam', { name: fixture.team.name }) : t('advice.noOwn')}</p>
        {!own && (
          <button type="button" onClick={() => onPage('teams')}>
            {t('matches.toTeams')}
          </button>
        )}
      </section>
    )
  }
  const props = { advice, comparison, attempt, locale }
  const older = strongPatch && patch && strongPatch !== patch ? strongPatch : null
  const lane = advice.blind && <BlindRow blind={advice.blind} chosen={game.blind} onBlind={onBlind} locale={locale} />
  // Above the bans, which it steers. Below the advice for picks, so that all five roles stay in sight.
  return (
    <>
      {turn.kind === 'ban' && lane}
      {turn.kind === 'ban' && turn.side === 'us' && <OurBan {...props} number={turn.number} chosen={game.blind} older={older} />}
      {turn.kind === 'ban' && turn.side === 'them' && <TheirBan {...props} />}
      {turn.kind === 'pick' && turn.side === 'them' && <TheirPick {...props} />}
      {turn.kind === 'pick' && advice.picks.length > 0 && <OurPick {...props} laning={laning} picks={picks} ownLabels={ownLabels} />}
      {turn.kind === 'pick' && lane}
    </>
  )
}

interface LargeProps {
  /** Whose ground it stands on. */
  side: 'us' | 'them'
  champion: Champion | null
  value: string | null
  about?: ReactNode
  title: string
  children: ReactNode
  attempt: string
}

function Large({ side, champion, value, about, title, children, attempt }: LargeProps) {
  return (
    <section className={`large ${side}`}>
      {champion && <Artwork key={champion.id} champion={champion} attempt={attempt} />}
      <div>
        {value !== null && <strong>{value}</strong>}
        <div>
          {about && <p>{about}</p>}
          <h2>{title}</h2>
          <p>{children}</p>
        </div>
      </div>
    </section>
  )
}

export function List({ title, about, children }: { title: string; about: string; children: ReactNode }) {
  const id = useId()
  return (
    <section className="advice" aria-labelledby={id}>
      <header>
        <h2 id={id}>{title}</h2>
        <span>{about}</span>
      </header>
      {children}
    </section>
  )
}

export function Whose({ role, side, player }: { role: Role; side: Side; player: { id: string; name: string } | null }) {
  const { t } = useTranslation()
  return (
    <span className="whose">
      {t(`role.${role}`)}
      {player && (
        <small>
          <PlayerName {...{ player, role, side }} />
        </small>
      )}
    </span>
  )
}

/** spec: DRAFT-012, DRAFT-013 */
function OurPick({ advice, comparison, attempt, locale, laning, picks, ownLabels }: PartProps & Pick<Props, 'laning' | 'picks'> & { ownLabels: OwnLabel[] }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState<Role | null>(null)
  const id = useId()
  const clear = advice.picks.flatMap((row) => (row.best ? [{ row, role: row.role, best: row.best }] : []))
  const [top] = clear.toSorted((a, b) => b.best.ahead - a.best.ahead)
  const goodInto = ({ goodInto, outOf }: Option) => ({ n: wholeNumber(locale, goodInto), m: wholeNumber(locale, outOf), count: outOf })
  const alike = ({ best, close }: RoleAdvice) => close.filter(({ champion }) => champion.id !== best?.champion.id).slice(0, MOST.close)
  /** What limits the advice. The row and the large one say the same. */
  const asGood = (row: RoleAdvice) => alike(row).length > 0 && t('advice.asGood', { names: alike(row).map(({ champion }) => champion.name).join(', ') })
  const noNumbers = (row: RoleAdvice) => row.noNumbers && t('advice.noNumbers')
  const isKnown = advice.picks.some(({ options }) => options.some(({ known }) => known))
  return (
    <>
      {top ? (
        <Large side="us" champion={top.best.champion} value={points(locale, top.best.ahead)} about={<Placed place={placeOf(advice, 'us', top.role)} side="us" />} title={top.best.champion.name} attempt={attempt}>
          {[asGood(top.row), top.best.goodInto > 0 && t('advice.goodInto.large', goodInto(top.best)), noNumbers(top.row), record(t, locale, top.best)].filter(Boolean).join(' · ')}
        </Large>
      ) : (
        <Large side="us" champion={null} value={null} title={t(isKnown ? 'advice.pick.none' : 'advice.pick.unknown')} attempt={attempt}>
          {isKnown ? t('advice.pick.none.text', { n: decimal(locale, AHEAD, 1) }) : t('advice.pick.unknown.text')}
        </Large>
      )}
      <List title={t('advice.pick')} about={t('advice.pick.about')}>
        {advice.picks.map((row) => {
          const { role, best, contested } = row
          const { player } = placeOf(advice, 'us', role)
          if (!best) {
            return (
              <div key={role} className="line quietLine" data-role={role}>
                <Whose role={role} side="us" player={player} />
                <span>
                  <Mentioned text={unclear(t, row, player ? '{name}' : '', comparison)} place={{ player, role }} side="us" /> <When early={advice.early} role={role} locale={locale} />
                  <Together row={row} lead={row.close[0]} own={ownLabels} locale={locale} />
                </span>
              </div>
            )
          }
          const lane = laneState(laning, role === 'UTILITY' ? 'BOTTOM' : role, { ...picks.us, [role]: best.champion.id }, picks.them)
          const about = asGood(row) || (best.goodInto > 0 ? t('advice.goodInto', goodInto(best)) : t('advice.clear'))
          const isOpen = open === role
          return (
            <div key={role} data-role={role}>
              <div className="line">
                <Whose role={role} side="us" player={player} />
                <Portrait champion={best.champion} attempt={attempt} />
                <span className="what">
                  <b>{best.champion.name}</b>{' '}
                  {contested && (
                    <Tip className="tag" text={t('advice.contested.meaning')}>
                      {t('advice.contested')}
                    </Tip>
                  )}
                  <When early={advice.early} role={role} locale={locale} />
                  <small>
                    {[about, noNumbers(row)].filter(Boolean).join(' · ')} <LaneOfPick state={lane} />
                  </small>
                  <Together row={row} lead={best} named own={ownLabels} locale={locale} />
                </span>
                <span className="value">{points(locale, best.ahead)}</span>
                <button type="button" aria-label={t('advice.why.label', { champion: best.champion.name })} aria-expanded={isOpen} aria-controls={isOpen ? `${id}-${role}` : undefined} onClick={() => setOpen(isOpen ? null : role)}>
                  {t('advice.why')}
                </button>
              </div>
              {isOpen && <Why id={`${id}-${role}`} role={role} option={best} options={row.options} player={player?.name ?? ''} advice={advice} locale={locale} />}
            </div>
          )
        })}
      </List>
    </>
  )
}

/** Whether a role of ours should pick early, can answer, or should wait. spec: DRAFT-018 */
function When({ early, role, locale }: { early: DraftAdvice['early']; role: Role; locale: string }) {
  const { t } = useTranslation()
  const found = early.find((each) => each.role === role)
  if (!found) return null
  const { when, chance } = found
  const champion = found.champion.name
  const meaning = t(chance === null ? 'advice.early.answer.meaning' : 'advice.early.meaning', { champion, share: chance === null ? '' : counteredShare(t, locale, chance) })
  return (
    <Tip className={`tag ${when}`} text={meaning}>
      {t(`advice.early.${when}`, { champion })}
    </Tip>
  )
}

/** Why a role has no advice. spec: DRAFT-013 */
function unclear(t: ReturnType<typeof useTranslation>['t'], { role, close, options, missing, noNumbers }: RoleAdvice, name: string, comparison: ComparisonPage): string {
  if (missing === 'player') return t('advice.missing.player')
  if (laneOf(comparison, role).us?.stage === 'mastery') return t('advice.missing.wait', { name })
  if (missing === 'games') return t('advice.missing.games', { name })
  // spec: DRAFT-022.S1
  if (missing === 'held') return t('advice.missing.held')
  const known = options.filter((option) => option.known && !option.held)
  if (known.length === 0) return t('advice.missing.known')
  if (known.length === 1) return t('advice.only', { champion: known[0]!.champion.name, name })
  const text = t(close.length === 1 ? 'advice.tooClose.one' : 'advice.tooClose', { names: close.slice(0, MOST.close).map(({ champion }) => champion.name).join(', ') })
  return noNumbers ? `${text}. ${t('advice.noNumbers.text')}` : text
}

interface WhyProps {
  id: string
  role: Role
  option: Option
  options: Option[]
  player: string
  advice: DraftAdvice
  locale: string
}

/** "Granitkopf (Top)" in a sentence, the name as a way to the player. The champion that is picked there opens with it. */
export function Placed({ place, side }: { place: { player: { id: string; name: string } | null; role: Role; champion?: Champion | null }; side: Side }) {
  const { t } = useTranslation()
  const { player, role, champion } = place
  if (!player) return who(t, place)
  return <Filled text={who(t, { player: { name: '{who}' }, role })} parts={{ who: <PlayerInText {...{ player, role, side, champion }} named={false} /> }} />
}

/** A sentence with `{name}` in the place of the player of a role. spec: SCOUT-047 */
function Mentioned({ text, place: { player, role }, side }: { text: string; place: { player: { id: string; name: string } | null; role: Role }; side: Side }) {
  return <Filled text={text} parts={{ name: player && <PlayerInText {...{ player, role, side }} /> }} />
}

/** A few sentences that can be read while the draft is running, and the numbers behind one more click. spec: DRAFT-012.S6 */
function Why(props: WhyProps) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const { id, role, option, player, advice, locale } = props
  const text = (reason: Reason): ReactNode => {
    if ('enemies' in reason) return t(`advice.reason.${reason.kind}`, { names: reason.enemies.map(({ champion, role }) => t('advice.reason.enemy', { champion: champion.name, role: t(`role.${role}`) })).join(t('advice.reason.and')) })
    const [us, them] = [placeOf(advice, 'us', role), placeOf(advice, 'them', role)]
    return (
      <Filled
        text={t(`advice.reason.${reason.kind}`, { name: us.player ? '{name}' : player, champion: option.champion.name, record: record(t, locale, option), foe: '{foe}' })}
        parts={{ name: us.player && <PlayerInText player={us.player} role={role} side="us" />, foe: <Placed place={them} side="them" /> }}
      />
    )
  }
  return (
    <div id={id} className="reasons">
      <ul aria-label={t('advice.why.label', { champion: option.champion.name })}>
        {reasonsOf(option, role).map((reason) => (
          <li key={reason.kind} className={CARE.includes(reason.kind) ? 'care' : undefined}>
            {text(reason)}
          </li>
        ))}
      </ul>
      <button type="button" className="quiet" aria-expanded={open} aria-controls={open ? `${id}-numbers` : undefined} onClick={() => setOpen(!open)}>
        {t('advice.why.numbers')}
      </button>
      {open && <Numbers {...props} id={`${id}-numbers`} />}
    </div>
  )
}

/** Every part of the number, so that they add up to it. spec: DRAFT-012.S5 */
function Numbers({ id, role, option, options, player, advice, locale }: WhyProps) {
  const { t } = useTranslation()
  const { champion, games, wins, plays, strong, against, value, ahead } = option
  const [together, lead] = [round(value), round(ahead)]
  const pairs = option.together
  const [playsShown, strongShown, ...shown] = addUp([plays, strong, ...against.map((enemy) => enemy.value), ...pairs.map((each) => each.value)], together)
  const [enemies, partners] = [shown.slice(0, against.length), shown.slice(against.length)]
  const foe = ({ role, picked, probably, expected }: Option['against'][number]) => {
    if (picked) return t('advice.why.against', { champion: picked.name, role: t(`role.${role}`) })
    const names = probably.slice(0, 2).map((each) => each.name)
    const name = '{who}'
    const text =
      names.length === 0
        ? t(expected ? 'advice.why.against.many' : 'advice.why.against.unknown', { name })
        : names.length === 1
          ? t('advice.why.against.one', { name, first: names[0] })
          : t('advice.why.against.two', { name, first: names[0], second: names[1] })
    return <Filled text={text} parts={{ who: <Placed place={placeOf(advice, 'them', role)} side="them" /> }} />
  }
  const mine = placeOf(advice, 'us', role)
  const ours = (key: string) => <Mentioned text={t(key, { name: mine.player ? '{name}' : player })} place={mine} side="us" />
  // Somebody with hardly another champion is compared with one that would be new (ADR-0009). What they do not want is no part of it (DRAFT-022.S1).
  const rest = options.reduce((sum, each) => (each.held ? sum : sum + each.games), 0) - games
  const others = rest === 0 ? 'advice.why.new' : rest < FEW ? 'advice.why.few' : 'advice.why.others'
  const part = (key: string, text: ReactNode, value: number | null | undefined, last = false) => (
    <li key={key} className={last ? 'sum' : undefined}>
      <span>{text}</span>
      {typeof value === 'number' ? <Points value={value} locale={locale} /> : <span className="dim">{t('advice.why.noNumber')}</span>}
    </li>
  )
  return (
    <ul id={id} className="why" aria-label={t('advice.why.numbers.label', { champion: champion.name })}>
      {/* spec: SCOUT-034.S1 */}
      {plays !== null && part(
        'plays',
        <>
          {ours('advice.why.plays')} <small>{[record(t, locale, { games, wins }), option.mastery > 0 && t('advice.why.mastery', { n: mastery(t, locale, option.mastery) })].filter(Boolean).join(', ')}</small>
        </>,
        playsShown,
      )}
      {part('strong', t('advice.why.strong'), strongShown)}
      {against.map((enemy, i) => part(enemy.role, foe(enemy), enemies[i]))}
      {pairs.map((each, i) => part(`pair-${each.role}`, t(each.byLabels ? 'advice.why.pair.byLabels' : 'advice.why.pair', { champion: each.champion.name }), partners[i]))}
      {part('together', t('advice.why.together', { champion: champion.name }), together)}
      {part('others', ours(others), round(together - lead))}
      {part('ahead', t('advice.why.ahead', { champion: champion.name }), lead, true)}
    </ul>
  )
}

/** We want it ourselves: a ban takes it from both teams. spec: DRAFT-014.S3 */
export const wantedByUs = ({ picks }: Pick<DraftAdvice, 'picks'>, id: number) =>
  picks.some(({ best, close }) => best?.champion.id === id || close.some(({ champion }) => champion.id === id))

export function WeWantIt() {
  const { t } = useTranslation()
  return (
    <Tip className="tag" text={t('advice.wanted.meaning')}>
      {t('advice.wanted')}
    </Tip>
  )
}

/** spec: DRAFT-014, DRAFT-019, DRAFT-021 — `number`: which of our five bans. */
function OurBan({ advice, comparison, number, chosen, older, attempt, locale }: PartProps & { number: number; chosen: Role | undefined; older: string | null }) {
  const { t } = useTranslation()
  const early = number <= 3
  const kinds = early ? EARLY_KINDS : LATE_KINDS
  const lane = early ? undefined : blindOfGame(advice.blind, chosen)
  /** The last two bans have a ban to name, so it would be wrong to say that none stands out. */
  const isNamed = !early && ((lane?.bans.length ?? 0) > 0 || advice.comp.length > 0)
  const list = advice.ban.slice(0, MOST.bans)
  const top = list[0] && round(list[0].value) >= WORTH_A_BAN ? list[0] : null
  // Also beside a large one, these are not worth a ban by themselves (A-105).
  const lists = [
    { title: t('advice.ban.more'), rows: list.slice(1).filter(({ value }) => round(value) >= WORTH_A_BAN) },
    { title: t('advice.ban.little'), rows: list.filter(({ value }) => round(value) < WORTH_A_BAN) },
  ].filter(({ rows }) => rows.length > 0)
  const chance = (ban: BanAdvice) => [ban.chance >= LIKELY && t('advice.ban.likely', { share: percent(t, locale, ban.chance) }), record(t, locale, ban)].filter(Boolean).join(' · ')
  const isKnown = comparison.lanes.some(({ them }) => them?.stage === 'games')
  return (
    <>
      {lane && <Protect lane={lane} attempt={attempt} locale={locale} />}
      {!early && <Comp advice={advice} attempt={attempt} locale={locale} />}
      {top ? (
        <Large
          side="them"
          champion={top.champion}
          value={points(locale, top.value)}
          about={
            <>
              <Filled text={t('advice.ban.against', { name: '{who}' })} parts={{ who: <Placed place={{ player: top.player, role: top.role }} side="them" /> }} /> <Kinds kinds={top.kinds} shown={kinds} role={top.role} /> {wantedByUs(advice, top.champion.id) && <WeWantIt />}
            </>
          }
          title={top.champion.name}
          attempt={attempt}
        >
          {chance(top)}
        </Large>
      ) : (
        !isNamed && (
          <Large side="them" champion={null} value={null} title={t(isKnown ? 'advice.ban.none' : 'advice.ban.unknown')} attempt={attempt}>
            {t(isKnown ? 'advice.ban.none.text' : 'advice.ban.unknown.text')}
          </Large>
        )
      )}
      {early && <Strong advice={advice} older={older} attempt={attempt} locale={locale} />}
      {lists.map(({ title, rows }) => (
        <List key={title} title={title} about={t('advice.ban.about')}>
          {rows.map((ban) => (
            <div key={ban.champion.id} className="line">
              <Whose role={ban.role} side="them" player={ban.player} />
              <Portrait champion={ban.champion} attempt={attempt} />
              <span className="what">
                <b>{ban.champion.name}</b>{' '}
                <Kinds kinds={ban.kinds} shown={kinds} role={ban.role} />
                {wantedByUs(advice, ban.champion.id) && <WeWantIt />}
                <small>{chance(ban)}</small>
              </span>
              <span className="value">{points(locale, ban.value)}</span>
            </div>
          ))}
        </List>
      ))}
    </>
  )
}

/** spec: DRAFT-015.S2 */
function TheirBan({ advice, comparison, attempt, locale }: PartProps) {
  const { t } = useTranslation()
  const isKnown = comparison.lanes.some(({ us }) => us?.stage === 'games')
  return (
    <List title={t('advice.risk')} about={t('advice.risk.about')}>
      {advice.risk.length === 0 && <div className="line quietLine only">{t(isKnown ? 'advice.risk.none' : 'advice.risk.unknown')}</div>}
      {advice.risk.slice(0, MOST.risks).map(({ champion, role, player, value, planB }) => (
        <div key={champion.id} className="line">
          <Whose role={role} side="us" player={player} />
          <Portrait champion={champion} attempt={attempt} />
          <span className="what">
            <b>{champion.name}</b>
            <small>{planB ? t('advice.planB', { champion: planB.name }) : t('advice.planB.none')}</small>
          </span>
          <span className="value">{points(locale, -value)}</span>
        </div>
      ))}
    </List>
  )
}

/** spec: DRAFT-015.S1 */
function TheirPick({ advice, comparison, attempt, locale }: PartProps) {
  const { t } = useTranslation()
  return (
    <List title={t('advice.guess')} about={t('advice.guess.about')}>
      {advice.places.them
        .filter(({ champion }) => !champion)
        .map(({ role, player, likely }) => {
          const { named, rest } = chances(t, locale, likely, MOST.likely)
          const { them, theirs } = laneOf(comparison, role)
          // Nearly as good a guess as the chances. spec: DRAFT-015.S4
          const most = theirs.filter(({ gone }) => !gone).toSorted((a, b) => b.games - a.games)[0]
          const listed = named.length > 0 ? [...named.map(({ champion }) => champion), ...(most && most.games > 0 && !named.some(({ champion }) => champion.id === most.champion.id) ? [most.champion] : [])] : likely.slice(0, MOST.played).map(({ champion }) => champion)
          const best = bestForThem(
            listed.map((champion) => ({ champion, fit: fitOf(likely, champion) })),
            advice.places.them.some(({ champion }) => champion !== null),
          )
          const fits = (champion: Champion) => <TheirFit fit={fitOf(likely, champion)} best={best === champion.id} locale={locale} />
          const games = ({ id }: Champion) => {
            const played = theirs.find(({ champion }) => champion.id === id)?.games
            const said = named.length > 0 && id === most?.champion.id ? 'advice.guess.mostPlayed' : 'advice.guess.games'
            return played ? <small>{t(said, count(locale, played))}</small> : null
          }
          return (
            <div key={role} className="line quietLine" data-role={role}>
              <Whose role={role} side="them" player={player} />
              {likely.length === 0 ? (
                <span>
                  <Mentioned text={t(!player ? 'advice.missing.player' : them?.stage === 'mastery' ? 'advice.missing.wait' : 'advice.missing.games', { name: player && '{name}' })} place={{ player, role }} side="them" />
                </span>
              ) : named.length === 0 ? (
                // Nothing stands out, so it says what they play instead of a guess. spec: DRAFT-015.S3
                <ul className="likely">
                  <li className="dim">{t('advice.guess.most')}</li>
                  {likely.slice(0, MOST.played).map(({ champion }) => (
                    <li key={champion.id}>
                      <Portrait champion={champion} attempt={attempt} /> {champion.name} {games(champion)}{fits(champion)}
                    </li>
                  ))}
                </ul>
              ) : (
                <ul className="likely">
                  {named.map(({ champion, share }) => (
                    <li key={champion.id}>
                      <Portrait champion={champion} attempt={attempt} /> {champion.name} {share} {games(champion)}{fits(champion)}
                    </li>
                  ))}
                  <li className="dim">{t('advice.guess.else', { share: rest })}</li>
                  {most && most.games > 0 && !named.some(({ champion }) => champion.id === most.champion.id) && (
                    <li>
                      <Portrait champion={most.champion} attempt={attempt} /> {most.champion.name} {games(most.champion)}{fits(most.champion)}
                    </li>
                  )}
                </ul>
              )}
            </div>
          )
        })}
    </List>
  )
}
