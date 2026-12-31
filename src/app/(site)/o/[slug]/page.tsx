import { redirect } from "next/navigation"
import { Empty } from "@/components/ui"
import { requireMember } from "@/lib/auth"
import { homeFor, workspacePath } from "@/lib/roles"
export default async function WorkspaceHome({ params }: PageProps<"/o/[slug]">) {
  const { slug } = await params
  const m = await requireMember(slug)
  if (homeFor(m)) redirect(workspacePath(slug, m))
  return <Empty title="Nothing to open yet">An owner has removed all permissions from your role. Ask them to restore what you need.</Empty>
}
