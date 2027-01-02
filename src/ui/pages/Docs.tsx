import { Fragment, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TOPICS as MATHS, type Topic as MathsTopic } from '../../core/maths'
import type { Status, SyncState } from '../../core/types'
import { isFocusLost, titleIsNext } from '../comparison/focus'
import { TUTORIALS, TutorialText, type Place, type Tutorial } from '../docs/Tutorial'
import { Wishes } from '../docs/Wishes'
import { Topic } from '../maths/Topic'
import { pictureAttempt } from '../PageBar'
import { PageName } from '../PageName'
import type { Page } from '../Shell'
import { stays } from '../stays'

type Id = 'wishes' | Tutorial | MathsTopic

const SECTIONS = [
  { name: 'tutorials', topics: TUTORIALS as readonly Id[] },
  { name: 'maths', topics: MATHS as readonly Id[] },
] as const
const isTutorial = (id: Id): id is Tutorial => TUTORIALS.some((each) => each === id)

/** The topic chosen last, of the whole page, stays so while the app runs. spec: SET-032.S1, SET-018.S1 */
let lastChosen: Id = 'wishes'
/** Before the page is drawn anew. */
export const chooseTopic = (topic: Id) => {
  lastChosen = topic
}

interface Props {
  status: Status
  sync: SyncState
  locale: string
  folder: string
  onOpen(place: Place): void
  onPage(page: Page): void
}

/** SCR-docs. It needs no account, no team and no internet. spec: SET-018, SET-019, SET-032, SET-036 */
export function Docs({ status, sync, locale, folder, onOpen, onPage }: Props) {
  const { t } = useTranslation()
  const [topic, setTopic] = useState(lastChosen)
  const choose = (next: Id) => {
    lastChosen = next
    setTopic(next)
  }
  const list = useRef<HTMLDivElement>(null)
  // A button of a wish led here, and is gone with it.
  useEffect(() => {
    if (!isFocusLost()) return
    document.querySelector('.page')?.scrollTo({ top: 0 })
    list.current?.querySelector<HTMLElement>('[aria-pressed=true]')?.focus({ preventScroll: true })
  }, [topic])
  const leave = (page: Page) => {
    titleIsNext()
    onPage(page)
  }
  const entry = (id: Id, name: string) => (
    <button key={id} type="button" aria-pressed={id === topic} onClick={() => choose(id)}>
      {name}
    </button>
  )
  return (
    <>
      <header ref={stays} className="bar">
        <div className="top">
          <PageName page="docs" />
          <p className="hint">{t(topic === 'wishes' ? 'docs.wishes.hint' : isTutorial(topic) ? 'docs.hint' : 'maths.about')}</p>
        </div>
      </header>
      <div className="explaining">
        <div ref={list} className="panel flush topics" role="group" aria-label={t('docs.topics')}>
          {entry('wishes', t('docs.topic.wishes'))}
          {SECTIONS.map(({ name, topics }) => (
            <Fragment key={name}>
              <h2>{t(`docs.${name}`)}</h2>
              {topics.map((each) => entry(each, t(isTutorial(each) ? `docs.topic.${each}` : `maths.topic.${each}`)))}
            </Fragment>
          ))}
        </div>
        {topic === 'wishes' ? (
          <Wishes onPage={leave} onPlace={onOpen} onTopic={choose} />
        ) : isTutorial(topic) ? (
          <TutorialText key={topic} id={topic} folder={folder} onOpen={onOpen} />
        ) : (
          <Topic key={topic} topic={topic} locale={locale} attempt={pictureAttempt(status, sync)} />
        )}
      </div>
    </>
  )
}
