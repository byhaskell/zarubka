import '../styles.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { applyLanguage } from '../i18n'
import { Capture } from './Capture'

// the first frame is already in the right language
window.capture
  .projects()
  .then(({ language }) => applyLanguage(language))
  .then(() =>
    createRoot(document.getElementById('root') as HTMLElement).render(
      <StrictMode>
        <Capture />
      </StrictMode>
    )
  )
