import { between, pose, type Pose } from "@/three/stage"
import { clamp, smooth } from "@/three/kit"

const TURN = Math.PI * 2
/** What the 3D scene shows in each part of the page. `u` runs from 0 to 1 while that part passes. */
type Scene = (u: number) => Partial<Pose>
const wide: Scene[] = [
  () => ({ x: 2.35, y: 0.05, rx: -0.08, ry: -0.42, rz: 0.09, size: 1.12, line: 1, lineX: -2.1, lineY: -2.95, lineSize: 0.74 }),
  (u) => ({ x: 2.3, y: -0.25, slot: 1, print: smooth((u - 0.12) * 1.7), size: 1.05, ry: -0.12, line: 0, lineX: -2.1, lineY: -2.95, lineSize: 0.74 }),
  (u) => ({ x: 3.1, y: 1.2, ry: -0.34, rz: 0.07, size: 0.68, line: 1, lineX: 0.5, lineY: -2.75, lineSize: 1.12, served: clamp((u - 0.2) * 1.75) * 3 }),
  (u) => ({ x: -2.5, y: 0, ry: TURN + 0.32 - u * 0.3, rz: -0.06, size: 1.15, call: smooth(u * 3), served: 3, line: 0, lineX: 0.5, lineY: -2.75, lineSize: 1.12 }),
  () => ({ x: -2.5, y: -6, ry: TURN, size: 0.8, call: 1, served: 3 }),
  () => ({ x: 2.4, y: -6, ry: TURN, size: 0.8, served: 3, call: 0 }),
  () => ({ x: 2.4, y: -6, ry: TURN, size: 0.8, served: 3 }),
  (u) => ({ x: 2.5, y: 0.1, ry: TURN - 0.3, rz: 0.08, size: 1.12, served: 3, done: clamp((u - 0.3) * 3) }),
]
const tall: Scene[] = [
  () => ({ x: 0, y: -2.35, rx: -0.12, ry: -0.36, rz: 0.1, size: 0.86 }),
  (u) => ({ y: 0.72, slot: 1, print: smooth((u - 0.1) * 1.8), size: 0.8, ry: -0.1 }),
  (u) => ({ x: 0.2, y: 1.5, ry: -0.3, rz: 0.06, size: 0.5, line: 1, lineX: 0.16, lineY: -0.42, lineSize: 0.42, served: clamp((u - 0.2) * 1.75) * 3 }),
  (u) => ({ y: 0.85, ry: TURN + 0.3 - u * 0.28, rz: -0.05, size: 0.86, call: smooth(u * 3), served: 3, lineX: 0.16, lineY: -0.85, lineSize: 0.42 }),
  () => ({ y: -6, ry: TURN, size: 0.7, call: 1, served: 3 }),
  () => ({ y: -6, ry: TURN, size: 0.7, served: 3 }),
  () => ({ y: -6, ry: TURN, size: 0.7, served: 3 }),
  (u) => ({ y: -1.75, ry: TURN - 0.28, rz: 0.07, size: 0.84, served: 3, done: clamp((u - 0.3) * 3) }),
]
/** The picture for a scroll position. `at` counts scenes, so 2.5 is halfway between the third and fourth. */
export function poseAt(at: number, portrait: boolean): Pose {
  const list = portrait ? tall : wide, i = clamp(Math.floor(at), 0, list.length - 1), f = clamp(at - i)
  // Each part holds its own picture for most of its length and hands over in the last third.
  const here = pose(list[i](clamp(f / 0.72)))
  return i === list.length - 1 || f < 0.68 ? here : between(here, pose(list[i + 1](0)), smooth((f - 0.68) / 0.32))
}
