import { startDatabase } from "../../scripts/stack.mjs"

export default async function setup() {
  const db = await startDatabase({ port: 54330, dir: "test-db" })
  process.env.TEST_DATABASE_URL = db.url
  return () => db.stop()
}
