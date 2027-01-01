import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TOPICS, type Topic as Id } from '../../core/maths'
import { Topic } from '../maths/Topic'
import { pictureAttempt } from '../PageBar'
import { PageName } from '../PageName'
import { stays } from '../stays'
import type { TeamProps } from '../teams'

/** The topic chosen last stays so while the app runs. spec: SET-018.S1 */
let lastChosen: Id = 'pool'

/** SCR-maths. It needs no account, no team and no internet. spec: SET-018, SET-019 */
export function Maths({ status, sync, locale }: TeamProps) {
  const { t } = useTranslation()
  const [topic, setTopic] = useState(lastChosen)
  return (
    <>
      <header ref={stays} className="bar">
        <div className="top">
          <PageName page="maths" />
          <p className="hint">{t('maths.about')}</p>
        </div>
      </header>
      <div className="explaining">
        <div className="panel flush topics" role="group" aria-label={t('maths.topics')}>
          {TOPICS.map((each) => (
            <button
              key={each}
              type="button"
              aria-pressed={each === topic}
              onClick={() => {
                lastChosen = each
                setTopic(each)
              }}
            >
              {t(`maths.topic.${each}`)}
            </button>
          ))}
        </div>
        <Topic key={topic} topic={topic} locale={locale} attempt={pictureAttempt(status, sync)} />
      </div>
    </>
  )
}
