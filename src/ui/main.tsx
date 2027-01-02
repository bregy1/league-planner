import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import '@fontsource/ibm-plex-sans/latin-400.css'
import '@fontsource/ibm-plex-sans/latin-500.css'
import '@fontsource/ibm-plex-sans/latin-600.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { I18nextProvider } from 'react-i18next'
import { App } from './App'
import { tellShown } from './useShowing'
import { startI18n } from './i18n'
import './style.css'
import './teams.css'
import './comparison.css'
import './analysis.css'
import './tournament.css'
import './draft.css'
import './preparation/preparation.css'
import './reality.css'
import './modes/modes.css'
import './guests/guests.css'
import './labels.css'
import './live.css'
import './liveGame/liveGame.css'
import './blind.css'
import './lanes.css'
import './maths.css'
import './docs.css'
import './ask/ask.css'
import './chat/chat.css'
import './developer.css'
import './synergies.css'
import './profile.css'
import './strengths.css'
import './backup.css'
import './sharing.css'
import './shared/shared.css'
import './gaps.css'
import './game/game.css'
import './leagues/leagues.css'

// spec: SET-014
const report = (error: unknown, fatal = false) => {
  if (error instanceof Error) window.api.reportError(error.name, error.stack ?? '', fatal).catch(() => {})
}
addEventListener('error', ({ error }) => report(error))
addEventListener('unhandledrejection', ({ reason }) => report(reason))

// Asked before anything is drawn, so that no text shows in another language first. spec: SET-025.S3
// Without an answer the app goes on in English, its source language, instead of staying blank.
const i18n = await startI18n(await window.api.getLanguage().catch(() => 'en' as const))
/** The title of the window, and the language a screen reader speaks. */
function named() {
  document.title = i18n.t('app.name')
  document.documentElement.lang = i18n.language
}
named()
i18n.on('languageChanged', named)

// Before this page was loaded anew, something else may have been open.
tellShown()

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
