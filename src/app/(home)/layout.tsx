import type { ReactNode } from "react"
import { Helper } from "@/components/helper/helper"
import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { SkipLink } from "@/components/ui"
export default function HomeLayout({ children }: { children: ReactNode }) {
  return <><SkipLink /><div className="fixed inset-x-0 top-0 z-40"><SiteHeader /></div><main id="main">{children}</main><SiteFooter /><Helper bar={false} orgs={{}} /></>
}
