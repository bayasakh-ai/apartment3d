import { boot } from './boot'
// Public site: Onest (heads, labels and reading text) covers Mongolian Cyrillic (Ө, Ү). Inter stays for the staff tools only.
import '@fontsource-variable/onest'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import './tokens.css'
import './base.css'
import './styles.css'
import './site/site.css'

// Load the project first (texts + 3D model), then the app, which builds its data from it.
boot().then(() => import('./start'))
