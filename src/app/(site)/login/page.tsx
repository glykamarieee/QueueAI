import type { Metadata } from "next"
import { AuthCard } from "@/components/auth-card"
import { LoginForm } from "@/components/auth-forms"
export const metadata: Metadata = { title: "Ducq Login" }
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined)
export default async function Login({ searchParams }: PageProps<"/login">) {
  const q = await searchParams
  return <AuthCard over="Ducq Login" title="Welcome Back" intro="Sign in to continue to your Ducq dashboard."><LoginForm next={one(q.next)} problem={one(q.problem)} /></AuthCard>
}
