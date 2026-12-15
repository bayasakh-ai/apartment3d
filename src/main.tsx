import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { startLiveData } from './data/live'
import { startRouting } from './route'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/manrope/600.css'
import '@fontsource/manrope/700.css'
import '@fontsource/manrope/800.css'
import './styles.css'
import './site/site.css'

startRouting()
startLiveData()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
