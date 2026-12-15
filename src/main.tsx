import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { startLiveData } from './data/live'
import { startRouting } from './route'
import './styles.css'
import './site/site.css'

startRouting()
startLiveData()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
