const MESSAGES: Record<string, string> = {
  NOT_SIGNED_IN: "Sign in to do this.",
  SESSION_ENDED: "Your session has ended. Sign in again to continue.",
  NOT_ALLOWED: "Your role does not allow this. Ask an owner or admin of the organization.",
  INVALID_INPUT: "Some details are not valid. Check them and try again.",
  RATE_LIMITED: "Too many requests in a short time. Wait a minute, then try again.",
  SERVICE_NOT_FOUND: "This service is not available. The QR code may have been replaced, so ask staff for a new one.",
  BRANCH_CLOSED: "This branch is closed right now, so nobody can join the queue.",
  SERVICE_PAUSED: "This service is paused. Try again later or ask staff.",
  QUEUE_FULL: "This queue is full. Try again when a few people have been served.",
  NOT_FOUND: "This could not be found. It may have been removed.",
  WRONG_STATE: "This has already changed. The screen now shows the latest state.",
  TOO_CLOSE: "Your turn is too close for that. Choose a shorter time or stay nearby.",
  NOBODY_BEHIND: "Nobody is behind you right now, so there is no one to let go first.",
  ALREADY_RATED: "You have already rated this visit.",
  COUNTER_TAKEN: "Someone else is using this counter. Choose another one.",
  COUNTER_BUSY: "Finish with the current customer first.",
  COUNTER_NOT_OPEN: "Open this counter first.",
  NOT_YOUR_TICKET: "This customer is at another counter.",
  TRANSFER_NOT_ALLOWED: "That service does not accept transfers.",
  REASON_REQUIRED: "Add a short reason. It is saved in the activity log.",
  ORG_SUSPENDED: "This organization is suspended. Contact platform support.",
  LAST_OWNER: "An organization needs at least one owner. Make someone else an owner first.",
  INVITE_INVALID: "This invitation has expired or was already used. Ask for a new one.",
  INVITE_OTHER_EMAIL: "This invitation is for a different email address. Sign in with the address that was invited.",
  SLOT_UNAVAILABLE: "That time cannot be booked. Choose another one.",
  SLOT_TAKEN: "Someone just took that time. Choose another one.",
  ALREADY_BOOKED: "You already have an appointment at that time.",
  TOO_LATE: "It is too late to change this online. Contact the branch.",
  CHECK_IN_WINDOW: "Check-in opens 30 minutes before the appointment and closes 15 minutes after it starts.",
  DOCUMENT_TOO_LARGE: "This document is empty or too long. The limit is about 600,000 characters.",
  DOCUMENT_LIMIT: "The limit for documents is reached. Delete one first.",
  EMAIL_NOT_CONFIRMED: "Confirm your email first. Check your inbox for the link.",
  SIGNUP_CLOSED: "New organizations cannot register right now. Try again later.",
  ACCOUNT_SUSPENDED: "This account is suspended. Contact support to reactivate it.",
  COUNTER_NOT_ASSIGNED: "This counter is assigned to other staff. Choose another one or ask your manager.",
  ALREADY_REQUESTED: "You already have a pending or approved request for this group.",
  PROOF_MISSING: "This group needs a proof document, and the customer has not added one yet.",
  OWN_REQUEST: "You cannot review your own request. Ask a colleague.",
}

/** Turns a database or network error into a message people can act on. */
export function explain(error: { message?: string; code?: string } | null | undefined): string {
  const code = error?.message?.trim() ?? ""
  if (MESSAGES[code]) return MESSAGES[code]
  if (error?.code === "23505") return "That name is already used here. Choose another one."
  if (error?.code === "42501") return MESSAGES.NOT_ALLOWED
  if (/fetch|network|timeout/i.test(code)) return "No connection to the server. Check your internet and try again."
  return "Something went wrong on our side. Try again in a moment."
}
