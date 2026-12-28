// Files in a conversation (GemsForge/ui#219), over an in-memory store and mailbox.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMessenger } from '../dist/server.js';
import { FILE_TYPES, MAX_FILE_BYTES, cleanFileName, downloadHeader, fileSize, fileType, isWhatItSays } from '../dist/index.js';
import { createMemoryMail, createMemoryMailbox, createMemoryStore, createMemoryTemplates } from '../dist/testing.js';

const SITE = 'https://studio.example.com';
const ADA = '/conversations/email%3Aada%40example.com';
const bytes = (start, size = 64) => { const all = new Uint8Array(size); all.set(typeof start === 'string' ? new TextEncoder().encode(start) : start); return all; };
const PDF = bytes('%PDF-1.4\n');
const JPG = bytes([0xff, 0xd8, 0xff, 0xe0]);
const DOCX = bytes([0x50, 0x4b, 3, 4, ...new TextEncoder().encode('....[Content_Types].xml')]);
const ZIP = bytes([0x50, 0x4b, 3, 4, ...new TextEncoder().encode('....setup.exe')]);
const EXE = bytes('MZ');

function setup({ features, store = createMemoryStore(), outgoing = createMemoryMail(), ...over } = {}) {
  const errors = [];
  const { mailbox, owner } = createMemoryMailbox();
  const messenger = createMessenger({
    store, mailbox, outgoing, templates: createMemoryTemplates(), look: { name: 'Example Studio' }, signIn: () => 'allowed', onError: (e) => errors.push(e),
    features: { replies: true, trash: true, labels: true, templates: true, quickReplies: true, attachments: true, ...features }, ...over,
  });
  const ask = (method, path, body, headers = {}) => messenger.handle(new Request(`${SITE}/api/messenger${path}`, { method, headers: { origin: SITE, ...headers }, body }));
  const call = async (method, path, body) => {
    const response = await ask(method, path, body && JSON.stringify(body));
    return { status: response.status, body: await response.json() };
  };
  const form = (files, reply = { text: 'Here it is.' }) => {
    const data = new FormData();
    data.append('reply', JSON.stringify(reply));
    for (const [name, contents] of files) data.append('files', new File([contents], name));
    return data;
  };
  const send = async (files, reply, path = '/replies') => {
    const response = await ask('POST', ADA + path, form(files, reply));
    return { status: response.status, body: await response.json() };
  };
  /** Ada writes with these files. Resolves to the message as the screens get it. */
  const receive = async (files, email = {}) => {
    const ref = await owner.receive(email, files.map(([name, contents]) => ({ name, bytes: contents })));
    await messenger.sync();
    const { timeline } = (await call('GET', ADA)).body;
    return { ref, message: timeline.filter((item) => item.type === 'message').pop() };
  };
  const open = (message, file = 0, more = '') => ask('GET', `${ADA}/messages/${message.id}/files/${encodeURIComponent(message.files?.[file]?.id ?? file)}${more}`);
  return { store, mailbox, owner, outgoing, errors, messenger, ask, call, form, send, receive, open };
}
const problem = async (response) => [response.status, (await response.json()).error];

test('a message shows its files, and one is read from the mailbox only when it is opened', async () => {
  const s = setup();
  const reads = [];
  const { readFile } = s.mailbox;
  s.mailbox.readFile = (...asked) => { reads.push(asked); return readFile(...asked); };
  const { ref, message } = await s.receive([['plan.pdf', PDF], ['photo.jpg', JPG]]);
  assert.deepEqual(message.files, [{ id: '1', name: 'plan.pdf', size: 64, canOpen: true }, { id: '2', name: 'photo.jpg', size: 64, canOpen: true }]);
  assert.deepEqual(reads, [], 'nothing is read to show them');
  const stored = await s.store.listMessages({ trashed: false, limit: 9 });
  assert.deepEqual(stored[0].files, [{ id: '1', name: 'plan.pdf', size: 64 }, { id: '2', name: 'photo.jpg', size: 64 }], 'only details are stored');
  const response = await s.open(message);
  assert.equal(response.status, 200);
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), PDF);
  assert.deepEqual(reads, [[ref, '1']]);
});

test('a file is always saved, never shown or run', async () => {
  const s = setup();
  const { message } = await s.receive([['Zoë’s "plan".pdf', PDF]]);
  const { headers } = await s.open(message);
  assert.equal(headers.get('content-type'), 'application/octet-stream');
  assert.equal(headers.get('content-disposition'), 'attachment; filename="Zo__s _plan_.pdf"; filename*=UTF-8\'\'Zo%C3%AB%E2%80%99s%20_plan_.pdf');
  assert.equal(headers.get('x-content-type-options'), 'nosniff');
  assert.equal(headers.get('cache-control'), 'private, no-store');
  assert.equal(headers.get('content-security-policy'), "default-src 'none'; sandbox");
});

test('only a signed-in owner can open or send a file', async () => {
  let answer = 'allowed';
  const s = setup({ signIn: () => answer });
  const { message } = await s.receive([['plan.pdf', PDF]]);
  let reads = 0;
  s.mailbox.readFile = async () => { reads++; return PDF; };
  for (const [now, status] of [['signed-out', 401], ['forbidden', 403]]) {
    answer = now;
    assert.equal((await s.open(message)).status, status);
    assert.equal((await s.send([['plan.pdf', PDF]])).status, status);
  }
  assert.deepEqual([reads, s.outgoing.sent.length], [0, 0]);
  answer = 'allowed';
  assert.equal((await s.ask('POST', `${ADA}/replies`, s.form([['plan.pdf', PDF]]), { origin: 'https://other.example.net' })).status, 403, 'nor can another website');
});

test('a file that is gone, or was never there, says so', async () => {
  const s = setup();
  const { ref, message } = await s.receive([['plan.pdf', PDF]]);
  const other = await s.owner.receive({ email: 'grace@example.com' }, [{ name: 'hers.pdf', bytes: PDF }]);
  await s.messenger.sync();
  assert.ok(other);
  const hers = (await s.call('GET', '/conversations/email%3Agrace%40example.com')).body.timeline[0];
  assert.equal((await s.open(hers)).status, 404, 'a message of someone else');
  assert.equal((await s.open(message, 7)).status, 404, 'a file that never was');
  await s.owner.goDown(true);
  assert.deepEqual(await problem(await s.open(message)), [502, 'The mailbox didn’t give the file. Please try again.']);
  assert.equal(s.errors.length, 1);
  await s.owner.goDown(false);
  await s.owner.deleteEmail(ref);
  assert.deepEqual(await problem(await s.open(message)), [404, 'That file is no longer in your mailbox.']);
});

test('while email is not connected no file is read', async () => {
  let connected = true;
  const s = setup({ emailConnected: () => connected });
  const { message } = await s.receive([['plan.pdf', PDF]]);
  connected = false;
  assert.equal((await s.open(message)).status, 409);
});

test('a type that is not allowed is named, and stays in the mailbox', async () => {
  const s = setup();
  const names = ['setup.exe', 'page.html', 'drawing.svg', 'all.zip', 'macro.docm', 'plan.pdf.exe', 'noending', 'constructor.constructor'];
  const { message } = await s.receive(names.map((name) => [name, PDF]));
  assert.deepEqual(message.files.map(({ name, canOpen }) => [name, canOpen]), names.map((name) => [name, false]));
  for (const i of names.keys()) assert.equal((await s.open(message, i)).status, 415, names[i]);
});

test('a file that is not what its name says is not opened', async () => {
  const s = setup();
  const { message } = await s.receive([['invoice.pdf', EXE], ['letter.docx', ZIP], ['photo.png', JPG], ['page.pdf', bytes('<script>alert(1)</script>')]]);
  assert.deepEqual(await problem(await s.open(message, 0)), [415, 'This file isn’t what its name says, so it wasn’t downloaded.']);
  assert.equal((await s.open(message, 1)).status, 415);
  assert.equal((await s.open(message, 2)).status, 200, 'one kind of photo with the ending of another is common, and harmless');
  assert.equal((await s.open(message, 3)).status, 415);
});

test('a received file that is too large stays in the mailbox, also when the email said it was small', async () => {
  const s = setup({ settings: { maxFileBytes: 1000 } });
  const { message } = await s.receive([['large.pdf', bytes('%PDF-', 1001)], ['fits.pdf', bytes('%PDF-', 1000)]]);
  assert.deepEqual(message.files.map(({ canOpen }) => canOpen), [false, true]);
  assert.equal((await s.open(message, 0)).status, 413);
  assert.equal((await s.open(message, 1)).status, 200);
  s.mailbox.readFile = async () => bytes('%PDF-', 1001);
  assert.equal((await s.open(message, 1)).status, 413);
});

test('names can not mislead, and are safe to save', () => {
  const clean = {
    'invoice\u202efdp.exe': 'invoicefdp.exe', 'a\u200bb\u0000c.pdf': 'abc.pdf', '../../etc/plan.pdf': 'plan.pdf', 'C:\\temp\\plan.pdf': 'plan.pdf',
    'plan.pdf\r\nSet-Cookie: a=b': 'plan.pdf Set-Cookie_ a=b', 'plan.pdf                    .exe': 'plan.pdf .exe', '.htaccess': 'htaccess', 'plan.exe. .': 'plan.exe', 'what? "this".pdf': 'what_ _this_.pdf', '': 'file', '...': 'file',
  };
  for (const [name, expected] of Object.entries(clean)) assert.equal(cleanFileName(name), expected, JSON.stringify(name));
  const long = cleanFileName(`${'😀'.repeat(200)}.pdf`);
  assert.ok(long.length <= 150 && long.endsWith('.pdf') && long.isWellFormed?.() !== false);
  assert.equal(fileType('invoice\u202efdp.exe'), null);
  assert.equal(fileType('PLAN.PDF'), 'pdf');
  assert.doesNotMatch(downloadHeader(cleanFileName('a";\r\nx.pdf')), /[\r\n]|a"/);
  assert.match(downloadHeader("it's (1)*.pdf"), /UTF-8''it%27s%20%281%29%2A\.pdf$/);
});

test('each allowed type is known by what is in it', () => {
  const ole = bytes([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
  const start = {
    pdf: PDF, jpg: JPG, jpeg: JPG, png: bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), gif: bytes('GIF89a'), webp: bytes('RIFF....WEBP'),
    heic: bytes('....ftypheic'), heif: bytes('....ftypmif1'), doc: ole, xls: ole, ppt: ole, docx: DOCX, xlsx: DOCX, pptx: ole,
  };
  assert.deepEqual(Object.keys(start).sort(), [...FILE_TYPES].sort());
  for (const [type, contents] of Object.entries(start)) {
    assert.equal(isWhatItSays(`file.${type}`, contents), true, type);
    for (const wrong of [EXE, ZIP, bytes(''), new Uint8Array(0)]) assert.equal(isWhatItSays(`file.${type}`, wrong), false, type);
  }
  assert.equal(isWhatItSays('plan.exe', PDF), false);
});

test('sizes read the way people say them', () => {
  assert.deepEqual([0, 1, 999, 248_000, 999_499, 999_500, 1_840_000, MAX_FILE_BYTES].map((size) => fileSize(size, 'en')), ['0 kB', '1 kB', '1 kB', '248 kB', '999 kB', '1 MB', '1.8 MB', '10 MB']);
});

test('a reply goes with its files, which show in the conversation', async () => {
  const s = setup();
  await s.receive([]);
  const answer = await s.send([['quote.pdf', PDF], ['Our work.JPG', JPG], ['terms.docx', DOCX]]);
  assert.deepEqual([answer.status, answer.body.status], [201, 'replied']);
  const [{ to, files, text }] = s.outgoing.sent;
  assert.equal(to, 'ada@example.com');
  assert.match(text, /^Here it is\./);
  assert.deepEqual(files.map(({ name, type }) => [name, type]), [['quote.pdf', 'application/pdf'], ['Our work.JPG', 'image/jpeg'], ['terms.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']]);
  assert.deepEqual([...files[0].bytes], [...PDF]);
  const sent = (await s.call('GET', ADA)).body.timeline.find((item) => item.type === 'reply');
  assert.deepEqual(sent.files, [{ name: 'quote.pdf', size: 64 }, { name: 'Our work.JPG', size: 64 }, { name: 'terms.docx', size: 64 }]);
  assert.equal((await s.call('POST', `${ADA}/replies`, { text: 'One more thing.' })).status, 201);
  assert.equal('files' in s.outgoing.sent[1], false, 'a reply without files is the same as before');
});

test('files go with a draft and with a checked template too', async () => {
  const s = setup();
  await s.receive([]);
  assert.equal((await s.send([['quote.pdf', PDF]], undefined, '/drafts')).status, 201);
  assert.deepEqual([s.outgoing.drafts[0].files.map(({ name }) => name), s.outgoing.sent.length], [['quote.pdf'], 0]);
  const { template } = (await s.call('POST', '/templates', { name: 'Quote', body: 'Hi {{first_name}}, see the file.' })).body;
  await s.call('PATCH', `/templates/${template.id}`, { status: 'on' });
  assert.equal((await s.send([['quote.pdf', PDF]], { template: template.id })).status, 409, 'it must still be checked first');
  const { preview } = (await s.call('POST', `${ADA}/preview`, { template: template.id })).body;
  assert.equal((await s.send([['quote.pdf', PDF]], { template: template.id, preview })).status, 201);
  assert.equal(s.outgoing.sent[0].files.length, 1);
});

test('the server refuses what may not be sent, and then sends nothing', async () => {
  const s = setup({ settings: { maxFileBytes: 1000 } });
  await s.receive([]);
  const refused = [
    [[['setup.exe', EXE]], 415, /^setup\.exe can’t be sent\. Allowed: pdf, /],
    [[['quote.pdf.exe', PDF]], 415, /quote\.pdf\.exe/],
    [[['quote\u202efdp.exe', PDF]], 415, /^quotefdp\.exe/],
    [[['drawing.svg', bytes('<svg>')]], 415, /svg/],
    [[['quote.pdf', EXE]], 415, /isn’t the type of file its name says/],
    [[['quote.pdf', new Uint8Array(0)]], 422, /empty/],
    [[['one.pdf', bytes('%PDF-', 600)], ['two.pdf', bytes('%PDF-', 600)]], 413, /^Files can be up to 1 kB in total\.$/],
    [[['one.pdf', bytes('%PDF-', 900_000)]], 413, /in total/],
    [Array.from({ length: 21 }, (_, i) => [`${i}.pdf`, bytes('%PDF-', 10)]), 422, /up to 20 files/],
  ];
  for (const [files, status, words] of refused) {
    const answer = await s.send(files);
    assert.equal(answer.status, status, files[0][0]);
    assert.match(answer.body.error, words);
  }
  assert.equal((await s.ask('POST', `${ADA}/replies`, 'not a form', { 'content-type': 'multipart/form-data; boundary=x' })).status, 400);
  assert.equal((await s.send([['quote.pdf', PDF]], { text: '' })).status, 422, 'words are still needed');
  assert.deepEqual([(await s.send([['quote.pdf', PDF]], { quickReply: 'got-it' })).body.error], ['A quick reply can’t have files.']);
  assert.deepEqual([s.outgoing.sent.length, s.errors.length], [0, 0]);
  assert.equal((await s.send([['one.pdf', bytes('%PDF-', 500)], ['two.pdf', bytes('%PDF-', 500)]])).status, 201, 'exactly the limit is fine');
});

test('nothing more is read of a request that is too large', async () => {
  const s = setup();
  await s.receive([]);
  let read = 0;
  const body = new ReadableStream({ pull(c) { read += 1_000_000; if (read > 90_000_000) c.close(); else c.enqueue(new Uint8Array(1_000_000)); } });
  const response = await s.messenger.handle(new Request(`${SITE}/api/messenger${ADA}/replies`, { method: 'POST', duplex: 'half', body, headers: { origin: SITE, 'content-type': 'multipart/form-data; boundary=x' } }));
  assert.equal(response.status, 413);
  assert.ok(read < 15_000_000, `${read} bytes`);
});

test('a site can be stricter, never looser', async () => {
  const s = setup({ settings: { fileTypes: ['pdf'] } });
  const { message } = await s.receive([['plan.pdf', PDF], ['photo.jpg', JPG]]);
  assert.deepEqual(message.files.map(({ canOpen }) => canOpen), [true, false]);
  assert.deepEqual((await s.call('GET', ADA)).body.attach, { maxBytes: MAX_FILE_BYTES, types: ['pdf'] });
  assert.equal((await s.send([['photo.jpg', JPG]])).status, 415);
  for (const settings of [{ maxFileBytes: MAX_FILE_BYTES + 1 }, { maxFileBytes: 0 }, { maxFileBytes: NaN }]) assert.throws(() => setup({ settings }), /maxFileBytes/);
  assert.throws(() => setup({ settings: { fileTypes: ['pdf', 'exe'] } }), /`exe`/);
});

test('off, or without the parts it needs, there are no files', async () => {
  const off = setup({ features: { attachments: false } });
  const { message } = await off.receive([['plan.pdf', PDF]]);
  assert.equal('files' in message, false);
  assert.equal((await off.store.listMessages({ trashed: false, limit: 1 }))[0].files, undefined, 'nothing about them is stored');
  assert.equal((await off.call('GET', ADA)).body.attach, null);
  assert.equal((await off.open(message, 1)).status, 403);
  assert.equal((await off.send([['plan.pdf', PDF]])).status, 403);

  const { sendsFiles: _, ...plain } = createMemoryMail();
  const readOnly = setup({ outgoing: plain });
  const got = await readOnly.receive([['plan.pdf', PDF]]);
  assert.equal(got.message.files[0].canOpen, true);
  assert.equal((await readOnly.call('GET', ADA)).body.attach, null);
  assert.equal((await readOnly.send([['plan.pdf', PDF]])).status, 403, 'a site that would lose the files never gets them');
  assert.throws(() => createMessenger({ store: createMemoryStore(), signIn: () => 'allowed', features: { attachments: true } }), /readFile.*sendsFiles/);
});

test('files work with a plain mailbox reader, with email sent elsewhere, and in the trash', async () => {
  const mail = { received: [{ name: 'Ada Example', email: 'ada@example.com', topic: 'Plan', text: '', channel: 'email', at: '2026-01-05T09:00:00Z', sourceRef: 'mail:1', threadRef: 'thread:1', files: [{ id: 'part:1', name: 'plan.pdf', size: 64 }, { id: '', name: 'lost.pdf', size: 1 }] }],
    sent: [{ to: 'ada@example.com', subject: 'Re: Plan', text: 'Thanks.', at: '2026-01-06T09:00:00Z', sourceRef: 'mail:2', files: [{ name: 'signed\u202e.pdf', size: 12 }] }] };
  const s = setup({ mailbox: undefined, features: { labels: false }, incoming: { fetch: async () => mail, readFile: async (ref, id) => (ref === 'mail:1' && id === 'part:1' ? PDF : null) } });
  await s.messenger.sync();
  const [message, sent] = (await s.call('GET', ADA)).body.timeline;
  assert.deepEqual([message.files.map(({ name }) => name), sent.files], [['plan.pdf'], [{ name: 'signed.pdf', size: 12 }]]);
  assert.equal((await s.call('GET', '/conversations')).body.conversations[0].preview, 'plan.pdf', 'an email with only a file shows its name');
  await s.call('POST', `${ADA}/trash`);
  assert.equal((await s.open(message)).status, 404);
  assert.equal((await s.open(message, 0, '?trash=1')).status, 200);
});

test('the site hears it when its store does not keep the files', async () => {
  const store = createMemoryStore();
  const s = setup({ store: { ...store, insertMessage: ({ files: _, ...row }) => store.insertMessage(row), insertReply: ({ files: _, ...row }) => store.insertReply(row) } });
  await s.receive([['plan.pdf', PDF]]);
  assert.equal((await s.send([['quote.pdf', PDF]])).status, 201);
  assert.deepEqual(s.errors.map(({ message }) => /didn’t keep `files`/.test(message)), [true, true]);
});
