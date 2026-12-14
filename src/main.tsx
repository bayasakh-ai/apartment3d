import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { startRouting } from './route'
import './styles.css'

startRouting()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
