import { useTranslation } from 'react-i18next'
import { PAGE, type ChosenPair } from '../../core/synergy'
import { Choice } from '../Choice'
import { HeldMark } from '../HeldMark'
import { stays } from '../stays'
import { decimal, wholeNumber } from '../time'
import { useAnswer } from '../useAnswer'
import { WinRate } from '../WinRate'
import { emptyReason, Filters, Labels, More, Numbers, Percent, Signed, TogetherHead, Two, type Shared } from './common'

/** spec: SYN-002 */
export function Pairs(props: Shared) {
  const { view, onView, locale, attempt, labels, changes } = props
  const { t } = useTranslation()
  const { lane, champion, ours, worst, count, chosen } = view
  const query = { lane, champion, ours, worst, count, chosen }
  const page = useAnswer(() => window.api.getSynergyPairs(query), [JSON.stringify(query), changes])
  if (!page) return null
  const { rows, total, onlyBad, luck, numbers, champions } = page
  const open = page.chosen
  const laneName = lane.split('+').map((role) => t(`role.${role}`)).join(' + ')
  return (
    <>
      <div ref={stays} className="synFilters stays">
        <Filters view={view} onView={onView} />
        <Choice
          label={t('syn.with')}
          value={champion === null ? '' : String(champion)}
          options={[['', t('syn.with.any')], ...champions.map(({ id, name }) => [String(id), t('syn.with.one', { name })] as const)]}
          onChange={(value) => onView({ champion: value ? Number(value) : null, chosen: null, count: PAGE })}
        />
        <div className="choice" role="group" aria-label={t('syn.order')}>
          {[false, true].map((each) => (
            <button key={String(each)} type="button" aria-pressed={worst === each} onClick={() => onView({ worst: each, chosen: null, count: PAGE })}>
              {t(each ? 'syn.order.worst' : 'syn.order.best')}
            </button>
          ))}
        </div>
      </div>
      <Numbers numbers={numbers} />
      {/* spec: SYN-002.S5 — above the list */}
      {luck && (
        <p className={luck.real ? 'hint luck' : 'warn luck'}>
          {luck.real ? t('syn.luck.real', { count: luck.pairs, times: decimal(locale, luck.times, 1) }) : t('syn.luck.none', { count: luck.pairs })}
        </p>
      )}
      <div className="pairsGrid">
        <section className="panel flush" aria-label={t(worst ? 'syn.pairs.worst' : 'syn.pairs.best', { lane: laneName })}>
          <header>
            <h2>{t(worst ? 'syn.pairs.worst' : 'syn.pairs.best', { lane: laneName })}</h2>
          </header>
          {rows.length === 0 ? (
            <p className="note">{t(emptyReason(numbers, ours, onlyBad), { count: numbers.toCome })}</p>
          ) : (
            <>
              <table className="synTable">
                <thead>
                  <tr>
                    <th>{t('syn.column.pair')}</th>
                    <th>{t('syn.column.labels')}</th>
                    <th className="number">
                      <TogetherHead />
                    </th>
                    <th className="number">{t('syn.column.games')}</th>
                    <th>{t('syn.column.sure')}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ a, b, together, games, sure }) => {
                    const current = open?.a.id === a.id && open.b.id === b.id
                    return (
                      <tr key={`${a.id} ${b.id}`} className={current ? 'current' : undefined}>
                        <th scope="row">
                          <button type="button" className="quiet pick" aria-pressed={current} onClick={() => onView({ chosen: [a.id, b.id] })}>
                            <Two a={a} b={b} attempt={attempt} />
                          </button>
                        </th>
                        <td className="labelled">
                          <Labels champion={a} labels={labels} />
                          <Labels champion={b} labels={labels} />
                        </td>
                        <td className="number">
                          <Signed value={together} locale={locale} />
                        </td>
                        <td className="number">{wholeNumber(locale, games)}</td>
                        <td className={`sure ${sure}`}>{t(`syn.sure.${sure}`)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              <More shown={rows.length} total={total} locale={locale} onMore={() => onView({ count: count + PAGE })} />
            </>
          )}
        </section>
        {open && <Chosen pair={open} {...props} />}
      </div>
    </>
  )
}

/** spec: SYN-002.S6 — the steps of the number, what answers the pair, and who of us can play it. */
function Chosen({ pair, view, onView, locale, attempt }: Shared & { pair: ChosenPair }) {
  const { t } = useTranslation()
  const { a, b } = pair
  const step = (name: string, value: React.ReactNode, sum = false) => (
    <div className={sum ? 'sum' : undefined}>
      <dt>{name}</dt>
      <dd>{value}</dd>
    </div>
  )
  return (
    <section className="panel flush chosen" aria-label={t('syn.chosen', { a: a.name, b: b.name })}>
      <header>
        <h2>{t('syn.chosen', { a: a.name, b: b.name })}</h2>
      </header>
      <div className="body">
        <dl className="steps">
          {step(t('syn.step.expected'), <Percent value={pair.expected} digits={1} locale={locale} />)}
          {step(t('syn.step.won', { count: pair.games, n: wholeNumber(locale, pair.games) }), <Percent value={pair.won} digits={1} locale={locale} />)}
          {step(t('syn.step.seen'), <Signed value={pair.seen} locale={locale} />)}
          {step(t('syn.step.labels'), <Signed value={pair.byLabels} locale={locale} />)}
          {step(t('syn.step.share'), <Percent value={pair.share} locale={locale} />)}
          {step(t('syn.step.together'), <Signed value={pair.together} locale={locale} />, true)}
          {/* Never "100%": nobody is that sure. */}
          {step(t('syn.step.chance'), pair.sure === 'few' ? t('syn.sure.few') : pair.chance > 98 ? t('syn.step.chance.most') : <Percent value={pair.chance} locale={locale} />)}
        </dl>
        <h3>{t('syn.answering')}</h3>
        {pair.answers.length === 0 ? (
          <p className="hint">{t(pair.onlyBad ? 'syn.empty.onlyBad' : 'syn.answering.none')}</p>
        ) : (
          <ul className="plainList">
            {pair.answers.map((answer) => (
              <li key={`${answer.a.id} ${answer.b.id}`}>
                <Two a={answer.a} b={answer.b} attempt={attempt} />
                <Signed value={answer.total} locale={locale} />
                {answer.known < 3 && <small className="hint">{t('syn.answering.known', { n: answer.known })}</small>}
              </li>
            ))}
          </ul>
        )}
        <button type="button" onClick={() => onView({ part: 'answers', lane: view.lane, theirs: [a.id, b.id], answerCount: PAGE })}>
          {t('syn.answering.all')}
        </button>
        <p className="hint">{t('syn.strength')}</p>
        <h3>{t('syn.who')}</h3>
        <ul className="plainList">
          {[a, b].flatMap((champion, place) =>
            pair.players[place]!.length === 0
              ? [
                  <li key={champion.id}>
                    <span>{champion.name}</span>
                    <span className="hint">{t('syn.who.nobody')}</span>
                  </li>,
                ]
              : pair.players[place]!.map(({ name, games, wins, held }) => (
                  <li key={`${champion.id} ${name}`}>
                    <span>
                      {t('syn.who.one', { name, champion: champion.name })} <HeldMark held={held} />
                    </span>
                    {games === 0 ? (
                      <span className="hint">{t('syn.who.not')}</span>
                    ) : (
                      <span>
                        {t('syn.games', { count: games, n: wholeNumber(locale, games) })} <WinRate value={(100 * wins) / games} games={games} digits={0} locale={locale} />
                      </span>
                    )}
                  </li>
                )),
          )}
        </ul>
      </div>
    </section>
  )
}
