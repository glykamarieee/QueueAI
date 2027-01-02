import type { GuideKind } from "@/lib/roles"

/** `find` names elements marked with data-guide, best first. `page` is where the step happens, inside the workspace for team roles.
 *  `tap` steps move on when the person uses the real control; only links that change nothing may be used for that. */
export type Step = { title: string; text: string; find?: string[]; page?: string; tap?: boolean; practice?: "customer" | "staff" }
export const GUIDES: Record<GuideKind | "guest", { steps: Step[]; end: { text: string; label: string; page: string } }> = {
  // In the installed app, before signing in.
  guest: {
    steps: [
      { page: "/hello", find: ["start-scan"], title: "Scan to join", text: "At a place with a Ducq code, press this and point your camera at it. You do not need an account." },
      { page: "/hello", find: ["start-find"], title: "Or find a place", text: "Look for a place by name and see how many people are waiting before you go." },
      { practice: "customer", title: "Try a practice ticket", text: "This is how a ticket behaves. It is only practice, so no place is told." },
      { page: "/hello", find: ["start-sign"], title: "An account is optional", text: "It lets you book a time and look back at past visits. Staff and admins sign in here too." },
    ],
    end: { text: "You can take a real ticket whenever you need one.", label: "Find a place", page: "/explore" },
  },
  customer: {
    steps: [
      { page: "/customer", find: ["find"], tap: true, title: "Find a place", text: "This opens the list of places you can queue at. Press it to go there." },
      { page: "/explore", find: ["search"], title: "Search by name", text: "Type a name or address, or choose a type of place. Each result shows how many people are waiting." },
      { practice: "customer", title: "Try a practice ticket", text: "This is how a ticket behaves. It is only practice, so no place is told." },
      { find: ["scan"], title: "Scan to join", text: "At a place with a Ducq code, press this and point your camera at it." },
      { find: ["bell"], title: "Your alerts", text: "Calls and reminders are kept here. Under Account you can also get them while the app is closed." },
      { find: ["menu"], title: "Everything else", text: "Your account, dark mode and this guide are in here." },
    ],
    end: { text: "You can take a real ticket whenever you need one.", label: "Find a place", page: "/explore" },
  },
  staff: {
    steps: [
      { page: "/counter", find: ["counter"], title: "Your counter", text: "Choose the counter you are sitting at. While it is open, customers can be called to it." },
      { practice: "staff", title: "Serve a practice customer", text: "Use these buttons the way you will at your counter. Nobody is really called." },
      { page: "/counter", find: ["lookup"], title: "Find or scan a ticket", text: "Type a number or a name, or press Scan and point the camera at the customer's ticket." },
      { page: "/counter", find: ["services"], title: "Pause a service", text: "Use Pause when a service has to stop for a while. People keep their place in line." },
      { find: ["menu"], title: "Everything else", text: "Your account, dark mode and this guide are in here." },
    ],
    end: { text: "Open your counter when you are ready to start.", label: "Go to my counter", page: "/counter" },
  },
  lead: {
    steps: [
      { page: "/dashboard", find: ["stats"], title: "Today at a glance", text: "These numbers follow your queues during the day. Below them, each queue shows when it needs attention." },
      { page: "/settings", find: ["add-service"], title: "What you offer", text: "Add a service here, set how long a visit takes and whether people can book a time." },
      { page: "/team", find: ["invite"], title: "Invite your team", text: "Enter an email and choose a role. The person gets a link, and sees only what the role allows." },
      { practice: "staff", title: "See what your staff do", text: "Serve a practice customer. Nobody is really called." },
      { page: "/reports", find: ["export"], title: "Take your numbers along", text: "Look back at any period, then export it or print it." },
      { find: ["menu"], title: "Everything else", text: "Your account, dark mode and this guide are in here." },
    ],
    end: { text: "Check your services and opening hours, then share your QR code.", label: "Check my services", page: "/settings" },
  },
  analyst: {
    steps: [
      { page: "/reports", find: ["period"], title: "Choose a period", text: "Pick the dates and press Show. Every table and chart follows." },
      { page: "/reports", find: ["export"], title: "Take your numbers along", text: "Export to Excel or CSV, or print the page." },
      { page: "/reports", find: ["nav-planning"], tap: true, title: "Look ahead", text: "Planning estimates the coming days. Press it to go there." },
      { page: "/planning", find: ["plan"], title: "Choose what to plan", text: "Pick a service, a day and the longest wait you want. You get a suggested number of counters for each hour." },
      { find: ["menu"], title: "Everything else", text: "Your account, dark mode and this guide are in here." },
    ],
    end: { text: "Start with the last 7 days and see when it was busiest.", label: "Open reports", page: "/reports" },
  },
  platform: {
    steps: [
      { page: "/platform", find: ["stats"], title: "The whole platform", text: "How many organizations and people use Ducq, and how busy the last day was." },
      { page: "/platform", find: ["tab-organizations"], title: "Organizations", text: "Look at each organization, and suspend or restore it when you have to." },
      { page: "/platform", find: ["tab-users"], title: "Users", text: "Find an account by name or email." },
      { page: "/platform", find: ["tab-support"], tap: true, title: "Support", text: "Questions from organizations arrive here. Press it to see them." },
      { find: ["menu"], title: "Everything else", text: "Your account, dark mode and this guide are in here." },
    ],
    end: { text: "See whether anyone is waiting for an answer.", label: "Open support", page: "/platform?tab=support" },
  },
}
