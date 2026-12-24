import { DEFAULT_PROJECT } from '../content/site'
import { useL } from './useL'

/** "Bayasakh3D" word mark, set in the condensed head face. */
export function Logo({ size }: { size?: number }) {
  return (
    <a className="wordmark" href="#/" style={size ? { fontSize: size } : undefined} aria-label="Bayasakh3D">
      Bayasakh3D
    </a>
  )
}

/** In the showroom the project carries its own name; Bayasakh3D is credited in the footer. */
export function ProjectMark() {
  const l = useL()
  return (
    <a className="wordmark" href={`#/p/${DEFAULT_PROJECT.slug}`}>
      {DEFAULT_PROJECT.logo && <img className="project-mark" src={DEFAULT_PROJECT.logo.mark} alt="" />}
      {l(DEFAULT_PROJECT.name)}
    </a>
  )
}
