# Form kit

GemsForge/ui#9. Forms are built the same way in every app: one validation library, one error pattern, one submit pattern.

## Install

The form kit lives at `@gemsforge/ui/forms`. It needs three optional peer dependencies, which apps without forms don't install:

```bash
npm i react-hook-form zod @hookform/resolvers
```

Supported: `react-hook-form` 7.55 or later, `zod` 4, `@hookform/resolvers` 5.1 or later (5 or 7). Owner decision, 7 Dec 2026: peer dependencies, so an app shares one copy with its own code.

`Field`, `FieldGroup`, `FormActions` and `ErrorSummary` don't need a form library. They are also exported from `@gemsforge/ui`.

## Pieces

| Piece | Entry | What it does |
|---|---|---|
| `Form` | forms | A `<form noValidate>` driven by React Hook Form and a Zod schema. Shows the error summary, then focuses it, on a failed submit; runs async submits; shows server errors |
| `FormTextField` | forms | A `TextField` bound to one value by `name` (dots for nested values: `address.city`) |
| `FormField` | forms | Any other control bound by `name`, with `Field`'s label, hint and error |
| `FormSubmit` | forms | The submit `Button`; loading (spinner, `aria-disabled`, presses ignored) while the submit runs |
| `Field` | both | Label, hint, required marker and error for one control. Same token classes as `TextField` (which uses React Aria Components) |
| `FieldGroup` | both | A `fieldset` and `legend` for related controls (radio buttons, checkboxes, an address) |
| `FormActions` | both | The button row at the end of a form, main action last; `align="start"` for long pages |
| `ErrorSummary` | both | The list of problems with a link to each field |

Contracts: `contracts/Form.contract.json`, `Field`, `FieldGroup`, `FormActions`, `ErrorSummary`.

## Pattern

```tsx
import { z } from 'zod';
import { Form, FormActions, FormSubmit, FormTextField } from '@gemsforge/ui/forms';

const schema = z.object({
  name: z.string().trim().min(1, 'Enter your name'),
  email: z.string().trim().pipe(z.email('Enter an email address like name@example.com')),
});

<Form schema={schema} defaultValues={{ name: '', email: '' }} aria-label="Invite" onSubmit={async (values) => {
  const res = await invite(values);
  if (res.status === 409) return { fieldErrors: { email: 'That person is already invited' } };
}}>
  <FormTextField name="name" label="Name" required />
  <FormTextField name="email" label="Email" kind="email" required />
  <FormActions><FormSubmit>Send invite</FormSubmit></FormActions>
</Form>
```

- **Validation:** on submit first, then on every change, so an error clears as soon as it is fixed. The schema's messages are the error text. Write them as an instruction ("Enter…", "Choose…").
- **Error summary:** after a failed submit, the summary at the top of the form lists every error and takes focus, so screen readers read it. Each link moves focus to its field. Inside a `Form`, field errors don't use `role="alert"`: the summary is announced instead, so they don't all speak at once. Outside a `Form`, a field's error announces itself.
- **Async submit:** while `onSubmit`'s promise runs, the form has `aria-busy` and `FormSubmit` shows a spinner. Presses are ignored, so the form can't be sent twice.
- **Server errors:** return `{ fieldErrors: { name: message }, formError }` from `onSubmit`. Field errors are shown on their fields and in the summary. `formError` is for a problem with no field ("Your session expired"). If `onSubmit` throws, the summary shows `failureMessage` ("Something went wrong. Try again." by default). Values people typed are never cleared.
- **One-field forms:** `summary={false}` skips the summary. The first invalid field takes focus, and its error announces itself (search).

## Templates

Each template exports its schema (`signInSchema`, `signUpSchema`, `settingsSchema`, `searchSchema`), so a server can check the same rules. Every template takes `onSubmit`, `defaultValues`, `submitLabel`, `failureMessage` and `children`. `children` is extra content placed before the buttons, such as a "Forgot your password?" link.

| Template | Fields | Notes |
|---|---|---|
| `SignInForm` | Email, Password | `autocomplete` username and current-password, so password managers fill it |
| `SignUpForm` | Name, Email, Password, Confirm password | Password at least `PASSWORD_MIN` (12) characters; both passwords must match |
| `SettingsForm` | Name, Email, Phone (optional) | `onCancel` adds a Cancel button before Save |
| `SearchForm` | One search box | A `role="search"` landmark with a visually hidden label (`label`, default "Search") and no summary |

`TextField` gained `kind="password"` and `kind="search"` for these. Pass `autoComplete` with a password field.

## Verification

- `test/forms.test.mjs` (jsdom, on the built package) covers the acceptance criteria:
  - labels, hints, errors and required markers
  - summary focus and links
  - revalidation
  - async busy state
  - returned and thrown server errors
  - each template's rules.
- `test/fixtures/consumer/forms.tsx` type-checks the published typings.
- Browser checks (axe, keyboard, 390px) are recorded in the PR.
