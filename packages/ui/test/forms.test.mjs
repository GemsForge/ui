// Form kit (GemsForge/ui#9): Field, FieldGroup, FormActions, ErrorSummary, Form and the templates, on the
// built package in jsdom. Covers labels, hints, errors and required markers; Zod validation through React
// Hook Form with the error summary focused on submit; async submit; server errors; the four templates.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';
import { createElement as h, act } from 'react';
import { renderToString } from 'react-dom/server';
import { z } from 'zod';
import {
  ErrorSummary, Field, FieldGroup, Form, FormActions, FormField, FormSubmit, FormTextField,
  PASSWORD_MIN, SearchForm, SettingsForm, SignInForm, SignUpForm, signUpSchema,
} from '@gemsforge/ui/forms';
import * as main from '@gemsforge/ui';
import { loadContracts } from '@gemsforge/ui/contracts';

const require = createRequire(import.meta.url);
const css = readFileSync(require.resolve('@gemsforge/tokens/components.css'), 'utf8');
const contracts = loadContracts(new URL('../contracts/', import.meta.url).pathname);
const parse = (html) => new JSDOM(html).window.document.body.firstElementChild;
const render = (el) => parse(renderToString(el));

let dom;
let createRoot;
before(async () => {
  dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://example.test/', pretendToBeVisual: true });
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  ({ createRoot } = await import('react-dom/client'));
});
after(() => {
  delete globalThis.window;
  delete globalThis.document;
});

async function mount(el) {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => root.render(el));
  return { host, unmount: () => act(async () => root.unmount()) };
}
const settle = () => act(async () => { for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 0)); });
async function type(input, value) {
  const proto = input.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(input, value);
    input.dispatchEvent(new window.Event('input', { bubbles: true }));
  });
  await settle();
}
async function submit(host) {
  await act(async () => host.querySelector('button[type="submit"]').click());
  await settle();
}
const field = (host, label) => {
  const l = [...host.querySelectorAll('label')].find((x) => x.textContent.replace('*', '').trim() === label);
  return host.ownerDocument.getElementById(l.htmlFor);
};
const describedBy = (el) => (el.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean).map((id) => el.ownerDocument.getElementById(id)?.textContent);

test('the form kit has contracts, and every class it renders exists in components.css', () => {
  for (const name of ['Field', 'FieldGroup', 'FormActions', 'ErrorSummary', 'Form']) assert.ok(contracts.has(name), `${name} contract`);
  const samples = [
    h(Field, { label: 'x', hint: 'h', error: 'e', required: true }, h('select')),
    h(FieldGroup, { legend: 'l', hint: 'h', error: 'e', required: true }, 'c'),
    h(FormActions, { align: 'start' }, 'b'),
    h(ErrorSummary, { errors: [{ id: 'a', message: 'm' }], formError: 'f' }),
    h(SearchForm, { onSubmit() {} }),
    h(SignInForm, { onSubmit() {} }),
  ];
  const classes = new Set(samples.flatMap((el) => [...renderToString(el).matchAll(/class="([^"]+)"/g)].flatMap((m) => m[1].split(' '))));
  for (const c of classes) assert.ok(css.includes(`.${c}`), `components.css has .${c}`);
  assert.ok(css.includes('.gf-form-actions {'));
});

test('the main entry has the building blocks without needing a form library', () => {
  for (const name of ['Field', 'FieldGroup', 'FormActions', 'ErrorSummary']) assert.ok(main[name], name);
  assert.equal(main.Form, undefined, 'Form is only in @gemsforge/ui/forms');
  const dist = new URL('../dist/', import.meta.url);
  const built = readdirSync(dist, { recursive: true }).filter((f) => f.endsWith('.js') && !f.startsWith('forms'));
  assert.ok(built.length > 10);
  for (const f of built) assert.doesNotMatch(readFileSync(new URL(f, dist), 'utf8'), /from ['"](react-hook-form|zod|@hookform\/resolvers)/, f);
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  for (const p of ['react-hook-form', 'zod', '@hookform/resolvers']) {
    assert.ok(pkg.peerDependencies[p], `${p} is a peer`);
    assert.equal(pkg.peerDependenciesMeta[p].optional, true, `${p} is optional`);
    assert.equal(pkg.dependencies?.[p], undefined, `${p} is not bundled`);
  }
});

test('Field ties label, hint, error and required marker to any control', () => {
  const el = render(h(Field, { label: 'Country', hint: 'Where you live', error: 'Choose a country', required: true, id: 'c' }, h('select', { 'aria-describedby': 'extra' })));
  const doc = el.ownerDocument;
  const select = el.querySelector('select');
  assert.equal(el.querySelector('label').htmlFor, 'c');
  assert.equal(select.id, 'c');
  assert.equal(select.getAttribute('aria-invalid'), 'true');
  assert.equal(select.getAttribute('aria-describedby'), 'extra c-hint c-error', 'keeps the control’s own description');
  assert.equal(el.querySelector('.gf-required').getAttribute('aria-hidden'), 'true');
  assert.equal(doc.getElementById('c-error').getAttribute('role'), 'alert', 'outside a Form, the error announces itself');
  const fn = render(h(Field, { label: 'Code' }, (control) => h('input', { ...control, className: 'custom' })));
  assert.equal(fn.querySelector('input.custom').id, fn.querySelector('label').htmlFor);
  assert.equal(fn.querySelector('input').hasAttribute('aria-invalid'), false);
});

test('FieldGroup is a fieldset named by its legend, described by its hint and error', () => {
  const el = render(h(FieldGroup, { legend: 'Contact by', hint: 'Choose any', error: 'Choose at least one', required: true, disabled: true }, h('input', { type: 'checkbox' })));
  assert.equal(el.tagName, 'FIELDSET');
  assert.match(el.querySelector('legend').textContent, /^Contact by/);
  assert.deepEqual(describedBy(el), ['Choose any', 'Choose at least one']);
  assert.ok(el.disabled);
});

test('FormActions keeps source order and aligns end or start', () => {
  assert.equal(render(h(FormActions, null, 'x')).className, 'gf-form-actions');
  assert.equal(render(h(FormActions, { align: 'start' }, 'x')).className, 'gf-form-actions gf-form-actions--start');
});

test('ErrorSummary renders nothing without errors, and its links move focus to the field', async () => {
  assert.equal(renderToString(h(ErrorSummary, { errors: [] })), '');
  const { host, unmount } = await mount(h('div', null, h(ErrorSummary, { errors: [{ id: 'f-email', message: 'Enter your email address' }] }), h('input', { id: 'f-email' })));
  const summary = host.querySelector('.gf-error-summary');
  assert.equal(summary.getAttribute('tabindex'), '-1');
  assert.equal(summary.querySelector('[role="alert"] h2').textContent, 'There is a problem');
  assert.equal(summary.getAttribute('aria-labelledby'), summary.querySelector('h2').id);
  const link = summary.querySelector('a');
  assert.equal(link.getAttribute('href'), '#f-email');
  await act(async () => link.click());
  assert.equal(document.activeElement.id, 'f-email');
  await unmount();
});

test('a failed submit shows the summary, focuses it, and links each error to its field', async () => {
  const calls = [];
  const { host, unmount } = await mount(h(SignInForm, { onSubmit: (v) => calls.push(v) }));
  const form = host.querySelector('form');
  assert.equal(form.noValidate, true, 'the browser does not show its own bubbles');
  assert.equal(host.querySelector('.gf-error-summary'), null, 'no summary before the first submit');
  await submit(host);
  assert.equal(calls.length, 0);
  const summary = host.querySelector('.gf-error-summary');
  assert.equal(document.activeElement, summary, 'focus moves to the summary');
  const links = [...summary.querySelectorAll('a')];
  assert.deepEqual(links.map((a) => a.textContent), ['Enter your email address', 'Enter your password']);
  const email = field(host, 'Email');
  assert.equal(links[0].getAttribute('href'), `#${email.id}`);
  assert.equal(email.getAttribute('aria-invalid'), 'true');
  assert.deepEqual(describedBy(email), ['Enter your email address']);
  assert.equal(host.querySelector('.gf-error').getAttribute('role'), null, 'inside a Form only the summary announces');
  await act(async () => links[1].click());
  assert.equal(document.activeElement, field(host, 'Password'));

  await type(email, 'not-an-email');
  assert.deepEqual(describedBy(email), ['Enter an email address like name@example.com'], 'revalidates as people type');
  await type(email, '  ada@example.com ');
  await type(field(host, 'Password'), 'correct horse');
  assert.equal(email.hasAttribute('aria-invalid'), false);
  await submit(host);
  assert.deepEqual(calls, [{ email: 'ada@example.com', password: 'correct horse' }], 'values arrive parsed (trimmed)');
  assert.equal(host.querySelector('.gf-error-summary'), null);
  await unmount();
});

test('an async submit marks the form and button busy until it settles', async () => {
  let finish;
  const { host, unmount } = await mount(h(SignInForm, { onSubmit: () => new Promise((r) => (finish = r)), defaultValues: { email: 'a@example.com', password: 'x' } }));
  await submit(host);
  const button = host.querySelector('button[type="submit"]');
  assert.equal(host.querySelector('form').getAttribute('aria-busy'), 'true');
  assert.equal(button.getAttribute('aria-busy'), 'true');
  await act(async () => button.click()); // presses are ignored while busy
  await act(async () => finish());
  await settle();
  assert.equal(host.querySelector('form').hasAttribute('aria-busy'), false);
  assert.equal(button.hasAttribute('aria-busy'), false);
  await unmount();
});

test('server errors returned from onSubmit, or thrown, use the same summary', async () => {
  const { host, unmount } = await mount(
    h(SignUpForm, {
      defaultValues: { name: 'Ada', email: 'ada@example.com', password: 'p'.repeat(PASSWORD_MIN), confirmPassword: 'p'.repeat(PASSWORD_MIN) },
      onSubmit: async () => ({ fieldErrors: { email: 'That email is already registered' }, formError: 'Check the highlighted field.' }),
    }),
  );
  await submit(host);
  const summary = host.querySelector('.gf-error-summary');
  assert.equal(document.activeElement, summary);
  assert.equal(summary.querySelector('.gf-error-summary__message').textContent, 'Check the highlighted field.');
  assert.deepEqual([...summary.querySelectorAll('a')].map((a) => a.textContent), ['That email is already registered']);
  assert.deepEqual(describedBy(field(host, 'Email')), ['That email is already registered']);
  await unmount();

  const thrown = await mount(h(SignInForm, { defaultValues: { email: 'a@example.com', password: 'x' }, failureMessage: 'We could not sign you in. Try again.', onSubmit: async () => { throw new Error('network'); } }));
  await submit(thrown.host);
  assert.equal(thrown.host.querySelector('.gf-error-summary__message').textContent, 'We could not sign you in. Try again.');
  assert.equal(document.activeElement, thrown.host.querySelector('.gf-error-summary'));
  await thrown.unmount();
});

test('sign-up checks the password length and that both passwords match', async () => {
  assert.equal(signUpSchema.safeParse({ name: 'A', email: 'a@example.com', password: 'short', confirmPassword: 'short' }).error.issues[0].message, `Use at least ${PASSWORD_MIN} characters for your password`);
  const { host, unmount } = await mount(h(SignUpForm, { onSubmit() {}, defaultValues: { name: 'Ada', email: 'ada@example.com', password: 'p'.repeat(PASSWORD_MIN), confirmPassword: 'q'.repeat(PASSWORD_MIN) } }));
  await submit(host);
  assert.deepEqual([...host.querySelectorAll('.gf-error-summary a')].map((a) => a.textContent), ['The passwords don’t match']);
  assert.equal(field(host, 'Password').getAttribute('autocomplete'), 'new-password');
  assert.equal(field(host, 'Password').type, 'password');
  await unmount();
});

test('settings: the phone is optional but checked when given; Cancel is a plain button', async () => {
  const saved = [];
  let cancelled = 0;
  const { host, unmount } = await mount(h(SettingsForm, { onSubmit: (v) => saved.push(v), onCancel: () => cancelled++, defaultValues: { name: 'Ada', email: 'ada@example.com' } }));
  await submit(host);
  assert.deepEqual(saved, [{ name: 'Ada', email: 'ada@example.com', phone: '' }]);
  await type(field(host, 'Phone (optional)'), 'call me');
  await submit(host);
  assert.deepEqual([...host.querySelectorAll('.gf-error-summary a')].map((a) => a.textContent), ['Enter a phone number, like +1 404 555 0100']);
  const cancel = [...host.querySelectorAll('button')].find((b) => b.textContent === 'Cancel');
  assert.equal(cancel.type, 'button');
  await act(async () => cancel.click());
  assert.equal(cancelled, 1);
  await unmount();
});

test('search: a search landmark with no summary; the field takes focus and announces its error', async () => {
  const queries = [];
  const { host, unmount } = await mount(h(SearchForm, { onSubmit: (v) => queries.push(v.q), label: 'Search entries' }));
  const form = host.querySelector('form');
  assert.equal(form.getAttribute('role'), 'search');
  const input = field(host, 'Search entries');
  assert.equal(input.type, 'search');
  assert.ok(host.querySelector('label').classList.contains('gf-visually-hidden'));
  await submit(host);
  assert.equal(host.querySelector('.gf-error-summary'), null);
  assert.equal(document.activeElement, input);
  assert.equal(host.querySelector('.gf-error').getAttribute('role'), 'alert');
  await type(input, ' receipts ');
  await submit(host);
  assert.deepEqual(queries, ['receipts']);
  await unmount();
});

test('Form works with any schema, nested names and custom controls through FormField', async () => {
  const schema = z.object({ address: z.object({ city: z.string().min(1, 'Enter a city') }), plan: z.enum(['free', 'pro'], { error: 'Choose a plan' }) });
  const got = [];
  const { host, unmount } = await mount(
    h(Form, { schema, onSubmit: (v) => got.push(v), defaultValues: { address: { city: '' }, plan: undefined }, 'aria-label': 'Plan' },
      h(FormTextField, { name: 'address.city', label: 'City' }),
      h(FormField, { name: 'plan', label: 'Plan' }, (control, f) =>
        h('select', { ...control, className: 'gf-input', name: f.name, value: f.value ?? '', onChange: (e) => f.onChange(e.target.value || undefined), onBlur: f.onBlur, ref: f.ref },
          h('option', { value: '' }, 'Choose'), h('option', { value: 'pro' }, 'Pro'))),
      h(FormActions, null, h(FormSubmit, null, 'Continue'))),
  );
  await submit(host);
  const links = [...host.querySelectorAll('.gf-error-summary a')];
  assert.deepEqual(links.map((a) => a.textContent), ['Enter a city', 'Choose a plan']);
  const city = field(host, 'City');
  assert.equal(links[0].getAttribute('href'), `#${city.id}`, 'nested names get a valid id');
  assert.equal(field(host, 'Plan').getAttribute('aria-invalid'), 'true');
  await type(city, 'Atlanta');
  const select = field(host, 'Plan');
  await act(async () => {
    select.value = 'pro';
    select.dispatchEvent(new window.Event('change', { bubbles: true }));
  });
  await submit(host);
  assert.deepEqual(got, [{ address: { city: 'Atlanta' }, plan: 'pro' }]);
  await unmount();
});
