import type { KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { QUEUES, type QueueName } from '../../core/match'
import { wholeNumber } from '../time'
import { stays } from '../stays'

interface Props {
  /** Of the tabs, and of the panel that belongs to them. */
  id: string
  /** Counted games of the period. */
  games: Record<'all' | QueueName, number>
  /** Null: all of them. */
  queue: QueueName | null
  locale: string
  onQueue(queue: QueueName | null): void
}

const tabId = (id: string, queue: QueueName | null) => `${id}-${queue ?? 'all'}`
/** What the panel below the tabs needs. */
export const panelOf = (id: string, queue: QueueName | null) => ({ id: `${id}-panel`, role: 'tabpanel', 'aria-labelledby': tabId(id, queue) })

/** The queue of the whole page. spec: STAT-036 */
export function QueueTabs({ id, games, queue, locale, onQueue }: Props) {
  const { t } = useTranslation()
  // The two queues of every day are always there.
  const offered = [null, ...QUEUES.filter((each) => each === 'solo' || each === 'flex' || each === queue || games[each] > 0)]
  function move(event: KeyboardEvent<HTMLElement>) {
    const at = offered.indexOf(queue)
    const last = offered.length - 1
    const next = { ArrowLeft: at === 0 ? last : at - 1, ArrowRight: at === last ? 0 : at + 1, Home: 0, End: last }[event.key]
    if (next === undefined) return
    event.preventDefault()
    onQueue(offered[next]!)
    document.getElementById(tabId(id, offered[next]!))?.focus()
  }
  return (
    <div ref={stays} className="queueTabs" role="tablist" aria-label={t('filter.queue')} onKeyDown={move}>
      {offered.map((each) => (
        <button
          key={each}
          id={tabId(id, each)}
          type="button"
          role="tab"
          aria-selected={each === queue}
          aria-controls={`${id}-panel`}
          // One stop for the Tab key; the arrows go on from there.
          tabIndex={each === queue ? 0 : -1}
          onClick={() => onQueue(each)}
        >
          {each ? t(`queue.${each}`) : t('profile.all')} <span className="mono">{wholeNumber(locale, games[each ?? 'all'])}</span>
        </button>
      ))}
    </div>
  )
}
