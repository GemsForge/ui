'use client';
// Files in a conversation (GemsForge/ui#219): what came with a message, and what goes with a reply.
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { Button } from '@gemsforge/ui';
import { MAX_FILES, cleanFileName, fileSize, isAllowedType, type FileRules } from '../files.js';
import type { FileInfo, TimelineFile } from '../types.js';
import { FileIcon, IconButton } from './parts.js';
import { fill, type MessengerWords } from './words.js';

const NameAndSize = ({ file: { name, size }, locale }: { file: FileInfo; locale: string | undefined }) => <span>{name} <small>{fileSize(size, locale)}</small></span>;

/** Hands a file to the browser to save. It is never opened here, so nothing in it can run on the page. */
function save(blob: Blob, name: string): void {
  const url = URL.createObjectURL(new Blob([blob], { type: 'application/octet-stream' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  // Some browsers read it a moment after the click.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function Download({ file, words, locale, read, reason }: { file: TimelineFile; words: MessengerWords; locale: string | undefined; read: () => Promise<Blob>; reason: (error: unknown) => string }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  // It can be under the edge of the messages.
  const alert = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (problem) alert.current?.scrollIntoView?.({ block: 'nearest' }); }, [problem]);
  const get = async () => {
    setBusy(true);
    setProblem('');
    try {
      save(await read(), file.name);
    } catch (error) {
      setProblem(reason(error));
    }
    setBusy(false);
  };
  return (
    <>
      <Button variant="outline" tone="neutral" className="msgr-file" startIcon={<FileIcon down />} loading={busy} onPress={() => void get()}>
        <span className="gf-visually-hidden">{words.download} </span><NameAndSize file={file} locale={locale} />
      </Button>
      {problem && <p className="gf-alert gf-alert--danger" role="alert" ref={alert}>{problem}</p>}
    </>
  );
}

/** The files of one message. Without `read` they are only named: files the owner sent, or files about to go. */
export function FileList({ files, words, locale, read, reason }: { files: readonly (FileInfo | TimelineFile)[]; words: MessengerWords; locale: string | undefined; read?: (id: string) => Promise<Blob>; reason?: (error: unknown) => string }) {
  return (
    <ul className="msgr-files" aria-label={words.files}>
      {files.map((file, i) => (
        <li key={'id' in file ? file.id : i}>
          {read && reason && 'id' in file && file.canOpen
            ? <Download file={file} words={words} locale={locale} read={() => read(file.id)} reason={reason} />
            : <><span className="msgr-file"><FileIcon /><NameAndSize file={file} locale={locale} /></span>{read && <span className="msgr-file__why">{words.fileInMailbox}</span>}</>}
        </li>
      ))}
    </ul>
  );
}

/** Adds what may be attached, and says why the rest wasn't. The server checks all of it again. */
export function addFiles(now: readonly File[], picked: readonly File[], rules: FileRules, words: MessengerWords, locale?: string): { files: File[]; problem: string } {
  const files = [...now];
  const left: Record<'fileType' | 'fileEmpty' | 'fileTooLarge' | 'fileTooMany', string[]> = { fileType: [], fileEmpty: [], fileTooLarge: [], fileTooMany: [] };
  let total = files.reduce((sum, { size }) => sum + size, 0);
  for (const file of picked) {
    const why = !isAllowedType(cleanFileName(file.name), rules) ? 'fileType' : !file.size ? 'fileEmpty' : files.length >= MAX_FILES.sent ? 'fileTooMany' : total + file.size > rules.maxBytes ? 'fileTooLarge' : null;
    if (why) {
      left[why].push(cleanFileName(file.name));
      continue;
    }
    files.push(file);
    total += file.size;
  }
  const more = { types: rules.types.join(', '), size: fileSize(rules.maxBytes, locale), count: MAX_FILES.sent };
  const problem = (Object.keys(left) as (keyof typeof left)[]).filter((why) => left[why].length).map((why) => fill(words[why], { ...more, name: left[why].join(', ') })).join(' ');
  return { files, problem };
}

/** The files a reply will take along, each with a button to take it off again. */
export function AttachedFiles({ files, busy, words, locale, onRemove }: { files: readonly File[]; busy: boolean; words: MessengerWords; locale: string | undefined; onRemove: (file: File) => void }) {
  const list = useRef<HTMLUListElement>(null);
  // The button that was pressed is gone, so the focus goes to the one that took its place.
  const removed = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (removed.current === null) return;
    const buttons = list.current?.querySelectorAll('button') ?? [];
    buttons[Math.min(removed.current, buttons.length - 1)]?.focus();
    removed.current = null;
  }, [files]);
  return (
    <ul className="msgr-files msgr-files--attached" aria-label={words.files} ref={list}>
      {files.map((file, i) => (
        <li key={`${i}:${file.name}`}>
          <span className="msgr-file"><FileIcon /><NameAndSize file={{ name: cleanFileName(file.name), size: file.size }} locale={locale} /></span>
          <IconButton quiet icon="clear" label={fill(words.removeFile, { name: cleanFileName(file.name) })} disabled={busy} onPress={() => { removed.current = i; onRemove(file); }} />
        </li>
      ))}
    </ul>
  );
}

/** Opens the computer's own window to choose files. */
export function AttachButton({ rules, busy, words, onPick, buttonRef }: { rules: FileRules; busy: boolean; words: MessengerWords; onPick: (files: File[]) => void; buttonRef: RefObject<HTMLButtonElement | null> }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <IconButton quiet buttonRef={buttonRef} icon="attach" label={words.attach} disabled={busy} onPress={() => input.current?.click()} />
      <input
        ref={input}
        type="file"
        multiple
        hidden
        accept={rules.types.map((type) => `.${type}`).join(',')}
        onChange={(event) => {
          const picked = [...(event.currentTarget.files ?? [])];
          // Emptied, so the same file can be picked again after it was removed.
          event.currentTarget.value = '';
          if (picked.length) onPick(picked);
        }}
      />
    </>
  );
}
