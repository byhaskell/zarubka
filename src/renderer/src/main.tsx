import './styles.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { applyLanguage } from './i18n'

// the first frame is already in the right language
window.zarubka
  .getLanguage()
  .then(applyLanguage)
  .then(() =>
    createRoot(document.getElementById('root') as HTMLElement).render(
      <StrictMode>
        <App />
      </StrictMode>
    )
  )
