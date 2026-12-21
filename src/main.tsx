import { boot } from './boot'
// Public site: Fira Sans Extra Condensed (heads), Fira Sans (labels, controls), Source Serif 4 (reading text).
// All three cover Mongolian Cyrillic (Ө, Ү). Inter stays for the staff tools only.
import '@fontsource/fira-sans-extra-condensed/cyrillic-800.css'
import '@fontsource/fira-sans-extra-condensed/cyrillic-ext-800.css'
import '@fontsource/fira-sans-extra-condensed/latin-800.css'
import '@fontsource/fira-sans/cyrillic-500.css'
import '@fontsource/fira-sans/cyrillic-ext-500.css'
import '@fontsource/fira-sans/latin-500.css'
import '@fontsource/fira-sans/cyrillic-600.css'
import '@fontsource/fira-sans/cyrillic-ext-600.css'
import '@fontsource/fira-sans/latin-600.css'
import '@fontsource-variable/source-serif-4/opsz.css'
import '@fontsource-variable/source-serif-4/opsz-italic.css'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import './tokens.css'
import './base.css'
import './styles.css'
import './site/site.css'

// Load the project first (texts + 3D model), then the app, which builds its data from it.
boot().then(() => import('./start'))
