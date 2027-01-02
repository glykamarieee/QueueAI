import * as THREE from "three"
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js"
import { clamp, lerp, loop, setup, shadow, smooth } from "./kit"

/** One moment of the story. Lengths are in scene units; the ticket is 2.2 wide and 3.5 tall. */
export type Pose = {
  x: number; y: number; z: number; rx: number; ry: number; rz: number; size: number
  /** 0 inside the printer, 1 fully printed. */ print: number; /** The printer slot, 0 hidden. */ slot: number
  /** The line of people: 0 below the picture, 1 standing. */ line: number; lineX: number; lineY: number; lineSize: number
  /** How many people have been served, 0 to 3. */ served: number; /** 1 when it is your turn. */ call: number; /** 1 when stamped. */ done: number
}
const REST: Pose = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, size: 1, print: 1, slot: 0, line: 0, lineX: 0, lineY: -2.1, lineSize: 1, served: 0, call: 0, done: 0 }
export const pose = (p: Partial<Pose>): Pose => ({ ...REST, ...p })
export const between = (a: Pose, b: Pose, t: number) => Object.fromEntries(Object.keys(a).map((k) => [k, lerp(a[k as keyof Pose], b[k as keyof Pose], t)])) as Pose

const W = 2.2, H = 3.5, TEAR = 0.05
function ticketShape() {
  const s = new THREE.Shape(), w = W / 2, h = H / 2, r = 0.26, n = 0.15, teeth = 9, step = W / teeth
  s.moveTo(-w + r, h); s.lineTo(w - r, h); s.absarc(w - r, h - r, r, Math.PI / 2, 0, true)
  s.lineTo(w, TEAR + n); s.absarc(w, TEAR, n, Math.PI / 2, Math.PI * 1.5, false); s.lineTo(w, -h)
  for (let i = 0; i < teeth; i++) { const x = w - step * (i + 0.5); s.lineTo(x + step * 0.36, -h); s.absarc(x, -h, step * 0.36, 0, Math.PI, false) }
  s.lineTo(-w, -h); s.lineTo(-w, TEAR - n); s.absarc(-w, TEAR, n, -Math.PI / 2, Math.PI / 2, false)
  s.lineTo(-w, h - r); s.absarc(-w + r, h - r, r, Math.PI, Math.PI / 2, true)
  return s
}
const PX = 340
/** Draws the printed side of the ticket. */
function paint(g: CanvasRenderingContext2D, font: string, ahead: number, call: number, done: number) {
  const w = W * PX, h = H * PX, tear = (H / 2 - TEAR) * PX, pad = 74
  const f = (weight: number, size: number) => { g.font = `${weight} ${size}px ${font}` }
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, w, h)
  g.fillStyle = "#2460f5"; g.fillRect(0, 0, w, tear)
  if (call > 0) { g.globalAlpha = call; g.fillStyle = "#ffb020"; g.fillRect(0, 0, w, tear); g.globalAlpha = 1 }
  const on = call > 0.5 ? "#2b1b00" : "#ffffff"
  g.textBaseline = "alphabetic"; g.letterSpacing = "-1px"; g.fillStyle = on; f(700, 42); g.fillText("Riverside Clinic", pad, 118); f(400, 42); g.fillText("Consultation", pad, 172)
  g.letterSpacing = "-14px"; f(800, 236); g.fillText("B-042", pad - 12, tear - 78)
  g.strokeStyle = "#cfd9ea"; g.lineWidth = 6; g.setLineDash([20, 18]); g.beginPath(); g.moveTo(70, tear); g.lineTo(w - 60, tear); g.stroke(); g.setLineDash([])
  g.fillStyle = "#0e1b33"; g.letterSpacing = "-3px"; f(700, 74)
  g.fillText(done > 0 ? "Visit complete" : call > 0.5 ? "Go to Counter 2" : ahead === 0 ? "You are next" : `${ahead} ${ahead === 1 ? "person" : "people"} ahead`, pad, tear + 142)
  g.fillStyle = "#51607a"; g.letterSpacing = "-1px"; f(400, 44)
  g.fillText(done > 0 ? "Thank you for waiting" : call > 0.5 ? "It is your turn now" : ahead === 0 ? "Please stay close by" : `About ${ahead * 5} to ${ahead * 7} min`, pad, tear + 208)
  for (let i = 0; i < 4; i++) { const full = call > 0.5 || done > 0 || i < 4 - ahead, x = pad + i * ((w - pad * 2 + 16) / 4); g.fillStyle = full ? (call > 0.5 ? "#ffb020" : "#2460f5") : "#e3eaf5"; g.beginPath(); g.roundRect(x, tear + 262, (w - pad * 2 + 16) / 4 - 16, 18, 9); g.fill() }
  g.fillStyle = "#0e1b33"; let x = pad
  for (let i = 0; x < w - pad - 8; i++) { const bar = [5, 9, 4, 12, 5, 7, 15, 4, 8, 5, 11][i % 11]; g.fillRect(x, tear + 336, Math.min(bar, w - pad - x), 112); x += bar + [7, 5, 9, 6, 8][i % 5] }
  if (done > 0) {
    g.save(); g.translate(w * 0.735, 150); g.rotate(0.13); const z = lerp(1.5, 0.78, smooth(done)); g.scale(z, z); g.globalAlpha = smooth(done * 1.6)
    g.fillStyle = "#ffffff"; g.strokeStyle = "#0b8a5c"; g.lineWidth = 16; g.beginPath(); g.roundRect(-205, -96, 410, 192, 34); g.fill(); g.stroke()
    g.fillStyle = "#0b8a5c"; g.textAlign = "center"; g.letterSpacing = "-5px"; f(800, 138); g.fillText("Done", 0, 48); g.restore()
  }
}
/** You are the fourth in line, in the product blue. The rest are quieter. */
const COLORS = ["#8fc6ff", "#54d6a8", "#ff9384", "#1f5cf2", "#b7c4ff"], YOU = 3
function person(color: string) {
  const p = new THREE.Group(), m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.25 })
  const body = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.33, 0], [0.385, 0.03], [0.4, 0.09], [0.4, 0.45], [0.37, 0.66], [0.29, 0.83], [0.17, 0.92], [0, 0.95]].map(([x, y]) => new THREE.Vector2(x, y)), 40), m)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.29, 36, 28), m); head.position.y = 1.2
  const s = shadow(1.7); s.position.y = 0.004
  p.add(body, head, s)
  return p
}

export function createStage(canvas: HTMLCanvasElement, { dark, still }: { dark: boolean; still?: boolean }) {
  const k = setup(canvas, 32), { renderer, scene, camera } = k
  camera.position.set(0, 0.25, 11); camera.lookAt(0, 0, 0); k.light(dark)
  const font = getComputedStyle(document.body).fontFamily

  const ticket = new THREE.Group(), cut = new THREE.Plane(new THREE.Vector3(0, -1, 0), 100), shape = ticketShape()
  const paper = new THREE.MeshPhysicalMaterial({ color: "#f3f7ff", roughness: 0.6, clippingPlanes: [cut] })
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.016, bevelSegments: 3, curveSegments: 20 }), paper); body.position.z = -0.025
  const art = document.createElement("canvas"); art.width = W * PX; art.height = H * PX
  const pen = art.getContext("2d")!, map = new THREE.CanvasTexture(art); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8
  const flat = new THREE.ShapeGeometry(shape, 20), at = flat.attributes.position, uv = flat.attributes.uv
  for (let i = 0; i < at.count; i++) uv.setXY(i, at.getX(i) / W + 0.5, at.getY(i) / H + 0.5)
  const front = new THREE.Mesh(flat, new THREE.MeshStandardMaterial({ map, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: 0.56, color: "#a9a9a9", roughness: 0.85, envMapIntensity: 0.75, clippingPlanes: [cut] })); front.position.z = 0.045
  // A blurred copy of the outline behind the paper, so white paper still stands out on a pale page.
  const dim = document.createElement("canvas"); dim.width = 220; dim.height = 320
  const d = dim.getContext("2d")!; d.shadowColor = "rgba(16,42,104,0.5)"; d.shadowBlur = 34; d.shadowOffsetX = 1000; d.beginPath(); d.roundRect(40 - 1000, 40, 140, 240, 18); d.fill()
  const back = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.5, H * 1.31), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(dim), transparent: true, depthWrite: false, toneMapped: false, clippingPlanes: [cut] })); back.position.set(0.1, -0.16, -0.16)
  ticket.add(back, body, front); scene.add(ticket)

  const slot = new THREE.Group(), shell = new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.3, clearcoat: 0.8 })
  const top = new THREE.Mesh(new RoundedBoxGeometry(3.1, 0.62, 1, 6, 0.26), shell), lip = new THREE.Mesh(new RoundedBoxGeometry(2.55, 0.09, 1.02, 4, 0.04), new THREE.MeshStandardMaterial({ color: "#0e1b33", roughness: 0.5 })), lamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 20, 16), new THREE.MeshStandardMaterial({ color: "#3ccf9a", emissive: "#3ccf9a", emissiveIntensity: 0.6 }))
  lip.position.y = -0.29; lamp.position.set(1.25, 0.03, 0.5); slot.add(top, lip, lamp); scene.add(slot)

  const row = new THREE.Group(), people = COLORS.map(person); row.add(...people); scene.add(row)
  const desk = new THREE.Group(), table = new THREE.Mesh(new RoundedBoxGeometry(1.25, 0.95, 0.9, 6, 0.16), shell), plate = new THREE.Mesh(new RoundedBoxGeometry(1.42, 0.13, 1.06, 5, 0.06), new THREE.MeshPhysicalMaterial({ color: "#2460f5", roughness: 0.35, clearcoat: 0.6 }))
  const sign = document.createElement("canvas"); sign.width = 256; sign.height = 256
  const signMap = new THREE.CanvasTexture(sign); signMap.colorSpace = THREE.SRGBColorSpace
  const board = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.62, 0.09, 5, 0.04), new THREE.MeshStandardMaterial({ color: "#0e1b33", roughness: 0.35 })), digit = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.56), new THREE.MeshBasicMaterial({ map: signMap, transparent: true, toneMapped: false }))
  table.position.y = 0.475; plate.position.y = 0.98; board.position.set(-0.24, 1.42, 0); digit.position.set(-0.24, 1.42, 0.05)
  const floor = shadow(2.6); floor.position.y = 0.003; desk.add(table, plate, board, digit, floor); row.add(desk)

  const you = (people[YOU].children[0] as THREE.Mesh).material as THREE.MeshPhysicalMaterial, blue = new THREE.Color(COLORS[YOU]), amber = new THREE.Color("#ffb020")
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { a: { value: 0 } }, vertexShader: "varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "varying vec2 v;uniform float a;void main(){float d=smoothstep(.5,0.,length(v*vec2(1.25,1.)));gl_FragColor=vec4(1.,.69,.13,d*d*a);}" })); scene.add(glow)

  let want = pose({}), now = pose({}), started = false, painted = "", px = 0, py = 0, mx = 0, my = 0, w = 0, h = 0
  function print(ahead: number, call: number, done: number) {
    const key = `${ahead} ${call.toFixed(1)} ${done.toFixed(2)}`
    if (key === painted) return
    painted = key; paint(pen, font, ahead, call, done); map.needsUpdate = true
    const s = sign.getContext("2d")!; s.clearRect(0, 0, 256, 256); s.fillStyle = call > 0.5 ? "#ffb020" : "#ffffff"; s.font = `800 210px ${font}`; s.textAlign = "center"; s.textBaseline = "middle"; s.fillText("2", 126, 140); signMap.needsUpdate = true
  }
  function place() {
    const p = now, half = (H / 2) * p.size
    const slide = p.slot > 0.01 ? (1 - p.print) * H * p.size : 0
    ticket.position.set(p.x, p.y + slide, p.z); ticket.scale.setScalar(p.size)
    ticket.rotation.set(p.rx + my * 0.12, p.ry + mx * 0.3, p.rz)
    const mouth = p.y + half + 0.02
    cut.constant = p.slot > 0.01 ? mouth : 100
    slot.position.set(p.x, mouth + 0.3 * p.size + (1 - smooth(p.slot)) * 3, p.z); slot.scale.setScalar(p.size * 0.92); slot.visible = p.slot > 0.01
    print(clamp(Math.round(3 - p.served), 0, 3), clamp(p.call), clamp(p.done))
    row.visible = p.line > 0.01; row.position.set(p.lineX, p.lineY - (1 - smooth(p.line)) * 2.6, 0); row.scale.setScalar(p.lineSize)
    people.forEach((o, i) => {
      // Everyone moves up one place as the front person is served and walks off past the counter.
      const spot = i - p.served, gone = clamp(-spot), hop = Math.abs(Math.sin(clamp((spot % 1 + 1) % 1) * Math.PI)) * (p.served % 1 > 0.001 ? 0.16 : 0)
      o.position.set(spot >= 0 ? -1.15 + spot * 1.02 : lerp(-1.15, -2.5, gone), hop + (p.done > 0 ? Math.abs(Math.sin((p.done * 3 + i * 0.3) * Math.PI)) * 0.22 * (1 - p.done) : 0), spot >= 0 ? 0 : -Math.sin(gone * Math.PI / 2) * 1.5)
      o.scale.setScalar(spot >= 0 ? 1 : 1 - smooth((gone - 0.45) * 1.8) * 0.999); o.rotation.z = hop * 0.25
    })
    desk.position.set(-2.55, 0, 0)
    you.color.lerpColors(blue, amber, clamp(p.call))
    glow.position.set(p.x, p.y, p.z - 0.6); (glow.material as THREE.ShaderMaterial).uniforms.a.value = p.call * 0.6 * (1 - p.done); glow.scale.setScalar(p.size)
  }
  const run = loop((dt) => {
    const ease = still ? 1 : 1 - Math.exp(-dt * 9), keys = Object.keys(want) as (keyof Pose)[]
    let far = 0
    for (const key of keys) { const d = want[key] - now[key]; now[key] += Math.abs(d) < 0.0004 ? d : d * ease; far = Math.max(far, Math.abs(d)) }
    mx += (px - mx) * ease * 0.6; my += (py - my) * ease * 0.6
    place(); renderer.render(scene, camera)
    return far > 0.0004 || Math.abs(px - mx) + Math.abs(py - my) > 0.002
  })
  return {
    set(p: Pose, jump = false) { want = p; if (jump || !started) { now = { ...p }; started = true } run.wake() },
    point(x: number, y: number) { px = x; py = y; run.wake() },
    theme(d: boolean) { k.light(d); run.wake() },
    size() {
      const r = canvas.getBoundingClientRect(); if (!r.width || (r.width === w && r.height === h)) return
      w = r.width; h = r.height; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); run.wake()
    },
    /** Draws at once, for making still pictures. */
    shot() { now = { ...want }; place(); renderer.render(scene, camera); return canvas.toDataURL("image/png") },
    dispose() { run.stop(); k.dispose() },
  }
}
export type Stage = ReturnType<typeof createStage>
