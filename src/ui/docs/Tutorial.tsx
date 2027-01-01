// The tutorials of SCR-docs: the why first, then at most five steps or facts, then the way to the place in the app. spec: SET-032
import type { Ref } from 'react'
import { useTranslation } from 'react-i18next'

export const TUTORIALS = ['key', 'ai', 'data', 'backup', 'shared'] as const
export type Tutorial = (typeof TUTORIALS)[number]
/** What a tutorial is about, and where its button leads. */
export type Place = 'key' | 'ai' | 'data' | 'backup' | 'teams'
const PLACE: Record<Tutorial, Place> = { key: 'key', ai: 'ai', data: 'data', backup: 'backup', shared: 'teams' }
export const ITEMS = [1, 2, 3, 4, 5] as const
/** What is decided, and not built yet. spec: SET-032.S5 */
const NOT_YET: readonly Tutorial[] = ['shared']

interface Props {
  id: Tutorial
  /** Where the data is. spec: SET-032.S4 */
  folder?: string
  /** Without it there is no way into the app from here, as beside a field for the key. */
  onOpen?(place: Place): void
  heading?: Ref<HTMLHeadingElement>
}

export function TutorialText({ id, folder, onOpen, heading }: Props) {
  const { t } = useTranslation()
  return (
    <article className="topic tutorial">
      <h2 ref={heading} tabIndex={-1}>
        {t(`docs.topic.${id}`)}
      </h2>
      {NOT_YET.includes(id) && <p className="notYet">{t('docs.notYet')}</p>}
      <p className="why">{t(`docs.${id}.why`)}</p>
      {id === 'data' && (
        <section className="panel">
          <h3>{t('docs.data.folder')}</h3>
          <div className="row">
            <code className="path">{folder}</code>
            <button type="button" onClick={() => void window.api.openData()}>
              {t('place.open')}
            </button>
          </div>
        </section>
      )}
      <ul className="panel facts">
        {ITEMS.map((item) => (
          <li key={item}>
            <b>{t(`docs.${id}.${item}.lead`)}</b>
            <span>{t(`docs.${id}.${item}.text`)}</span>
          </li>
        ))}
      </ul>
      <div className="row">
        {/* The one link out of the app, as on the first start. */}
        {id === 'key' && (
          <button type="button" onClick={() => void window.api.openRiotPage()}>
            {t('setup.link')}
          </button>
        )}
        {onOpen && (
          <button type="button" onClick={() => onOpen(PLACE[id])}>
            {t(`docs.to.${PLACE[id]}`)}
          </button>
        )}
      </div>
    </article>
  )
}
