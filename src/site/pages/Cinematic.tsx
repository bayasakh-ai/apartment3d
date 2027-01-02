import { useEffect, useRef, useState } from 'react'
import { VIEWER } from '../../route'
import { EXPLORE } from './Explorer'
import { useStore } from '../../store'
import { ApartmentFinder } from '../ApartmentFinder'
import { IconHeart, IconMenu } from '../icons'
import { LayoutGallery } from './LayoutGallery'
import './cinematic.css'
import './selection.css'
import './layout-gallery.css'

const base = '#/p/sample'
const slides = ['f', 'b', 'e']
const render = (id: string) => '/img/renders/' + id + '.jpg'

function Mark() {
  return <a className="cl-mark" href={base} onClick={() => document.querySelector('.cl')?.scrollTo(0, 0)}>
    <svg width="23" height="36" viewBox="0 0 23 36" aria-hidden="true"><path stroke="currentColor" strokeWidth="3.5" d="M2 36V15M8 36V7M14 36V1M20 36V13"/></svg>Delgerekh
  </a>
}

function tourOrigin() {
  try { sessionStorage.setItem('apt3d-tour-from', base) } catch { /* storage disabled */ }
}

export function Cinematic() {
  const lang = useStore(s => s.lang)
  const mn = lang === 'mn'
  const t = (a: string, b: string) => mn ? a : b
  const [index, setIndex] = useState(0)
  const [paused, pause] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [visible, setVisible] = useState(true)
  const hero = useRef<HTMLElement>(null)
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting))
    observer.observe(hero.current!)
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const change = () => { if (motion.matches) pause(true) }
    motion.addEventListener('change', change)
    return () => { observer.disconnect(); motion.removeEventListener('change', change) }
  }, [])
  useEffect(() => {
    if (paused || !visible) return
    const timer = window.setInterval(() => setIndex(i => (i + 1) % slides.length), 25000)
    return () => window.clearInterval(timer)
  }, [paused, visible])
  const type = slides[index].toUpperCase()
  const go = (id: string) => document.getElementById(id)?.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'})
  return <main className="cl" lang={lang}>
    <section ref={hero} className="cl-hero" data-paused={paused || !visible}>
      <div className="cl-photo">
        {slides.map((id,i) => <img key={id} alt="" fetchPriority={i ? 'low' : 'high'} className={i === index ? 'current' : ''} src={render(id+'-living')}/>)}
      </div>
      <header>
        <Mark/>
        <nav>
          <button onClick={() => go('cl-site')}>{t('Хотхоны тухай','Overview')}</button>
          <button onClick={() => go('cl-plan')}>{t('Төлөвлөлт','Layouts')}</button>
          <button onClick={() => go('cl-tour')}>{t('360° аялал','360° tour')}</button>
          <button onClick={() => go('cl-request')}>{t('Холбогдох','Contact')}</button>
        </nav>
        <button className="cl-lang" aria-label={t('Switch to English','Монгол хэл')} onClick={() => useStore.getState().setLang(mn ? 'en':'mn')}>
          {lang.toUpperCase()}<span> / {mn ? 'EN':'MN'}</span>
        </button>
        <button aria-label={t('Цэс','Menu')} onClick={() => useStore.getState().setMenuOpen(true)}><svg width="24" height="16" aria-hidden="true"><path d="M0 4H24M0 12H24" stroke="currentColor" strokeWidth="2"/></svg></button>
      </header>
      <div className="cl-copy">
        <small>{t('Улаанбаатар   /   Жишээ төсөл','Ulaanbaatar   /   Demo project')}</small>
        <h1>{t('Ирээдүйн гэртээ','Welcome to your')}<br/>{t('тавтай морил.','future home.')}</h1>
        <div className="cl-choices">
          <a className="cl-action" href={VIEWER}>{t('3D хотхоноор аялах','Explore in 3D')}</a>
          <a href={base+'/layouts'}>{t('Төлөвлөлтөөр сонгох','Browse layouts')} →</a>
        </div>
      </div>
      <div className="cl-slider">
        <span className="cl-count">0{index+1}<i style={{backgroundSize: (index+1)*100/slides.length+'% 2px'}}/>03</span>
        <span className="cl-caption" aria-live={paused?'polite':'off'}>{t(type+' төрөл   /   Интерьерийн рендер','Type '+type+'   /   Interior render')}</span>
        <button className="cl-play" aria-label={paused?t('Тоглуулах','Play'):t('Түр зогсоох','Pause')} onClick={() => pause(!paused)}><svg width="16" height="16" aria-hidden="true"><path fill="currentColor" d={paused?'M3 1L15 8L3 15Z':'M3 1H6V15H3ZM10 1H13V15H10Z'}/></svg></button>
        {[-1,1].map(step => <button key={step} aria-label={step<0?t('Өмнөх','Previous'):t('Дараах','Next')} onClick={() => {pause(true);setIndex((index+step+slides.length)%slides.length)}}>{step<0?'←':'→'}</button>)}
      </div>
    </section>
    <section id="cl-site" className="cl-grid">
      <figure><img loading="lazy" src="/img/spin/l-03.jpg" alt={t('Хотхоны ерөнхий харагдац','Complex overview')}/><figcaption>{t('Улаанбаатар   /   Жишээ рендер','Ulaanbaatar   /   Illustrative render')}</figcaption></figure>
      <small>01　/　{t('Хотхон','Overview')}</small>
      <h2>{t('Дэлгэрэх хотхон','Delgerekh')}</h2>
      <div>{t('4 байр　·　475 айл','4 buildings　·　475 homes')}</div>
      <p>{t('Хотхоныг эргүүлж үзээд сонирхсон байраа сонгоорой.','Rotate the complex and choose a building.')}</p>
      <div className="cl-building-links">
        <a className="cl-action" href={VIEWER}>{t('3D горимоор сонгох','Choose in 3D')}</a>
        <a href={EXPLORE}>{t('Алхам алхмаар сонгох','Guided selection')} →</a>
      </div>
    </section>
    <section id="cl-plan" className="cl-grid">
      <small>02　/　{t('Төлөвлөлт','Layout')}</small>
      <h2>{t('F төрлийн байр','Type F')}</h2>
      <div>{t('2 өрөө　/　53.97 м²','2 rooms　/　53.97 m²')}</div>
      <img loading="lazy" src="/tours/render-f/plan.jpg" width="1400" height="1716" alt={t('F төрлийн төлөвлөлт','Type F floor plan')}/>
      <p>{t('Тавилгатай жишээ төлөвлөлт','Illustrative furnished plan')}</p>
      <a className="cl-action" onClick={tourOrigin} href={base+'/tour/render-f'}>{t('360° аялал эхлүүлэх','Start 360° tour')}</a>
      <a className="cl-more" href={base+'/layouts'}>{t('Бусад төлөвлөлт үзэх','Explore more layouts')} →</a>
    </section>
    <section id="cl-tour">
      <small>03　/　{t('A төрөл　•　Жишээ рендер','Type A　•　Illustrative render')}</small>
      <h2>{t('Гал тогоо','Kitchen')}</h2>
      <div>{t('3 өрөө　/　84.86 м²','3 rooms　/　84.86 m²')}</div>
      <a className="cl-action" onClick={tourOrigin} href={base+'/tour/render-a/kitchen'}>{t('A төрлөөр аялах','Tour Type A')}</a>
    </section>
    <section id="cl-request">
      <h2>{t('Үзлэгийн хүсэлт','Request a viewing')}</h2>
      <p>{t('Цагийг борлуулалтын баг баталгаажуулна.','The sales team will confirm the time.')}</p>
      <a className="cl-action" href={base+'/contact'}>{t('Үзлэгийн хүсэлт илгээх','Request a viewing')}</a>
    </section>
    <footer><Mark/><a href="#/">Bayasakh3D</a></footer>
  </main>
}

/** The demo catalogue uses the same inventory and viewer links as ProjectPage. */
export function Selection({ layout }: { layout?: string }) {
  const lang = useStore(s => s.lang)
  const saved = useStore(s => s.saved.length)
  const [rooms, setRooms] = useState<number | null>(() => history.state?.finder?.rooms ?? null)
  const mn = lang === 'mn'
  return <main className={layout === undefined ? 'cl catalogue' : 'cl catalogue by-type'} lang={lang}>
    <div className="catalogue-cover">
      <header>
        <Mark/>
        <nav>
          <a href={base}>{mn ? 'Хотхон' : 'Overview'}</a>
          <a href={VIEWER}>{mn ? '3D хотхон' : '3D complex'}</a>
          <a href={base+'/tours'}>{mn ? '360° аялал' : '360° tours'}</a>
          <a href={base+'/contact'}>{mn ? 'Холбогдох' : 'Contact'}</a>
        </nav>
        {layout === undefined && <a className="cl-saved" href="#/saved" aria-label={(mn ? 'Хадгалсан' : 'Saved')+' '+saved}><IconHeart size={19}/>{saved}</a>}
        <button className="cl-lang" aria-label={mn ? 'Switch to English' : 'Монгол хэл'} onClick={() => useStore.getState().setLang(mn ? 'en' : 'mn')}>{lang.toUpperCase()}</button>
        <button aria-label={mn ? 'Цэс' : 'Menu'} onClick={() => useStore.getState().setMenuOpen(true)}><IconMenu size={24}/></button>
      </header>
      <small><a href={base}>{mn ? 'Дэлгэрэх хотхон' : 'Delgerekh'}</a> / {mn ? 'Жишээ төсөл' : 'Demo project'}</small>
      <h1>{mn ? 'Орон сууц сонгох' : 'Choose an apartment'}</h1>
    </div>
    <nav className="layout-nav" aria-label={mn ? 'Харагдац' : 'Browse by'}>
      <a href={base+'/layouts'} aria-current={layout !== undefined ? 'page' : undefined}>{mn ? 'Төлөвлөлтөөр' : 'By layout'}</a>
      <a href={base+'/apartments'} aria-current={layout === undefined ? 'page' : undefined}>{mn ? 'Бүх орон сууц' : 'All apartments'}</a>
    </nav>
    {layout === undefined ? <ApartmentFinder cinematic rooms={rooms} setRooms={setRooms}/>
      : <LayoutGallery slot={layout} base={base} />}
    <footer><a href={base}>← {mn ? 'Хотхон руу буцах' : 'Back to overview'}</a><a href={base+'/contact'}>{mn ? 'Холбогдох' : 'Contact'} →</a></footer>
  </main>
}
