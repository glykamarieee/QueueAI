"use client"
import { useEffect, useRef } from "react"
import { createStage, pose } from "@/three/stage"
export default function Lab() {
  const c = useRef<HTMLCanvasElement>(null)
  useEffect(() => { void document.fonts.ready.then(() => { const dark = document.documentElement.dataset.theme === "dark", s = createStage(c.current!, { dark, still: true }); s.size(); s.set(pose({}), true); Object.assign(window, { stage: s, pose }) }) }, [])
  return <div style={{ position: "relative", height: "100vh" }}><div className="sky absolute inset-0" /><canvas ref={c} className="absolute inset-0 size-full" /></div>
}
