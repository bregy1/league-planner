import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import '@fontsource/ibm-plex-sans/latin-400.css'
import '@fontsource/ibm-plex-sans/latin-500.css'
import '@fontsource/ibm-plex-sans/latin-600.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { I18nextProvider } from 'react-i18next'
import { App } from './App'
import { startI18n } from './i18n'
import './style.css'
import './teams.css'
import './comparison.css'
import './analysis.css'
import './draft.css'
import './reality.css'
import './labels.css'
import './live.css'
import './blind.css'
import './lanes.css'
import './maths.css'
import './ask/ask.css'
import './synergies.css'
import './profile.css'
import './strengths.css'
import './backup.css'

// spec: SET-014
const report = (error: unknown, fatal = false) => {
  if (error instanceof Error) window.api.reportError(error.name, error.stack ?? '', fatal).catch(() => {})
}
addEventListener('error', ({ error }) => report(error))
addEventListener('unhandledrejection', ({ reason }) => report(reason))

const i18n = await startI18n()
document.title = i18n.t('app.name')
document.documentElement.lang = i18n.language

createRoot(document.getElementById('root')!, {
  // Nothing catches it, so React takes the whole page away: the page has crashed. spec: SET-016
  onUncaughtError(error) {
    console.error(error)
    report(error, true)
  },
}).render(
  <StrictMode>
    <I18nextProvider i18n={i18n}>
      <App />
    </I18nextProvider>
  </StrictMode>,
)
