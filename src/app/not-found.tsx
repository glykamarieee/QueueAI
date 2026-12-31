import { Brand } from "@/components/brand"
import { ButtonLink } from "@/components/ui"
export default function NotFound() {
  return <main className="mx-auto max-w-lg px-4 py-12"><Brand /><h1 className="mt-10 text-3xl">We could not find that</h1>
    <p className="mt-3 text-soft">The link may be old, or the QR code may have been replaced. Workspaces only open for members of that organization.</p>
    <div className="mt-6"><ButtonLink href="/explore">Find a place</ButtonLink></div></main>
}
