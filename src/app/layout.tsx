import type { Metadata, Viewport } from "next"
import localFont from "next/font/local"
import type { ReactNode } from "react"
import { ToastProvider } from "@/components/client"
import { InstallWorker } from "@/components/install-worker"
import "./globals.css"

const overpass = localFont({ src: "../../node_modules/@fontsource-variable/overpass/files/overpass-latin-wght-normal.woff2", weight: "100 900", variable: "--font-overpass", display: "swap" })

export const metadata: Metadata = {
  title: { default: "QueueAI: wait anywhere, not in line", template: "%s | QueueAI" },
  description: "Join a queue from your phone, see your place live, and arrive when it is your turn. For clinics, schools, offices, shops and any place with a line.",
  appleWebApp: { capable: true, title: "QueueAI" },
}
export const viewport: Viewport = { themeColor: "#1f3a5f" }

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en" className={overpass.variable}><body className="font-sans"><ToastProvider>{children}</ToastProvider><InstallWorker /></body></html>
}
