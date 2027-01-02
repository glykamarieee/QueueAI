import type { Metadata } from "next"
import { Legal } from "@/components/legal"
export const metadata: Metadata = { title: "Terms of use", description: "The rules for using Ducq." }
const TEXT = [
  ["using", "Using Ducq", ["You can take tickets for free. Please take only the tickets you will use."]],
  ["times", "Times are predictions", ["The time of your turn can change. Please come back when we tell you, and keep an eye on your ticket. Alerts can arrive late or not at all when your phone is offline or blocks them."]],
  ["place", "The place decides", ["Each place sets its own hours, priority groups and rules. Its staff can close or move a ticket."]],
  ["run", "If you run a place", ["Invite only people you trust, keep your details correct, and follow the privacy law where you are."]],
  ["fair", "Fair use", ["Do not take tickets with a robot, use someone else's account, or try to break the service."]],
  ["emergency", "Not for emergencies", ["Ducq does not know how urgent your situation is. In an emergency, speak to staff or call your local emergency number."]],
  ["changes", "Changes", ["If these terms change in an important way, we will show a notice before it happens."]],
] as const
export default function Page() { return <Legal title="Terms of use" sections={TEXT} /> }
