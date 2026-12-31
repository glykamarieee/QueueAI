import path from "node:path"
import { defineConfig } from "vitest/config"

const resolve = { alias: { "@": path.resolve(import.meta.dirname, "src"), "server-only": path.resolve(import.meta.dirname, "tests/empty.ts") } }
export default defineConfig({
  test: {
    projects: [
      { resolve, test: { name: "unit", include: ["tests/unit/**/*.test.ts"] } },
      { resolve, test: { name: "db", include: ["tests/db/**/*.test.ts"], globalSetup: "tests/db/setup.ts", testTimeout: 20_000, hookTimeout: 20_000 } },
    ],
  },
})
