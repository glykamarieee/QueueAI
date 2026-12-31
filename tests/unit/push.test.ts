import { describe, expect, it } from "vitest"
import { isPushService } from "@/lib/push-host"
describe("alert addresses", () => {
  it.each(["https://fcm.googleapis.com/fcm/send/abc", "https://updates.push.services.mozilla.com/wpush/v2/x", "https://wns2-sg2p.notify.windows.com/w/?token=x", "https://web.push.apple.com/Qx"])("accept %s", (u) => expect(isPushService(u)).toBe(true))
  it.each(["http://fcm.googleapis.com/x", "https://localhost/x", "https://169.254.169.254/latest", "https://fcm.googleapis.com.evil.test/x", "https://evil.test/fcm.googleapis.com", "https://fcm.googleapis.com:8443/x", "https://a@fcm.googleapis.com/x", "https://xnotify.windows.com/", "nonsense"])("refuse %s", (u) => expect(isPushService(u)).toBe(false))
  it("allow the test stand-in only when it is named", () => { expect(isPushService("http://localhost:54341/test/push/1", "http://localhost:54341")).toBe(true); expect(isPushService("http://localhost:54341/test/push/1")).toBe(false) })
})
