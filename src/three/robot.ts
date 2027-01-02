import * as THREE from "three"
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js"
import { lerp, loop, setup, shadow } from "./kit"

export type Mood = "idle" | "think" | "happy" | "sorry"
/** The helper: a small glossy robot holding a ticket. It follows the pointer, blinks, and shows what it is doing. */
export function createRobot(canvas: HTMLCanvasElement, { dark, still }: { dark: boolean; still?: boolean }) {
  const k = setup(canvas, 28), { renderer, scene, camera } = k
  camera.position.set(0, 0.35, 7); camera.lookAt(0, 0.04, 0); k.light(dark)
  const shell = new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.12 }), blue = new THREE.MeshPhysicalMaterial({ color: "#2460f5", roughness: 0.3, clearcoat: 0.8 })
  const glass = new THREE.MeshPhysicalMaterial({ color: "#0b1630", roughness: 0.12, clearcoat: 1 }), glow = new THREE.MeshStandardMaterial({ color: "#8fd0ff", emissive: "#5fb4ff", emissiveIntensity: 1.5 }), lamp = new THREE.MeshStandardMaterial({ color: "#ffb020", emissive: "#ffb020", emissiveIntensity: 0.7 })
  const add = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); to.add(o); return o }

  const bot = new THREE.Group(), head = new THREE.Group(), body = new THREE.Group(); scene.add(bot); bot.add(body, head)
  add(head, new RoundedBoxGeometry(1.72, 1.3, 1.25, 10, 0.5), shell)
  add(head, new RoundedBoxGeometry(1.38, 0.86, 0.3, 8, 0.15), glass, 0, -0.02, 0.53)
  for (const side of [-1, 1]) add(head, new THREE.CylinderGeometry(0.25, 0.25, 0.2, 36), blue, side * 0.9, 0, 0).rotation.z = Math.PI / 2
  add(head, new THREE.CylinderGeometry(0.035, 0.05, 0.3, 16), shell, 0, 0.76, 0)
  const tip = add(head, new THREE.SphereGeometry(0.12, 24, 20), lamp, 0, 0.98, 0)
  const eyes = [-1, 1].map((s) => add(head, new THREE.CapsuleGeometry(0.085, 0.14, 8, 18), glow, s * 0.3, 0.03, 0.69))
  const mouth = add(head, new THREE.TorusGeometry(0.13, 0.026, 10, 24, Math.PI), glow, 0, -0.17, 0.69); mouth.rotation.z = Math.PI
  head.position.y = 0.42

  add(body, new THREE.LatheGeometry([[0, -0.62], [0.24, -0.6], [0.46, -0.42], [0.56, -0.12], [0.5, 0.14], [0.32, 0.26], [0, 0.28]].map(([x, y]) => new THREE.Vector2(x, y)), 48), shell, 0, -0.56, 0)
  const badge = add(body, new THREE.SphereGeometry(0.14, 24, 16), blue, 0, -0.55, 0.49); badge.scale.z = 0.35
  const hand = new THREE.SphereGeometry(0.17, 28, 22), left = add(bot, hand, shell, -0.86, -0.66, 0.2), right = add(bot, hand, shell, 0.86, -0.6, 0.3)
  const ticket = new THREE.Group(); right.add(ticket); ticket.position.set(0.1, 0.3, 0.06); ticket.rotation.set(0, -0.25, -0.2)
  add(ticket, new RoundedBoxGeometry(0.4, 0.32, 0.035, 4, 0.017), blue, 0, 0.16, 0); add(ticket, new RoundedBoxGeometry(0.4, 0.3, 0.035, 4, 0.017), shell, 0, -0.15, 0)
  const line = new THREE.MeshStandardMaterial({ color: "#9fb2d4" }); add(ticket, new THREE.BoxGeometry(0.24, 0.035, 0.01), line, 0, -0.1, 0.02); add(ticket, new THREE.BoxGeometry(0.15, 0.035, 0.01), line, -0.045, -0.19, 0.02)
  const floor = shadow(2.1, 0.3); floor.position.y = -1.42; scene.add(floor)

  let mood: Mood = "idle", since = 0, t = 0, px = 0, py = 0, rx = 0, ry = 0, tilt = 0, wide = 0, w = 0, h = 0
  function step(dt: number) {
    t += dt; since += dt
    if (mood === "happy" && since > 1.6) { mood = "idle"; since = 0 }
    const e = still ? 1 : 1 - Math.exp(-dt * 8), think = mood === "think", happy = mood === "happy", sorry = mood === "sorry"
    ry = lerp(ry, think ? Math.sin(t * 1.6) * 0.45 : px * 0.55, e); rx = lerp(rx, think ? -0.2 : sorry ? 0.22 : py * 0.3, e); tilt = lerp(tilt, think ? 0.12 : sorry ? -0.14 : 0, e); wide = lerp(wide, happy ? 1 : 0, e)
    bot.position.y = Math.sin(t * 1.7) * 0.06 + (happy ? Math.abs(Math.sin(since * 7)) * 0.2 * Math.max(0, 1 - since / 1.4) : 0)
    bot.rotation.y = ry * 0.3; head.rotation.set(rx, ry, tilt); head.position.y = 0.42 + Math.sin(t * 1.7 + 0.5) * 0.02
    // A quick blink every few seconds. Happy eyes are half closed.
    const b = t % 3.7, blink = b < 0.14 ? Math.abs(b - 0.07) / 0.07 : 1
    eyes.forEach((o, i) => { o.scale.set(1 + wide * 0.25, Math.max(0.1, blink * (1 - wide * 0.45)), 1); o.position.x = (i ? 0.3 : -0.3) + ry * 0.12; o.position.y = 0.03 - rx * 0.16 })
    mouth.scale.set(1 + wide * 0.5, think ? 0.15 : 1 + wide * 0.4, 1); mouth.rotation.z = sorry ? 0 : Math.PI; mouth.position.y = sorry ? -0.27 : -0.17
    left.position.set(-0.86, -0.66 + Math.sin(t * 1.7 + 1) * 0.05 + wide * 0.5, 0.2); right.position.set(0.86, -0.6 + Math.sin(t * 1.7 + 2) * 0.05 + wide * 0.35, 0.3)
    lamp.emissiveIntensity = think ? 0.6 + Math.sin(t * 9) * 0.6 : 0.5; tip.scale.setScalar(think ? 1 + Math.sin(t * 9) * 0.12 : 1)
    floor.scale.setScalar(1 - bot.position.y * 0.5)
    renderer.render(scene, camera)
    return !document.hidden
  }
  const run = loop(step), wake = () => { if (!document.hidden) run.wake() }
  document.addEventListener("visibilitychange", wake)
  return {
    size() { const r = canvas.getBoundingClientRect(); if (!r.width || (r.width === w && r.height === h)) return; w = r.width; h = r.height; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); run.wake() },
    mood(m: Mood) { mood = m; since = 0; wake() },
    /** Where to look, from -1 to 1 in both directions. */ look(x: number, y: number) { px = x; py = y },
    theme(d: boolean) { k.light(d) },
    shot() { t = 1; px = -0.35; py = 0.1; step(0.016); return canvas.toDataURL("image/png") },
    dispose() { document.removeEventListener("visibilitychange", wake); run.stop(); k.dispose() },
  }
}
export type Robot = ReturnType<typeof createRobot>
