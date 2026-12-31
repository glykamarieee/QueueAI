import Link from "next/link"
import { Suspense } from "react"
import { signOut } from "@/app/actions/account"
import { getMemberships, getUser, isPlatformAdmin } from "@/lib/auth"
import { ROLE_INFO, workspacePath } from "@/lib/roles"
import { Brand } from "./brand"
import { Menu } from "./menu"
import { Notifications } from "./notifications"
import { ButtonLink, Skeleton } from "./ui"

const item = "flex min-h-11 items-center rounded-control px-3 font-semibold hover:bg-sunken"

/** What appears here depends on who is signed in. Customers never see team links. */
async function Account() {
  const user = await getUser()
  if (!user) return <><Link href="/login" className={item}>Sign in</Link><ButtonLink href="/signup" size="sm" className="min-h-10">Create account</ButtonLink></>
  const [memberships, platform] = await Promise.all([getMemberships(), isPlatformAdmin()])
  return (
    <>
      <Notifications userId={user.id} />
      <Menu label="Menu">
        <p className="truncate px-3 py-2 text-sm text-soft">{user.email}</p>
        <Link href="/customer" className={item}>My tickets</Link>
        {memberships.map((m) => <Link key={m.organization.id} href={workspacePath(m.organization.slug, m)} className={`${item} justify-between gap-3`}><span className="truncate">{m.organization.name}</span><span className="shrink-0 text-sm font-normal text-soft">{ROLE_INFO[m.role].label}</span></Link>)}
        {platform && <Link href="/platform" className={item}>Platform</Link>}
        {!memberships.length && <Link href="/onboarding" className={item}>Set up an organization</Link>}
        <Link href="/account" className={item}>Account</Link>
        <form action={signOut} className="mt-1 border-t border-line pt-1"><button className={`${item} w-full`}>Sign out</button></form>
      </Menu>
    </>
  )
}

export const SiteHeader = () => (
  <header className="no-print border-b border-line bg-surface">
    <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-2 px-4 py-1.5 sm:px-6">
      <Brand />
      <nav aria-label="Main" className="ml-auto flex items-center gap-1 sm:ml-4 sm:mr-auto"><Link href="/explore" className={item}>Find a place</Link></nav>
      <div className="flex items-center gap-1 max-[430px]:w-full max-[430px]:justify-end"><Suspense fallback={<Skeleton className="h-10 w-24" />}><Account /></Suspense></div>
    </div>
  </header>
)
