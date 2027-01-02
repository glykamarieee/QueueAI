import { MapPin } from "lucide-react"
import Link from "next/link"
import { Suspense } from "react"
import { getMemberships, getUser, isPlatformAdmin } from "@/lib/auth"
import { ROLE_INFO, workspacePath } from "@/lib/roles"
import { Brand } from "./brand"
import { Replay } from "./guide/replay"
import { Menu } from "./menu"
import { Notifications } from "./notifications"
import { SignOut } from "./sign-out"
import { ThemeButton, ThemeSwitch } from "./theme"
import { ButtonLink, Skeleton } from "./ui"

const item = "flex min-h-11 items-center rounded-full px-4 font-semibold hover:bg-sunken"
const row = "flex min-h-11 items-center rounded-control px-3 font-semibold hover:bg-sunken"

/** What appears here depends on who is signed in. Customers never see team links. */
async function Account() {
  const user = await getUser()
  if (!user) return <><ThemeButton /><Link href="/login" className={`${item} max-sm:px-3`}>Sign in</Link><ButtonLink href="/signup" size="sm" className="min-h-11 max-sm:hidden">Create account</ButtonLink></>
  const [memberships, platform] = await Promise.all([getMemberships(), isPlatformAdmin()])
  return (
    <>
      <ThemeButton className="max-sm:hidden" />
      <Notifications userId={user.id} />
      <Menu label="Menu" guide="menu">
        <p className="truncate px-3 py-2 text-sm text-soft">{user.email}</p>
        <Link href="/customer" className={row}>My tickets</Link>
        {memberships.map((m) => <Link key={m.organization.id} href={workspacePath(m.organization.slug, m)} className={`${row} justify-between gap-3`}><span className="truncate">{m.organization.name}</span><span className="shrink-0 text-sm font-normal text-soft">{ROLE_INFO[m.role].label}</span></Link>)}
        {platform && <Link href="/platform" className={row}>Platform</Link>}
        {!memberships.length && <Link href="/onboarding" className={row}>Set up an organization</Link>}
        <Link href="/account" className={row}>Account</Link>
        <Replay homes={memberships.map((m) => ({ base: `/o/${m.organization.slug}`, href: workspacePath(m.organization.slug, m) }))} platform={platform} className={row} />
        <div className="px-1 py-2"><ThemeSwitch /></div>
        <SignOut className={`${row} w-full`} />
      </Menu>
    </>
  )
}

export const SiteHeader = () => (
  <header className="no-print sticky top-0 z-40 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-6">
    <div className="mx-auto flex max-w-[var(--page,72rem)] items-center gap-1 rounded-full border border-line/60 bg-surface/95 py-1.5 pl-4 pr-2 shadow-lift">
      <Brand />
      <nav aria-label="Main" className="ml-auto flex sm:ml-3 sm:mr-auto"><Link href="/explore" className={`${item} max-sm:size-11 max-sm:justify-center max-sm:px-0`}><MapPin aria-hidden className="size-5 sm:hidden" /><span className="max-sm:sr-only">Find a place</span></Link><Link href="/#how" className={`${item} web-only max-lg:hidden`}>How it works</Link><Link href="/#get" className={`${item} web-only max-lg:hidden`}>Get the app</Link></nav>
      <div className="flex items-center gap-0.5"><Suspense fallback={<Skeleton className="h-10 w-24 rounded-full" />}><Account /></Suspense></div>
    </div>
  </header>
)
