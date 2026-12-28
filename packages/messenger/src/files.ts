/** The messenger's rules for files: which may be opened or sent, and what they are called. Pure, so screens and servers share them. */

const IMAGE = 'image';
const OFFICE = 'office';
/** Every type a site may allow, by the ending of its name. `media` is what a sent file is labeled as. */
const TYPES = {
  pdf: { kind: 'pdf', media: 'application/pdf' },
  jpg: { kind: IMAGE, media: 'image/jpeg' },
  jpeg: { kind: IMAGE, media: 'image/jpeg' },
  png: { kind: IMAGE, media: 'image/png' },
  gif: { kind: IMAGE, media: 'image/gif' },
  webp: { kind: IMAGE, media: 'image/webp' },
  heic: { kind: IMAGE, media: 'image/heic' },
  heif: { kind: IMAGE, media: 'image/heif' },
  doc: { kind: OFFICE, media: 'application/msword' },
  docx: { kind: OFFICE, media: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
  xls: { kind: OFFICE, media: 'application/vnd.ms-excel' },
  xlsx: { kind: OFFICE, media: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
  ppt: { kind: OFFICE, media: 'application/vnd.ms-powerpoint' },
  pptx: { kind: OFFICE, media: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' },
} as const;
export type FileType = keyof typeof TYPES;
/** The types a site may allow. Those that can hold a program or a script, such as `html`, `svg`, `zip` and `docm`, are never among them. */
export const FILE_TYPES = Object.keys(TYPES) as readonly FileType[];
/** The most a site may allow: 10 MB for all files of one email together. */
export const MAX_FILE_BYTES = 10_000_000;
/** The most files in one email: sent from here, and listed from someone else's. */
export const MAX_FILES = { sent: 20, listed: 100 } as const;

/** What a site allows. */
export interface FileRules {
  /** For all files of one email together. */
  maxBytes: number;
  types: readonly FileType[];
}

/** The type a file's name says it is, or null for one that is never allowed. Only the last ending counts: `photo.jpg.exe` is an `exe`. */
export function fileType(name: string): FileType | null {
  const ending = /\.([^.]+)$/.exec(name)?.[1]?.toLowerCase() ?? '';
  return Object.hasOwn(TYPES, ending) ? (ending as FileType) : null;
}
export const mediaType = (type: FileType): string => TYPES[type].media;
export const isAllowedType = (name: string, rules: FileRules): boolean => {
  const type = fileType(name);
  return type !== null && rules.types.includes(type);
};

const NAME_LENGTH = 150;
/**
 * A file name that says what it is and is safe to save. Hidden characters go, also those that turn text around: with one,
 * a program can look like a PDF. So do folders and characters a computer doesn't allow in a name.
 */
export function cleanFileName(name: string): string {
  const base = (name.split(/[\\/]/).pop() ?? '')
    .replace(/[\t\r\n]/g, ' ').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/[:*?"<>|]/g, '_')
    .replace(/\s+/g, ' ').trim().replace(/^[. ]+|[. ]+$/g, '');
  if (!base) return 'file';
  if (base.length <= NAME_LENGTH) return base;
  const ending = /\.[^.]{1,10}$/.exec(base)?.[0] ?? '';
  // By whole characters, so half an emoji is never left.
  let short = '';
  for (const char of base.slice(0, base.length - ending.length)) {
    if (short.length + char.length + ending.length > NAME_LENGTH) break;
    short += char;
  }
  return short.trimEnd() + ending;
}

const text = (bytes: Uint8Array, from: number, to: number): string => String.fromCharCode(...bytes.subarray(from, to));
const starts = (bytes: Uint8Array, ...first: number[]): boolean => first.every((byte, i) => bytes[i] === byte);
/** Every Office file since 2007 lists this part by name. A plain zip doesn't. */
const OFFICE_PART = [...'[Content_Types].xml'].map((char) => char.charCodeAt(0));
function includes(bytes: Uint8Array, part: readonly number[]): boolean {
  for (let at = bytes.indexOf(part[0]!); at !== -1; at = bytes.indexOf(part[0]!, at + 1)) if (part.every((byte, i) => bytes[at + i] === byte)) return true;
  return false;
}
function kindOf(bytes: Uint8Array): string | null {
  if (text(bytes, 0, 1024).includes('%PDF-')) return 'pdf';
  if (starts(bytes, 0xff, 0xd8, 0xff) || starts(bytes, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a) || /^GIF8[79]a/.test(text(bytes, 0, 6))) return IMAGE;
  if (text(bytes, 0, 4) === 'RIFF' && text(bytes, 8, 12) === 'WEBP') return IMAGE;
  if (text(bytes, 4, 8) === 'ftyp' && /^(hei[cxms]|hev[cxms]|mif1|msf1|heif)$/.test(text(bytes, 8, 12))) return IMAGE;
  // Office files before 2007, and newer ones with a password.
  if (starts(bytes, 0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1)) return OFFICE;
  if (starts(bytes, 0x50, 0x4b, 0x03, 0x04) && includes(bytes, OFFICE_PART)) return OFFICE;
  return null;
}
/** Whether a file holds what its name says. A photo with the ending of another kind of photo is fine; a program called `.pdf` isn't. */
export function isWhatItSays(name: string, bytes: Uint8Array): boolean {
  const type = fileType(name);
  return type !== null && kindOf(bytes) === TYPES[type].kind;
}

/** A size the way people say it: "240 kB", "1.2 MB". */
export function fileSize(bytes: number, locale?: string): string {
  const [value, unit] = bytes < 999_500 ? [Math.max(bytes && 1, Math.round(bytes / 1000)), 'kilobyte'] : [bytes / 1_000_000, 'megabyte'];
  return new Intl.NumberFormat(locale, { style: 'unit', unit, maximumFractionDigits: 1 }).format(value);
}

/** The header that makes a browser save a file under this name, whatever is in it. */
export function downloadHeader(name: string): string {
  const plain = name.replace(/[^\x20-\x7e]|["\\%]/g, '_');
  const full = encodeURIComponent(name).replace(/['()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
  return `attachment; filename="${plain}"; filename*=UTF-8''${full}`;
}
