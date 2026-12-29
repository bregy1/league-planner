import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { AnalysisPage } from '../../core/analysis'
import type { FoundPlan, Plan, PlanReason, Who } from '../../core/plan'
import type { Champion } from '../../core/types'
import { Artwork } from '../Champion'
import { percent, points } from '../matches/words'
import { wholeNumber } from '../time'
import { Filled, lookOf, Name, Names, useTeamWords, type Look, type OpenWho } from './words'

interface Props {
  page: AnalysisPage
  onOpen: OpenWho
  attempt: string
  locale: string
}

/** The plan of each team, or what one team is good at. spec: SCOUT-026 */
export function Plans(props: Props) {
  const { t } = useTranslation()
  const { page } = props
  const { teams, plans, alone, abilities } = page
  const words = useTeamWords(teams)
  if (alone) return <Alone {...props} alone={alone} />
  if (!plans) return null
  if (plans.kind === 'unknown') return <Unknown abilities={abilities} />
  if (plans.kind === 'few') {
    return (
      <section className="an-note">
        <h2>{t('plan.few')}</h2>
        <p>{t('plan.few.text', { names: plans.teams.map((i) => words[i]!.name).join(', ') })}</p>
      </section>
    )
  }
  const { first, second } = plans
  return (
    <>
      <div className="an-plans">
        <Found {...props} found={first} team={0} />
        {second.kind === 'plan' ? <Found {...props} found={second} team={1} /> : <OneChampion {...props} plan={second} />}
      </div>
      <p className="dim">{t('plan.note')}</p>
    </>
  )
}

/** spec: SCOUT-028.S4 */
function Unknown({ abilities }: Pick<AnalysisPage, 'abilities'>) {
  const { t } = useTranslation()
  return (
    <section className="an-note">
      <h2>{t('plan.unknown')}</h2>
      <p>{t(abilities === 'loading' ? 'plan.unknown.loading' : 'plan.unknown.missing')}</p>
    </section>
  )
}

interface CardProps {
  look: Look | 'plain'
  about: string
  title: ReactNode
  face: Champion | null
  attempt: string
  children: ReactNode
}
function Card({ look, about, title, face, attempt, children }: CardProps) {
  return (
    <section className={`an-plan ${look}`}>
      {face && <Artwork key={face.id} champion={face} attempt={attempt} />}
      <div>
        <small>{about}</small>
        <h2>{title}</h2>
        {children}
      </div>
    </section>
  )
}

/** The best known champion of whom the plan is about, or else of the first one. */
function faceOf({ teams }: AnalysisPage, team: 0 | 1, who: Who | undefined): Champion | null {
  const { pool } = teams[team]!
  const best = (role: string | undefined) => pool.find((each) => each.role === role)?.champions[0]?.champion
  return best(who?.role) ?? pool.flatMap(({ champions }) => champions[0]?.champion ?? [])[0] ?? null
}
const whoOf = ({ plan, reasons }: FoundPlan): Who | undefined => plan?.who ?? reasons.flatMap((reason) => (reason.kind === 'can' ? reason.who : 'who' in reason ? [reason.who] : []))[0]

function Found({ page, found, team, onOpen, attempt, locale }: Props & { found: FoundPlan; team: 0 | 1 }) {
  const { t } = useTranslation()
  const words = useTeamWords(page.teams)
  const { clear, plan, reasons, otherwise } = found
  const about = page.teams[team]!.own ? t('plan.ours') : t('plan.of', { name: words[team]!.name })
  const link = (at: string) => ({ team, at: `plan${team}-${at}`, onOpen })
  const sentence = (key: string, { who }: Plan, at: string) => <Filled text={t(key)} parts={{ who: who && <Name who={who} {...link(at)} /> }} />
  return (
    <Card
      look={lookOf(page.teams, team)}
      about={clear || !plan ? about : `${about}. ${t('plan.unclear')}`}
      title={plan ? sentence(`plan.${plan.kind}`, plan, 'title') : t('plan.none')}
      face={faceOf(page, team, whoOf(found))}
      attempt={attempt}
    >
      {!plan && <p>{t('plan.none.text')}</p>}
      <ul>
        {reasons.map((reason, i) => (
          <li key={i} className={reason.kind === 'care' ? 'care' : undefined}>
            <Reason {...{ reason, team, words, onOpen, locale }} at={`plan${team}-${i}`} />
          </li>
        ))}
      </ul>
      {/* What the first team does when it goes wrong, and what stops the second one. */}
      {team === 1 ? (
        plan && (
          <p className="else">
            <b>{t('plan.stop')}</b> {sentence(`plan.stop.${plan.kind}`, plan, 'stop')}
          </p>
        )
      ) : (
        clear && (
          <p className="else">
            <b>{t('plan.otherwise')}</b> {otherwise ? sentence(`plan.${otherwise.kind}`, otherwise, 'else') : t('plan.otherwise.none')}
          </p>
        )
      )}
    </Card>
  )
}

interface ReasonProps extends Pick<Props, 'onOpen' | 'locale'> {
  reason: PlanReason
  /** Whose plan it is. */
  team: 0 | 1
  words: ReturnType<typeof useTeamWords>
  at: string
}
function Reason({ reason, team, words, at, onOpen, locale }: ReasonProps) {
  const { t } = useTranslation()
  const foe = team === 0 ? 1 : 0
  const [mine, other] = [words[team]!, words[foe]!]
  const link = { at, onOpen }
  switch (reason.kind) {
    case 'fights':
      return t(reason.theirs === 0 ? 'plan.reason.fights.none' : 'plan.reason.fights', {
        ...{ mine: wholeNumber(locale, reason.mine), theirs: wholeNumber(locale, reason.theirs), team: mine.object, other: other.object },
      })
    case 'can':
      return <Filled text={t(`plan.reason.can.${reason.trait}`, { count: reason.who.length })} parts={{ who: <Names who={reason.who} team={team} {...link} /> }} />
    case 'nobody':
      return t(`plan.reason.nobody.${reason.trait}`, { Other: other.start })
    case 'only':
      return <Filled text={t('plan.reason.only', { other: other.object })} parts={{ who: <Name who={reason.who} team={foe} {...link} /> }} />
    case 'ahead':
    case 'split':
      return (
        <Filled
          text={t(`plan.reason.${reason.kind}`, { points: points(locale, reason.points), champion: reason.champion.name })}
          parts={{ who: <Name who={reason.who} team={team} {...link} /> }}
        />
      )
    case 'care':
      return t(`plan.reason.care.${reason.trait}`, { other: other.object })
  }
}

/** spec: SCOUT-026.S6 */
function OneChampion({ page, plan, onOpen, attempt, locale }: Props & { plan: Extract<NonNullable<Extract<AnalysisPage['plans'], { kind: 'plans' }>>['second'], { kind: 'champion' }> }) {
  const { t } = useTranslation()
  const words = useTeamWords(page.teams)
  const { who, champion, share, games, wins, next } = plan
  const won = (of: { games: number; wins: number }) => percent(t, locale, of.wins / of.games)
  return (
    <Card
      look={lookOf(page.teams, 1)}
      about={t('plan.of', { name: words[1]!.name })}
      title={<Filled text={t('plan.champion', { champion: champion.name })} parts={{ who: <Name who={who} team={1} at="plan1-title" onOpen={onOpen} /> }} />}
      face={champion}
      attempt={attempt}
    >
      <ul>
        <li>{t('plan.reason.champion', { n: wholeNumber(locale, games), share: percent(t, locale, share), won: won({ games, wins }) })}</li>
      </ul>
      <p className="else">
        <b>{t('plan.stop')}</b>{' '}
        {next
          ? t('plan.stop.champion', { champion: champion.name, next: next.champion.name, share: won(next), n: wholeNumber(locale, next.games) })
          : t('plan.stop.champion.only', { champion: champion.name })}
      </p>
    </Card>
  )
}

/** One team without another one beside it. spec: SCOUT-026.S7 */
function Alone({ page, alone, onOpen, attempt, locale }: Props & { alone: NonNullable<AnalysisPage['alone']> }) {
  const { t } = useTranslation()
  const [words] = useTeamWords(page.teams)
  const { most, nobody, thin } = alone
  const [team] = page.teams
  const [best, ...others] = most ?? []
  const [gap, ...gaps] = nobody ?? []
  const missing = gap ? t(`alone.nobody.${gap}`) : thin.length > 0 ? t('alone.thin.title', { count: thin.length, n: wholeNumber(locale, thin.length) }) : nobody && t('alone.nobody.none')
  return (
    <div className="an-plans">
      {page.brings === null ? (
        <Unknown abilities={page.abilities} />
      ) : most === null ? (
        <section className="an-note">
          <h2>{t('alone.few')}</h2>
          <p>{t('alone.few.text')}</p>
        </section>
      ) : (
        <Card
          look={lookOf(page.teams, 0)}
          about={team!.own ? t('alone.most.own') : t('alone.most', { name: words!.name })}
          title={t(best ? `alone.most.${best.trait}` : 'alone.most.none')}
          face={faceOf(page, 0, best?.who[0])}
          attempt={attempt}
        >
          {!best && <p>{t('alone.most.none.text')}</p>}
          <ul>
            {[best, ...others].flatMap((row) =>
              row ? (
                <li key={row.trait}>
                  <Filled text={t(`plan.reason.can.${row.trait}`, { count: row.who.length })} parts={{ who: <Names who={row.who} team={0} at={`most-${row.trait}`} onOpen={onOpen} /> }} />
                </li>
              ) : (
                []
              ),
            )}
          </ul>
        </Card>
      )}
      {missing && (
      <Card look="plain" about={t('alone.missing')} title={missing} face={null} attempt={attempt}>
        <ul>
          {gaps.map((trait) => (
            <li key={trait} className="care">
              {t(`alone.nobody.${trait}`)}
            </li>
          ))}
          {thin.map(({ who, known }) => (
            <li key={who.id} className="care">
              <Filled text={t('alone.thin', { count: known, n: wholeNumber(locale, known) })} parts={{ who: <Name who={who} team={0} at="thin" onOpen={onOpen} /> }} />
            </li>
          ))}
        </ul>
      </Card>
      )}
    </div>
  )
}
