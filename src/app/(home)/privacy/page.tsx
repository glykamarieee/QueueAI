import type { Metadata } from "next"
import { Legal } from "@/components/legal"
export const metadata: Metadata = { title: "Privacy", description: "What Ducq keeps, who can see it, and how to remove it." }
const TEXT = [
  ["short", "The short version", ["We keep what is needed to run your ticket. We do not sell your data, and there are no ads or advertising trackers."]],
  ["keep", "What we keep", ["Your phone or computer remembers your open ticket for up to a day, so you can find it again. This stays on your device.", "Your ticket: the number, service, times and the name or note you choose to give. If you rate a visit, your rating and comment.", "Your account, if you make one: name, email and the details you add, with your bookings and saved places.", "Your alert address, if you turn on alerts, so a message can reach your device.", "A random code on your device, which stops accidental double tickets and misuse. A sign-in cookie keeps you signed in.", "What you write to us on the Contact and Report pages.", "Questions you ask Puddle or a place's assistant are not saved. We only count that a question was asked."]],
  ["errands", "Errands", ["You tell us how many minutes away you are. We do not follow your location."]],
  ["documents", "Priority documents", ["Only people chosen by that place can open them, and each time one of them does, it is written in the place's activity log."]],
  ["who", "Who can see it", ["The place you visit sees your ticket there, and nothing from other places. Anyone with your ticket link can follow or cancel that ticket, so share it only with people you trust.", "Supabase stores the data and Vercel delivers the site. Google delivers our emails. Alerts pass through the service of your browser or phone, for example Google, Apple, Mozilla or Microsoft."]],
  ["long", "How long we keep it", ["Each place decides how long it keeps names and notes on old tickets, and its administrator removes them. We suggest 90 days. The ticket number and times stay, without your name, for the place's reports.", "Messages to us are kept until we have dealt with them."]],
  ["choices", "Your choices", ["You can see and change your details, turn alerts off, or delete your account on the Account page. Deleting it also removes your name and notes from your tickets.", "No account? Ask the place you visited, or write to us on the Contact page."]],
] as const
export default function Page() { return <Legal title="Privacy" sections={TEXT} /> }
