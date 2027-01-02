import { Brand, Duck } from "@/components/brand"
import { ButtonLink } from "@/components/ui"
export default function NotFound() {
  return <main className="relative isolate mx-auto max-w-lg px-4 py-12"><div aria-hidden className="sky fixed inset-x-0 top-0 -z-10 h-[30rem]" /><Brand /><Duck pose="waiting" soon className="mt-6 w-52" /><h1 className="mt-4 title">We could not find that</h1>
    <p className="mt-3 text-soft">The link may be old, or the QR code may have been replaced. Workspaces only open for members of that organization.</p>
    <div className="mt-6"><ButtonLink href="/explore">Find a place</ButtonLink></div></main>
}
