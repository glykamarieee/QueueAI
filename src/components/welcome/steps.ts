import type { GuideKind } from "@/lib/roles"

/** Each welcome has four moments of the same ticket: printed, moving up the line, called, done. */
export const STEPS: Record<GuideKind, [string, string][]> = {
  customer: [
    ["Take a ticket from anywhere", "Find a place or scan its QR code, and your ticket prints right on your phone."],
    ["Watch the line move", "Your ticket shows how many people are ahead and about how long it will take."],
    ["We call you when it is time", "Turn on alerts and put your phone away. We tell you when you are close and when to go."],
    ["Your time is yours again", "Wait at home, in the park or over a coffee, and arrive when it is your turn."],
  ],
  staff: [
    ["Open your counter", "Pick the counter you are sitting at. Customers are called to it by name or number."],
    ["See who is next", "Everyone waiting for you is listed in order, with priority already worked out."],
    ["Call with one tap", "Press Call next customer. Their phone, the screen and the voice announcement follow."],
    ["Finish and move on", "Complete the visit and the next person is ready. You can also scan a ticket to find it."],
  ],
  lead: [
    ["Set up what you offer", "Add your services and counters, and tickets can be taken right away."],
    ["Watch every queue live", "The dashboard shows who is waiting, how long, and which queue needs help."],
    ["Give your team the right tools", "Each person sees only the counters and pages that belong to their role."],
    ["Learn from every visit", "Reports show your busiest hours, and Planning suggests how many counters to open."],
  ],
  analyst: [
    ["Every visit becomes a number", "Each ticket records how long people waited and how long they were served."],
    ["See the busy hours", "Reports show when people come, by day, hour and weekday."],
    ["Plan ahead", "Planning estimates the coming days and how many counters they need."],
    ["Take the numbers with you", "Export any report to Excel or CSV, or print it."],
  ],
  platform: [
    ["Every organization in one place", "See who has joined QueueAI and how busy they are."],
    ["Keep things running", "Suspend or restore an organization or an account when you have to."],
    ["Answer when they ask", "Questions from organizations wait for you under Support."],
    ["Nothing is hidden", "Every platform action is written to the audit log."],
  ],
}
