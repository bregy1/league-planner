import { useTranslation } from 'react-i18next'
import { firstPicks, helpAgainst, leftOf, PAIR_IDS, pairsOf, thinOf, type Left, type PairId, type Question } from '../../core/draft'
import { ROLES, type Role } from '../../core/match'
import { heldLast } from '../../core/pool'
import { HELD, TIE, type Champion } from '../../core/types'
import { Choice } from '../Choice'
import { HelpTable } from '../comparison/Details'
import { Named, Short } from '../comparison/Panel'
import { HeldMark } from '../HeldMark'
import { SortHeading, useSorting } from '../SortHeading'
import { count, decimal, wholeNumber } from '../time'
import { Points } from '../values'
import { WeWantIt, wantedByUs } from './Advice'
import { countersOf, foeKey, missingIn, missingPair, placeOf, type Foe, type Missing } from './asked'
import { Face } from './Face'
import type { Subject } from './short'
import { percent, who } from './words'

interface Props {
  ask: Question
  subject: Subject
  /** The champions of theirs one can ask about. */
  choice: Foe[]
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

/** spec: DRAFT-014, SCOUT-015 */
function Bans({ subject: { page, advice }, attempt, locale }: Props) {
  const { t } = useTranslation()
  const isKnown = page.lanes.some(({ them }) => them?.stage === 'games')
  if (advice.ban.length === 0) return isKnown ? <p>{t('advice.ban.none.text')}</p> : <Nothing reason={missingIn(page, ['them'])} />
  return (
    <>
      <Short
        list={advice.ban}
        label={t('draft.ban.head')}
        head={t('draft.ban.head')}
        name={({ champion }) => champion.name}
        columns={[
          { text: t('draft.chance'), meaning: t('draft.chance.them'), value: ({ chance }) => chance },
          { text: t('draft.value'), meaning: t('draft.value.them'), value: ({ value }) => value },
          { text: t('draft.planB'), value: ({ planB }) => planB && planB.name, rising: true },
        ]}
        row={(ban) => (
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
        )}
        locale={locale}
      />
      <p className="dim">{t('draft.ban.hint')}</p>
    </>
  )
}

/** spec: DRAFT-002 */
function Pair({ subject: { page, pair, foes }, onPair, onFoes, attempt, locale }: Props) {
  const { t } = useTranslation()
  const { roles, against, rows } = pairsOf(page, pair, foes)
  const one = (value: number) => decimal(locale, value, 1)
  const column = (name: 'own' | 'lane' | 'together' | 'total') => ({ text: t(`draft.pair.${name}`), meaning: t(`draft.pair.${name}.meaning`) })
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
        <Nothing reason={missingPair(page, pair)} />
      ) : (
        <>
          <Short
            key={pair}
            list={rows}
            label={t('draft.pair.ours')}
            head={t('draft.pair.ours')}
            name={({ champions }) => champions.map(({ name }) => name).join()}
            columns={[
              { ...column('own'), value: ({ own }) => own },
              { ...column('lane'), value: ({ lane }) => lane },
              { ...column('together'), value: ({ together }) => together && together.games },
              { ...column('total'), value: ({ total }) => total },
            ]}
            order={heldLast}
            row={({ champions, own, lane, known, total, tie, together, held }) => (
              <tr key={champions.map(({ id }) => id).join()}>
                <th scope="row">
                  <Named champions={champions} attempt={attempt} />
                  <HeldMark held={held} />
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
            )}
            locale={locale}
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
  const column = (name: 'own' | 'matchup' | 'total') => ({ text: t(`draft.counter.${name}`), meaning: t(`draft.counter.${name}.meaning`) })
  const option = (each: Foe) => [foeKey(each), `${each.champion.name}, ${who(t, placeOf(advice, 'them', each.role))}`] as const
  return (
    <>
      <div className="asking">
        <label>
          {t('draft.counter.choose')} <Choice label={t('draft.counter.choose')} value={foeKey(foe)} options={choice.map(option)} onChange={onFoe} />
        </label>
      </div>
      {counters.length === 0 ? (
        <Nothing reason={missingIn(page, ['us'], [foe.role])} />
      ) : (
        <Short
          key={foeKey(foe)}
          list={counters}
          label={t('draft.counter.head', { name: who(t, ours) })}
          head={t('draft.counter.head', { name: who(t, ours) })}
          name={({ champion }) => champion.name}
          columns={[
            { ...column('own'), value: ({ own }) => own },
            { ...column('matchup'), value: ({ matchup }) => matchup },
            { ...column('total'), value: ({ total }) => total },
          ]}
          order={heldLast}
          row={({ champion, games, own, matchup, total, held }) => (
            <tr key={champion.id}>
              <th scope="row">
                <Named champions={[champion]} attempt={attempt}>
                  {t('stat.games', count(locale, games))}
                </Named>
                <HeldMark held={held} />
              </th>
              <td>{decimal(locale, own, 1)}</td>
              <td>
                <Points value={matchup} locale={locale} />
              </td>
              <td>{decimal(locale, total, 1)}</td>
            </tr>
          )}
          locale={locale}
        />
      )}
      <h3>{t('draft.help')}</h3>
      {help.length === 0 ? (
        <p className="dim">{t('draft.help.none')}</p>
      ) : (
        <>
          <HelpTable key={foeKey(foe)} rows={help} who={(row) => who(t, row)} {...{ attempt, locale }} />
          <p className="dim">{t('draft.help.about')}</p>
        </>
      )}
    </>
  )
}

/** spec: DRAFT-004 */
function First({ subject: { page, advice }, attempt, locale }: Props) {
  const { t } = useTranslation()
  const rows = firstPicks(advice, page)
  const column = (name: 'own' | 'matchups' | 'ahead' | 'worst') => ({ text: t(`draft.first.${name}`), meaning: t(`draft.first.${name}.meaning`) })
  if (rows.length === 0) return <Nothing reason={missingIn(page, ['us', 'them'])} />
  return (
    <>
      <Short
        list={rows}
        label={t('draft.first.head')}
        head={t('draft.first.head')}
        name={({ champion }) => champion.name}
        columns={[
          { ...column('own'), value: ({ own }) => own },
          { ...column('matchups'), value: ({ matchups }) => matchups },
          { ...column('ahead'), value: ({ ahead }) => ahead },
          { ...column('worst'), value: ({ worst }) => worst && worst.matchup },
        ]}
        order={heldLast}
        row={({ role, player, champion, own, matchups, ahead, worst, hard, of, held }) => (
          <tr key={`${role} ${champion.id}`}>
            <th scope="row">
              <Named champions={[champion]} attempt={attempt}>
                {who(t, { player, role })}
              </Named>
              <HeldMark held={held} />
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
        )}
        locale={locale}
      />
      <p className="dim">{t('draft.first.hint')}</p>
    </>
  )
}

/** spec: DRAFT-005 */
function Thin({ subject: { page }, locale }: Props) {
  const { t } = useTranslation()
  const rows = thinOf(page)
  if (rows.every(({ gamesInRole }) => gamesInRole === 0)) return <Nothing reason={missingIn(page, ['them'])} />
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
  if (advice.risk.length === 0) return isKnown ? <p>{t('advice.risk.none')}</p> : <Nothing reason={missingIn(page, ['us'])} />
  return (
    <>
      <Short
        list={advice.risk}
        label={t('draft.lose.head')}
        head={t('draft.lose.head')}
        name={({ champion }) => champion.name}
        columns={[
          { text: t('draft.chance'), meaning: t('draft.chance.us'), value: ({ chance }) => chance },
          // It is shown as a loss.
          { text: t('draft.value'), meaning: t('draft.value.us'), value: ({ value }) => -value },
          { text: t('draft.planB'), value: ({ planB }) => planB && planB.name, rising: true },
        ]}
        row={(loss) => (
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
        )}
        locale={locale}
      />
      <p className="dim">{t('draft.lose.hint')}</p>
    </>
  )
}

/** spec: DRAFT-007 */
function WhatIsLeft({ subject: { page, advice }, attempt }: Props) {
  const { t } = useTranslation()
  const { sorted, by } = useSorting({
    role: ({ role }: Left) => ROLES.indexOf(role),
    ours: ({ us }) => us && us.champions.length,
    theirs: ({ them }) => them && them.champions.length,
  })
  const isGone = advice.gone.map(({ name }) => name)
  return (
    <>
      <p>{isGone.length > 0 ? t('draft.left.gone', { names: isGone.join(', ') }) : t('draft.left.nothing')}</p>
      <table className="answers left">
        <thead>
          <tr>
            <SortHeading {...by} column="role" text={t('draft.left.role')} rising />
            <SortHeading {...by} column="ours" text={t('draft.left.ours')} />
            <SortHeading {...by} column="theirs" text={t('draft.left.theirs')} />
          </tr>
        </thead>
        <tbody>
          {sorted(leftOf(page)).map(({ role, us, them }) => (
            <tr key={role}>
              <th scope="row">{t(`role.${role}`)}</th>
              <Faces side={us} held={us?.held} attempt={attempt} />
              <Faces side={them} attempt={attempt} />
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}

/** `held`: at the end, each status with its word before its pictures. spec: DRAFT-022.S1 */
function Faces({ side, held = [], attempt }: { side: Left['them']; held?: NonNullable<Left['us']>['held']; attempt: string }) {
  const { t } = useTranslation()
  if (!side || side.champions.length + held.length === 0) return <td className="text dim">{t(side ? 'draft.none' : 'draft.left.unknown')}</td>
  return (
    <td className="text">
      <span className="hits">
        {side.champions.map((champion) => (
          <Face key={champion.id} champion={champion} attempt={attempt} />
        ))}
        {HELD.flatMap((status) => {
          const faces = held.filter((each) => each.held === status)
          return faces.length === 0
            ? []
            : [<HeldMark key={status} held={status} />, ...faces.map(({ champion }) => <Face key={champion.id} champion={champion} attempt={attempt} />)]
        })}
      </span>
    </td>
  )
}
