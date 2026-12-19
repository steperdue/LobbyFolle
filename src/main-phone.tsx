import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { PhoneScreen } from './screens/PhoneScreen'
import { TvScreen } from './screens/TvScreen'

// Fallback per hosting statico: la TV può essere aperta anche come /?tv=1
const isTv =
  location.pathname.replace(/\/+$/, '') === '/tv' ||
  new URLSearchParams(location.search).has('tv')

createRoot(document.getElementById('root')!).render(
  <StrictMode>{isTv ? <TvScreen /> : <PhoneScreen />}</StrictMode>,
)

