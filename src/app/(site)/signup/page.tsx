import type { Metadata } from "next"
import Link from "next/link"
import { AuthCard } from "@/components/auth-card"
import { SignupForm } from "@/components/auth-forms"
export const metadata: Metadata = { title: "Create Your Account" }
export default async function Signup({ searchParams }: PageProps<"/signup">) {
  const { next } = await searchParams
  return <AuthCard title="Create Your Account" intro="Register for Ducq to access digital queues, monitor waiting times, and manage appointments."><SignupForm next={typeof next === "string" ? next : undefined} /><p className="mt-5 text-sm text-soft">How we handle your details: <Link href="/privacy" className="underline">Privacy</Link>. The rules: <Link href="/terms" className="underline">Terms</Link>.</p></AuthCard>
}
