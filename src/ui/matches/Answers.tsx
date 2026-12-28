import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { firstPicks, helpAgainst, leftOf, PAIR_IDS, pairsOf, thinOf, type Left, type PairId, type Question } from '../../core/draft'
import type { Role } from '../../core/match'
import { TIE, type Champion } from '../../core/types'
import { Choice } from '../Choice'
import { Column, Named, Short } from '../comparison/Panel'
import { count, decimal, wholeNumber } from '../time'
import { Points } from '../values'
import { WeWantIt, wantedByUs } from './Advice'
import { countersOf, foeKey, hasFive, missingIn, missingPair, placeOf, type Foe, type Missing } from './asked'
import { Face } from './Face'
import type { Subject } from './short'
import { percent, who } from './words'

interface Props {
  ask: Question
  subject: Subject
  /** The champions of theirs one can ask about. */
  choice: Foe[]
  fearless: boolean
  onPair(pair: PairId): void
  onFoes(role: Role, champion: number): void
  /** `foe`: role and champion, as `foeKey` writes them. */
  onFoe(foe: string): void
  attempt: string
  locale: string
}

/** The full answer to one question. spec: DRAFT-001 */
export function Answer(props: Props) {
  switch (props.ask) {
    case 'ban':
      return <Bans {...props} />
    case 'pair':
      return <Pair {...props} />
    case 'counter':
      return <Counter {...props} />
    case 'first':
      return <First {...props} />
    case 'thin':
      return <Thin {...props} />
    case 'lose':
      return <Losses {...props} />
    case 'left':
      return <WhatIsLeft {...props} />
  }
}

/** Says why there is no answer. spec: DRAFT-001.S4 */
function Nothing({ reason }: { reason: Missing }) {
  const { t } = useTranslation()
  return <p>{t(`draft.missing.${reason}.text`)}</p>
}

/** A table of champions, each with its player. */
function Table({ head, columns, children }: { head: string; columns: { text: string; meaning?: string }[]; children: ReactNode }) {
  return (
    <table className="answers">
      <thead>
        <tr>
          <th scope="col">{head}</th>
          {columns.map(({ text, meaning }) =>
            meaning ? (
              <Column key={text} text={text} meaning={meaning} />
            ) : (
              <th key={text} scope="col">
                {text}
              </th>
            ),
          )}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  )
}

/** spec: DRAFT-014, SCOUT-015 */
function Bans({ subject: { page, advice }, attempt, locale }: Props) {
  const { t } = useTranslation()
  const isKnown = page.lanes.some(({ them }) => them?.stage === 'games')
  if (hasFive(advice, 'them')) return <p>{t('draft.thin.allPicked')}</p>
  if (advice.ban.length === 0) return isKnown ? <p>{t('advice.ban.none.text')}</p> : <Nothing reason={missingIn(page, ['them'])} />
  return (
    <>
      <Short
        list={advice.ban}
        locale={locale}
        table={(shown) => (
          <Table
            head={t('draft.ban.head')}
            columns={[
              { text: t('draft.chance'), meaning: t('draft.chance.them') },
              { text: t('draft.value'), meaning: t('draft.value.them') },
              { text: t('draft.planB') },
            ]}
          >
            {shown.map((ban) => (
              <tr key={ban.champion.id}>
                <th scope="row">
                  <Named champions={[ban.champion]} attempt={attempt}>
                    {who(t, ban)}
                  </Named>
                  {wantedByUs(advice, ban.champion.id) && <WeWantIt />}
                </th>
                <td>{percent(t, locale, ban.chance)}</td>
                <td>
                  <Points value={ban.value} locale={locale} />
                </td>
                <td className="text">{ban.planB?.name ?? t('draft.none')}</td>
              </tr>
            ))}
          </Table>
        )}
      />
      <p className="dim">{t('draft.ban.hint')}</p>
    </>
  )
}

/** spec: DRAFT-002 */
function Pair({ subject: { picked, pair, foes }, onPair, onFoes, attempt, locale }: Props) {
  const { t } = useTranslation()
  const { roles, against, rows } = pairsOf(picked, pair, foes)
  const one = (value: number) => decimal(locale, value, 1)
  return (
    <>
      <div className="asking">
        <span className="filter" role="group" aria-label={t('draft.pair.which')}>
          {PAIR_IDS.map((id) => (
            <button key={id} type="button" aria-pressed={id === pair} onClick={() => onPair(id)}>
              {t(`draft.pair.${id}`)}
            </button>
          ))}
        </span>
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
                  onChange={(id) => onFoes(role, Number(id))}
                />
              </span>
            )
          )
        })}
      </div>
      {rows.length === 0 ? (
        <Nothing reason={missingPair(picked, pair)} />
      ) : (
        <>
          <Short
            key={pair}
            list={rows}
            locale={locale}
            table={(shown) => (
              <Table head={t('draft.pair.ours')} columns={(['own', 'lane', 'together', 'total'] as const).map((column) => ({ text: t(`draft.pair.${column}`), meaning: t(`draft.pair.${column}.meaning`) }))}>
                {shown.map(({ champions, own, lane, known, total, tie, together }) => (
                  <tr key={champions.map(({ id }) => id).join()}>
                    <th scope="row">
                      <Named champions={champions} attempt={attempt} />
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
                ))}
              </Table>
            )}
          />
          <p className="dim">{t('draft.pair.hint', { n: TIE })}</p>
          {rows.some(({ known }) => !known) && <p className="dim">{t('draft.pair.unknown')}</p>}
        </>
      )}
    </>
  )
}

/** spec: SCOUT-016, DRAFT-003, DRAFT-001.S5 */
function Counter({ subject: { page, advice, foe }, choice, onFoe, attempt, locale }: Props) {
  const { t } = useTranslation()
  if (!foe) return <Nothing reason={missingIn(page, ['them'])} />
  const ours = placeOf(advice, 'us', foe.role)
  const counters = countersOf(page, advice, foe)
  const help = helpAgainst(page, foe.role, foe.champion.id)
  const option = (each: Foe) => {
    const name = `${each.champion.name}, ${who(t, placeOf(advice, 'them', each.role))}`
    return [foeKey(each), each.chance === null ? t('draft.counter.picked', { name }) : name] as const
  }
  return (
    <>
      <div className="asking">
        <label>
          {t('draft.counter.choose')} <Choice label={t('draft.counter.choose')} value={foeKey(foe)} options={choice.map(option)} onChange={onFoe} />
        </label>
      </div>
      {ours.champion ? (
        <p>{t('draft.counter.done', { name: who(t, ours), champion: ours.champion.name })}</p>
      ) : counters.length === 0 ? (
        <Nothing reason={missingIn(page, ['us'], [foe.role])} />
      ) : (
        <Short
          key={foeKey(foe)}
          list={counters}
          locale={locale}
          table={(shown) => (
            <Table head={t('draft.counter.head', { name: who(t, ours) })} columns={(['own', 'matchup', 'total'] as const).map((column) => ({ text: t(`draft.counter.${column}`), meaning: t(`draft.counter.${column}.meaning`) }))}>
              {shown.map(({ champion, games, own, matchup, total }) => (
                <tr key={champion.id}>
                  <th scope="row">
                    <Named champions={[champion]} attempt={attempt}>
                      {t('stat.games', count(locale, games))}
                    </Named>
                  </th>
                  <td>{decimal(locale, own, 1)}</td>
                  <td>
                    <Points value={matchup} locale={locale} />
                  </td>
                  <td>{decimal(locale, total, 1)}</td>
                </tr>
              ))}
            </Table>
          )}
        />
      )}
      <h3>{t('draft.help')}</h3>
      {help.length === 0 ? (
        <p className="dim">{t('draft.help.none')}</p>
      ) : (
        <>
          <ul className="help">
            {help.map(({ role, player, champion, games, wins }) => (
              <li key={`${role} ${champion.id}`}>
                <Named champions={[champion]} attempt={attempt}>
                  {who(t, { player, role })}
                </Named>
                <span>{t('draft.help.won', { won: wholeNumber(locale, wins), n: wholeNumber(locale, games) })}</span>
              </li>
            ))}
          </ul>
          <p className="dim">{t('draft.help.about')}</p>
        </>
      )}
    </>
  )
}

/** spec: DRAFT-004 */
function First({ subject: { page, open, advice }, attempt, locale }: Props) {
  const { t } = useTranslation()
  const rows = firstPicks(advice, page)
  if (hasFive(advice, 'us')) return <p>{t('draft.first.allPicked')}</p>
  if (rows.length === 0) return <Nothing reason={missingIn(open, ['us', 'them'])} />
  return (
    <>
      <Short
        list={rows}
        locale={locale}
        table={(shown) => (
          <Table
            head={t('draft.first.head')}
            columns={[
              { text: t('draft.first.own'), meaning: t('draft.first.own.meaning') },
              { text: t('draft.first.matchups'), meaning: t('draft.first.matchups.meaning') },
              { text: t('draft.first.ahead'), meaning: t('draft.first.ahead.meaning') },
              { text: t('draft.first.worst'), meaning: t('draft.first.worst.meaning') },
            ]}
          >
            {shown.map(({ role, player, champion, own, matchups, ahead, worst, hard, of }) => (
              <tr key={`${role} ${champion.id}`}>
                <th scope="row">
                  <Named champions={[champion]} attempt={attempt}>
                    {who(t, { player, role })}
                  </Named>
                </th>
                <td>
                  <Points value={own} locale={locale} />
                </td>
                <td>
                  <Points value={matchups} locale={locale} />
                </td>
                <td>
                  <Points value={ahead} locale={locale} />
                </td>
                <td>
                  {worst ? (
                    <>
                      <Points value={worst.matchup} locale={locale} />
                      <small>{worst.champion.name}</small>
                      <small>{t('draft.first.hard', { n: wholeNumber(locale, hard), m: wholeNumber(locale, of) })}</small>
                    </>
                  ) : (
                    <small>{t('draft.first.unknown')}</small>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        )}
      />
      <p className="dim">{t('draft.first.hint')}</p>
    </>
  )
}

/** spec: DRAFT-005 */
function Thin({ subject: { open, advice }, locale }: Props) {
  const { t } = useTranslation()
  const rows = thinOf(open)
  if (hasFive(advice, 'them')) return <p>{t('draft.thin.allPicked')}</p>
  if (rows.every(({ gamesInRole }) => gamesInRole === 0)) return <Nothing reason={missingIn(open, ['them'])} />
  return (
    <>
      <h3>{t('draft.thin.head')}</h3>
      <ul className="bars">
        {rows.map(({ role, player, top, gamesInRole, known, answered, few }) => {
          const share = top?.share ?? 0
          const more = few ? t('draft.thin.few') : answered !== null && t('draft.thin.answered', { share: percent(t, locale, answered) })
          return (
            <li key={role}>
              <span>{who(t, { player, role })}</span>
              <span className="mono">{top ? percent(t, locale, share) : t('source.none')}</span>
              <span className="length" aria-hidden="true">
                <i style={{ width: `${100 * share}%` }} />
              </span>
              <small>{top ? [t('draft.thin.row', { champion: top.champion.name, ...count(locale, known) }), more].filter(Boolean).join(' · ') : t(gamesInRole === 0 ? 'draft.thin.never' : 'draft.thin.nothing')}</small>
            </li>
          )
        })}
      </ul>
      <p className="dim">{t('draft.thin.hint')}</p>
    </>
  )
}

/** spec: DRAFT-006 */
function Losses({ subject: { page, advice }, attempt, locale }: Props) {
  const { t } = useTranslation()
  const isKnown = page.lanes.some(({ us }) => us?.stage === 'games')
  if (hasFive(advice, 'us')) return <p>{t('draft.first.allPicked')}</p>
  if (advice.risk.length === 0) return isKnown ? <p>{t('advice.risk.none')}</p> : <Nothing reason={missingIn(page, ['us'])} />
  return (
    <>
      <Short
        list={advice.risk}
        locale={locale}
        table={(shown) => (
          <Table
            head={t('draft.lose.head')}
            columns={[
              { text: t('draft.chance'), meaning: t('draft.chance.us') },
              { text: t('draft.value'), meaning: t('draft.value.us') },
              { text: t('draft.planB') },
            ]}
          >
            {shown.map((loss) => (
              <tr key={loss.champion.id}>
                <th scope="row">
                  <Named champions={[loss.champion]} attempt={attempt}>
                    {who(t, loss)}
                  </Named>
                </th>
                <td>{percent(t, locale, loss.chance)}</td>
                <td>
                  <Points value={-loss.value} locale={locale} />
                </td>
                <td className="text">{loss.planB?.name ?? t('draft.none')}</td>
              </tr>
            ))}
          </Table>
        )}
      />
      <p className="dim">{t('draft.lose.hint')}</p>
    </>
  )
}

/** spec: DRAFT-007 */
function WhatIsLeft({ subject: { page, next, gone, advice }, fearless, attempt }: Props) {
  const { t } = useTranslation()
  const names = new Map<number, Champion>()
  for (const { champion } of [...advice.places.us, ...advice.places.them]) if (champion) names.set(champion.id, champion)
  for (const champion of [...advice.gone, ...page.lanes.flatMap(({ ours, theirs }) => [...ours, ...theirs]).map((use) => use.champion)]) names.set(champion.id, champion)
  const isGone = gone.flatMap((id) => names.get(id)?.name ?? [])
  return (
    <>
      <p>{fearless ? (isGone.length > 0 ? t('draft.left.gone', { names: isGone.join(', ') }) : t('draft.left.nothing')) : t('draft.left.free')}</p>
      <table className="answers left">
        <thead>
          <tr>
            <th scope="col">{t('draft.left.role')}</th>
            <th scope="col">{t('draft.left.ours')}</th>
            <th scope="col">{t('draft.left.theirs')}</th>
          </tr>
        </thead>
        <tbody>
          {leftOf(next).map(({ role, us, them }) => (
            <tr key={role}>
              <th scope="row">{t(`role.${role}`)}</th>
              <Faces side={us} attempt={attempt} />
              <Faces side={them} attempt={attempt} />
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}

function Faces({ side, attempt }: { side: Left['us']; attempt: string }) {
  const { t } = useTranslation()
  if (!side || side.champions.length === 0) return <td className="text dim">{t(side ? 'draft.none' : 'draft.left.unknown')}</td>
  return (
    <td className="text">
      <span className="hits">
        {side.champions.map((champion) => (
          <Face key={champion.id} champion={champion} attempt={attempt} />
        ))}
      </span>
    </td>
  )
}
