/** Industry choices at registration and in search. */
export const INDUSTRIES = { education: "Education", healthcare: "Healthcare", government: "Government", banking: "Banking and Finance", retail: "Retail", food: "Food and Restaurant", corporate: "Corporate", transportation: "Transportation", other: "Other" } as const
export type Industry = keyof typeof INDUSTRIES

type Template = { industry: Industry; label: string; services: { name: string; prefix: string; minutes: number; appointments?: boolean }[] }

/** Starting points only. Everything can be changed after setup. */
export const TEMPLATES: Record<string, Template> = {
  school: { industry: "education", label: "School or university", services: [{ name: "Registrar", prefix: "R", minutes: 8 }, { name: "Cashier", prefix: "C", minutes: 5 }, { name: "Student affairs", prefix: "S", minutes: 12, appointments: true }] },
  hospital: { industry: "healthcare", label: "Hospital", services: [{ name: "Registration", prefix: "R", minutes: 6 }, { name: "Outpatient consultation", prefix: "O", minutes: 15, appointments: true }, { name: "Billing", prefix: "B", minutes: 6 }] },
  clinic: { industry: "healthcare", label: "Clinic", services: [{ name: "Check-in", prefix: "C", minutes: 4 }, { name: "Consultation", prefix: "D", minutes: 15, appointments: true }] },
  laboratory: { industry: "healthcare", label: "Laboratory", services: [{ name: "Sample collection", prefix: "S", minutes: 6, appointments: true }, { name: "Result release", prefix: "R", minutes: 3 }] },
  government: { industry: "government", label: "Government office", services: [{ name: "Applications", prefix: "A", minutes: 12, appointments: true }, { name: "Payments", prefix: "P", minutes: 5 }, { name: "Document release", prefix: "D", minutes: 4 }] },
  bank: { industry: "banking", label: "Bank", services: [{ name: "Teller", prefix: "T", minutes: 5 }, { name: "Accounts and loans", prefix: "L", minutes: 20, appointments: true }] },
  retail: { industry: "retail", label: "Retail store", services: [{ name: "Customer service", prefix: "S", minutes: 6 }, { name: "Order pickup", prefix: "P", minutes: 3 }] },
  restaurant: { industry: "food", label: "Restaurant", services: [{ name: "Table for 1 to 4", prefix: "T", minutes: 15 }, { name: "Table for 5 or more", prefix: "L", minutes: 25 }, { name: "Takeout", prefix: "P", minutes: 6 }] },
  support: { industry: "corporate", label: "Customer service center", services: [{ name: "General help", prefix: "G", minutes: 8 }, { name: "Technical help", prefix: "H", minutes: 15, appointments: true }] },
  office: { industry: "corporate", label: "Corporate office", services: [{ name: "Visitor reception", prefix: "V", minutes: 3 }, { name: "HR desk", prefix: "H", minutes: 10, appointments: true }] },
  transport: { industry: "transportation", label: "Transport hub", services: [{ name: "Tickets", prefix: "T", minutes: 4 }, { name: "Passenger help", prefix: "H", minutes: 7 }] },
  event: { industry: "other", label: "Event", services: [{ name: "Registration", prefix: "R", minutes: 2 }, { name: "Help desk", prefix: "H", minutes: 5 }] },
  other: { industry: "other", label: "Something else", services: [{ name: "General service", prefix: "A", minutes: 5 }] },
}
export const industryLabel = (key: string) => INDUSTRIES[key as Industry] ?? "Other"
export const templatesFor = (industry: string) => Object.entries(TEMPLATES).filter(([, t]) => t.industry === (industry in INDUSTRIES ? industry : "other"))
