import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../dist/index.js';

const msg = (over = {}) => ({ id: '1', at: '2026-01-05T09:00:00.000Z', name: 'Ada', email: 'ada@example.com', phone: null, topic: 'Question', text: 'Hi', channel: 'form', status: 'new', nextAction: '', deletedAt: null, threadRef: null, ...over });

test('a conversation is one email address, else one phone number, else one message', () => {
  assert.equal(m.conversationKey(msg({ email: ' Ada@Example.com ', phone: '555 010 0123' })), 'email:ada@example.com');
  assert.equal(m.conversationKey(msg({ email: ' ', phone: '(555) 010-0123' })), 'phone:5550100123');
  assert.equal(m.conversationKey(msg({ email: null, phone: 'n/a', id: '7' })), 'message:7');
  const groups = m.groupMessages([msg(), msg({ id: '2', email: 'ADA@example.com' }), msg({ id: '3', email: null, phone: '555-0100' }), msg({ id: '4', email: null, phone: '5550100' }), msg({ id: '5', email: null }), msg({ id: '6', email: null })]);
  assert.deepEqual([...groups.values()].map((g) => g.length), [2, 2, 1, 1]);
});

test('keys read back, and anything else is refused', () => {
  for (const key of ['email:ada@example.com', 'phone:5550100', 'message:a:b']) assert.equal(m.contactKey(m.parseKey(key)), key);
  for (const key of ['', 'email:', 'email:Ada@example.com', 'phone:555-0100', 'other:1', 'ada@example.com', ':x']) assert.equal(m.parseKey(key), null, key);
});

test('a conversation is new while any message is new, otherwise it follows the latest', () => {
  assert.equal(m.conversationStatus(['new', 'closed']), 'new');
  assert.equal(m.conversationStatus(['new', 'replied', 'needs-reply'].slice(1)), 'needs-reply');
  assert.equal(m.arrivalStatus(undefined), 'new');
  assert.equal(m.arrivalStatus('closed'), 'new');
  assert.equal(m.arrivalStatus('spam'), 'spam');
});

test('the summary keeps the longest wait, the next action and the latest activity', () => {
  const row = m.summarize([
    msg({ id: '2', at: '2026-01-06T09:00:00.000Z', topic: 'Quote', text: 'Any\n news?', channel: 'email', status: 'needs-reply' }),
    msg({ status: 'needs-reply', nextAction: 'Send quote', phone: '555 0100' }),
  ], '2026-01-07T09:00:00.000Z');
  assert.deepEqual([row.topic, row.topics, row.channels, row.preview], ['Quote', ['Question', 'Quote'], ['form', 'email'], 'Any news?']);
  assert.deepEqual([row.waitingSince, row.lastAt, row.nextAction, row.phone, row.messageCount], ['2026-01-05T09:00:00.000Z', '2026-01-07T09:00:00.000Z', 'Send quote', '555 0100', 2]);
});

test('search covers every message, and phone numbers however they were typed', () => {
  const rows = [msg({ text: 'About the DEPOSIT' }), msg({ id: '2', phone: '(555) 010-0123' })];
  for (const q of ['deposit', 'ada@', 'question', '555 010', '5550100123', '']) assert.equal(m.matchesSearch(rows, q), true, q);
  for (const q of ['refund', '999', 'x555010']) assert.equal(m.matchesSearch(rows, q), false, q);
});

test('waiting puts the longest wait first, then the latest activity', () => {
  const point = (key, waitingSince, lastAt) => ({ key, name: key, waitingSince, lastAt });
  const rows = [point('a', null, '1'), point('b', '5', '5'), point('c', null, '9'), point('d', '2', '6')];
  assert.deepEqual(rows.sort(m.compareConversations('waiting')).map((r) => r.key), ['d', 'b', 'c', 'a']);
});

test('a reply stays in its email thread', () => {
  assert.deepEqual(m.replyThread([msg({ topic: 'Re: Quote', threadRef: 't1' }), msg({ id: '2', at: '2026-02-01T00:00:00.000Z', topic: 'Form' })], []), { threadRef: 't1', subject: 'Re: Quote' });
  assert.deepEqual(m.replyThread([msg()], [{ id: '1', at: '1', subject: 'Thanks', threadRef: 't2' }]), { threadRef: 't2', subject: 'Re: Thanks' });
  assert.deepEqual(m.replyThread([msg({ topic: '' })], []), { threadRef: null, subject: 'Re: your message' });
});

test('nothing typed becomes markup in an email', () => {
  const html = m.textToHtml('Hi <b>Ada</b> & "co"\nline two\n\n<script>alert(\'x\')</script>');
  assert.doesNotMatch(html, /<b>|<script/);
  assert.match(html, /Hi &lt;b&gt;Ada&lt;\/b&gt; &amp; &quot;co&quot;<br>line two<\/p><p/);
});

test('a status change written in the history can be read back', () => {
  for (const status of m.STATUSES) assert.deepEqual(m.readStatusChange(m.statusChange('new', status, 'set by you')), { status, why: 'set by you' });
  assert.equal(m.readStatusChange('Asked if we are closed'), null);
});
