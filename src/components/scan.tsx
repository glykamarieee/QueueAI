"use client"
import { useEffect, useRef, useState } from "react"
import { Notice } from "./ui"

/** The secret part of a ticket link such as https://site/t/abc, or null for any other code. */
export const ticketToken = (text: string) => /\/t\/([0-9a-f]{32})(?:[/?#]|$)/.exec(text)?.[1] ?? null

/** Reads a ticket QR code with the camera. Pictures stay on this device. */
export function Scanner({ found }: { found: (token: string) => void }) {
  const video = useRef<HTMLVideoElement>(null), done = useRef(found)
  const [problem, setProblem] = useState(""), [wrong, setWrong] = useState(false)
  useEffect(() => { done.current = found })
  useEffect(() => {
    let stream: MediaStream | undefined, timer: ReturnType<typeof setTimeout>, stopped = false
    const canvas = document.createElement("canvas"), draw = canvas.getContext("2d", { willReadFrequently: true })
    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) return setProblem("This browser cannot use a camera here. Type the ticket number instead.")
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
            const token = code && ticketToken(code.data)
            if (token) return done.current(token)
            if (code) setWrong(true)
          }
          timer = setTimeout(look, 200)
        }
        look()
      } catch (e) {
        if (!stopped) setProblem((e as Error).name === "NotAllowedError" ? "Camera access is blocked. Allow it in the browser settings, or type the ticket number instead." : "No camera was found. Type the ticket number instead.")
      }
    }
    void start()
    return () => { stopped = true; clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()) }
  }, [])
  return problem ? <Notice tone="signal" role="alert">{problem}</Notice> : <div>
    <video ref={video} muted playsInline aria-label="Camera view" className="aspect-square w-full rounded-control bg-ink object-cover" />
    <p className="mt-3 text-soft" role="status">{wrong ? "That is not a QueueAI ticket. Try the code on the customer's ticket." : "Hold the customer's ticket code in front of the camera."}</p></div>
}
