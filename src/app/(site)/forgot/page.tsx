import type { Metadata } from "next"
import { AuthCard } from "@/components/auth-card"
import { ForgotForm } from "@/components/auth-forms"
export const metadata: Metadata = { title: "Reset your password" }
export default function Forgot() { return <AuthCard title="Reset your password" intro="Enter your email and we will send you a link."><ForgotForm /></AuthCard> }
