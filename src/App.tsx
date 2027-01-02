import { Explorer, EXPLORE } from './site/pages/Explorer'
import { Cinematic, Selection } from './site/pages/Cinematic'
import { lazy, Suspense, useEffect, useState } from 'react'
import { DEFAULT_PROJECT, findProject } from './content/site'
import { useT } from './i18n'
import { isViewerHash } from './route'
import { SiteHeader, TabBar } from './site/Nav'
import { SideMenu } from './site/SideMenu'
import { SavedPage } from './site/pages/SavedPage'
import { useStore } from './store'
import { AboutPage } from './site/pages/AboutPage'
import { ContactPage } from './site/pages/ContactPage'
import { HomePage } from './site/pages/HomePage'
import { ProjectPage } from './site/pages/ProjectPage'
import { SettingsSheet } from './site/Settings'
import { MiniMap } from './ui/MiniMap'
import { Panel } from './ui/Panel'
import { SceneLabels } from './ui/SceneLabels'
import { TimeSlider } from './ui/TimeSlider'
import { TopBar } from './ui/TopBar'

// The 3D engine (three.js) is the heavy part: load it only when the viewer opens.
import { SceneBoundary } from './ui/SceneBoundary'
const TourPage = lazy(() => import('./tour/TourPage').then((m) => ({ default: m.TourPage })))
const Scene = lazy(() => import('./scene/Scene'))
const ImportPage = lazy(() => import('./import/ImportPage').then((m) => ({ default: m.ImportPage })))
const QrPage = lazy(() => import('./qr/QrPage').then((m) => ({ default: m.QrPage })))
const AdminPage = lazy(() => import('./admin/AdminPage').then((m) => ({ default: m.AdminPage })))
const Editor = lazy(() => import('./editor/Editor').then((m) => ({ default: m.Editor })))
const ReservePage = lazy(() => import('./site/pages/ReservePage').then((m) => ({ default: m.ReservePage })))

function useHash() {
  const [hash, setHash] = useState(window.location.hash)
  useEffect(() => {
    const on = () => setHash(window.location.hash)
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return hash
}

function Viewer({ protectedView }: { protectedView: boolean }) {
  const t = useT()
  const scene = (
    <Suspense fallback={<div className="loading"><div className="spinner" /><span>{t('loading')}</span></div>}>
      <Scene />
    </Suspense>
  )
  const viewer = (
    <div className="app">
      <div className="stage">
        {protectedView ? scene : <SceneBoundary label={t('sceneError')} retry={t('retry')}>{scene}</SceneBoundary>}
        <SceneLabels />
        <TopBar />
        <MiniMap />
        <TimeSlider />
        <MapCredit />
      </div>
      <Panel />
    </div>
  )
  if (!protectedView) return viewer
  return (
    <SceneBoundary label={t('sceneError')} retry={t('retry')} fallback={retry => <Explorer failed retry={retry} />}>
      {viewer}
    </SceneBoundary>
  )
}

/** Attribution required by the satellite imagery provider. */
function MapCredit() {
  const credit = useStore((s) => s.mapCredit)
  return credit ? <div className="map-credit">{credit}</div> : null
}

/** Public pages share the floating navigation and the settings sheet. */
function PublicPage({ hash }: { hash: string }) {
  let page: React.ReactNode
  const classic = new URLSearchParams(location.search).get('design') === 'classic'
  const gallery = hash.match(/^#\/p\/sample\/layouts(?:\/([a-z]))?\/?$/i)
  const explore = hash === EXPLORE || hash.startsWith(EXPLORE + '/')
  const cinematic = !classic && DEFAULT_PROJECT.slug === 'sample' && DEFAULT_PROJECT.sampleData &&
    (explore || gallery !== null || /^#\/p\/sample(?:\/apartments)?\/?$/.test(hash))
  const project = hash.match(/^#\/p\/([^/]+)(?:\/(?:apartments|tours|mortgage|contact))?\/?$/)
  const reserve = hash.match(/^#\/p\/([^/]+)\/reserve\/([^/]+)\/([^/]+)/)
  if (isViewerHash(hash)) page = <Viewer protectedView={!classic && DEFAULT_PROJECT.slug === 'sample' && !!DEFAULT_PROJECT.sampleData} />
  else if (explore && cinematic) page = <Explorer path={hash.slice(EXPLORE.length)} />
  else if (explore) page = <ProjectPage project={DEFAULT_PROJECT} />
  else if (reserve) page = <Suspense fallback={null}><ReservePage building={decodeURIComponent(reserve[2])} unit={decodeURIComponent(reserve[3])} /></Suspense>
  else if (cinematic && gallery) page = <Selection key={hash} layout={gallery[1]?.toUpperCase() ?? ''} />
  else if (cinematic) page = hash.includes('/apartments') ? <Selection key="all" /> : <Cinematic />
  else if (gallery) page = <ProjectPage project={DEFAULT_PROJECT} />
  else if (project) page = <ProjectPage project={findProject(project[1]) ?? DEFAULT_PROJECT} />
  else if (hash.startsWith('#/about')) page = <AboutPage />
  else if (hash.startsWith('#/contact')) page = <ContactPage />
  else if (hash.startsWith('#/saved')) page = <SavedPage />
  else page = <HomePage />
  return (
    <div className={`shell ${isViewerHash(hash) ? 'in-viewer' : 'in-page'}`}>
      {page}
      {!cinematic && <SiteHeader hash={hash} />}
      {!cinematic && <TabBar hash={hash} />}
      <SideMenu hash={hash} />
      <SettingsSheet />
    </div>
  )
}

/** Where a tour's back button goes: the apartment it was opened from, else the project page. */
function tourBack(project: string) {
  try {
    const from = sessionStorage.getItem('apt3d-tour-from')
    if (from && from.startsWith(`#/p/${project}`)) return from
  } catch {
    /* ignore */
  }
  return `#/p/${project}`
}

export default function App() {
  const hash = useHash()
  // new page: start at the top (the viewer keeps its own state)
  useEffect(() => {
    if (!isViewerHash(hash)) document.querySelector('.page')?.scrollTo(0, 0)
  }, [hash])

  // colour theme: the staff tools keep their original dark look
  const theme = useStore((s) => s.settings.theme)
  const isTool = /^#\/(admin|qr|import|editor)/.test(hash)
  useEffect(() => {
    const v = isTool ? 'tool' : theme
    document.documentElement.dataset.theme = v
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', v === 'tool' ? '#121417' : '#1C1F2A')
  }, [isTool, theme])

  const tool = (el: React.ReactNode) => <Suspense fallback={null}>{el}</Suspense>
  if (hash.startsWith('#/admin')) return tool(<AdminPage />)
  if (hash.startsWith('#/qr')) return tool(<QrPage />)
  if (hash.startsWith('#/import')) return tool(<ImportPage />)
  if (hash.startsWith('#/editor')) return tool(<Editor />)
  // 360° tour: #/p/<project>/tour/<tour>[/<scene>]
  const tour = hash.match(/^#\/p\/([a-z0-9-]+)\/tour\/([a-z0-9-]+)(?:\/([a-z0-9-]+))?/)
  if (tour) return tool(<TourPage tourId={tour[2]} sceneId={tour[3]} back={tourBack(tour[1])} />)
  return <PublicPage hash={hash} />
}
