// The first topic of SCR-docs: what somebody may want to do, and on which page it begins. spec: SET-036
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Topic as MathsTopic } from '../../core/maths'
import { PageSymbol } from '../PageSymbol'
import type { Page } from '../Shell'
import type { Place, Tutorial } from './Tutorial'

interface Wish {
  id: string
  /** At most four. Their texts name pages and buttons with `$t(…)`, so that both always say the same. */
  steps: number
  opens: Page | { settings: Place }
  /** What is to be set up first. */
  tutorial?: Tutorial
  /** Where its numbers are explained. */
  maths?: MathsTopic
}

export const WISHES: Record<'first' | 'solo' | 'team', Wish[]> = {
  first: [
    { id: 'start', steps: 4, opens: { settings: 'key' }, tutorial: 'key' },
    { id: 'share', steps: 3, opens: { settings: 'sharing' }, tutorial: 'shared' },
  ],
  solo: [
    { id: 'counter', steps: 3, opens: 'counter', maths: 'counters' },
    { id: 'blind', steps: 3, opens: 'blind', maths: 'blind' },
    { id: 'live', steps: 3, opens: 'live', maths: 'live' },
    { id: 'best', steps: 3, opens: 'overview', maths: 'pool' },
    { id: 'against', steps: 3, opens: 'strengths', maths: 'strengths' },
    { id: 'better', steps: 3, opens: 'strengths', maths: 'strengths' },
    { id: 'lost', steps: 3, opens: 'overview', maths: 'moments' },
    { id: 'pool', steps: 3, opens: 'pool', maths: 'gaps' },
    { id: 'accounts', steps: 3, opens: 'overview' },
    { id: 'friend', steps: 3, opens: 'guests' },
  ],
  team: [
    { id: 'team', steps: 3, opens: 'teams', tutorial: 'leagues' },
    { id: 'prepare', steps: 4, opens: 'facts', maths: 'bans' },
    { id: 'plays', steps: 3, opens: 'facts' },
    { id: 'tournament', steps: 3, opens: 'facts', maths: 'tournament' },
    { id: 'pairs', steps: 3, opens: 'synergies', maths: 'synergies' },
    { id: 'draft', steps: 4, opens: 'matches', maths: 'pick' },
    { id: 'after', steps: 3, opens: 'matches', maths: 'moments' },
  ],
}
const GROUPS = ['first', 'solo', 'team'] as const
/** From 1 on, as in the keys of the texts. */
export const stepsOf = ({ steps }: Wish) => Array.from({ length: steps }, (_, i) => i + 1)

/** It stays open while the app runs. spec: SET-036.S6 */
let lastOpen: string | null = null

interface Props {
  onPage(page: Page): void
  onPlace(place: Place): void
  onTopic(topic: Tutorial | MathsTopic): void
}

export function Wishes({ onPage, onPlace, onTopic }: Props) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(lastOpen)
  const choose = (id: string | null) => {
    lastOpen = id
    setOpen(id)
  }
  return (
    <article className="topic wishes">
      <h2>{t('docs.topic.wishes')}</h2>
      <div className="wi-groups">
        {GROUPS.map((group) => (
          <section key={group} className="panel flush" data-group={group} aria-label={t(`docs.wishes.${group}`)}>
            <header>
              <h2>{t(`docs.wishes.${group}`)}</h2>
            </header>
            <ul>
              {WISHES[group].map((wish) => {
                const { id, opens, tutorial, maths } = wish
                const page = typeof opens === 'string' ? opens : 'settings'
                return (
                  <li key={id} data-page={page}>
                    <button type="button" className="wi-wish" aria-expanded={id === open} aria-controls={id === open ? `wish-${id}` : undefined} onClick={() => choose(id === open ? null : id)}>
                      <PageSymbol page={page} />
                      {t(`docs.wish.${id}`)}
                    </button>
                    {id === open && (
                      <div className="wi-how" id={`wish-${id}`}>
                        <ol>
                          {stepsOf(wish).map((step) => (
                            <li key={step}>{t(`docs.wish.${id}.${step}`)}</li>
                          ))}
                        </ol>
                        <div className="wi-ways">
                          <button type="button" className="primary" onClick={() => (typeof opens === 'string' ? onPage(opens) : onPlace(opens.settings))}>
                            {typeof opens === 'string' ? t('docs.wishes.open', { page: t(`nav.${opens}`) }) : t(`docs.to.${opens.settings}`)}
                          </button>
                          {tutorial && (
                            <button type="button" onClick={() => onTopic(tutorial)}>
                              {t('docs.wishes.tutorial', { topic: t(`docs.topic.${tutorial}`) })}
                            </button>
                          )}
                          {maths && (
                            <button type="button" onClick={() => onTopic(maths)}>
                              {t('docs.wishes.maths', { topic: t(`maths.topic.${maths}`) })}
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>
    </article>
  )
}
