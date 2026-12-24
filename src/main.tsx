// First: whatever goes wrong from here on is written down (Altro › Stato).
import './diagnostics/log'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { missingConfigKeys } from './firebase/config'
import { followKeyboard } from './lib/keyboard'
import { platform } from './lib/platform'
import { ConfigMissingScreen } from './screens/ConfigMissingScreen'
import './styles/global.css'
// Keeps the theme in step with the phone when "Come il telefono" is chosen.
import './theme/theme'

followKeyboard()
// An installed app asks to keep its data when the phone runs out of space (offline saves live there).
if (platform.installed) navigator.storage?.persist?.().catch(() => undefined)

const root = createRoot(document.getElementById('root')!)

if (missingConfigKeys.length > 0) {
  root.render(<ConfigMissingScreen keys={missingConfigKeys} />)
} else {
  // Firebase is initialized on import: load it only with a valid config.
  const [{ App }, { AuthProvider }] = await Promise.all([
    import('./App'),
    import('./auth/AuthProvider'),
  ])
  root.render(
    <StrictMode>
      <AuthProvider>
        <App />
      </AuthProvider>
    </StrictMode>,
  )
}
