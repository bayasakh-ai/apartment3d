import { lazy, Suspense, useEffect, useState } from 'react'
import { useT } from './i18n'
import { Panel } from './ui/Panel'
import { TimeSlider } from './ui/TimeSlider'
import { MiniMap } from './ui/MiniMap'
import { SceneLabels } from './ui/SceneLabels'
import { TopBar } from './ui/TopBar'

// The 3D engine (three.js) is the heavy part: load it after the page is visible.
const Scene = lazy(() => import('./scene/Scene'))
const ImportPage = lazy(() => import('./import/ImportPage').then((m) => ({ default: m.ImportPage })))
const QrPage = lazy(() => import('./qr/QrPage').then((m) => ({ default: m.QrPage })))
const AdminPage = lazy(() => import('./admin/AdminPage').then((m) => ({ default: m.AdminPage })))
const Editor = lazy(() => import('./editor/Editor').then((m) => ({ default: m.Editor })))

function useHash() {
  const [hash, setHash] = useState(window.location.hash)
  useEffect(() => {
    const on = () => setHash(window.location.hash)
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return hash
}

export default function App() {
  const hash = useHash()
  const t = useT()
  if (hash.startsWith('#/admin'))
    return (
      <Suspense fallback={null}>
        <AdminPage />
      </Suspense>
    )
  if (hash.startsWith('#/qr'))
    return (
      <Suspense fallback={null}>
        <QrPage />
      </Suspense>
    )
  if (hash.startsWith('#/import'))
    return (
      <Suspense fallback={null}>
        <ImportPage />
      </Suspense>
    )
  if (hash.startsWith('#/editor'))
    return (
      <Suspense fallback={null}>
        <Editor />
      </Suspense>
    )
  return (
    <div className="app">
      <div className="stage">
        <Suspense
          fallback={
            <div className="loading">
              <div className="spinner" />
              <span>{t('loading')}</span>
            </div>
          }
        >
          <Scene />
        </Suspense>
        <SceneLabels />
        <TopBar />
        <MiniMap />
        <TimeSlider />
        <a className="viewer-link" href="#/import">
          {t('importPlan')}
        </a>
      </div>
      <Panel />
    </div>
  )
}
