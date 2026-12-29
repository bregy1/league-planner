import { useTranslation } from 'react-i18next'
import type { Fact } from '../../core/draft'
import { Portrait } from '../Champion'
import { count, wholeNumber } from '../time'
import { show } from '../values'
import { called, listed } from './chosen'
import { opensPlayer } from './openPlayers'

interface Props {
  fact: Fact
  /** Whose colour, and whose it is in a word. */
  look: string
  word: string
  /** The button of a fact has this ID, so that the keyboard finds back to it. */
  onOpen(id: string, tab: boolean): void
  attempt: string
  locale: string
}

/** Two facts of one kind are about different players or champions. */
const idOf = ({ kind, players, champions }: Fact) => ['fact', kind, ...players.map(({ name, role }) => `${name}/${role}`), ...champions.map(({ id }) => id)].join('-').replace(/\s/g, '_')

/** Something that stands out. spec: DRAFT-008 */
export function Note({ fact, look, word, onOpen, attempt, locale }: Props) {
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
          <span className="ov-whose">{word}</span>
          {why && ` · ${why}`}
        </small>
      </span>
    </>
  )
  const className = `ov-note ${look}`
  // It is about nobody alone, or about somebody without a role.
  if (!fact.who) return <li className={className}>{content}</li>
  const id = idOf(fact)
  return (
    <li>
      <button id={id} type="button" className={className} {...opensPlayer((tab) => onOpen(id, tab))}>
        {content}
      </button>
    </li>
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
  const why = means ? `facts.${kind}.why.${means}` : `facts.${kind}.why`
  return {
    parts: t(alone ? 'facts.bench.alone' : `facts.${kind}`, values).split(/<\/?b>/),
    // Without another team there is nothing to say about an answer.
    why: i18n.exists(why) ? t(why, values) : null,
  }
}
