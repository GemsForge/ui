/**
 * Builds the emails: fills in details, cleans the owner's HTML and puts the words in the company look. Server only.
 *
 * Cleaning reads the HTML with parse5, the parser jsdom uses, which follows the same rules as a browser. Then it writes a
 * new email from the tags, attributes and styles listed below. Anything not listed is left out, so nothing unknown gets through.
 */
import { parse, type DefaultTreeAdapterTypes as Tree } from 'parse5';
import { cleanLine, detailLabel, escapeHtml, fillDetails, LIMITS, paragraphs, plainLook } from './rules.js';
import type { CompanyLook, EmailPreview, TemplateFormat } from './types.js';

type Fill = (name: string, optional: boolean) => string;
interface Clean { content: string; bodyStyle: string; /** As the owner wrote it, when it holds a detail. */ ownBodyStyle: string; text: string; removed: string[] }

const set = (names: string): ReadonlySet<string> => new Set(names.split(' '));
const TAGS = set('a abbr b blockquote br caption center code col colgroup dd del div dl dt em h1 h2 h3 h4 h5 h6 hr i img ins li ol p pre s small span strong sub sup table tbody td tfoot th thead tr u ul');
const VOID = set('br hr img col');
/** Left out with everything inside them. Any other unknown tag loses only itself. */
const DROPPED = set('applet audio base canvas embed frame frameset head iframe input link math meta noembed noframes noscript object option plaintext script select style svg template textarea title video xmp');
/** Every email has these, so taking them out is not worth a warning. */
const EXPECTED = set('head meta title');
const BLOCKS = set('blockquote center dd div dl dt h1 h2 h3 h4 h5 h6 hr li ol p pre table tr ul');
const SPACED = set('blockquote h1 h2 h3 h4 h5 h6 ol p table ul');
const ATTRIBUTES = set('align alt aria-hidden aria-label bgcolor border cellpadding cellspacing colspan dir height lang role rowspan scope start title valign width');
const STYLES = new RegExp(`^(?:${[
  'color', 'background', 'background-color', 'font', 'font-(?:family|size|style|weight|variant)', 'line-height', 'letter-spacing', 'word-spacing', 'word-break', 'overflow-wrap',
  'white-space', 'text-(?:align|decoration|transform|indent)', 'vertical-align', '(?:margin|padding)(?:-(?:top|right|bottom|left))?', 'border(?:-(?:top|right|bottom|left))?(?:-(?:color|style|width))?',
  'border-(?:radius|collapse|spacing)', '(?:min-|max-)?(?:width|height)', 'display', 'overflow', 'object-fit', 'list-style(?:-type)?', 'table-layout', 'direction',
].join('|')})$`);
const STYLE_FUNCTIONS = set('rgb rgba hsl hsla calc linear-gradient');
const MAX_DEPTH = 200;
const HTML = 'http://www.w3.org/1999/xhtml';

/** An address an email may use, or "". Links open web pages, email and phone; images load over https or come attached. */
function safeUrl(value: string, image = false): string {
  const url = value.replace(/[\u0000-\u001f\u007f-\u009f]/g, '').trim().replace(/\s/g, '%20');
  return (image ? /^(?:https:\/\/|cid:)/i : /^(?:https?:\/\/|mailto:|tel:)/i).test(url) ? url : '';
}

/** Keeps the listed styles. Nothing that can load a file or run code has a way to be written. */
function safeStyle(value: string): string {
  return value.split(';').flatMap((part) => {
    const split = part.indexOf(':');
    const name = part.slice(0, split).trim().toLowerCase();
    const setting = part.slice(split + 1).trim();
    const functions = [...setting.matchAll(/([\w-]*)\s*\(/g)].map((match) => match[1]!.toLowerCase());
    const safe = split > 0 && STYLES.test(name) && /^[\w\s#%.,'"()+/!-]+$/.test(setting) && functions.every((called) => STYLE_FUNCTIONS.has(called));
    return safe ? [`${name}:${setting}`] : [];
  }).join(';');
}

/**
 * Mail apps paint a link their own blue unless its tag says otherwise. One with its own color is left alone, and so is one
 * with its own background, where the added color could be unreadable.
 */
function withColor(attributes: string, color: string): string {
  const own = written(attributes, 'style');
  if (!own) return `${attributes} style="color:${color}"`;
  return /(?:^|;)(?:color|background(?:-color)?):/.test(own.value) ? attributes : `${attributes.slice(0, own.at)}color:${color};${attributes.slice(own.at)}`;
}

/** One attribute in a tag this file wrote, and where its value starts. Reads whole attributes, so a title that says ` style=` is not one. */
function written(attributes: string, name: string): { value: string; at: number } | undefined {
  const found = new RegExp(`^((?: [\\w-]+="[^"]*")*? ${name}=")([^"]*)"`).exec(attributes);
  return found ? { value: found[2]!, at: found[1]!.length } : undefined;
}

/** How a detail in the words is written as HTML. Never used inside a tag. */
type Show = (name: string, optional: boolean) => string;
const showFilled = (fill: Fill): Show => (name, optional) => escapeHtml(fill(name, optional)).replace(/\n/g, '<br>');

/**
 * The owner's HTML, filled in and cleaned, with the same words as plain text. `editing` keeps what the owner wrote in a
 * tag beside its filled-in value, so an edited email can be saved with its details still in it. `linkColor`, a checked
 * color or "", is for links that bring no color of their own.
 */
export function cleanHtml(source: string, fill: Fill = (name, optional) => `{{${name}${optional ? '?' : ''}}}`, show: Show = showFilled(fill), editing = false, linkColor = ''): Clean {
  const removed = new Set<string>();
  let html = '';
  let text = '';
  let bodyStyle = '';
  let ownBodyStyle = '';

  /**
   * An address in a link or an image, and whether it is empty only because its first detail isn't filled in. A detail inside
   * an address is encoded, so it can't change its kind. One that starts it, or stands in the site's name, does choose where
   * it leads, so a template should use the site's own details there.
   */
  const address = (value: string, image: boolean): { url: string; waiting: boolean } => {
    const [, detail = '', rest = ''] = /^\s*(\{\{\s*\w+\??\s*\}\})?(.*)$/s.exec(value) ?? [];
    const start = fillDetails(detail, fill);
    const url = safeUrl(start + fillDetails(rest, (name, optional) => encodeURIComponent(fill(name, optional))), image);
    return { url, waiting: !url && detail !== '' && /^(?:\[|$)/.test(start.trim()) };
  };
  const was = (name: string, value: string): string => (editing && value.includes('{{') ? ` data-msgr-was-${name}="${escapeHtml(value)}"` : '');
  const attributes = (element: Tree.Element): string => element.attrs.map(({ name, value }) => {
    const isUrl = (name === 'href' && element.tagName === 'a') || (name === 'src' && element.tagName === 'img');
    if (isUrl) {
      const { url, waiting } = address(value, name === 'src');
      if (!url && !waiting) removed.add(name);
      return url ? ` ${name}="${escapeHtml(url)}"${was(name, value)}` : waiting ? was(name, value) : '';
    }
    if (name === 'style') {
      const style = safeStyle(fillDetails(value, fill));
      return (style && ` style="${escapeHtml(style)}"`) + was(name, value);
    }
    if (ATTRIBUTES.has(name)) return ` ${name}="${escapeHtml(fillDetails(value, fill))}"${was(name, value)}`;
    if (name.startsWith('on') || name === 'srcset' || name === 'background') removed.add(name);
    return '';
  }).join('');

  const walk = (nodes: readonly Tree.ChildNode[], depth: number, hidden: boolean): void => {
    for (const node of nodes) {
      if (node.nodeName === '#text') {
        const { value } = node as Tree.TextNode;
        html += fillDetails(value, show, escapeHtml);
        if (!hidden) text += fillDetails(value, fill, (part) => part.replace(/\s+/g, ' '));
        continue;
      }
      if (!('tagName' in node)) continue; // comments and the doctype
      const tag = node.tagName;
      if (node.namespaceURI !== HTML || DROPPED.has(tag) || depth > MAX_DEPTH) {
        if (!EXPECTED.has(tag)) removed.add(tag);
        // A style or script in the head is worth saying too.
        if (tag === 'head') for (const child of node.childNodes) if ('tagName' in child && !EXPECTED.has(child.tagName)) removed.add(child.tagName);
        continue;
      }
      if (tag === 'body') {
        const own = node.attrs.find((attr) => attr.name === 'style')?.value ?? '';
        bodyStyle = safeStyle(fillDetails(own, fill));
        ownBodyStyle = own.includes('{{') ? own : bodyStyle;
      }
      if (tag === 'form') removed.add(tag);
      const known = TAGS.has(tag);
      const own = known ? attributes(node) : '';
      const link = tag === 'a' ? written(own, 'href')?.value.replace(/&amp;/g, '&') : undefined;
      const invisible = hidden || /display:\s*none/.test(own);
      if (known) html += `<${tag}${link && linkColor ? withColor(own, linkColor) : own}>`;
      if (!hidden && (tag === 'br' || BLOCKS.has(tag))) text += SPACED.has(tag) ? '\n\n' : '\n';
      const label = text.length;
      if (!VOID.has(tag)) {
        walk(node.childNodes, depth + 1, invisible);
        if (known) html += `</${tag}>`;
      }
      if (hidden) continue;
      if (link && !text.slice(label).includes(link.replace(/^(?:https?:\/\/|mailto:|tel:)/i, ''))) text += ` (${link.replace(/^(?:mailto:|tel:)/i, '')})`;
      if (tag === 'td' || tag === 'th') text += ' ';
      if (BLOCKS.has(tag)) text += SPACED.has(tag) ? '\n\n' : '\n';
    }
  };
  walk(parse(source).childNodes, 0, false);
  return { content: html.trim(), bodyStyle, ownBodyStyle, text: text.replace(/[ \t\u00a0]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim(), removed: [...removed] };
}

const isColor = (value: string | undefined): value is string => /^#[0-9a-f]{6}$/i.test(value ?? '');
function luminance(color: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const part = parseInt(color.slice(at, at + 2), 16) / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

const WHITE = '#ffffff';
const INK = '#222222';

/** The look's color for links, dark when it would be too pale to read. A site's own design has a background only it knows, so there the accent is used as it is, or nothing. */
function linkColorOf({ colors, design }: CompanyLook): string {
  const accent = isColor(colors?.accent) ? colors.accent : '';
  if (design) return accent;
  return accent && contrast(accent, WHITE) >= 4.5 ? accent : INK;
}

/** The email's shell, for any mail app. */
const page = (look: CompanyLook | null, subject: string, style: string, content: string): string =>
  `<!doctype html><html lang="${escapeHtml(look?.lang || 'en')}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light">`
  + `<title>${escapeHtml(subject)}</title></head><body style="margin:0;padding:0;background:${WHITE};${escapeHtml(style)}">${content}</body></html>`;

/** Contact details as separate lines: the words, and the same as HTML. */
function contactLines(look: CompanyLook, linkColor: string): { text: string; html: string }[] {
  const { name, title, phone, email, website, address } = look.contact ?? {};
  const link = (href: string, label: string): string => {
    const url = safeUrl(href);
    return url ? `<a href="${escapeHtml(url)}" style="color:${linkColor}">${escapeHtml(label)}</a>` : escapeHtml(label);
  };
  const line = (value: string | undefined, html: (value: string) => string = escapeHtml): { text: string; html: string }[] => {
    const text = cleanLine(value ?? '', 200);
    return text ? [{ text, html: html(text) }] : [];
  };
  return [
    ...line(name, (value) => `<strong>${escapeHtml(value)}</strong>`),
    ...line(title),
    ...line(name || title ? look.name : ''),
    ...line(phone, (value) => link(`tel:${value.replace(/[^\d+]/g, '')}`, value)),
    ...line(email, (value) => link(`mailto:${value}`, value)),
    ...line(website, (value) => link(/^https?:/i.test(value) ? value : `https://${value}`, value.replace(/^https?:\/\/|\/$/g, ''))),
    ...line(address),
  ];
}

/** Words in the company look: a band with the logo and name, the words, then the contact details. */
function inLook(look: CompanyLook, subject: string, content: string, details: Details): string {
  if (look.design) {
    // A random mark, so nobody can move the words by typing it.
    const mark = crypto.randomUUID();
    const own = cleanHtml(look.design, (name) => (name === 'message' ? mark : details.known.get(name) ?? ''));
    if (own.content.split(mark).length !== 2 || new RegExp(`<[^>]*${mark}`).test(own.content)) throw new Error('Messenger: `look.design` needs {{message}} once, where the words go.');
    return page(look, subject, own.bodyStyle, own.content.replace(mark, () => content));
  }
  const { colors = {}, logo } = look;
  const band = isColor(colors.band) ? colors.band : INK;
  const onBand = contrast(band, WHITE) >= contrast(band, '#000000') ? WHITE : '#000000';
  const accent = isColor(colors.accent) ? colors.accent : INK;
  const font = `font-family:${escapeHtml(/^[\w\s,'"-]+$/.test(look.font ?? '') ? look.font! : 'Arial, Helvetica, sans-serif')}`;
  const size = (value: number | undefined): number => Math.min(Math.max(Math.round(Number(value) || 40), 8), 300);
  const src = safeUrl(logo?.src ?? '', true);
  const mark = src && `<td style="padding:0 14px 0 0" valign="middle"><img src="${escapeHtml(src)}" alt="" width="${size(logo!.width)}" height="${size(logo!.height)}" style="display:block;border:0;object-fit:contain"></td>`;
  const lines = contactLines(look, linkColorOf(look)).map(({ html }) => `<div>${html}</div>`).join('');
  const table = 'role="presentation" cellpadding="0" cellspacing="0" border="0"';
  return page(look, subject, `background:${isColor(colors.page) ? colors.page : '#f2f2f2'}`, [
    `<table ${table} width="100%"><tr><td align="center" style="padding:24px 12px">`,
    `<table ${table} width="600" style="width:100%;max-width:600px;background:${WHITE};border-radius:10px;overflow:hidden;${font};color:${INK}">`,
    `<tr><td style="padding:20px 28px;background:${band};color:${onBand}"><table ${table}><tr>${mark}<td valign="middle" style="${font};font-size:20px;line-height:1.3;font-weight:bold;color:${onBand}">${escapeHtml(look.name)}</td></tr></table></td></tr>`,
    `<tr><td style="padding:28px 28px 14px;${font};font-size:16px;line-height:1.6;color:${INK}">${content}</td></tr>`,
    lines && `<tr><td style="padding:0 28px 28px"><div style="border-top:2px solid ${accent};padding-top:14px;${font};font-size:14px;line-height:1.6;color:${INK}">${lines}</div></td></tr>`,
    '</table></td></tr></table>',
  ].join(''));
}

export interface EmailSource {
  subject: string;
  /** Used when `subject` is empty: the conversation's own, which keeps its email thread together. */
  ownSubject?: string;
  body: string;
  format: TemplateFormat;
  /** Typed for this one person, so the words are used exactly as they are. */
  typed?: boolean;
}
export interface Details {
  /** What the site knows. */
  known: ReadonlyMap<string, string>;
  /** What the owner filled in, for details the site doesn't know. */
  given?: ReadonlyMap<string, string>;
}
export interface BuiltEmail extends EmailPreview {
  /** The plain-text part: the words, then the contact details. */
  plain: string;
}

/** Whether an email is only its words. A whole page brings its own look. */
const isBare = (look: CompanyLook | null, format: TemplateFormat): boolean => format !== 'page' && (!look || look.design?.trim() === '{{message}}');

/** One email from its source, filled in, cleaned and in the company look. */
export function buildEmail({ subject: rawSubject, ownSubject = '', body, format, typed = false }: EmailSource, look: CompanyLook | null, details: Details): BuiltEmail {
  const asked = new Map<string, boolean>();
  const missing = new Set<string>();
  const fill: Fill = (name, optional) => {
    const known = details.known.get(name)?.trim();
    if (known) return known;
    asked.set(name, asked.get(name) || !optional);
    const given = details.given?.get(name)?.trim();
    if (given || optional) return given ?? '';
    missing.add(name);
    return `[${detailLabel(name)}]`;
  };
  /** A detail still to fill in stands out. Such an email can be looked at, but not sent. */
  const show: Show = (name, optional) => {
    const value = showFilled(fill)(name, optional);
    return missing.has(name) ? `<mark style="padding:1px 6px;border-radius:4px;background:#fff0b3;color:${INK}">${value}</mark>` : value;
  };
  const filled = (text: string): string => (typed ? text : fillDetails(text, fill));
  const subject = cleanLine(filled(rawSubject), LIMITS.subject) || ownSubject;
  let html: string;
  let text: string;
  let removed: string[] = [];
  if (format === 'text') {
    text = filled(body).trim();
    const content = typed ? paragraphs(body) : fillDetails(paragraphs(body), show);
    html = look ? inLook(look, subject, content, details) : plainLook(content);
  } else {
    const clean = cleanHtml(body, fill, show, false, look && format === 'html' ? linkColorOf(look) : '');
    ({ text, removed } = clean);
    html = format === 'html' && look ? inLook(look, subject, clean.content, details) : page(look, subject, clean.bodyStyle, clean.content);
  }
  const signature = look && !look.design && format !== 'page' ? contactLines(look, INK).map((line) => line.text).join('\n') : '';
  return {
    subject, html, text, plain: signature ? `${text}\n\n${signature}` : text,
    fields: [...asked].map(([name, required]) => ({ name, required })), missing: [...missing], removed, bare: isBare(look, format),
  };
}

/**
 * A template to edit in place: the email as it looks, with the owner's part marked `data-msgr-edit` and each detail in it a
 * `data-msgr-detail` label. Cleaned like any other. The color for links stands beside the owner's part, not in it, so it is
 * never saved with the template.
 */
export function editableEmail({ body, format }: Pick<EmailSource, 'body' | 'format'>, look: CompanyLook | null, details: Details): string {
  const label: Show = (name, optional) => `<span data-msgr-detail="${name}${optional ? '?' : ''}">${escapeHtml(detailLabel(name))}</span>`;
  const clean = format === 'text' ? null : cleanHtml(body, (name) => details.known.get(name) ?? '', label, true);
  const linkColor = look && format !== 'page' ? linkColorOf(look) : '';
  const region = `<div data-msgr-edit="${escapeHtml(clean?.ownBodyStyle ?? '')}"${linkColor && ` data-msgr-link="${linkColor}"`}>${clean ? clean.content : fillDetails(paragraphs(body), label)}</div>`;
  return look && format !== 'page' ? inLook(look, '', region, details) : page(look, '', clean?.bodyStyle ?? '', region);
}

/** The details every site has: its own, from its look. */
export function lookDetails(look: CompanyLook | null): [string, string][] {
  if (!look) return [];
  const { name, title, phone, email, website, address } = look.contact ?? {};
  return ([
    ['business_name', look.name], ['contact_name', name], ['contact_title', title], ['business_phone', phone], ['business_email', email],
    ['website', website], ['address', address], ['logo_url', safeUrl(look.logo?.src ?? '', true)],
  ] as [string, string | undefined][]).filter((entry): entry is [string, string] => Boolean(entry[1]));
}
