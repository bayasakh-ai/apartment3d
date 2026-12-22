// The rendered neighbourhood around the live 3D model, from the same Blender scene as the spin
// pictures (tools/render/city.py + city_extra.py):
//   ground.jpg  straight-down picture, 700 m × 700 m, centred on the site
//   skyline.jpg 360° panorama from 33 m above the middle of the site
// The panorama is projected back onto the ground and a far dome, so streets keep their real places.
import { useTexture } from '@react-three/drei'
import { useEffect, useMemo } from 'react'
import { CircleGeometry, Color, LinearFilter, Mesh, PlaneGeometry, ShaderMaterial, SphereGeometry, SRGBColorSpace } from 'three'

const EYE = 33
const FAR = 1500
const GROUND = 700

const vert = /* glsl */ `
varying vec3 vW; varying vec2 vUv;
void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`

const skyFrag = /* glsl */ `
uniform sampler2D map; uniform vec3 tint; varying vec3 vW;
void main() {
  vec3 d = normalize(vW - vec3(0.0, ${EYE.toFixed(1)}, 0.0));
  // the panorama's middle column looks north (-z)
  vec2 uv = vec2(0.5 + atan(d.x, -d.z) / 6.2831853, 0.5 + asin(clamp(d.y, -1.0, 1.0)) / 3.14159265);
  gl_FragColor = vec4(texture2D(map, uv).rgb * tint, 1.0);
  #include <colorspace_fragment>
}`

const groundFrag = /* glsl */ `
uniform sampler2D map; uniform vec3 tint; varying vec2 vUv;
void main() {
  float a = 1.0 - smoothstep(0.36, 0.49, length(vUv - 0.5));
  gl_FragColor = vec4(texture2D(map, vUv).rgb * tint, a);
  #include <colorspace_fragment>
}`

export function CityBackdrop({ night, low }: { night: number; low: boolean }) {
  const [sky, ground] = useTexture([low ? '/img/spin/skyline-2k.jpg' : '/img/spin/skyline.jpg', low ? '/img/spin/ground-2k.jpg' : '/img/spin/ground.jpg'], (t) => {
    for (const x of Array.isArray(t) ? t : [t]) {
      x.colorSpace = SRGBColorSpace
      x.anisotropy = 8
    }
  })
  const parts = useMemo(() => {
    // mipmaps would draw a line where the panorama's two ends meet
    sky.generateMipmaps = false
    sky.minFilter = LinearFilter
    const skyMat = new ShaderMaterial({ vertexShader: vert, fragmentShader: skyFrag, uniforms: { map: { value: sky }, tint: { value: new Color(1, 1, 1) } }, side: 2 })
    const groundMat = new ShaderMaterial({ vertexShader: vert, fragmentShader: groundFrag, uniforms: { map: { value: ground }, tint: { value: new Color(1, 1, 1) } }, transparent: true, depthWrite: false })
    const flat = new CircleGeometry(FAR, 64).rotateX(-Math.PI / 2)
    const dome = new SphereGeometry(FAR, 64, 24, 0, Math.PI * 2, 0, Math.PI / 2)
    const plane = new PlaneGeometry(GROUND, GROUND).rotateX(-Math.PI / 2)
    const floor = new Mesh(flat, skyMat)
    floor.position.y = -0.6
    const roof = new Mesh(dome, skyMat)
    roof.position.y = -0.6
    const near = new Mesh(plane, groundMat)
    near.position.y = -0.05
    near.renderOrder = -5
    // scenery: clicks and hovers go straight past it
    for (const m of [floor, roof, near]) m.raycast = () => {}
    return { all: [floor, roof, near], skyMat, groundMat, geos: [flat, dome, plane] }
  }, [sky, ground])
  useEffect(() => () => (parts.geos.forEach((g) => g.dispose()), parts.skyMat.dispose(), parts.groundMat.dispose()), [parts])

  // evening and night: the same picture, darker and bluer
  const tint = new Color(1, 1, 1).lerp(new Color(0.07, 0.09, 0.17), night)
  parts.skyMat.uniforms.tint.value.copy(tint)
  parts.groundMat.uniforms.tint.value.copy(tint)
  return (
    <>
      {parts.all.map((m) => (
        <primitive key={m.uuid} object={m} />
      ))}
    </>
  )
}
