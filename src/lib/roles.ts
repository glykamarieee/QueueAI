import type { Role } from "./types"

export const ROLE_INFO: Record<Role, { label: string; can: string }> = {
  owner: { label: "Organization owner", can: "Everything, including admins and other owners" },
  admin: { label: "Organization admin", can: "Branches, services, staff, settings and reports" },
  manager: { label: "Branch manager", can: "Services, counters, staff list and reports for a branch" },
  staff: { label: "Staff", can: "Run a counter and serve customers" },
  analyst: { label: "Analyst / auditor", can: "View reports and the activity log, nothing else" },
}

/** Copy of the role_permissions table, used for menus. A test checks that both match. */
export const PERMISSIONS = {
  owner: ["queue.operate", "tickets.view", "reports.view", "branch.manage", "branches.create", "priority.review", "team.view", "team.manage", "admins.manage", "audit.view", "organization.manage", "knowledge.manage"],
  admin: ["queue.operate", "tickets.view", "reports.view", "branch.manage", "branches.create", "priority.review", "team.view", "team.manage", "audit.view", "organization.manage", "knowledge.manage"],
  manager: ["queue.operate", "tickets.view", "reports.view", "branch.manage", "priority.review", "team.view"],
  staff: ["queue.operate", "tickets.view"],
  analyst: ["reports.view", "audit.view"],
} as const satisfies Record<Role, readonly string[]>
export type Permission = (typeof PERMISSIONS)["owner"][number]
export const PERMISSION_LABELS: Partial<Record<Permission, string>> = {
  "organization.manage": "Change organization settings and priority groups", "branches.create": "Add branches", "branch.manage": "Change services, counters and hours",
  "team.view": "See the team", "team.manage": "Invite and change staff", "priority.review": "Review priority requests", "reports.view": "See reports", "audit.view": "See the activity log",
  "queue.operate": "Run counters",
}

/** The parts of a workspace and the permission each one needs. */
export const SECTIONS = {
  dashboard: { label: "Dashboard", needs: "branch.manage" },
  counter: { label: "Counter", needs: "queue.operate" },
  reports: { label: "Reports", needs: "reports.view" },
  planning: { label: "Planning", needs: "reports.view" },
  settings: { label: "Branches and services", needs: "branch.manage" },
  knowledge: { label: "Assistant", needs: "knowledge.manage" },
  priority: { label: "Priority requests", needs: "priority.review" },
  team: { label: "Team", needs: "team.view" },
  activity: { label: "Activity log", needs: "audit.view" },
  organization: { label: "Organization", needs: "organization.manage" },
} as const satisfies Record<string, { label: string; needs: Permission }>
export type Section = keyof typeof SECTIONS
export type Access = { role: Role; branch_id: string | null; withheld: string[] }

export const can = (a: Access, p: Permission) => (PERMISSIONS[a.role] as readonly string[]).includes(p) && !a.withheld.includes(p)
export const canOpen = (a: Access, s: Section) => can(a, SECTIONS[s].needs) && !(s === "activity" && a.branch_id)
export const sectionsFor = (a: Access) => (Object.keys(SECTIONS) as Section[]).filter((s) => canOpen(a, s))
export const homeFor = (a: Access): Section | null => {
  const first: Record<Role, Section> = { owner: "dashboard", admin: "dashboard", manager: "dashboard", staff: "counter", analyst: "reports" }
  return canOpen(a, first[a.role]) ? first[a.role] : sectionsFor(a)[0] ?? null
}

/** Which welcome and guide fit this person. */
export type GuideKind = "customer" | "staff" | "lead" | "analyst" | "platform"
export const guideKind = (a: Access): GuideKind => (a.role === "staff" || a.role === "analyst" ? a.role : "lead")

/** Choices on the sign-in page. Admin covers branch managers, organization admins and owners, and the Super Admin. They guide where to go first and never grant access. */
export const LOGIN_ROLES = { customer: "Customer", staff: "Staff", admin: "Admin" } as const
export type LoginRole = keyof typeof LOGIN_ROLES
export const matchesChoice = (role: Role, choice: string) => (choice === "admin" ? ["owner", "admin", "manager"] : choice === "staff" ? ["staff", "analyst"] : []).includes(role)

/** Only same-site paths, so a login link cannot send people to another website. */
export const safePath = (next: string | null | undefined, fallback = "/customer") =>
  next && /^\/(?![/\\])[^\s\\]*$/.test(next) ? next : fallback

/** Where a workspace opens for this person. */
export const workspacePath = (slug: string, a: Access) => { const home = homeFor(a); return `/o/${slug}${home ? `/${home}` : ""}` }
