/** Browsers register alerts only with these services. Without this check, someone could save any address and make the site call it. */
const SERVICES = [/^fcm\.googleapis\.com$/, /^jmt17\.google\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^[a-z0-9-]+\.notify\.windows\.com$/, /^web\.push\.apple\.com$/]
export function isPushService(endpoint: string, testOrigin?: string) {
  try {
    const u = new URL(endpoint)
    if (testOrigin && u.origin === testOrigin) return true
    return u.protocol === "https:" && !u.port && !u.username && SERVICES.some((s) => s.test(u.hostname))
  } catch { return false }
}
