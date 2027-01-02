import { pose, type Pose } from "@/three/stage"

/** What the 3D scene shows in each step. Loaded only together with the 3D code. */
const TURN = Math.PI * 2
const wide: Partial<Pose>[] = [
  { x: 2.5, y: -0.35, slot: 1, ry: -0.14, size: 1.1, line: 0, lineX: 0.9, lineY: -2.6, lineSize: 0.85 },
  { x: 3.3, y: 1.1, ry: -0.3, rz: 0.06, size: 0.66, line: 1, lineX: 1.9, lineY: -2.6, lineSize: 0.95, served: 2 },
  { x: 2.5, y: 0, ry: TURN - 0.16, rz: -0.05, size: 1.16, served: 3, call: 1, lineX: 1.9, lineY: -2.6, lineSize: 0.95 },
  { x: 2.5, y: 0, ry: TURN - 0.3, rz: 0.08, size: 1.12, served: 3, done: 1 },
]
const tall: Partial<Pose>[] = [
  { y: 0.86, slot: 1, ry: -0.12, size: 0.66 },
  { x: 0.2, y: 1.75, ry: -0.3, rz: 0.06, size: 0.46, line: 1, lineX: 0.16, lineY: -0.1, lineSize: 0.42, served: 2 },
  { y: 1.25, ry: TURN - 0.16, rz: -0.05, size: 0.76, served: 3, call: 1, lineX: 0.16, lineY: -0.1, lineSize: 0.42 },
  { y: 1.42, ry: TURN - 0.28, rz: 0.07, size: 0.7, served: 3, done: 1 },
]
export const poseFor = (step: number, portrait: boolean) => pose((portrait ? tall : wide)[step])
