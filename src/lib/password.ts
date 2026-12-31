/** The rules a new password must meet. Shown while typing and checked again on the server. */
export const PASSWORD_RULES = [
  { label: "At least 8 characters", ok: (p: string) => p.length >= 8 },
  { label: "An uppercase and a lowercase letter", ok: (p: string) => /\p{Lu}/u.test(p) && /\p{Ll}/u.test(p) },
  { label: "A number or symbol", ok: (p: string) => /[^\p{L}\s]/u.test(p) },
] as const
export const passwordProblem = (p: string) => {
  const missing = PASSWORD_RULES.find((r) => !r.ok(p))
  if (missing) return `Choose a stronger password. It needs: ${missing.label.toLowerCase()}.`
  return new TextEncoder().encode(p).length > 72 ? "Use at most 72 characters for the password." : null
}
