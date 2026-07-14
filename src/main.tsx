import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Analytics } from '@vercel/analytics/react'
import './styles/globals.css'
import App from './App'

// The offline miniapp build runs in a no-network sandbox — Analytics beacons
// would just fail there, so it's excluded for that build only.
const isMiniapp = import.meta.env.VITE_MINIAPP === 'true'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    {!isMiniapp && <Analytics />}
  </StrictMode>,
)
