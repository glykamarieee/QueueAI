"use client"
import { useEffect, useRef } from "react"
import { createRobot } from "@/three/robot"
import { createStage, pose } from "@/three/stage"
export default function Lab() {
  const c = useRef<HTMLCanvasElement>(null), r = useRef<HTMLCanvasElement>(null)
  useEffect(() => { void document.fonts.ready.then(() => { const dark = document.documentElement.dataset.theme === "dark", s = createStage(c.current!, { dark, still: true }), b = createRobot(r.current!, { dark, still: true }); s.size(); b.size(); s.set(pose({}), true); Object.assign(window, { stage: s, pose, robot: b }) }) }, [])
  return <div style={{ position: "relative", height: "100vh" }}><div className="sky absolute inset-0" /><canvas ref={c} className="absolute inset-0 size-full" /><canvas ref={r} style={{ position: "absolute", left: 0, top: 0, width: 480, height: 480 }} /></div>
}
