import type { MetadataRoute } from "next"
export default function manifest(): MetadataRoute.Manifest {
  return { name: "Ducq", short_name: "Ducq", description: "Join a queue and follow your place live.", id: "/customer", start_url: "/app", display: "standalone", background_color: "#f1fafb", theme_color: "#bfe3ee",
    icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }] }
}
