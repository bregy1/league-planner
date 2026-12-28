import { useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { AHEAD, type BanAdvice, type DraftAdvice, type Option, type RoleAdvice, type Step } from '../../core/advice'
import { round } from '../../core/compare'
import type { DraftPage, Fixture } from '../../core/fixture'
import type { Role } from '../../core/match'
import { FEW } from '../../core/stats'
import type { ComparisonPage } from '../../core/team'
import type { Champion } from '../../core/types'
import { Artwork, Portrait } from '../Champion'
import type { TeamProps } from '../teams'
import { wholeNumber } from '../time'
import { Tip } from '../Tip'
import { points as mastery, Points } from '../values'
import { addUp } from './entry'
import { laneOf, placeOf } from './asked'
import { chances, percent, points, record, who } from './words'

interface Props extends Pick<TeamProps, 'onPage'> {
  advice: DraftAdvice
  page: DraftPage
  fixture: Fixture
  turn: Step
  attempt: string
  locale: string
}
interface PartProps extends Pick<Props, 'advice' | 'attempt' | 'locale'> {
  comparison: ComparisonPage
}

/** Bans that are shown below the large one. */
const MOST = { bans: 5, risks: 4, likely: 4, close: 3 }

/** What to do now, or what they do. spec: DRAFT-012 to DRAFT-015 */
export function Advice({ advice, page: { comparison, own }, fixture, turn, onPage, attempt, locale }: Props) {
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
  if (turn.kind === 'ban') return turn.side === 'us' ? <OurBan {...props} /> : <TheirBan {...props} />
  return (
    <>
      {turn.side === 'them' && <TheirPick {...props} />}
      {advice.picks.length > 0 && <OurPick {...props} />}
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

function List({ title, about, children }: { title: string; about: string; children: ReactNode }) {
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

function Whose({ role, player }: { role: Role; player: { name: string } | null | undefined }) {
  const { t } = useTranslation()
  return (
    <span className="whose">
      {t(`role.${role}`)}
      {player && <small>{player.name}</small>}
    </span>
  )
}

/** spec: DRAFT-012, DRAFT-013 */
function OurPick({ advice, comparison, attempt, locale }: PartProps) {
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
        <Large side="us" champion={top.best.champion} value={points(locale, top.best.ahead)} about={who(t, placeOf(advice, 'us', top.role))} title={top.best.champion.name} attempt={attempt}>
          {[asGood(top.row), top.best.goodInto > 0 && t('advice.goodInto.large', goodInto(top.best)), noNumbers(top.row), record(t, locale, top.best)].filter(Boolean).join(' · ')}
        </Large>
      ) : (
        <Large side="us" champion={null} value={null} title={t(isKnown ? 'advice.pick.none' : 'advice.pick.unknown')} attempt={attempt}>
          {isKnown ? t('advice.pick.none.text', { n: AHEAD }) : t('advice.pick.unknown.text')}
        </Large>
      )}
      <List title={t('advice.pick')} about={t('advice.pick.about')}>
        {advice.picks.map((row) => {
          const { role, best, contested } = row
          const { player } = placeOf(advice, 'us', role)
          if (!best) {
            return (
              <div key={role} className="line quietLine" data-role={role}>
                <Whose role={role} player={player} />
                <span>{unclear(t, row, player?.name ?? '', comparison)}</span>
              </div>
            )
          }
          const about = asGood(row) || (best.goodInto > 0 ? t('advice.goodInto', goodInto(best)) : t('advice.clear'))
          const isOpen = open === role
          return (
            <div key={role} data-role={role}>
              <div className="line">
                <Whose role={role} player={player} />
                <Portrait champion={best.champion} attempt={attempt} />
                <span className="what">
                  <b>{best.champion.name}</b>{' '}
                  {contested && (
                    <Tip className="tag" text={t('advice.contested.meaning')}>
                      {t('advice.contested')}
                    </Tip>
                  )}
                  <small>{[about, noNumbers(row)].filter(Boolean).join(' · ')}</small>
                </span>
                <span className="value">{points(locale, best.ahead)}</span>
                <button type="button" aria-label={t('advice.why.label', { champion: best.champion.name })} aria-expanded={isOpen} aria-controls={isOpen ? `${id}-${role}` : undefined} onClick={() => setOpen(isOpen ? null : role)}>
                  {t('advice.why')}
                </button>
              </div>
              {isOpen && <Why id={`${id}-${role}`} option={best} options={row.options} player={player?.name ?? ''} advice={advice} locale={locale} />}
            </div>
          )
        })}
      </List>
    </>
  )
}

/** Why a role has no advice. spec: DRAFT-013 */
function unclear(t: ReturnType<typeof useTranslation>['t'], { role, close, options, missing, noNumbers }: RoleAdvice, name: string, comparison: ComparisonPage): string {
  if (missing === 'player') return t('advice.missing.player')
  if (laneOf(comparison, role).us?.stage === 'mastery') return t('advice.missing.wait', { name })
  if (missing === 'games') return t('advice.missing.games', { name })
  const known = options.filter((option) => option.known)
  if (known.length === 0) return t('advice.missing.known')
  if (known.length === 1) return t('advice.only', { champion: known[0]!.champion.name, name })
  const text = t(close.length === 1 ? 'advice.tooClose.one' : 'advice.tooClose', { names: close.slice(0, MOST.close).map(({ champion }) => champion.name).join(', ') })
  return noNumbers ? `${text}. ${t('advice.noNumbers.text')}` : text
}

/** Every part of the number, so that they add up to it. spec: DRAFT-012.S5 */
function Why({ id, option, options, player, advice, locale }: { id: string; option: Option; options: Option[]; player: string; advice: DraftAdvice; locale: string }) {
  const { t } = useTranslation()
  const { champion, games, wins, plays, strong, against, value, ahead } = option
  const [together, lead] = [round(value), round(ahead)]
  const [playsShown, strongShown, ...enemies] = addUp([plays, strong, ...against.map((enemy) => enemy.value)], together)
  const foe = ({ role, picked, probably }: Option['against'][number]) => {
    if (picked) return t('advice.why.against', { champion: picked.name, role: t(`role.${role}`) })
    const name = who(t, placeOf(advice, 'them', role))
    const names = probably.slice(0, 2).map((each) => each.name)
    if (names.length === 0) return t('advice.why.against.unknown', { name })
    return names.length === 1 ? t('advice.why.against.one', { name, first: names[0] }) : t('advice.why.against.two', { name, first: names[0], second: names[1] })
  }
  // Somebody with hardly another champion is compared with one that would be new (ADR-0009).
  const rest = options.reduce((sum, each) => sum + each.games, 0) - games
  const others = rest === 0 ? 'advice.why.new' : rest < FEW ? 'advice.why.few' : 'advice.why.others'
  const part = (key: string, text: ReactNode, value: number | null | undefined, last = false) => (
    <li key={key} className={last ? 'sum' : undefined}>
      <span>{text}</span>
      {typeof value === 'number' ? <Points value={value} locale={locale} /> : <span className="dim">{t('advice.why.noNumber')}</span>}
    </li>
  )
  return (
    <ul id={id} className="why" aria-label={t('advice.why.label', { champion: champion.name })}>
      {part(
        'plays',
        <>
          {t('advice.why.plays', { name: player })} <small>{[record(t, locale, { games, wins }), option.mastery > 0 && t('advice.why.mastery', { n: mastery(t, locale, option.mastery) })].filter(Boolean).join(', ')}</small>
        </>,
        playsShown,
      )}
      {part('strong', t('advice.why.strong'), strongShown)}
      {against.map((enemy, i) => part(enemy.role, foe(enemy), enemies[i]))}
      {part('together', t('advice.why.together', { champion: champion.name }), together)}
      {part('others', t(others, { name: player }), round(together - lead))}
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

/** spec: DRAFT-014 */
function OurBan({ advice, comparison, attempt, locale }: PartProps) {
  const { t } = useTranslation()
  const list = advice.ban.slice(0, MOST.bans)
  const top = list[0] && round(list[0].value) >= AHEAD ? list[0] : null
  // Also beside a large one, these are not worth a ban by themselves (A-105).
  const lists = [
    { title: t('advice.ban.more'), rows: list.slice(1).filter(({ value }) => round(value) >= AHEAD) },
    { title: t('advice.ban.little'), rows: list.filter(({ value }) => round(value) < AHEAD) },
  ].filter(({ rows }) => rows.length > 0)
  const chance = (ban: BanAdvice) => `${t('advice.ban.likely', { share: percent(t, locale, ban.chance) })} · ${record(t, locale, ban)}`
  const isKnown = comparison.lanes.some(({ them }) => them?.stage === 'games')
  return (
    <>
      {top ? (
        <Large
          side="them"
          champion={top.champion}
          value={points(locale, top.value)}
          about={
            <>
              {t('advice.ban.against', { name: who(t, top) })} {wantedByUs(advice, top.champion.id) && <WeWantIt />}
            </>
          }
          title={top.champion.name}
          attempt={attempt}
        >
          {chance(top)}
        </Large>
      ) : (
        <Large side="them" champion={null} value={null} title={t(isKnown ? 'advice.ban.none' : 'advice.ban.unknown')} attempt={attempt}>
          {t(isKnown ? 'advice.ban.none.text' : 'advice.ban.unknown.text')}
        </Large>
      )}
      {lists.map(({ title, rows }) => (
        <List key={title} title={title} about={t('advice.ban.about')}>
          {rows.map((ban) => (
            <div key={ban.champion.id} className="line">
              <Whose role={ban.role} player={ban.player} />
              <Portrait champion={ban.champion} attempt={attempt} />
              <span className="what">
                <b>{ban.champion.name}</b>{' '}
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
          <Whose role={role} player={player} />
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
          const stage = laneOf(comparison, role).them?.stage
          return (
            <div key={role} className="line quietLine" data-role={role}>
              <Whose role={role} player={player} />
              {named.length === 0 ? (
                <span>{t(!player ? 'advice.missing.player' : stage === 'mastery' ? 'advice.missing.wait' : 'advice.missing.games', { name: player?.name })}</span>
              ) : (
                <ul className="likely">
                  {named.map(({ champion, share }) => (
                    <li key={champion.id}>
                      <Portrait champion={champion} attempt={attempt} /> {champion.name} {share}
                    </li>
                  ))}
                  <li className="dim">{t('advice.guess.else', { share: rest })}</li>
                </ul>
              )}
            </div>
          )
        })}
    </List>
  )
}
