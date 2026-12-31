import type { Metadata } from "next"
import { AuthCard } from "@/components/auth-card"
import { PasswordForm } from "@/components/auth-forms"
import { ButtonLink } from "@/components/ui"
import { getUser } from "@/lib/auth"
export const metadata: Metadata = { title: "Set a new password" }
/** Opened from the reset email, which signs the person in first. */
export default async function Reset() {
  const user = await getUser()
  return user ? <AuthCard title="Set a new password" intro={`For ${user.email}. Other devices will be signed out.`}><PasswordForm then="/start" /></AuthCard>
    : <AuthCard title="This link no longer works" intro="Reset links work once and expire after a while."><ButtonLink href="/forgot">Get a new link</ButtonLink></AuthCard>
}
