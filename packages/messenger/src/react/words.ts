import { STATUS_LABELS, detailLabel, type Sort, type StatusReason } from '../rules.js';
import type { Status, TemplateStatus } from '../types.js';

/**
 * Every word on the screens. Plain strings, so a server component can pass them. `{name}` becomes the person's
 * first name, `{count}` a number and `{date}` a day.
 */
export const DEFAULT_WORDS = {
  list: 'Conversations',
  conversation: 'Conversation',
  messages: 'Messages',
  show: 'Show',
  all: 'All',
  search: 'Search',
  filters: 'Filters',
  clear: 'Clear',
  sort: 'Sort',
  topic: 'Topic',
  channel: 'Source',
  labels: 'Labels',
  findLabel: 'Find or add a label',
  /** `{name}` is what was typed. */
  createLabel: 'Create “{name}”',
  noLabels: 'No labels yet.',
  /** In the filter, for a label that is no longer in the mailbox. */
  labelGone: 'Deleted label',
  done: 'Done',
  apply: 'Apply',
  selectAll: 'Select all',
  selected: '{count} selected',
  clearSelection: 'Clear selection',
  /** What a batch did. */
  closedMany: '{count} closed.',
  trashedMany: '{count} moved to trash.',
  labeledMany: 'Labels changed on {count}.',
  undone: 'Undone.',
  /** `{name}` is everyone it didn't work for. */
  notChanged: 'Not changed: {name}.',
  /** When no answer came, so nobody knows. */
  maybeChanged: 'No answer from the site. Check these: {name}.',
  shortcuts: 'Keyboard shortcuts',
  useShortcuts: 'Use keyboard shortcuts',
  keyMove: 'Next or previous',
  keySelect: 'Select',
  keyReply: 'Reply',
  keyHelp: 'Show this list',
  any: 'Any',
  since: 'From',
  until: 'To',
  more: 'Show more',
  found: '{count} shown',
  newMessages: 'New messages',
  truncated: 'Older messages aren’t shown.',
  loading: 'Loading…',
  empty: 'No messages yet.',
  noMatch: 'Nothing found.',
  choose: 'Choose a conversation.',
  loadFailed: 'Couldn’t load messages.',
  openFailed: 'Couldn’t open this conversation.',
  retry: 'Try again',
  noAnswer: 'No answer from the site. Check your connection.',
  sendUnknown: 'No answer from the site. Check your sent email before you try again.',
  draftUnknown: 'No answer from the site. Check your drafts before you try again.',
  back: 'Back',
  opened: 'open',
  status: 'Status',
  close: 'Close',
  dismiss: 'Dismiss',
  you: 'You',
  ack: 'Quick reply',
  autoAck: 'Automatic reply',
  note: 'Private note',
  nextAction: 'Next action',
  next: 'Next',
  nextCleared: 'Next action cleared',
  addNextAction: 'Add next action',
  edit: 'Edit',
  save: 'Save',
  cancel: 'Cancel',
  replyLabel: 'Your reply to {name}',
  replyPlaceholder: 'Write your reply to {name}…',
  notePlaceholder: 'Write a private note…',
  subject: 'Subject',
  send: 'Send',
  sent: 'Sent.',
  noteSaved: 'Note saved.',
  /** With `replyTabs`: what the tabs are for, and their names. The one for notes is `note`. */
  answerWith: 'Reply, note or template',
  replyTab: 'Reply',
  templateTab: 'Send a template',
  /** In the tab for notes: the button, and what is said beside it. */
  saveNote: 'Save note',
  noteHint: 'Only you can see this.',
  saveDraft: 'Save draft',
  draftSaved: 'Draft saved.',
  /** The same, as a line in the history. */
  draftLine: 'Draft saved',
  openDraft: 'Open draft',
  notSent: 'Not sent',
  notSaved: 'Not saved',
  labelNotChanged: 'Label not changed',
  /** On a row when no answer came, so nobody knows whether it was sent or saved. */
  notKnown: 'No answer',
  /** Shown beside Send until something is sent, for example which address it sends from. */
  sendHint: '',
  /** Files that came with a message, or go with a reply. */
  files: 'Files',
  attach: 'Attach files',
  /** `{count}` is how many files are attached now. */
  attached: 'Files attached: {count}.',
  removeFile: 'Remove {name}',
  download: 'Download',
  /** Under a file the messenger leaves in the mailbox: another type, or too large. */
  fileInMailbox: 'Open it in your mailbox.',
  /** `{name}` is the files that weren't attached, `{types}` what is allowed. */
  fileType: 'Not attached: {name}. Allowed: {types}.',
  fileEmpty: 'Not attached, because it is empty: {name}.',
  /** `{size}` is the most for all files together, `{count}` how many. */
  fileTooLarge: 'Not attached: {name}. Files can be up to {size} in total.',
  fileTooMany: 'Not attached: {name}. Attach up to {count} files.',
  newEmail: 'New email',
  to: 'To',
  emailText: 'Message',
  badAddress: 'Enter one email address.',
  noSubject: 'Add a subject.',
  noText: 'Write the email first.',
  /** Above an email to someone who is in the list already. `{name}` is the person. */
  joins: 'Joins your conversation with {name}.',
  /** When it was sent while the owner was looking at something else. `{name}` is the address. */
  newEmailSent: 'Sent to {name}.',
  newEmailNotSent: 'New email not sent.',
  discard: 'Discard',
  discardQuestion: 'Unsent text will be lost.',
  noEmail: 'No email address.',
  notConnected: 'Email isn’t connected.',
  connect: 'Connect',
  signedOut: 'You’re signed out.',
  /** The link opens a new tab, so what is on screen stays. */
  signIn: 'Sign in (new tab)',
  reload: 'Reload page',
  reloadQuestion: 'Unsent text will be lost.',
  refused: 'This account can’t read these messages.',
  trash: 'Trash',
  toTrash: 'Move to trash',
  trashed: 'Moved to trash.',
  trashMessage: 'Move message to trash',
  messageTrashed: 'Message moved to trash.',
  /** For a message that came by email. */
  emailTrashed: 'Message moved to trash. Your mailbox keeps its copy.',
  restoreMessage: 'Restore message',
  undo: 'Undo',
  restore: 'Restore',
  restored: 'Restored.',
  deleteForever: 'Delete forever',
  deleteQuestion: 'Delete forever?',
  deleted: 'Deleted.',
  emptyTrash: 'Empty trash',
  trashEmpty: 'Trash is empty.',
  keptFor: 'Deleted after {count} days.',
  deletesOn: 'Deletes {date}.',
  template: 'Template',
  templates: 'Templates',
  noTemplates: 'No templates yet.',
  noneOn: 'No template is on.',
  newTemplate: 'New template',
  chooseTemplate: 'Choose a template.',
  templatesFailed: 'Couldn’t load templates.',
  templateName: 'Name',
  templateBody: 'Email',
  /** What a new template starts with. */
  templateStart: 'Hi {{first_name}},\n\n',
  addDetail: 'Add a detail',
  insert: 'Insert',
  copy: 'Copy',
  copyName: '{name} copy',
  remove: 'Delete',
  unsaved: 'Not saved',
  saved: 'Saved.',
  test: 'Send a test to me',
  /** `{name}` is the address. */
  testSent: 'Sent to {name}.',
  preview: 'Preview',
  previewFailed: 'Couldn’t show the preview.',
  /** Above a template's preview. The person in it is made up. */
  previewHint: 'Sample details.',
  /** The same, when the template has details the site doesn't know. */
  previewAsked: 'Highlighted details are asked for before sending.',
  /** The same, when the site has no company look to put around the words. An empty one shows nothing. */
  previewBare: 'No company look is connected, so only the words show.',
  backToEditing: 'Back to editing',
  quickReply: 'Quick replies',
  editFirst: 'Edit',
  sameSubject: 'Same as theirs',
  removedCode: 'Unsafe code removed: {name}',
  today: 'Today',
  yesterday: 'Yesterday',
  statuses: STATUS_LABELS as Readonly<Record<Status, string>>,
  /** Why a status changed, beside it in the history. An empty one shows only the status: a reply sent here is right above it. */
  reasons: {
    opened: 'Opened',
    'set by you': 'Set by you',
    'you replied': '',
    'you replied by email': 'From your mailbox',
    'automatic reply': 'Automatic reply',
    'message deleted': 'Message deleted',
    'message restored': 'Message restored',
    undone: 'Undone',
  } as Readonly<Record<StatusReason, string>>,
  templateStatuses: { on: 'On', off: 'Off', archived: 'Archived' } as Readonly<Record<TemplateStatus, string>>,
  /** Names for details, for example `{ tax_year: 'Year' }`. One left out is made from its key. */
  details: {} as Readonly<Record<string, string>>,
  sorts: { recent: 'Newest', oldest: 'Oldest', name: 'Name', waiting: 'Waiting longest' } as Readonly<Record<Sort, string>>,
};

export type MessengerWords = typeof DEFAULT_WORDS;
/** A site's own words. Anything left out keeps its default. */
export type OwnWords = Partial<Omit<MessengerWords, 'statuses' | 'reasons' | 'sorts' | 'templateStatuses'>> & {
  statuses?: Partial<Record<Status, string>>;
  reasons?: Partial<Record<StatusReason, string>>;
  sorts?: Partial<Record<Sort, string>>;
  templateStatuses?: Partial<Record<TemplateStatus, string>>;
};

export const withDefaults = (own: OwnWords = {}): MessengerWords => ({
  ...DEFAULT_WORDS,
  ...own,
  statuses: { ...DEFAULT_WORDS.statuses, ...own.statuses },
  reasons: { ...DEFAULT_WORDS.reasons, ...own.reasons },
  sorts: { ...DEFAULT_WORDS.sorts, ...own.sorts },
  templateStatuses: { ...DEFAULT_WORDS.templateStatuses, ...own.templateStatuses },
});

export const fill = (text: string, values: { name?: string; count?: number; date?: string; types?: string; size?: string }): string =>
  text.replace(/\{(name|count|date|types|size)\}/g, (_, key: keyof typeof values) => String(values[key] ?? ''));

/** What the owner reads for a detail, for example "First name". */
export const detailName = (words: MessengerWords, name: string): string => words.details[name] ?? detailLabel(name);

/** Why a status changed. A reason a site saved itself has no words here, so it is shown as it was saved. */
export const reasonName = (words: MessengerWords, why: string): string => (Object.hasOwn(words.reasons, why) ? words.reasons[why as StatusReason] : why);

export const firstName = (name: string): string => name.trim().split(/\s+/)[0] || name;
