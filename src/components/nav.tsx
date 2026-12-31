import Link from "next/link"

export function Nav() {
  return (
    <nav className="border-b border-[var(--border)] bg-[var(--card)]">
      <div className="max-w-5xl mx-auto px-6 py-3 flex gap-6 text-sm">
        <Link href="/" className="font-semibold">QueueAI</Link>
        <Link href="/customer" className="hover:underline">Customer</Link>
        <Link href="/staff" className="hover:underline">Staff</Link>
        <Link href="/admin" className="hover:underline">Admin</Link>
        <Link href="/analytics" className="hover:underline">Analytics</Link>
        <Link href="/kiosk" className="hover:underline">Kiosk</Link>
        <Link href="/display" className="hover:underline">Display</Link>
        <Link href="/login" className="ml-auto hover:underline">Login</Link>
      </div>
    </nav>
  )
}
