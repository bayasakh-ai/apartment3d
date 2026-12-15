import { boot } from './boot'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/manrope/600.css'
import '@fontsource/manrope/700.css'
import '@fontsource/manrope/800.css'
import './styles.css'
import './site/site.css'

// Load the project first (texts + 3D model), then the app, which builds its data from it.
boot().then(() => import('./start'))
