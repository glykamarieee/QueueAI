import type { Metadata } from "next"
import { AuthCard } from "@/components/auth-card"
import { SignupForm } from "@/components/auth-forms"
export const metadata: Metadata = { title: "Create Your Account" }
export default async function Signup({ searchParams }: PageProps<"/signup">) {
  const { next } = await searchParams
  return <AuthCard title="Create Your Account" intro="Register for QueueAI to access digital queues, monitor waiting times, and manage appointments."><SignupForm next={typeof next === "string" ? next : undefined} /></AuthCard>
}
