'use client';
// Form templates (GemsForge/ui#9): sign-in, sign-up, settings and search, built only from Form and the
// connected fields. Each exports its schema, so an app can reuse the rules on the server or extend them.
import type { ReactNode } from 'react';
import { z } from 'zod';
import { Button } from '../components/Button/index.js';
import { FormActions } from '../components/FormActions/index.js';
import { FormSubmit, FormTextField } from './fields.js';
import { Form, type FormProps, type FormSubmitResult } from './Form.js';

const email = z
  .string()
  .trim()
  .min(1, 'Enter your email address')
  .pipe(z.email('Enter an email address like name@example.com'));

/** The minimum length sign-up asks for. */
export const PASSWORD_MIN = 12;

export const signInSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password'),
});
export type SignInValues = z.output<typeof signInSchema>;

export const signUpSchema = z
  .object({
    name: z.string().trim().min(1, 'Enter your name'),
    email,
    password: z.string().min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters for your password`),
    confirmPassword: z.string().min(1, 'Enter your password again'),
  })
  .refine((v) => v.password === v.confirmPassword, { path: ['confirmPassword'], message: 'The passwords don’t match' });
export type SignUpValues = z.output<typeof signUpSchema>;

export const settingsSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name'),
  email,
  phone: z
    .string()
    .trim()
    .refine((v) => v === '' || /^\+?[\d\s()-]{7,20}$/.test(v), 'Enter a phone number, like +1 404 555 0100'),
});
export type SettingsValues = z.output<typeof settingsSchema>;

export const searchSchema = z.object({
  q: z.string().trim().min(1, 'Enter something to search for'),
});
export type SearchValues = z.output<typeof searchSchema>;

type Submit<V> = (values: V) => void | FormSubmitResult | Promise<void | FormSubmitResult>;

/** What every template takes, besides its own options. */
export interface TemplateProps<V> extends Omit<FormProps<z.ZodType<Record<string, unknown>, Record<string, unknown>>>, 'schema' | 'onSubmit' | 'children' | 'defaultValues' | 'summary'> {
  onSubmit: Submit<V>;
  defaultValues?: Partial<V>;
  /** The main button's text. */
  submitLabel?: string;
  /** Extra content after the fields, before the buttons (a "Forgot your password?" link, terms). */
  children?: ReactNode;
}

/** Email and password. */
export function SignInForm({ onSubmit, defaultValues, submitLabel = 'Sign in', children, ...rest }: TemplateProps<SignInValues>) {
  return (
    <Form aria-label="Sign in" {...rest} schema={signInSchema} onSubmit={onSubmit} defaultValues={{ email: '', password: '', ...defaultValues }}>
      <FormTextField name="email" label="Email" kind="email" autoComplete="username" required />
      <FormTextField name="password" label="Password" kind="password" autoComplete="current-password" required />
      {children}
      <FormActions align="start">
        <FormSubmit fullWidth>{submitLabel}</FormSubmit>
      </FormActions>
    </Form>
  );
}

/** Name, email and a new password, typed twice. */
export function SignUpForm({ onSubmit, defaultValues, submitLabel = 'Create account', children, ...rest }: TemplateProps<SignUpValues>) {
  return (
    <Form
      aria-label="Create an account"
      {...rest}
      schema={signUpSchema}
      onSubmit={onSubmit}
      defaultValues={{ name: '', email: '', password: '', confirmPassword: '', ...defaultValues }}
    >
      <FormTextField name="name" label="Name" autoComplete="name" required />
      <FormTextField name="email" label="Email" kind="email" required />
      <FormTextField name="password" label="Password" kind="password" autoComplete="new-password" hint={`At least ${PASSWORD_MIN} characters.`} required />
      <FormTextField name="confirmPassword" label="Confirm password" kind="password" autoComplete="new-password" required />
      {children}
      <FormActions align="start">
        <FormSubmit fullWidth>{submitLabel}</FormSubmit>
      </FormActions>
    </Form>
  );
}

export interface SettingsFormProps extends TemplateProps<SettingsValues> {
  /** Shows a Cancel button before Save. */
  onCancel?: () => void;
}

/** Profile settings: name, email and an optional phone number. */
export function SettingsForm({ onSubmit, defaultValues, submitLabel = 'Save changes', onCancel, children, ...rest }: SettingsFormProps) {
  return (
    <Form aria-label="Settings" {...rest} schema={settingsSchema} onSubmit={onSubmit} defaultValues={{ name: '', email: '', phone: '', ...defaultValues }}>
      <FormTextField name="name" label="Name" autoComplete="name" required />
      <FormTextField name="email" label="Email" kind="email" required />
      <FormTextField name="phone" label="Phone (optional)" kind="phone" width="medium" />
      {children}
      <FormActions>
        {onCancel && (
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <FormSubmit>{submitLabel}</FormSubmit>
      </FormActions>
    </Form>
  );
}

export interface SearchFormProps extends TemplateProps<SearchValues> {
  /** The field's label: visually hidden, read by screen readers. */
  label?: string;
  placeholder?: string;
}

/** One search box and a button, in a search landmark. No summary: the field's own error announces. */
export function SearchForm({ onSubmit, defaultValues, submitLabel = 'Search', label = 'Search', placeholder, className, children, ...rest }: SearchFormProps) {
  return (
    <Form
      role="search"
      {...rest}
      className={['gf-search', className].filter(Boolean).join(' ')}
      summary={false}
      schema={searchSchema}
      onSubmit={onSubmit}
      defaultValues={{ q: '', ...defaultValues }}
    >
      <FormTextField name="q" label={label} showLabel={false} kind="search" placeholder={placeholder} />
      {children}
      <FormSubmit>{submitLabel}</FormSubmit>
    </Form>
  );
}
