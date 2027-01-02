"use client"
import QRCode from "qrcode"
import { useEffect, useState } from "react"
import { cn } from "./ui"
/** Draws a QR code for a path on this site. */
export function Qr({ path, label, className }: { path: string; label: string; className?: string }) {
  const [svg, setSvg] = useState("")
  useEffect(() => { void QRCode.toString(location.origin + path, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#0e1b33", light: "#ffffff" } }).then(setSvg) }, [path])
  return <div role="img" aria-label={label} className={cn("size-40 overflow-hidden rounded-[14px] bg-white p-1", className)} dangerouslySetInnerHTML={{ __html: svg }} />
}
