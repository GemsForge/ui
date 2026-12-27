'use client';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { GridList, GridListItem } from 'react-aria-components';
import { Button, Field, Tag, TextField, type TagTone } from '@gemsforge/ui';
import { LIMITS } from '../rules.js';
import { TEMPLATE_STATUSES, type StoredTemplate, type TemplateList, type TemplateStatus } from '../types.js';
import type { MessengerClient, TemplateWords } from './client.js';
import { EmailEditor, type EmailEditorHandle } from './EmailEditor.js';
import { Confirm, Failed, Head, IconButton, Loading } from './parts.js';
import { detailName, fill, type MessengerWords } from './words.js';

const TONES: Record<TemplateStatus, TagTone> = { on: 'ok', off: 'neutral', archived: 'neutral' };
const ORDER: readonly TemplateStatus[] = ['on', 'off', 'archived'];
const TYPING_DELAY = 400;
/** The open template that has never been saved. */
const NEW = 'new';
const idOf = (row: StoredTemplate): string => `saved:${row.id}`;
const wordsOf = ({ name, subject, body, format }: TemplateWords): TemplateWords => ({ name, subject, body, format });

export interface TemplatesOptions {
  client: MessengerClient;
  /** True while the templates are on screen. They load then. */
  active: boolean;
  words: MessengerWords;
  reason: (error: unknown) => string;
  backButton: (onBack: () => void) => ReactNode;
}

/** The templates' list and editor, for the messenger's two panes. What is typed is kept while the owner looks elsewhere. */
export function useTemplates({ client, active, words, reason, backButton }: TemplatesOptions): { list: ReactNode; detail: ReactNode; open: boolean } {
  const [saved, setSaved] = useState<TemplateList | null>(null);
  const [problem, setProblem] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [openId, setOpenId] = useState<string | null>(null);
  /** Changes not saved yet, for each template. */
  const [drafts, setDrafts] = useState<Readonly<Record<string, TemplateWords>>>({});
  const [notice, setNotice] = useState('');
  const newButton = useRef<HTMLButtonElement>(null);
  const pane = useRef<HTMLDivElement>(null);
  const returnTo = useRef<string | null>(null);

  useEffect(() => {
    if (!active) return;
    let current = true;
    client.templates().then(
      (list) => { if (current) { setSaved(list); setProblem(''); } },
      (error: unknown) => { if (current) setProblem(reason(error)); },
    );
    return () => { current = false; };
    // `reason` only reads words, which never need a new request.
  }, [client, active, attempt]);

  const setDraft = (id: string, draft: TemplateWords | null) => setDrafts(({ [id]: _, ...rest }) => (draft ? { ...rest, [id]: draft } : rest));
  const put = (template: StoredTemplate) => setSaved((now) => now && {
    ...now, templates: now.templates.some((row) => row.id === template.id) ? now.templates.map((row) => (row.id === template.id ? template : row)) : [...now.templates, template],
  });
  const start = (words: TemplateWords) => {
    setDraft(NEW, words);
    setNotice('');
    setOpenId(NEW);
  };
  const open = (id: string) => { setNotice(''); setOpenId(id); };
  const close = () => { returnTo.current = openId; setOpenId(null); };
  // Back, Cancel and Delete return the focus to the row, or to New template when the row is gone.
  useLayoutEffect(() => {
    if (openId !== null || returnTo.current === null) return;
    const row = pane.current?.querySelector<HTMLElement>(`[data-key="${CSS.escape(returnTo.current)}"]`);
    (row ?? newButton.current)?.focus();
    returnTo.current = null;
  }, [openId]);

  const rows = [...(saved?.templates ?? [])].sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || a.name.localeCompare(b.name));
  const template = rows.find((row) => idOf(row) === openId) ?? null;
  const draft = openId === null ? undefined : drafts[openId];

  let list: ReactNode;
  if (problem) list = <Failed title={words.templatesFailed} problem={problem} words={words} onRetry={() => { setProblem(''); setAttempt((n) => n + 1); }} />;
  else if (!saved) list = <Loading words={words} />;
  else if (!rows.length) list = <p className="msgr-state">{words.noTemplates}</p>;
  else {
    list = (
      <GridList className="msgr-rows" aria-label={words.templates} items={rows.map((row) => ({ ...row, id: idOf(row) }))} dependencies={[openId, drafts, words]} onAction={(key) => open(String(key))}>
        {(row: StoredTemplate) => {
          const unsaved = drafts[row.id] !== undefined;
          const isOpen = row.id === openId;
          return (
            <GridListItem id={row.id} textValue={[row.name, words.templateStatuses[row.status], unsaved && words.unsaved, row.subject, isOpen && words.opened].filter(Boolean).join(', ')} className="msgr-row" data-open={isOpen || undefined}>
              <span className="msgr-row__name">{row.name}</span>
              {row.subject && <span className="msgr-row__preview">{row.subject}</span>}
              <span className="msgr-row__meta">
                <Tag tone={TONES[row.status]}>{words.templateStatuses[row.status]}</Tag>
                {unsaved && <Tag tone="warn">{words.unsaved}</Tag>}
              </span>
            </GridListItem>
          );
        }}
      </GridList>
    );
  }

  return {
    open: openId !== null,
    list: (
      <div className="msgr-inbox" ref={pane}>
        <div className="msgr-find">
          <Button ref={newButton} disabled={!saved} focusableWhenDisabled onPress={() => (drafts[NEW] ? open(NEW) : start({ name: '', subject: '', body: words.templateStart, format: 'text' }))}>{words.newTemplate}</Button>
        </div>
        <div className="msgr-scroll">{list}</div>
      </div>
    ),
    detail: saved && openId !== null && (template || draft) ? (
      <TemplateEditor
        key={openId}
        template={template}
        value={draft ?? wordsOf(template!)}
        changed={draft !== undefined}
        details={saved.details}
        canTest={saved.canTest}
        client={client}
        words={words}
        reason={reason}
        notice={notice}
        back={backButton(close)}
        onChange={(value) => { setNotice(''); setDraft(openId, value); }}
        onCancel={() => { setDraft(openId, null); if (!template) close(); }}
        onSave={async (value) => {
          const { template: next } = template ? await client.changeTemplate(template.id, value) : await client.createTemplate(value);
          put(next);
          setDraft(openId, null);
          setNotice(words.saved);
          setOpenId((now) => (now === openId ? idOf(next) : now));
        }}
        onTest={async (value) => setNotice(fill(words.testSent, { name: (await client.testTemplate(value)).to }))}
        onStatus={async (status) => put((await client.changeTemplate(template!.id, { status })).template)}
        onCopy={async (value) => {
          const { template: next } = await client.createTemplate({ ...value, name: fill(words.copyName, { name: value.name }).slice(0, LIMITS.templateName) });
          put(next);
          setNotice(words.saved);
          setOpenId((now) => (now === openId ? idOf(next) : now));
        }}
        onRemove={async () => {
          await client.removeTemplate(template!.id);
          setSaved((now) => now && { ...now, templates: now.templates.filter((row) => row.id !== template!.id) });
          setDraft(openId, null);
          close();
        }}
      />
    ) : <p className="msgr-state">{saved && rows.length > 0 ? words.chooseTemplate : ''}</p>,
  };
}

interface EditorProps {
  /** Null while it has never been saved. */
  template: StoredTemplate | null;
  value: TemplateWords;
  changed: boolean;
  details: string[];
  canTest: boolean;
  client: MessengerClient;
  words: MessengerWords;
  reason: (error: unknown) => string;
  notice: string;
  back: ReactNode;
  onChange: (value: TemplateWords) => void;
  onCancel: () => void;
  onSave: (value: TemplateWords) => Promise<void>;
  onTest: (value: TemplateWords) => Promise<void>;
  onStatus: (status: TemplateStatus) => Promise<void>;
  onCopy: (value: TemplateWords) => Promise<void>;
  onRemove: () => Promise<void>;
}

/** Name and subject on top, and under them the email as it looks, to edit in place. Its code is never shown. */
function TemplateEditor({ template, value, changed, details, canTest, client, words, reason, notice, back, onChange, onCancel, onSave, onTest, onStatus, onCopy, onRemove }: EditorProps) {
  const [busy, setBusy] = useState<'save' | 'test' | 'other' | null>(null);
  const [problem, setProblem] = useState('');
  /** The email to edit. A new object loads it into the editor again. */
  const [email, setEmail] = useState<{ edit: string } | null>(null);
  const [removed, setRemoved] = useState<string[]>([]);
  const [previewProblem, setPreviewProblem] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [detail, setDetail] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const nameField = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const editor = useRef<EmailEditorHandle>(null);
  /** The words as last edited here. Any other words are new to the editor, so it loads again. */
  const own = useRef<string | null>(null);
  useLayoutEffect(() => { (template ? heading : nameField).current?.focus(); }, []);

  const { subject, body: text, format } = value;
  useEffect(() => {
    let current = true;
    const timer = setTimeout(() => {
      client.previewTemplate({ name: '', subject: '', body: text, format }).then(
        (next) => {
          if (!current) return;
          setRemoved(next.removed);
          setPreviewProblem('');
          // Never while typing: what is on screen is already the latest.
          if (own.current !== text) { own.current = text; setEmail({ edit: next.edit }); }
        },
        (error: unknown) => { if (current && own.current !== text) setPreviewProblem(reason(error)); },
      );
    }, own.current === text ? TYPING_DELAY : 0);
    return () => { current = false; clearTimeout(timer); };
  }, [client, text, format, attempt]);

  const run = async (kind: 'save' | 'test' | 'other', action: () => Promise<void>) => {
    if (busy) return;
    setBusy(kind);
    setProblem('');
    try {
      await action();
    } catch (error) {
      setProblem(reason(error));
    }
    setBusy(null);
  };
  const change = (next: Partial<TemplateWords>) => { setProblem(''); onChange({ ...value, ...next }); };
  const locked = busy !== null;

  return (
    <div className="msgr-talk">
      <Head
        back={back}
        title={template?.name ?? words.newTemplate}
        heading={heading}
        actions={template && (
          <>
            <Field label={words.status} showLabel={false}>
              <select className="gf-input" value={template.status} aria-disabled={locked || undefined} onChange={(event) => { const next = event.currentTarget.value as TemplateStatus; void run('other', () => onStatus(next)); }}>
                {[...TEMPLATE_STATUSES].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b)).map((status) => <option key={status} value={status}>{words.templateStatuses[status]}</option>)}
              </select>
            </Field>
            <IconButton icon="copy" label={words.copy} disabled={locked} onPress={() => void run('other', () => onCopy(value))} />
            <Confirm icon="trash" label={words.remove} question={words.deleteQuestion} action={words.remove} busy={busy === 'other'} words={words} onConfirm={() => void run('other', onRemove)} />
          </>
        )}
      />
      <form className="msgr-edit" onSubmit={(event) => { event.preventDefault(); void run('save', () => onSave(value)); }}>
        <div className="msgr-edit__body">
          <div className="msgr-fields">
            <TextField ref={nameField} label={words.templateName} maxLength={LIMITS.templateName} readOnly={locked} value={value.name} onChange={(name) => change({ name })} />
            <TextField label={words.subject} placeholder={words.sameSubject} maxLength={LIMITS.subject} readOnly={locked} value={subject} onChange={(next) => change({ subject: next })} />
          </div>
          <h3>{words.templateBody}</h3>
          <div className="msgr-insert">
            <Field label={words.addDetail} showLabel={false}>
              <select className="gf-input" value={detail} disabled={locked} onChange={(event) => setDetail(event.currentTarget.value)}>
                <option value="">{words.addDetail}</option>
                {details.map((name) => <option key={name} value={name}>{detailName(words, name)}</option>)}
              </select>
            </Field>
            <Button variant="outline" tone="neutral" disabled={!detail || locked} focusableWhenDisabled onPress={() => editor.current?.insert(detail)}>{words.insert}</Button>
          </div>
          {removed.length > 0 && <p className="gf-alert gf-alert--warn" role="status">{fill(words.removedCode, { name: removed.join(', ') })}</p>}
          {previewProblem ? <Failed title={words.templatesFailed} problem={previewProblem} words={words} onRetry={() => { setPreviewProblem(''); setAttempt((n) => n + 1); }} />
            : email ? <EmailEditor handle={editor} email={email} format={format} label={words.templateBody} readOnly={locked} words={words} onChange={(next) => { own.current = next.body; change(next); }} /> : <Loading words={words} />}
        </div>
        <div className="msgr-box">
          {problem && <p className="gf-alert gf-alert--danger" role="alert">{problem}</p>}
          <div className="msgr-send">
            {canTest && <div className="msgr-tools"><Button variant="ghost" className="msgr-quiet" loading={busy === 'test'} disabled={locked && busy !== 'test'} focusableWhenDisabled onPress={() => void run('test', () => onTest(value))}>{words.test}</Button></div>}
            <p className="gf-hint" role="status">{notice}</p>
            {(changed || !template) && <Button variant="outline" tone="neutral" disabled={locked} focusableWhenDisabled onPress={onCancel}>{words.cancel}</Button>}
            <Button type="submit" loading={busy === 'save'} disabled={!changed && !locked} focusableWhenDisabled>{words.save}</Button>
          </div>
        </div>
      </form>
    </div>
  );
}
