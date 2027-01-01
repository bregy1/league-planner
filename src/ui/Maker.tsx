import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

/** Who made the app, and a joke for friends. spec: SET-029 */
export function Maker() {
  const { t } = useTranslation()
  const [isFriend, setIsFriend] = useState(false)
  const [step, setStep] = useState<'start' | 'asked' | 'yes' | 'no'>('start')
  useEffect(() => {
    // Without an answer there is no joke.
    window.api.isFriend().then(setIsFriend, () => {})
  }, [])
  return (
    <footer className="maker">
      <span>{t('maker.by')}</span>
      {isFriend && step === 'start' && (
        <button type="button" onClick={() => setStep('asked')}>
          {t('maker.know')}
        </button>
      )}
      {step === 'asked' && (
        <>
          <span>{t('maker.know')}</span>
          {(['yes', 'no'] as const).map((answer, i) => (
            <button key={answer} type="button" autoFocus={i === 0} onClick={() => setStep(answer)}>
              {t(`maker.${answer}`)}
            </button>
          ))}
        </>
      )}
      <span role="status">{(step === 'yes' || step === 'no') && t(`maker.${step}.answer`)}</span>
    </footer>
  )
}
