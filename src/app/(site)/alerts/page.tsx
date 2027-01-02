import type { Metadata } from "next"
import { NotificationList } from "@/components/notifications"
import { ButtonLink, Heading } from "@/components/ui"
import { requireUser } from "@/lib/auth"
export const metadata: Metadata = { title: "Alerts" }
export default async function Alerts() {
  const user = await requireUser("/alerts")
  return <div className="max-w-2xl"><Heading title="Alerts" actions={<ButtonLink href="/account" variant="secondary">Choose your alerts</ButtonLink>}>Messages about your turn and your bookings.</Heading><NotificationList userId={user.id} /></div>
}
