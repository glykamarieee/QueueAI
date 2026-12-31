import type { Metadata } from "next"
import { Nav } from "@/components/nav"
import "./globals.css"

export const metadata: Metadata = {
  title: "QueueAI — Universal Queue Management",
  description: "AI-powered, multi-industry queue management and customer-flow platform.",
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
        <Nav />
        {children}
      </body>
    </html>
  )
}
