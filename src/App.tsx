import { lazy, Suspense, useEffect, useState } from 'react'
import { Scene } from './scene/Scene'
import { Panel } from './ui/Panel'
import { TimeSlider } from './ui/TimeSlider'
import { TopBar } from './ui/TopBar'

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
  if (hash.startsWith('#/editor'))
    return (
      <Suspense fallback={null}>
        <Editor />
      </Suspense>
    )
  return (
    <div className="app">
      <div className="stage">
        <Scene />
        <TopBar />
        <TimeSlider />
        <a className="viewer-link" href="#/editor">
          Plan tracer →
        </a>
      </div>
      <Panel />
    </div>
  )
}
