import type { ReactNode } from "react"
import { SiteHeader } from "@/components/site-header"
export default function SiteLayout({ children }: { children: ReactNode }) {
  return <>
    <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-control focus:bg-navy focus:px-4 focus:py-3 focus:text-white">Skip to content</a>
    <SiteHeader /><main id="main" className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">{children}</main></>
}
