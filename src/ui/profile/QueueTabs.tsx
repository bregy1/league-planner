import type { KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { QUEUES, type QueueName } from '../../core/match'
import { wholeNumber } from '../time'
import { stays } from '../stays'

interface RowProps<Each extends string> {
  /** Of the tabs, and of the panel that belongs to them. */
  id: string
  label: string
  /** Null: everything. */
  tabs: readonly { key: Each | null; text: string; games: number }[]
  chosen: Each | null
  locale: string
  onChoose(key: Each | null): void
}

interface Props {
  id: string
  /** Counted games of the period. */
  games: Record<'all' | QueueName, number>
  /** Null: all of them. */
  queue: QueueName | null
  locale: string
  onQueue(queue: QueueName | null): void
}

const tabId = (id: string, key: string | null) => `${id}-${key ?? 'all'}`
/** What the panel below the tabs needs. */
export const panelOf = (id: string, key: string | null) => ({ id: `${id}-panel`, role: 'tabpanel', 'aria-labelledby': tabId(id, key) })

/** The queue of the whole page. spec: STAT-036 */
export function QueueTabs({ id, games, queue, locale, onQueue }: Props) {
  const { t } = useTranslation()
  // The two queues of every day are always there.
  const offered = [null, ...QUEUES.filter((each) => each === 'solo' || each === 'flex' || each === queue || games[each] > 0)]
  const tabs = offered.map((key) => ({ key, text: key ? t(`queue.${key}`) : t('profile.all'), games: games[key ?? 'all'] }))
  return <TabRow {...{ id, tabs, locale }} label={t('filter.queue')} chosen={queue} onChoose={onQueue} />
}

/** Tabs with their games, one stop for the Tab key. */
export function TabRow<Each extends string>({ id, label, tabs, chosen, locale, onChoose }: RowProps<Each>) {
  function move(event: KeyboardEvent<HTMLElement>) {
    const at = tabs.findIndex(({ key }) => key === chosen)
    const last = tabs.length - 1
    const next = { ArrowLeft: at === 0 ? last : at - 1, ArrowRight: at === last ? 0 : at + 1, Home: 0, End: last }[event.key]
    if (next === undefined) return
    event.preventDefault()
    onChoose(tabs[next]!.key)
    document.getElementById(tabId(id, tabs[next]!.key))?.focus()
  }
  return (
    <div ref={stays} className="queueTabs" role="tablist" aria-label={label} onKeyDown={move}>
      {tabs.map(({ key, text, games }) => (
        <button
          key={key}
          id={tabId(id, key)}
          type="button"
          role="tab"
          aria-selected={key === chosen}
          aria-controls={`${id}-panel`}
          // The arrows go on from there.
          tabIndex={key === chosen ? 0 : -1}
          onClick={() => onChoose(key)}
        >
          {text} <span className="mono">{wholeNumber(locale, games)}</span>
        </button>
      ))}
    </div>
  )
}
