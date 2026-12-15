/** "Nest3D" word mark: ink (or white) text with a brass "3D". */
export function Logo({ size = 22 }: { size?: number }) {
  return (
    <a className="logo" href="#/" style={{ fontSize: size }} aria-label="Nest3D">
      Nest<span>3D</span>
    </a>
  )
}
