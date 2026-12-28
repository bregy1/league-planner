import { useId, useMemo, type FormEvent, type Ref } from 'react'
import { useTranslation } from 'react-i18next'
import type { Place, Step } from '../../core/advice'
import { otherSide, type Side } from '../../core/fixture'
import type { Lane } from '../../core/team'
import type { Champion } from '../../core/types'
import { Portrait } from '../Champion'
import { championsLike, firstLeft } from './entry'

/** So many pictures stand in the row of a role, and so many hits are shown. */
const MOST = { role: 9, hits: 24 }

interface Props {
  field: Ref<HTMLInputElement>
  text: string
  onText(text: string): void
  turn: Step
  taken: ReadonlySet<number>
  champions: ReadonlyMap<number, Champion>
  lanes: Lane[]
  places: Record<Side, Place[]>
  /** Null: a ban that is not used. */
  onEnter(champion: Champion | null): void
  onEscape(): void
  attempt: string
}

/** The field for the next champion, and below it those that probably come. spec: DRAFT-009 */
export function Chooser({ field, text, onText, turn, taken, champions, lanes, places, onEnter, onEscape, attempt }: Props) {
  const { t } = useTranslation()
  const id = useId()
  const hits = useMemo(() => championsLike([...champions.values()], text), [champions, text])
  const first = firstLeft(hits, text, taken)
  // Whose champions are banned or picked next.
  const side = turn.kind === 'ban' ? otherSide(turn.side) : turn.side
  const open = lanes.flatMap(({ role, ours, theirs }) => {
    if (places[side].some((place) => place.role === role && place.champion)) return []
    const uses = (side === 'us' ? ours : theirs).toSorted((a, b) => b.games - a.games || (b.mastery ?? 0) - (a.mastery ?? 0))
    return uses.length > 0 ? [{ role, champions: uses.slice(0, MOST.role).map(({ champion }) => champion) }] : []
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    // Without a hit that is left, a champion that is gone says so.
    const wanted = first ?? hits[0]
    if (wanted) onEnter(wanted)
  }
  const pictures = (list: Champion[]) => (
    <span className="hits">
      {list.map((champion) => {
        const isGone = taken.has(champion.id)
        const label = isGone ? t('match.gone', { champion: champion.name }) : champion.name
        return (
          // The field reaches all of them with the keyboard, so nobody has to walk past fifty pictures.
          <button
            key={champion.id}
            type="button"
            tabIndex={-1}
            className="mini"
            data-first={text !== '' && champion === first ? '' : undefined}
            aria-disabled={isGone}
            aria-label={label}
            title={label}
            onClick={() => onEnter(champion)}
          >
            <Portrait champion={champion} attempt={attempt} />
          </button>
        )
      })}
    </span>
  )
  const hint = text.trim() === '' ? '' : first ? t('match.type.takes', { champion: first.name }) : hits[0] ? t('match.gone', { champion: hits[0].name }) : t('match.type.nobody')
  return (
    <div className="chooser">
      <form onSubmit={submit}>
        <input
          ref={field}
          value={text}
          autoComplete="off"
          spellCheck={false}
          aria-label={t('match.type')}
          aria-describedby={id}
          placeholder={t('match.type.example')}
          onChange={({ target }) => onText(target.value)}
          onKeyDown={({ key }) => key === 'Escape' && onEscape()}
        />
        {turn.kind === 'ban' && (
          <button type="button" onClick={() => onEnter(null)}>
            {t('match.noBan')}
          </button>
        )}
      </form>
      <p id={id} role="status">
        {hint}
      </p>
      {text.trim() !== '' ? (
        pictures(hits.slice(0, MOST.hits))
      ) : (
        <div role="group" aria-label={t(`match.champions.${side}`)}>
          {open.map(({ role, champions }) => (
            <div key={role} className="ofRole">
              <span>{t(`role.${role}`)}</span>
              {pictures(champions)}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
