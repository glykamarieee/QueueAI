/** Answers about QueueAI itself. They are fixed texts, so the helper can never make one up. */
const HELP: { words: string[]; title: string; text: string; href?: string; link?: string }[] = [
  { words: ["join", "take", "ticket", "queue", "start", "number", "get"], title: "How to take a ticket", text: "Scan the QR code at the place, or choose it under Find a place. Pick a service, press Join queue, then Get my ticket. You do not need an account.", href: "/explore", link: "Find a place" },
  { words: ["scan", "qr", "code", "camera"], title: "Scanning a QR code", text: "Open your phone's camera, point it at the code on the poster or screen, and open the link. It takes you straight to that place.", href: "/explore", link: "Find a place without a code" },
  { words: ["wait", "long", "time", "estimate", "ahead", "minutes"], title: "How long you will wait", text: "Your ticket shows how many people are ahead and a range of minutes. It uses recent visits and the counters that are open, and it changes as the line moves." },
  { words: ["alert", "alerts", "notification", "notifications", "notify", "sound", "push", "remind", "reminder", "reminders"], title: "Getting alerts", text: "Press Turn on sound and alert on your ticket to get a message when it is almost your turn and when you are called. With an account you can choose which alerts you want.", href: "/account", link: "Open account" },
  { words: ["leave", "cancel", "stop", "quit"], title: "Leaving a queue", text: "Open your ticket and press Cancel ticket, so the next person moves up. Booked times can be cancelled under My tickets.", href: "/customer", link: "My tickets" },
  { words: ["miss", "missed", "late", "skip", "skipped", "called"], title: "If you miss your call", text: "Staff can call you again or move you back in the line. If your ticket was closed, take a new one or speak to someone at the counter." },
  { words: ["book", "appointment", "appointments", "schedule", "slot", "reschedule"], title: "Booking a time", text: "Open a place and press Book on a service that takes appointments. You need an account, and you can change or cancel the booking under My tickets.", href: "/explore", link: "Find a place" },
  { words: ["priority", "pwd", "senior", "pregnant", "disability", "lane"], title: "Priority lane", text: "Choose your priority group when you join, or send a request once from your account. Each place decides which groups it has and whether it needs proof.", href: "/customer/priority", link: "Priority requests" },
  { words: ["account", "sign", "register", "signup", "login", "create"], title: "Accounts", text: "You can queue without an account. With one you keep your past visits, book times and save places. It is free.", href: "/signup", link: "Create account" },
  { words: ["password", "forgot", "reset"], title: "A forgotten password", text: "We can email you a link to set a new one. It works once.", href: "/forgot", link: "Reset password" },
  { words: ["organization", "business", "clinic", "school", "shop", "office", "restaurant", "set", "company", "own"], title: "Using QueueAI at your place", text: "Register your organization, add your services and counters, and share the QR code. You can invite your team by email.", href: "/signup/organization", link: "Register an organization" },
  { words: ["staff", "employee", "invite", "invitation", "team", "role"], title: "Staff accounts", text: "Staff join by invitation only. An owner or admin sends it from the Team page and chooses the role." },
  { words: ["price", "cost", "free", "pay", "money", "fee"], title: "What it costs", text: "QueueAI is free for customers. For the fees of a place you visit, ask that place." },
  { words: ["dark", "light", "theme", "mode", "colour", "color", "night"], title: "Light and dark mode", text: "Press the sun or moon at the top, or open the Menu and choose System, Light or Dark." },
  { words: ["guide", "tour", "help", "learn", "introduction"], title: "The guide", text: "Sign in, open the Menu and press Replay guide. It walks you through the real screens." },
  { words: ["app", "install", "android", "iphone", "download", "phone"], title: "On your home screen", text: "Open QueueAI in your phone's browser and choose Add to Home screen or Install. It then opens like an app." },
  { words: ["privacy", "data", "delete", "personal", "safe"], title: "Your data", text: "A place sees only what you enter for it. You can delete your account and personal details at any time.", href: "/account", link: "Open account" },
]
export type Help = Omit<(typeof HELP)[number], "words">
/** The best matching answer, or null when nothing fits. Rarer words count for more. */
export function helpFor(question: string): Help | null {
  const asked = new Set(question.toLowerCase().match(/[a-z]+/g) ?? []), shared = (w: string) => HELP.filter((h) => h.words.includes(w)).length
  const scored = HELP.map((h) => ({ h, score: h.words.reduce((n, w) => n + (asked.has(w) ? (["ticket", "queue", "get", "time", "start", "take", "set", "called", "phone", "own", "account"].includes(w) ? 0.5 : 1) / shared(w) : 0), 0) })).sort((a, b) => b.score - a.score)
  if (scored[0].score < 0.5) return null
  const { title, text, href, link } = scored[0].h
  return { title, text, href, link }
}
