import { useTranslation } from 'react-i18next'

/** Where the data is, and what a copy of it saves: on the first page of an empty app, and in the settings. spec: SET-022 */
export function DataPlace({ folder }: { folder: string }) {
  const { t } = useTranslation()
  return (
    <>
      <p>{t('place.text')}</p>
      <div className="row">
        <code className="path">{folder}</code>
        <button type="button" onClick={() => void window.api.openData()}>
          {t('place.open')}
        </button>
      </div>
    </>
  )
}
