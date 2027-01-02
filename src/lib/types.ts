export type Role = "owner" | "admin" | "manager" | "staff" | "analyst"
export type TicketStatus = "waiting" | "called" | "serving" | "paused" | "completed" | "cancelled" | "no_show"
export type Priority = "standard" | "priority" | "appointment" | "urgent"

export type Estimate = { seconds: number; low: number; high: number; basis: "learned" | "history" | "typical"; sample: number; open_counters: number; service_seconds: number; formula?: number }
export type ServiceCard = {
  code: string; name: string; description: string | null; paused: boolean; waiting: number; full: boolean
  priority: boolean; priority_ratio: number; appointments: boolean; estimate: Estimate
}
export type BranchPublic = {
  code: string; name: string; address: string | null; announcement: string | null; organization: string; industry: string; description: string | null
  timezone: string; open: boolean; accepting: boolean; saved: boolean; as_of: string
  hours: { weekday: number; opens: string; closes: string }[]; holidays: { day: string; name: string }[]; services: ServiceCard[]; categories: { id: string; name: string }[]
}
export type ServicePublic = ServiceCard & { branch: string; branch_code: string; organization: string; open: boolean; timezone: string; slot_minutes: number; window_days: number; cancel_minutes: number; categories: { id: string; name: string; approved: boolean }[] }
export type TicketPublic = {
  label: string; status: TicketStatus; priority: Priority; priority_requested: boolean; service: string; service_code: string; branch: string; branch_code: string; organization: string
  announcement: string | null; service_paused: boolean; counter: string | null; joined_at: string; called_at: string | null; call_count: number
  finished_at: string | null; timezone: string; ahead: number | null; estimate: Estimate | null; priority_ratio: number; priority_enabled: boolean; rated: boolean; as_of: string
  errands: boolean; away: number | null; head_back: boolean; more_time: number | null; behind: number | null
}
export type Board = {
  branch: string; organization: string; announcement: string | null; open: boolean; timezone: string; as_of: string
  now: { label: string; status: "called" | "serving"; counter: string | null; service: string; called_at: string; call_count: number }[]
  services: { name: string; paused: boolean; waiting: number }[]
}
export type DirectoryRow = { code: string; branch: string; organization: string; industry: string; address: string | null; open: boolean; waiting: number; saved: boolean }
export type MyTicket = { token: string; label: string; status: TicketStatus; service: string; branch: string; organization: string; branch_code: string; created_at: string; ahead: number | null; rated: boolean }
export type MyAppointment = { id: string; service: string; service_code: string; branch: string; organization: string; timezone: string; starts_at: string; status: string; can_change: boolean; can_check_in: boolean }

export type Organization = { id: string; name: string; slug: string; industry: string; description: string | null; timezone: string; is_public: boolean; status: "active" | "suspended"; retention_days: number; near_count: number; errand_enabled: boolean; more_time_enabled: boolean; more_time_people: number; phone: string | null; country: string | null; address: string | null }
export type Branch = { id: string; organization_id: string; name: string; address: string | null; timezone: string | null; announcement: string | null; is_active: boolean; accepting: boolean; join_code: string }
export type Service = {
  id: string; branch_id: string; name: string; description: string | null; prefix: string; default_minutes: number; capacity: number | null; is_active: boolean; is_paused: boolean
  priority_enabled: boolean; priority_ratio: number; allow_transfer_in: boolean; appointments_enabled: boolean; slot_minutes: number; slot_capacity: number
  lead_minutes: number; window_days: number; cancel_minutes: number; join_code: string
}
export type Counter = { id: string; branch_id: string; name: string; is_active: boolean; operator_id: string | null; opened_at: string | null; counter_services: { service_id: string }[]; counter_staff: { user_id: string }[] }
export type Ticket = {
  id: string; label: string; status: TicketStatus; priority: Priority; source: string; priority_category_id: string | null; service_id: string; branch_id: string; counter_id: string | null
  customer_name: string | null; note: string | null; sort_at: string; created_at: string; called_at: string | null; started_at: string | null; call_count: number; away_minutes: number | null; head_back_notified: boolean
}
export type Operation = {
  id: string; name: string; branch_id: string; branch: string; paused: boolean; open: boolean; max_waiting: number | null; avg_seconds: number; sd_seconds: number; sample: number
  basis: string; capacity: number; open_counters: number; waiting: number; longest_wait: number; joined_hour: number; completed_hour: number
}
export type TurnModel = { service: string; branch: string; visits: number; tested: number | null; active: boolean; error_seconds: number | null; formula_error_seconds: number | null; trained_at: string | null }
type Group = { name: string; joined: number; completed: number; wait: number | null; service: number | null; no_show: number }
export type Metrics = {
  joined: number; completed: number; cancelled: number; no_show: number; active: number
  wait_avg: number | null; wait_p50: number | null; wait_p90: number | null; service_avg: number | null
  by_day: { day: string; joined: number; completed: number; wait: number | null }[]
  by_hour: { weekday: number; hour: number; n: number }[]
  by_service: Group[]; by_branch: Group[]; by_staff: { name: string; completed: number; service: number | null; busy: number }[]
  fairness: { lane: "standard" | "priority"; n: number; wait: number; p90: number }[]
  feedback: { n: number; avg: number | null; counts: Record<string, number> }
  accuracy: { n: number; mae: number | null; baseline_mae: number | null; in_range: number | null; recent_mae: number | null; earlier_mae: number | null; learned: number; learned_mae: number | null; learned_formula_mae: number | null }
  as_of: string
}
export type Result = { ok: true; message?: string; value?: string } | { ok: false; error: string; field?: string }
export type Proof = { path: string; type: string }
export type MyPriority = { id: string; organization: string; category: string; requires_proof: boolean; status: "pending" | "approved" | "rejected"; reason: string | null; created_at: string; reviewed_at: string | null; expires_at: string | null; documents: Proof[] }
export type PriorityReview = MyPriority & { customer: string; email: string; message: string | null; reviewer: string | null }
export type PriorityOptions = { id: string; organization: string; categories: { id: string; name: string; instructions: string | null; requires_proof: boolean }[] }
export type PriorityCategory = { id: string; name: string; instructions: string | null; requires_proof: boolean; valid_days: number; is_active: boolean }
export type Member = { user_id: string; email: string | null; full_name: string | null; role: Role; branch_id: string | null; withheld: string[]; status: "active" | "suspended"; created_at: string }
export type Invitation = { id: string; email: string; role: Role; branch_id: string | null; created_at: string; expires_at: string; accepted_at: string | null; revoked_at: string | null }
export type Registration = { name: string; industry: string; phone: string; country: string; address: string; timezone: string }
