import type { Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { fewestLeft, firstPicks, leftOf, lossesOf, PAIR_IDS, pairsOf, thinOf, type Left, type PairId } from '../../core/draft'
import type { Role } from '../../core/match'
import type { ComparisonPage } from '../../core/team'
import { TIE, type Champion } from '../../core/types'
import { Portrait } from '../Champion'
import { Choice } from '../Choice'
import { count, decimal, wholeNumber } from '../time'
import { Tip } from '../Tip'
import { Difference, Points, show } from '../values'
import { missing, missingPair } from './short'
import { idOf, laneOf, whole, type Chosen, type Side } from './chosen'
import { Big, Column, Named, Panel, Short } from './Panel'

export interface AnswerProps {
  page: ComparisonPage
  /** The question in words. */
  title: string
  label: string
  box: Ref<HTMLElement>
  onChoose(chosen: Chosen): void
  /** The champions of the fact that led here. Their row is always in sight. spec: DRAFT-008.S3 */
  fact: number[] | null
  /** The names of the champions that are gone. */
  gone: string[]
  attempt: string
  locale: string
}

/** The first row stands out as the best one, and then the one that was asked for. */
const rowClass = (index: number, asked: boolean) => (index === 0 ? 'best' : asked ? 'asked' : undefined)

/** There is no champion of theirs to counter. */
export const NoAnswer = (props: AnswerProps) => <Nothing {...props} sides={['them']} />

/** Says why there is no answer. spec: DRAFT-001.S4 */
function Nothing({ page, title, label, box, attempt, sides }: AnswerProps & { sides: Side[] }) {
  const { t } = useTranslation()
  return (
    <Panel {...{ label, box, title, attempt }} face={null} about={null} large={<p>{t(`draft.missing.${missing(page, sides)}.text`)}</p>}>
      {null}
    </Panel>
  )
}

interface PairProps extends AnswerProps {
  pair: PairId
  foes: Partial<Record<Role, number>>
  onPair(pair: PairId): void
  onFoe(role: Role, champion: number): void
}

/** spec: DRAFT-002 */
export function Pair({ page, label, box, pair, foes, onPair, onFoe, fact, attempt, locale }: PairProps) {
  const { t } = useTranslation()
  const { roles, against, rows } = pairsOf(page, pair, foes)
  const [best] = rows
  const one = (value: number) => decimal(locale, value, 1)
  const names = roles.map((role) => laneOf(page, role).us?.name ?? t('source.none'))
  const [first, second] = against.map(({ foe }) => foe?.name)
  const isAsked = ({ champions }: (typeof rows)[number]) => fact !== null && champions.every(({ id }, i) => id === fact[i])
  return (
    <Panel
      {...{ label, box, attempt }}
      face={best?.champions[0] ?? null}
      about={t('draft.pair.who', { pair: t(`draft.pair.${pair}`), first: names[0], second: names[1] })}
      title={best ? best.champions.map(({ name }) => name).join(' + ') : t(`draft.ask.pair.${pair}`)}
      large={
        best && (
          <Big value={one(best.total)}>
            <b>{t('draft.pair.best', count(locale, rows.length))}</b>
            {first && second && t('draft.pair.versus', { first, second })}
          </Big>
        )
      }
    >
      <section className="part">
        <div className="pick" role="group" aria-label={t('draft.pair.which')}>
          {PAIR_IDS.map((id) => (
            <button key={id} type="button" aria-pressed={id === pair} onClick={() => onPair(id)}>
              {t(`draft.pair.${id}`)}
            </button>
          ))}
        </div>
        <div className="pick">
          {against.map(({ choice, foe }, i) => {
            const role = roles[i]!
            return (
              foe && (
                <span key={role}>
                  {t(i === 0 || !against[0]!.foe ? 'draft.pair.against' : 'draft.pair.and')}{' '}
                  <Choice
                    label={t('draft.pair.foe', { role: t(`role.${role}`) })}
                    value={`${foe.id}`}
                    options={choice.map(({ id, name }) => [`${id}`, name] as const)}
                    onChange={(id) => onFoe(role, Number(id))}
                  />
                </span>
              )
            )
          })}
        </div>
        {best ? (
          <>
            <Short
              key={pair}
              list={rows}
              isAsked={isAsked}
              locale={locale}
              table={(shown) => (
                <table className="answers">
                  <thead>
                    <tr>
                      <th scope="col">{t('draft.pair.ours')}</th>
                      {(['own', 'lane', 'together', 'total'] as const).map((column) => (
                        <Column key={column} text={t(`draft.pair.${column}`)} meaning={t(`draft.pair.${column}.meaning`)} />
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((row, i) => {
                      const { champions, own, lane, known, total, tie, together } = row
                      return (
                        <tr key={champions.map(({ id }) => id).join()} className={rowClass(i, isAsked(row))}>
                          <th scope="row">
                            <Two champions={champions} attempt={attempt} />
                          </th>
                          <td>{one(own)}</td>
                          <td>
                            {!known && '~ '}
                            <Points value={lane} locale={locale} />
                          </td>
                          <td>{together ? t('draft.pair.record', { won: wholeNumber(locale, together.wins), n: wholeNumber(locale, together.games) }) : t('draft.pair.new')}</td>
                          <td>
                            {one(total)}
                            {tie && <small>{t('draft.pair.tie')}</small>}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              )}
            />
            <p className="dim">{t('draft.pair.hint', { n: TIE })}</p>
            {rows.some(({ known }) => !known) && <p className="dim">{t('draft.pair.unknown')}</p>}
          </>
        ) : (
          <p>{t(`draft.missing.${missingPair(page, pair)}.text`)}</p>
        )}
      </section>
    </Panel>
  )
}

/** Both names of a pair, one below the other. */
function Two({ champions, attempt }: { champions: Champion[]; attempt: string }) {
  return (
    <span className="two">
      {champions.map((champion) => (
        <span key={champion.id}>
          <Portrait champion={champion} attempt={attempt} /> {champion.name}
        </span>
      ))}
    </span>
  )
}

/** spec: DRAFT-004 */
export function First(props: AnswerProps) {
  const { t } = useTranslation()
  const { page, title, label, box, fact, attempt, locale } = props
  const rows = firstPicks(page)
  const [best] = rows
  if (!best) return <Nothing {...props} sides={['us', 'them']} />
  const who = (name: string, role: Role) => t('draft.help.who', { name, role: t(`role.${role}`) })
  const isAsked = ({ champion }: (typeof rows)[number]) => fact?.[0] === champion.id
  const them = laneOf(page, best.role).them!.name
  return (
    <Panel
      {...{ label, box, attempt }}
      face={best.champion}
      about={title}
      title={t('draft.short.of', { champion: best.champion.name, name: best.player })}
      large={
        <Big value={<Difference value={best.total} digits={1} locale={locale} />}>
          <b>{t('draft.first.safest')}</b>
          {best.of > 0 ? t('draft.first.hard', { n: wholeNumber(locale, best.hard), m: wholeNumber(locale, best.of), count: best.of, name: them }) : t('draft.first.unknown', { name: them })}
        </Big>
      }
    >
      <section className="part">
        <Short
          list={rows}
          isAsked={isAsked}
          locale={locale}
          table={(shown) => (
            <table className="answers">
              <thead>
                <tr>
                  <th scope="col">{t('draft.first.head')}</th>
                  <Column text={t('draft.first.own')} meaning={t('draft.first.own.meaning')} />
                  <Column text={t('draft.first.lane')} meaning={t('draft.first.lane.meaning')} />
                  <th scope="col">{t('draft.first.worst')}</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((row, i) => {
                  const { role, player, champion, own, against, known, worst } = row
                  return (
                    <tr key={`${role} ${champion.id}`} className={rowClass(i, isAsked(row))}>
                      <th scope="row">
                        <Named champions={[champion]} attempt={attempt}>
                          {who(player, role)}
                        </Named>
                      </th>
                      <td>
                        <Points value={own} locale={locale} />
                      </td>
                      <td>
                        {!known && '~ '}
                        <Points value={against} locale={locale} />
                      </td>
                      <td>
                        <Points value={worst && worst.matchup} locale={locale} />
                        {worst && <small>{worst.champion.name}</small>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        />
        <p className="dim">{t('draft.first.hint')}</p>
        {rows.some(({ known }) => !known) && <p className="dim">{t('draft.pair.unknown')}</p>}
      </section>
    </Panel>
  )
}

/** spec: DRAFT-005 */
export function ThinRoles(props: AnswerProps) {
  const { t } = useTranslation()
  const { page, title, label, box, onChoose, attempt, locale } = props
  const rows = thinOf(page)
  const [first] = rows
  if (!first || rows.every(({ gamesInRole }) => gamesInRole === 0)) return <Nothing {...props} sides={['them']} />
  const percent = (share: number) => show(t, locale, 'winRate', 100 * share, 0)
  return (
    <Panel
      {...{ label, box, attempt }}
      face={first.top?.champion ?? null}
      about={title}
      title={t('draft.help.who', { name: first.player, role: t(`role.${first.role}`) })}
      large={
        <Big value={wholeNumber(locale, first.known)}>
          <b>{t('draft.thin.big', { count: first.known })}</b>
          {[first.top && t('draft.thin.share', { share: percent(first.top.share), champion: first.top.champion.name }), first.few && t('draft.thin.few')].filter(Boolean).join(' · ')}
        </Big>
      }
    >
      <section className="part">
        <h3>{t('draft.thin.head')}</h3>
        <ul className="bars">
          {rows.map(({ role, player, top, gamesInRole, known, answered, few }) => {
            const place: Chosen | null = top && { side: 'them', role, champion: top.champion.id }
            const more = few ? t('draft.thin.few') : answered !== null && t('draft.thin.answered', { share: percent(answered) })
            const share = top?.share ?? 0
            return (
              <li key={role}>
                <span>{t('draft.help.who', { name: player, role: t(`role.${role}`) })}</span>
                <span className="mono">{top ? percent(share) : t('source.none')}</span>
                <span className="length">
                  <i style={{ width: `${100 * share}%` }} />
                </span>
                <small>
                  {top && place ? (
                    <>
                      <button type="button" className="link" data-champion={top.champion.id} data-place={idOf(place)} onClick={() => onChoose(place)}>
                        {top.champion.name}
                      </button>
                      {[t('draft.thin.row', { n: wholeNumber(locale, known) }), more].filter(Boolean).join(' · ')}
                    </>
                  ) : (
                    t(gamesInRole === 0 ? 'draft.thin.never' : 'draft.thin.nothing')
                  )}
                </small>
              </li>
            )
          })}
        </ul>
        <p className="dim">{t('draft.thin.hint')}</p>
      </section>
    </Panel>
  )
}

/** spec: DRAFT-006 */
export function Losses(props: AnswerProps) {
  const { t } = useTranslation()
  const { page, title, label, box, attempt, locale } = props
  const rows = lossesOf(page)
  const [most] = rows
  if (!most) return <Nothing {...props} sides={['us']} />
  const percent = (share: number) => show(t, locale, 'winRate', 100 * share, 0)
  return (
    <Panel
      {...{ label, box, attempt }}
      face={most.champion}
      about={title}
      title={t('draft.short.of', { champion: most.champion.name, name: most.player })}
      large={
        <Big value={percent(most.share)}>
          <b>{t('draft.lose.of', { name: most.player })}</b>
          {most.planB ? t('draft.lose.without', { champion: most.planB.name }) : t('draft.lose.noPlan')}
        </Big>
      }
    >
      <section className="part">
        <Short
          list={rows}
          locale={locale}
          table={(shown) => (
            <table className="answers">
              <thead>
                <tr>
                  <th scope="col">{t('draft.lose.head')}</th>
                  <Column text={t('draft.lose.share')} meaning={t('draft.lose.share.meaning')} />
                  <Column text={t('draft.lose.value')} meaning={t('draft.lose.value.meaning')} />
                  <th scope="col">{t('draft.lose.planB')}</th>
                </tr>
              </thead>
              <tbody>
                {shown.map(({ role, player, champion, share, value, planB }, i) => (
                  <tr key={`${role} ${champion.id}`} className={i === 0 ? 'best' : undefined}>
                    <th scope="row">
                      <Named champions={[champion]} attempt={attempt}>
                        {t('draft.help.who', { name: player, role: t(`role.${role}`) })}
                      </Named>
                    </th>
                    <td>{percent(share)}</td>
                    <td>{decimal(locale, whole(value), 0)}</td>
                    <td className="planB">{planB ? <Two champions={[planB]} attempt={attempt} /> : t('draft.lose.none')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        />
        <p className="dim">{t('draft.lose.hint')}</p>
      </section>
    </Panel>
  )
}

/** spec: DRAFT-007 */
export function WhatIsLeft(props: AnswerProps) {
  const { t } = useTranslation()
  const { page, title, label, box, gone, attempt, locale } = props
  const rows = leftOf(page)
  const ours = fewestLeft(rows)
  const few = ours ?? rows.find(({ them }) => them)?.them
  if (!few) return <Nothing {...props} sides={['them']} />
  return (
    <Panel
      {...{ label, box, title, attempt }}
      face={few.champions[0] ?? null}
      about={gone.length > 0 ? t('draft.left.gone', { names: gone.join(', ') }) : t('draft.left.nothing')}
      large={<Big value={wholeNumber(locale, few.champions.length)}>{t(ours ? 'draft.left.big' : 'draft.left.big.them', { name: few.player })}</Big>}
    >
      <section className="part">
        <table className="answers rest">
          <thead>
            <tr>
              <th scope="col">{t('draft.left.role')}</th>
              {page.own && <th scope="col">{t('draft.left.ours')}</th>}
              <th scope="col">{t('draft.left.theirs')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ role, us, them }) => (
              <tr key={role}>
                <th scope="row">{t(`role.${role}`)}</th>
                {page.own && <Faces side={us} attempt={attempt} />}
                <Faces side={them} attempt={attempt} />
              </tr>
            ))}
          </tbody>
        </table>
        {page.team.league === 'alpine' && <p className="dim">{t('draft.left.hint')}</p>}
      </section>
    </Panel>
  )
}

function Faces({ side, attempt }: { side: Left['us']; attempt: string }) {
  const { t } = useTranslation()
  if (!side || side.champions.length === 0) return <td className="dim">{t(side ? 'draft.left.none' : 'draft.left.unknown')}</td>
  return (
    <td>
      <span className="faces">
        {side.champions.map((champion) => (
          <span key={champion.id} title={champion.name}>
            <Portrait champion={champion} attempt={attempt} />
            <span className="said">{champion.name}</span>
          </span>
        ))}
      </span>
    </td>
  )
}
