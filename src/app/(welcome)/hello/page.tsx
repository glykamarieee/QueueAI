import type { Metadata } from "next"
import { Suspense } from "react"
import { AppStart } from "@/components/app-start"
import { GuideHost } from "@/components/guide/host"
export const metadata: Metadata = { title: "Start", robots: { index: false } }
/** Where the installed app opens for someone who is not signed in. */
export default function Hello() {
  return <main id="main" className="relative isolate min-h-dvh"><div aria-hidden className="sky absolute inset-0 -z-10" /><AppStart /><Suspense><GuideHost kind="guest" userId={null} /></Suspense></main>
}
