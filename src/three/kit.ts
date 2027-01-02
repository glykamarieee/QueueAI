import * as THREE from "three"
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js"

export const hasWebGL = () => { try { return !!document.createElement("canvas").getContext("webgl2") } catch { return false } }
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const smooth = (t: number) => { const x = clamp(t); return x * x * (3 - 2 * x) }

/** Renderer, soft studio light and camera shared by the ticket scene and the robot. */
export function setup(canvas: HTMLCanvasElement, fov: number) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" })
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.localClippingEnabled = true
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 60)
  const maker = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment()
  scene.environment = maker.fromScene(room, 0.04).texture; maker.dispose(); room.dispose()
  const sun = new THREE.DirectionalLight("#ffffff", 1.6); sun.position.set(3, 6, 6); scene.add(sun)
  const light = (dark: boolean) => { scene.environmentIntensity = dark ? 0.45 : 0.6; sun.intensity = dark ? 1.2 : 1.7 }
  return { renderer, scene, camera, light, dispose() {
    scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); for (const m of [o.material].flat() as THREE.MeshStandardMaterial[]) { m.map?.dispose(); m.dispose() } } })
    scene.environment?.dispose(); renderer.dispose()
  } }
}
/** A soft dark spot that seats an object on the ground. */
export function shadow(size: number, strength = 0.34) {
  const c = document.createElement("canvas"); c.width = c.height = 128
  const g = c.getContext("2d")!, r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  r.addColorStop(0, `rgba(12,30,74,${strength})`); r.addColorStop(0.5, `rgba(12,30,74,${strength * 0.35})`); r.addColorStop(1, "rgba(12,30,74,0)")
  g.fillStyle = r; g.fillRect(0, 0, 128, 128)
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size * 0.62), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false }))
  m.rotation.x = -Math.PI / 2
  return m
}
/** Runs only while something is moving, so a still page costs no battery. `step` returns true while it needs another frame. */
export function loop(step: (dt: number) => boolean) {
  let id = 0, last = 0
  const tick = (now: number) => { const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; id = step(dt) ? requestAnimationFrame(tick) : 0 }
  return { wake() { if (!id) { last = performance.now(); id = requestAnimationFrame(tick) } }, stop() { cancelAnimationFrame(id); id = 0 } }
}
