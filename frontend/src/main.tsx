import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/tokens.css'
import './styles/base.css'
import { ChunkErrorBoundary } from './components/organisms/ChunkErrorBoundary/ChunkErrorBoundary'
import { PageAnalytics } from './PageAnalytics'

// /status is public and loads on its own, without the sign-in gate or the app's code. Everything else is the app.
// While either chunk loads, the static splash in index.html stays on screen (each removes it when it mounts). If the
// chunk cannot load, the boundary removes the splash so its Reload message is not hidden behind it.
const isStatus = window.location.pathname.replace(/\/+$/, '') === '/status'
const App = lazy(() => import('./App').then((m) => ({ default: m.App })))
const StatusPage = lazy(() => import('./StatusPage').then((m) => ({ default: m.StatusPage })))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ChunkErrorBoundary onError={() => document.getElementById('boot')?.remove()}>
      <Suspense fallback={null}>{isStatus ? <StatusPage /> : <App />}</Suspense>
    </ChunkErrorBoundary>
    <PageAnalytics />
  </StrictMode>,
)
