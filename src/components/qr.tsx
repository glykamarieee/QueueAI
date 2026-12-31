"use client"
import QRCode from "qrcode"
import { useEffect, useState } from "react"
/** Draws a QR code for a path on this site. */
export function Qr({ path, label, className }: { path: string; label: string; className?: string }) {
  const [svg, setSvg] = useState("")
  useEffect(() => { void QRCode.toString(location.origin + path, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#20262d" } }).then(setSvg) }, [path])
  return <div role="img" aria-label={label} className={className ?? "size-40"} dangerouslySetInnerHTML={{ __html: svg }} />
}
