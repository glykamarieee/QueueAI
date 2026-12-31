import type { Metadata } from "next"
import { AuthCard } from "@/components/auth-card"
import { OrganizationSignupForm } from "@/components/auth-forms"
import { ButtonLink } from "@/components/ui"
import { getUser } from "@/lib/auth"
import { COUNTRIES } from "@/lib/countries"
export const metadata: Metadata = { title: "Register Your Organization" }
export default async function RegisterOrganization() {
  const user = await getUser()
  return <AuthCard wide title="Register Your Organization" intro="Create an organization workspace and start managing your queues with QueueAI.">
    {user ? <><p>You are signed in as <strong className="break-all">{user.email}</strong>. You can create the organization with this account and become its owner.</p><ButtonLink href="/onboarding" className="mt-5">Continue with this account</ButtonLink></> : <OrganizationSignupForm countries={COUNTRIES} />}
  </AuthCard>
}
