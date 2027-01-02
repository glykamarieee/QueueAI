import type { Metadata, Viewport } from "next"
import localFont from "next/font/local"
import type { ReactNode } from "react"
import { ToastProvider } from "@/components/client"
import { InstallWorker } from "@/components/install-worker"
import { ThemeWatcher } from "@/components/theme"
import { BAR, THEME_SCRIPT } from "@/lib/theme"
import "./globals.css"

const host = localFont({ src: "../../node_modules/@fontsource-variable/host-grotesk/files/host-grotesk-latin-wght-normal.woff2", weight: "300 800", variable: "--font-host", display: "swap" })
const about = "Join a queue from your phone, see your place live, and arrive when it is your turn. For clinics, schools, offices, shops and any place with a line."

export const metadata: Metadata = {
  metadataBase: new URL("https://ducq.vercel.app"),
  title: { default: "Ducq: wait anywhere, not in line", template: "%s | Ducq" },
  description: about,
  appleWebApp: { capable: true, title: "Ducq" },
  openGraph: { title: "Ducq: wait anywhere, not in line", description: about, siteName: "Ducq", type: "website", images: [{ url: "/share.jpg", width: 1200, height: 630, alt: "Puddle the duck holding a ticket, with three ducklings in line" }] },
  twitter: { card: "summary_large_image" },
}
export const viewport: Viewport = { viewportFit: "cover", themeColor: [{ media: "(prefers-color-scheme: light)", color: BAR.light }, { media: "(prefers-color-scheme: dark)", color: BAR.dark }] }

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en" data-scroll-behavior="smooth" className={host.variable} suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} /></head>
    <body className="font-sans"><ToastProvider>{children}</ToastProvider><ThemeWatcher /><InstallWorker /></body></html>
}
