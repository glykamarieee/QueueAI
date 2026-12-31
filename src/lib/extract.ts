import "server-only"
import { detect } from "./knowledge"

const MAX_PAGES = 300, MAX_UNPACKED = 40 * 1024 * 1024

/** Total unpacked size a Word file declares, read from its zip directory without unpacking it. */
export function unpackedSize(bytes: Uint8Array) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let total = 0
  for (let i = 0; i + 46 <= bytes.length; i++) if (v.getUint32(i, true) === 0x02014b50) { total += v.getUint32(i + 24, true); i += 45 }
  return total
}

/** Reads the text of a PDF, Word or text file. Returns a message people can act on when it cannot. */
export async function extract(name: string, bytes: Uint8Array): Promise<{ type: "pdf" | "docx" | "txt"; text: string } | string> {
  const type = detect(name, bytes)
  if (!type) return "Use a PDF, Word (.docx) or text file."
  try {
    let text: string
    if (type === "txt") text = new TextDecoder().decode(bytes)
    else if (type === "docx") {
      if (unpackedSize(bytes) > MAX_UNPACKED) return "This Word file is too large once opened. Split it or paste the text."
      text = (await (await import("mammoth")).extractRawText({ buffer: Buffer.from(bytes) })).value
    } else {
      const { extractText, getDocumentProxy } = await import("unpdf")
      const pdf = await getDocumentProxy(bytes)
      if (pdf.numPages > MAX_PAGES) return `This PDF has more than ${MAX_PAGES} pages. Split it into smaller files.`
      text = (await extractText(pdf, { mergePages: false })).text.join("\n\n")
    }
    return text.trim() ? { type, text } : "No text was found. If this is a scan or a photo, paste the text instead."
  } catch { return "This file could not be read. It may be damaged or locked with a password." }
}
