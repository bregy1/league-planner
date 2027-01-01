import { Activity, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { DataPlace } from '../DataPlace'
import { WhyKey } from '../docs/WhyKey'
import { KeyForm } from '../KeyForm'
import { CodeForm } from '../Sharing'
import { useWayBack } from '../useWayBack'
import { About } from './About'

/** SCR-setup. `folder`: where the data will be. spec: SET-001, SET-022, SET-031.S5, SET-032.S6, TEAM-001.S7 */
export function Setup({ folder, onSaved }: { folder: string; onSaved(): void }) {
  const { t } = useTranslation()
  const [hasCode, setHasCode] = useState(false)
  const [aside, setAside] = useState<'why' | 'about' | null>(null)
  const wayBack = useWayBack(aside !== null)
  /** What is read in between takes the place of the first start, which is later shown again as it was left. */
  function read(what: 'why' | 'about') {
    // Without the frame of the app the window itself scrolls.
    wayBack.main.current = document.documentElement
    wayBack.leave()
    setAside(what)
  }
  const back = () => setAside(null)
  return (
    <>
      {aside && (
        <main className="page aside" data-page={aside === 'why' ? 'docs' : 'about'}>
          {aside === 'why' ? <WhyKey onBack={back} /> : <About onBack={back} />}
        </main>
      )}
      <Activity mode={aside ? 'hidden' : 'visible'}>
        <main className="alone">
          <section className="panel">
            <h1 tabIndex={-1}>{t('setup.title')}</h1>
            <p>{t('setup.intro')}</p>
            <button type="button" className="textLink" onClick={() => read('about')}>
              {t('about.link')}
            </button>
            <ol>
              <li>{t('setup.step.open')}</li>
              <li>{t('setup.step.copy')}</li>
              <li>{t('setup.step.paste')}</li>
            </ol>
            <button type="button" onClick={() => void window.api.openRiotPage()}>
              {t('setup.link')}
            </button>
            <KeyForm onSaved={onSaved} onWhy={() => read('why')} />
            <p className="hint">{t('setup.hint')}</p>
            <div className="instead">
              <p>{t('sharing.code.instead')}</p>
              {hasCode ? (
                <CodeForm focus />
              ) : (
                <button type="button" onClick={() => setHasCode(true)}>
                  {t('sharing.code.have')}
                </button>
              )}
            </div>
            <h2 className="place">{t('place.title')}</h2>
            <DataPlace folder={folder} />
          </section>
        </main>
      </Activity>
    </>
  )
}
