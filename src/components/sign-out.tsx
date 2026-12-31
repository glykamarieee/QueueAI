"use client"
import { signOut } from "@/app/actions/account"
import { turnOffPush } from "@/lib/push"
/** Also stops alerts here, so the next person on a shared device does not get them. A slow connection never blocks signing out. */
export const SignOut = ({ className }: { className: string }) => (
  <form action={async () => { await Promise.race([turnOffPush(), new Promise((ok) => setTimeout(ok, 2500))]); await signOut() }} className="mt-1 border-t border-line pt-1"><button className={className}>Sign out</button></form>
)
