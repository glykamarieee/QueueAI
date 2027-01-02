// Shows "your turn" alerts and a friendly page when there is no connection.
// Pages and queue data are never stored, so nothing private stays on a shared device.
const CACHE = "queueai-offline-2", FILES = ["/offline.html", "/icon-192.png"]
self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))) })
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("queueai-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())))
self.addEventListener("fetch", (e) => {
  if (e.request.mode === "navigate") e.respondWith(fetch(e.request).catch(() => caches.match("/offline.html").then((r) => r ?? Response.error())))
  else if (new URL(e.request.url).pathname === "/icon-192.png") e.respondWith(fetch(e.request).catch(() => caches.match("/icon-192.png").then((r) => r ?? Response.error())))
})
self.addEventListener("push", (e) => {
  let m = {}
  try { m = e.data.json() } catch { /* an empty message still has to show something */ }
  const path = typeof m.path === "string" ? m.path : "/customer"
  e.waitUntil(self.registration.showNotification(m.title ?? "QueueAI", { body: m.body ?? "Open QueueAI to see what changed.", tag: path, renotify: true, icon: "/icon-192.png", badge: "/icon-192.png", vibrate: [200, 100, 200], data: { path } }))
})
self.addEventListener("notificationclick", (e) => {
  e.notification.close()
  const url = new URL(e.notification.data?.path ?? "/customer", self.location.origin)
  if (url.origin !== self.location.origin) return
  e.waitUntil(self.clients.matchAll({ type: "window" }).then((all) => all.find((c) => c.url === url.href)?.focus() ?? self.clients.openWindow(url.href)))
})
