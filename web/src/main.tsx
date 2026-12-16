import ReactDOM from 'react-dom/client'
import { App } from './app/providers'
import { withBasePath } from './shared/lib/base-path'
import { isCasdoorSilentCallbackFrame, isCasdoorSilentCallbackPath, postCasdoorSilentResult } from './features/auth/casdoor-silent-login'
import './i18n/config'
import './index.css'

/**
 * Main React entry point.
 *
 * Runtime configuration is loaded earlier in `bootstrap.ts`; this file only mounts the configured
 * application tree.
 */
if (isCasdoorSilentCallbackPath()) {
  void postCasdoorSilentResult().then((authenticated) => {
    if (isCasdoorSilentCallbackFrame()) return
    window.location.replace(withBasePath(authenticated ? '/' : '/login'))
  })
} else {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <App />,
  )
}
