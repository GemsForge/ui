// Reads the logo for the header of a PDF. A PDF holds a JPEG as it is, so nothing is decoded here: unpacking a full
// logo would take more time than Cloudflare's free plan gives a request. The site makes a small JPEG on white
// beforehand, for example in the browser when the logo is uploaded (README, "The logo").
import type { PdfImage } from './pdf.js';

/** The largest file taken, in bytes. A logo 400 pixels a side is usually under 30 KB. */
export const SMALL_LOGO_BYTES = 200_000;
const MAX_SIDE = 1000;

/** The size of a small color JPEG, read from its header; null for anything else. */
export function jpegSize(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length > SMALL_LOGO_BYTES || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  const word = (at: number): number => (bytes[at] ?? 0) * 256 + (bytes[at + 1] ?? 0);
  for (let at = 2; at + 10 < bytes.length && bytes[at] === 0xff;) {
    const marker = bytes[at + 1] ?? 0;
    // C0 to C2 hold the size: 8 bits a color, height, width, then three colors.
    if (marker >= 0xc0 && marker <= 0xc2) {
      const height = word(at + 5), width = word(at + 7);
      return bytes[at + 4] === 8 && bytes[at + 9] === 3 && width && height && Math.max(width, height) <= MAX_SIDE ? { width, height } : null;
    }
    // Every other part before the picture itself says how long it is; less than its own two bytes is a broken file.
    const size = word(at + 2);
    if (size < 2) return null;
    at += 2 + size;
  }
  return null;
}

/** The character code of a hex digit. */
const digit = (n: number): number => n + (n < 10 ? 48 : 87);

/** A small color JPEG as `renderPdf` takes it; null for anything else, so the PDF can go without. */
export function pdfLogo(file: ArrayBuffer): PdfImage | null {
  const bytes = new Uint8Array(file), size = jpegSize(bytes);
  if (!size) return null;
  // Written as one block of text: joining a string for every byte is several times slower.
  const hex = new Uint8Array(bytes.length * 2);
  bytes.forEach((b, i) => { hex[i * 2] = digit(b >> 4); hex[i * 2 + 1] = digit(b & 15); });
  return { ...size, data: new TextDecoder().decode(hex) };
}
