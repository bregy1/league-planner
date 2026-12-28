import { useTranslation } from 'react-i18next'
import type { Fact } from '../../core/draft'
import type { FactsPage } from '../../core/team'
import { Portrait } from '../Champion'
import { count, wholeNumber } from '../time'
import { show } from '../values'
import { called, listed } from './chosen'
import { opensPlayer } from './openPlayers'

interface Props {
  page: FactsPage
  /** The button of a fact has this ID, so that the keyboard finds back to it. */
  onOpen(fact: Fact, id: string, tab: boolean): void
  onTeams(): void
  attempt: string
  locale: string
}

/** What stands out, the most useful first. spec: DRAFT-008 */
export function Notes({ page, onOpen, onTeams, attempt, locale }: Props) {
  const { t } = useTranslation()
  const { facts, loading, known, own } = page
  return (
    <aside className="ov-notes" aria-label={t('over.facts')}>
      <h2>{t('over.facts')}</h2>
      {facts.length > 0 && (
        <ul>
          {facts.map((fact) => (
            <li key={idOf(fact)}>
              <Note {...{ fact, onOpen, attempt, locale }} />
            </li>
          ))}
        </ul>
      )}
      {/* spec: DRAFT-008.S4 */}
      {!known.them && !loading ? (
        <p>
          {t('over.facts.empty')}{' '}
          <button className="link" type="button" onClick={onTeams}>
            {t('comparison.toTeams')}
          </button>
        </p>
      ) : loading ? (
        <p>{t(facts.length > 0 ? 'over.facts.more' : 'over.facts.wait')}</p>
      ) : (
        facts.length === 0 && <p>{t(!own ? 'over.facts.noOwn' : known.us ? 'over.facts.none' : 'over.facts.noneOfUs')}</p>
      )}
    </aside>
  )
}

/** Two facts of one kind are about different players or champions. */
const idOf = ({ kind, players, champions }: Fact) => ['fact', kind, ...players.map(({ name, role }) => `${name}/${role}`), ...champions.map(({ id }) => id)].join('-').replace(/\s/g, '_')

function Note({ fact, onOpen, attempt, locale }: { fact: Fact } & Pick<Props, 'onOpen' | 'attempt' | 'locale'>) {
  const { t } = useTranslation()
  const { parts, why } = useWords(fact, locale)
  const [before, bold, after] = parts
  const content = (
    <>
      {fact.face ? <Portrait champion={fact.face} attempt={attempt} /> : <span />}
      <span>
        <span>
          {before}
          <b>{bold}</b>
          {after}
        </span>
        {/* The colour alone does not say it. spec: DRAFT-008.S7 */}
        <small>
          <span className="ov-whose">{t(`facts.side.${fact.about}`)}</span> · {why}
        </small>
      </span>
    </>
  )
  const look = `ov-note ${fact.about}`
  // It is about nobody alone, or about somebody without a role.
  if (!fact.who) return <div className={look}>{content}</div>
  const id = idOf(fact)
  return (
    <button id={id} type="button" className={look} {...opensPlayer((tab) => onOpen(fact, id, tab))}>
      {content}
    </button>
  )
}

/** A fact in words: the sentence in three parts with the number in the middle, and what it means. */
function useWords({ kind, players, champions, roles, shares, numbers, means, ours }: Fact, locale: string) {
  const { t, i18n } = useTranslation()
  const names = (list: Fact['champions'], type?: Intl.ListFormatType) => listed(i18n.language, list.map(({ name }) => name), type)
  const number = (value: number | undefined) => (value === undefined ? undefined : wholeNumber(locale, value))
  const share = (value: number | undefined) => (value === undefined ? undefined : show(t, locale, 'winRate', 100 * value, 0))
  // More than fit in the sentence.
  const others = kind === 'shared' ? numbers[0]! - champions.length : 0
  const all = others > 0 ? t('facts.andMore', { names: champions.map(({ name }) => name).join(', '), ...count(locale, others) }) : names(champions)
  const [name, other] = players.map((player) => called(t, player))
  const values = {
    ...{ name, other, champion: champions[0]?.name, second: champions[1]?.name, champions: all },
    ...{ share: share(shares[0]), rest: share(shares[1]), n: number(numbers[0]), m: number(numbers[1]), k: number(numbers[2]), count: numbers[0] },
    ...{ role: roles[0] && t(`role.${roles[0]}`), elsewhere: roles[1] && t(`role.${roles[1]}`), ours: names(ours, 'disjunction') },
  }
  const alone = kind === 'bench' && players.length === 1
  return {
    parts: t(alone ? 'facts.bench.alone' : `facts.${kind}`, values).split(/<\/?b>/),
    why: t(means ? `facts.${kind}.why.${means}` : `facts.${kind}.why`, values),
  }
}
