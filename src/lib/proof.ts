/** Reads the first bytes, because a file name or browser type can be faked. */
export function proofType(b: Uint8Array): "image/jpeg" | "image/png" | "application/pdf" | null {
  const starts = (...sig: number[]) => sig.every((v, i) => b[i] === v)
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg"
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png"
  if (starts(0x25, 0x50, 0x44, 0x46, 0x2d)) return "application/pdf"
  return null
}
export const PROOF_MAX = 4 * 1024 * 1024
