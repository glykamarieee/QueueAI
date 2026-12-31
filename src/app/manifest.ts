import type { MetadataRoute } from "next"
export default function manifest(): MetadataRoute.Manifest {
  return { name: "QueueAI", short_name: "QueueAI", description: "Join a queue and follow your place live.", start_url: "/customer", display: "standalone", background_color: "#f5f5f2", theme_color: "#1f3a5f",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }, { src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }] }
}
