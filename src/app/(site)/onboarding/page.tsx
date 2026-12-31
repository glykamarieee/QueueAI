import type { Metadata } from "next"
import { AuthCard } from "@/components/auth-card"
import { OnboardingForm } from "@/components/onboarding"
import { requireUser } from "@/lib/auth"
import { COUNTRIES } from "@/lib/countries"
import { must } from "@/lib/data"
import { createClient } from "@/lib/supabase/server"
import type { Registration } from "@/lib/types"
export const metadata: Metadata = { title: "Set up your organization" }
export default async function Onboarding() {
  await requireUser("/onboarding")
  const pending = must<Registration | null>(await (await createClient()).rpc("pending_registration"))
  return <AuthCard wide title={pending ? `Finish setting up ${pending.name}` : "Set up your organization"} intro={pending ? "Your email is confirmed. Check your services and create the workspace." : "You will be the owner. You can invite your team right after this."}><OnboardingForm pending={pending} countries={COUNTRIES} /></AuthCard>
}
