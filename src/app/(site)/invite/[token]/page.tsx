import type { Metadata } from "next"
import { acceptInvitation, switchAccount } from "@/app/actions/account"
import { AuthCard } from "@/components/auth-card"
import { SignupForm } from "@/components/auth-forms"
import { ActionForm } from "@/components/client"
import { Button, ButtonLink, Notice } from "@/components/ui"
import { getUser } from "@/lib/auth"
import { must } from "@/lib/data"
import { ROLE_INFO } from "@/lib/roles"
import { createClient } from "@/lib/supabase/server"
import type { Role } from "@/lib/types"
export const metadata: Metadata = { title: "Invitation", referrer: "no-referrer", robots: { index: false } }

export default async function Invite({ params }: PageProps<"/invite/[token]">) {
  const { token } = await params
  const [reply, user] = await Promise.all([createClient().then((db) => db.rpc("invitation_preview", { p_token: token })), getUser()])
  const i = must<{ organization: string; role: Role; email: string; valid: boolean } | null>(reply)
  if (!i?.valid) return <AuthCard title="This invitation no longer works" intro="It has expired, was revoked, or was already used."><p>Ask the person who invited you for a new link.</p><ButtonLink href="/start" variant="secondary" className="mt-5">Go to my account</ButtonLink></AuthCard>
  const here = `/invite/${token}`
  return (
    <AuthCard title={`Join ${i.organization}`} intro={<>You are invited as <strong>{ROLE_INFO[i.role].label}</strong>. {ROLE_INFO[i.role].can}.</>}>
      {!user ? <><p className="mb-5">Create your account to accept, or sign in if you already have one. The invitation is only for <strong className="break-all">{i.email}</strong>.</p><SignupForm next={here} invited={i.email} /></>
        : user.email.toLowerCase() === i.email ? <ActionForm action={acceptInvitation.bind(null, token)} submit="Accept invitation" wide><p>Signed in as <strong className="break-all">{user.email}</strong>.</p></ActionForm>
        : <><Notice tone="signal">This invitation is for <strong className="break-all">{i.email}</strong>, but you are signed in as <strong className="break-all">{user.email}</strong>.</Notice>
          <form action={switchAccount.bind(null, here)} className="mt-5"><Button type="submit">Sign out and continue</Button></form></>}
    </AuthCard>
  )
}
