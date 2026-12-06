import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/tokens.css'
import './styles/base.css'
import { ChunkErrorBoundary } from './components/organisms/ChunkErrorBoundary/ChunkErrorBoundary'
import { PageAnalytics } from './PageAnalytics'
import { PAUSED } from './lib/paused'

// While ORCA is paused (lib/paused.ts), every address shows the paused page and nothing calls the server.
// Otherwise /status is public and loads on its own, without the sign-in gate or the app's code; everything else is
// the app. While a chunk loads, the static splash in index.html stays on screen (each removes it when it mounts). If
// the chunk cannot load, the boundary removes the splash so its Reload message is not hidden behind it.
const isStatus = window.location.pathname.replace(/\/+$/, '') === '/status'
const App = lazy(() => import('./App').then((m) => ({ default: m.App })))
const StatusPage = lazy(() => import('./StatusPage').then((m) => ({ default: m.StatusPage })))
const PausedPage = lazy(() => import('./PausedPage').then((m) => ({ default: m.PausedPage })))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ChunkErrorBoundary onError={() => document.getElementById('boot')?.remove()}>
      <Suspense fallback={null}>{PAUSED ? <PausedPage since={PAUSED} /> : isStatus ? <StatusPage /> : <App />}</Suspense>
    </ChunkErrorBoundary>
    <PageAnalytics />
  </StrictMode>,
)
