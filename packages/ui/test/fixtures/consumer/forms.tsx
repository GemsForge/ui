// Type-checks '@gemsforge/ui/forms' as a consumer sees it (GemsForge/ui#9).
import { z } from 'zod';
import { Form, FormActions, FormField, FormSubmit, FormTextField, SearchForm, SignInForm, type FormSubmitResult, type SignInValues } from '@gemsforge/ui/forms';

const schema = z.object({ city: z.string().min(1, 'Enter a city'), size: z.number().int().optional() });

async function save(values: z.output<typeof schema>): Promise<FormSubmitResult | void> {
  if (values.city === 'Nowhere') return { fieldErrors: { city: 'We don’t deliver there' } };
}

export function Delivery() {
  return (
    <Form schema={schema} onSubmit={save} defaultValues={{ city: '' }} aria-label="Delivery">
      <FormTextField name="city" label="City" required />
      <FormField name="size" label="Size">
        {(control, field) => <input {...control} type="number" value={field.value ?? ''} onChange={(e) => field.onChange(Number(e.target.value))} />}
      </FormField>
      <FormActions>
        <FormSubmit>Save</FormSubmit>
      </FormActions>
    </Form>
  );
}

export function Pages() {
  const signIn = (v: SignInValues) => console.log(v.email);
  // @ts-expect-error: onSubmit gets the parsed values, not a string
  const wrong = <SearchForm onSubmit={(q: string) => q} />;
  void wrong;
  return (
    <>
      <SignInForm onSubmit={signIn} />
      <SearchForm onSubmit={({ q }) => console.log(q)} placeholder="Search entries" />
    </>
  );
}
