"use client"
import { useEffect, useRef, useState } from "react"
import { Notice } from "./ui"

/** The secret part of a ticket link such as https://site/t/abc, or null for any other code. */
export const ticketToken = (text: string) => /\/t\/([0-9a-f]{32})(?:[/?#]|$)/.exec(text)?.[1] ?? null

/** Where a place's or ticket's code leads on this site, or null for any other code. */
export const placePath = (text: string) => /\/(?:b|j)\/[0-9a-f]{12}(?=[/?#]|$)|\/t\/[0-9a-f]{32}(?=[/?#]|$)/.exec(text)?.[0] ?? null

/** Reads a QR code with the camera. Pictures stay on this device. */
export function Scanner({ found, read: accept = ticketToken, instead = "Type the ticket number instead.", ask = "Hold the customer's ticket code in front of the camera.", wrong: refuse = "That is not a QueueAI ticket. Try the code on the customer's ticket." }: { found: (value: string) => void; read?: (text: string) => string | null; instead?: string; ask?: string; wrong?: string }) {
  const video = useRef<HTMLVideoElement>(null), done = useRef({ found, accept, instead })
  const [problem, setProblem] = useState(""), [wrong, setWrong] = useState(false)
  useEffect(() => { done.current = { found, accept, instead } })
  useEffect(() => {
    let stream: MediaStream | undefined, timer: ReturnType<typeof setTimeout>, stopped = false
    const canvas = document.createElement("canvas"), draw = canvas.getContext("2d", { willReadFrequently: true })
    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) return setProblem(`This browser cannot use a camera here. ${done.current.instead}`)
      try {
        const [{ default: read }, camera] = await Promise.all([import("jsqr"), navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } })])
        stream = camera
        if (stopped || !video.current) return camera.getTracks().forEach((t) => t.stop())
        video.current.srcObject = camera
        await video.current.play()
        const look = () => {
          const v = video.current
          if (stopped || !v || !draw) return
          if (v.videoWidth) {
            const scale = Math.min(1, 640 / v.videoWidth)
            canvas.width = v.videoWidth * scale; canvas.height = v.videoHeight * scale
            draw.drawImage(v, 0, 0, canvas.width, canvas.height)
            const code = read(draw.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height)
            const value = code && done.current.accept(code.data)
            if (value) return done.current.found(value)
            if (code) setWrong(true)
          }
          timer = setTimeout(look, 200)
        }
        look()
      } catch (e) {
        if (!stopped) setProblem((e as Error).name === "NotAllowedError" ? `Camera access is blocked. Allow it in the browser settings, or: ${done.current.instead}` : `No camera was found. ${done.current.instead}`)
      }
    }
    void start()
    return () => { stopped = true; clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()) }
  }, [])
  return problem ? <Notice tone="signal" role="alert">{problem}</Notice> : <div>
    <video ref={video} muted playsInline aria-label="Camera view" className="aspect-square w-full rounded-control bg-pop object-cover" />
    <p className="mt-3 text-soft" role="status">{wrong ? refuse : ask}</p></div>
}
