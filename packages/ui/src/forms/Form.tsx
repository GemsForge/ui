'use client';
// Form (GemsForge/ui#9). Contract: contracts/Form.contract.json. React Hook Form with a Zod schema, in one
// standard shape: validate on submit, show an ErrorSummary and focus it, then revalidate as people fix each
// field; run async submits with a busy state; show server errors returned from onSubmit or thrown by it.
import { zodResolver } from '@hookform/resolvers/zod';
import { createContext, useContext, useEffect, useId, useRef, useState, type FormHTMLAttributes, type ReactNode } from 'react';
import { FormProvider, useForm, type DefaultValues, type FieldErrors, type FieldValues, type Path } from 'react-hook-form';
import type { z } from 'zod';
import { ErrorSummary, type ErrorSummaryItem } from '../components/ErrorSummary/index.js';
import { SummaryContext } from '../internal/form-context.js';

/** What onSubmit may return to report server-side problems. */
export interface FormSubmitResult {
  /** Field name to message, such as { email: 'That email is already registered' }. */
  fieldErrors?: Record<string, string>;
  /** A problem not tied to one field. */
  formError?: ReactNode;
}

type AnySchema = z.ZodType<FieldValues, FieldValues>;

export interface FormProps<S extends AnySchema> extends Omit<FormHTMLAttributes<HTMLFormElement>, 'onSubmit' | 'children' | 'noValidate'> {
  /** The values' schema; its messages are the error text. */
  schema: S;
  /** Runs with valid, parsed values. Return { fieldErrors, formError } for server errors; a throw shows failureMessage. */
  onSubmit: (values: z.output<S>) => void | FormSubmitResult | Promise<void | FormSubmitResult>;
  defaultValues?: DefaultValues<z.input<S>>;
  /** false: no summary; the first invalid field takes focus and its error announces itself. */
  summary?: boolean;
  summaryTitle?: ReactNode;
  /** Shown in the summary when onSubmit throws. */
  failureMessage?: ReactNode;
  children: ReactNode;
}

interface FormIds {
  /** The control id for a field name, so the summary can link to it. */
  fieldId: (name: string) => string;
}

const IdsContext = createContext<FormIds | null>(null);

/** The control id Form gives the field `name`; FormTextField and FormField use it. */
export function useFieldId(name: string): string {
  const ids = useContext(IdsContext);
  const fallback = useId();
  return ids ? ids.fieldId(name) : `${fallback}-${name}`;
}

/** Field errors as a flat list in schema order, nested names joined with dots. */
export function flattenErrors(errors: FieldErrors, prefix = ''): { name: string; message: string }[] {
  const out: { name: string; message: string }[] = [];
  for (const [key, value] of Object.entries(errors)) {
    if (!value || key === 'root') continue;
    const name = prefix ? `${prefix}.${key}` : key;
    if (typeof (value as { message?: unknown }).message === 'string') out.push({ name, message: (value as { message: string }).message });
    else if (typeof value === 'object') out.push(...flattenErrors(value as FieldErrors, name));
  }
  return out;
}

/** A validated form. Put FormTextField, FormField, FieldGroup and FormActions (with FormSubmit) inside. */
export function Form<S extends AnySchema>({
  schema,
  onSubmit,
  defaultValues,
  summary = true,
  summaryTitle,
  failureMessage = 'Something went wrong. Try again.',
  children,
  ...rest
}: FormProps<S>) {
  const form = useForm<z.input<S>, unknown, z.output<S>>({
    resolver: zodResolver(schema as never) as never,
    defaultValues: defaultValues as never,
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    shouldFocusError: !summary,
  });
  const prefix = useId();
  const ids: FormIds = { fieldId: (name) => `${prefix}-${name.replace(/[^\w-]/g, '-')}` };
  const [problems, setProblems] = useState<{ errors: ErrorSummaryItem[]; formError?: ReactNode } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const summaryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (attempt && summary) summaryRef.current?.focus();
  }, [attempt, summary]);

  const report = (errors: { name: string; message: string }[], formError?: ReactNode) => {
    setProblems({ errors: errors.map((e) => ({ id: ids.fieldId(e.name), message: e.message })), formError });
    setAttempt((n) => n + 1);
  };

  const submit = form.handleSubmit(
    async (values) => {
      setProblems(null);
      let result: void | FormSubmitResult;
      try {
        result = await onSubmit(values);
      } catch {
        report([], failureMessage);
        return;
      }
      if (!result || (!result.fieldErrors && !result.formError)) return;
      const fieldErrors = Object.entries(result.fieldErrors ?? {}).map(([name, message]) => ({ name, message }));
      for (const { name, message } of fieldErrors) form.setError(name as Path<z.input<S>>, { type: 'server', message }, { shouldFocus: !summary });
      report(fieldErrors, result.formError);
    },
    (errors) => report(flattenErrors(errors)),
  );

  return (
    <FormProvider {...form}>
      <IdsContext.Provider value={ids}>
        <SummaryContext.Provider value={summary}>
          <form {...rest} noValidate onSubmit={submit} aria-busy={form.formState.isSubmitting || undefined}>
            {summary && problems && <ErrorSummary ref={summaryRef} errors={problems.errors} formError={problems.formError} title={summaryTitle} />}
            {!summary && problems?.formError && (
              <p className="gf-alert gf-alert--danger" role="alert">
                {problems.formError}
              </p>
            )}
            {children}
          </form>
        </SummaryContext.Provider>
      </IdsContext.Provider>
    </FormProvider>
  );
}
