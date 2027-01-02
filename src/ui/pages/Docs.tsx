import { Fragment, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TOPICS as MATHS, type Topic as MathsTopic } from '../../core/maths'
import type { Status, SyncState } from '../../core/types'
import { TUTORIALS, TutorialText, type Place, type Tutorial } from '../docs/Tutorial'
import { Topic } from '../maths/Topic'
import { pictureAttempt } from '../PageBar'
import { PageName } from '../PageName'
import { stays } from '../stays'

type Id = Tutorial | MathsTopic

const SECTIONS = [
  { name: 'tutorials', topics: TUTORIALS as readonly Id[] },
  { name: 'maths', topics: MATHS as readonly Id[] },
] as const
const isTutorial = (id: Id): id is Tutorial => TUTORIALS.some((each) => each === id)

/** The topic chosen last, of both sections, stays so while the app runs. spec: SET-032.S1, SET-018.S1 */
let lastChosen: Id = 'key'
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
}

/** SCR-docs. It needs no account, no team and no internet. spec: SET-018, SET-019, SET-032 */
export function Docs({ status, sync, locale, folder, onOpen }: Props) {
  const { t } = useTranslation()
  const [topic, setTopic] = useState(lastChosen)
  return (
    <>
      <header ref={stays} className="bar">
        <div className="top">
          <PageName page="docs" />
          <p className="hint">{t(isTutorial(topic) ? 'docs.hint' : 'maths.about')}</p>
        </div>
      </header>
      <div className="explaining">
        <div className="panel flush topics" role="group" aria-label={t('docs.topics')}>
          {SECTIONS.map(({ name, topics }) => (
            <Fragment key={name}>
              <h2>{t(`docs.${name}`)}</h2>
              {topics.map((each) => (
                <button
                  key={each}
                  type="button"
                  aria-pressed={each === topic}
                  onClick={() => {
                    lastChosen = each
                    setTopic(each)
                  }}
                >
                  {t(isTutorial(each) ? `docs.topic.${each}` : `maths.topic.${each}`)}
                </button>
              ))}
            </Fragment>
          ))}
        </div>
        {isTutorial(topic) ? (
          <TutorialText key={topic} id={topic} folder={folder} onOpen={onOpen} />
        ) : (
          <Topic key={topic} topic={topic} locale={locale} attempt={pictureAttempt(status, sync)} />
        )}
      </div>
    </>
  )
}
