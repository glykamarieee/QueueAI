"use client"
import { Button, ButtonLink } from "@/components/ui"
export default function SiteError({ reset }: { error: Error; reset: () => void }) {
  return <div className="mx-auto max-w-lg px-4 py-20"><h1 className="text-3xl">This page could not load</h1>
    <p className="mt-3 text-soft">The connection may have dropped or the service may be busy. Your tickets are safe.</p>
    <div className="mt-6 flex flex-wrap gap-2"><Button onClick={reset}>Try again</Button><ButtonLink href="/" variant="secondary">Go to the home page</ButtonLink></div></div>
}
