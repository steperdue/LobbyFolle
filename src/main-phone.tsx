import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { PhoneScreen } from './screens/PhoneScreen'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PhoneScreen />
  </StrictMode>,
)
