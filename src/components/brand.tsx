import Link from "next/link"
export const Brand = ({ href = "/" }: { href?: string }) => (
  <Link href={href} className="inline-flex min-h-11 items-center gap-2 text-xl font-extrabold tracking-tight">
    <svg viewBox="0 0 32 32" className="size-7" aria-hidden><path d="M4 7a2 2 0 0 1 2-2h20a2 2 0 0 1 2 2v6a3 3 0 0 0 0 6v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-6a3 3 0 0 0 0-6z" fill="#1f3a5f" /><circle cx="16" cy="16" r="4.5" fill="#f6b93b" /></svg>
    QueueAI
  </Link>
)
