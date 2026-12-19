import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { TvScreen } from './screens/TvScreen'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <TvScreen />
  </StrictMode>,
)
