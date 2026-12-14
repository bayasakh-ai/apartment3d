import { Scene } from './scene/Scene'
import { Panel } from './ui/Panel'
import { TimeSlider } from './ui/TimeSlider'
import { TopBar } from './ui/TopBar'

export default function App() {
  return (
    <div className="app">
      <div className="stage">
        <Scene />
        <TopBar />
        <TimeSlider />
      </div>
      <Panel />
    </div>
  )
}
