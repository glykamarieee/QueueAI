import { expect, test } from "vitest"
import { helpFor } from "@/lib/help"
test.each([["How do I take a ticket?", "How to take a ticket"], ["How do I get alerts?", "Getting alerts"], ["Can I use this for my business?", "Using QueueAI at your place"], ["How long will I wait?", "How long you will wait"], ["how do i invite staff", "Staff accounts"],
  ["I forgot my password", "A forgotten password"], ["can I cancel", "Leaving a queue"], ["Is there a dark mode?", "Light and dark mode"], ["I missed my turn", "If you miss your call"], ["book an appointment", "Booking a time"], ["where do I scan the QR code", "Scanning a QR code"], ["Is it free?", "What it costs"]])("%s", (q, title) => { expect(helpFor(q)?.title).toBe(title) })
test("admits when it does not know", () => { for (const q of ["What is the capital of France?", "asdf", "???", "Write me a poem"]) expect(helpFor(q)).toBeNull() })
