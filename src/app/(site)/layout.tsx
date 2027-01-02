import { Suspense, type ReactNode } from "react"
import { GuideHost } from "@/components/guide/host"
import { Helper } from "@/components/helper/helper"
import { PhoneBar } from "@/components/phone-bar"
import { SiteHeader } from "@/components/site-header"
import { SkipLink } from "@/components/ui"
import { getMemberships, getUser, isPlatformAdmin } from "@/lib/auth"
const Bar = async () => (await getUser()) && <PhoneBar />
/** Team members ask about their own organization, so the helper knows which workspaces are theirs. */
const Help = async () => <Helper bar={!!(await getUser())} orgs={Object.fromEntries((await getMemberships()).map((m) => [m.organization.slug, m.organization.id]))} />
/** Workspaces have their own guide, see their layout. */
async function Guide() { const user = await getUser(); return user && <GuideHost userId={user.id} platform={await isPlatformAdmin()} kind="customer" /> }
export default function SiteLayout({ children }: { children: ReactNode }) {
  return <div className="relative isolate min-h-dvh has-data-wide:[--page:84rem]">
    <div aria-hidden className="sky no-print absolute inset-x-0 top-0 -z-10 h-[26rem]" />
    <SkipLink /><SiteHeader /><main id="main" className="mx-auto w-full max-w-[var(--page,72rem)] px-4 pb-32 pt-8 sm:px-6 sm:pt-10 md:pb-16">{children}</main>
    <Suspense><Bar /></Suspense><Suspense><Help /></Suspense><Suspense><Guide /></Suspense></div>
}
