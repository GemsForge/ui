'use client';
// Connected fields for Form (GemsForge/ui#9): each reads and writes one value in the surrounding Form by
// name, shows that value's error, and uses the id the error summary links to.
import type { ReactNode } from 'react';
import { useController, useFormContext, useFormState, type ControllerRenderProps } from 'react-hook-form';
import { Button, type ButtonProps } from '../components/Button/index.js';
import { Field, type FieldControlProps, type FieldProps } from '../components/Field/index.js';
import { TextField, type TextFieldProps } from '../components/TextField/index.js';
import { useFieldId } from './Form.js';

export interface FormTextFieldProps extends Omit<TextFieldProps, 'name' | 'value' | 'defaultValue' | 'onChange' | 'error' | 'id'> {
  /** The value's name in the schema; dots for nested values ("address.city"). */
  name: string;
}

/** A TextField bound to one value of the surrounding Form. */
export function FormTextField({ name, onBlur, ...rest }: FormTextFieldProps) {
  const { field, fieldState } = useController({ name });
  const id = useFieldId(name);
  return (
    <TextField
      {...rest}
      id={id}
      name={field.name}
      ref={field.ref}
      value={field.value ?? ''}
      onChange={field.onChange}
      onBlur={(event) => {
        field.onBlur();
        (onBlur as ((e: typeof event) => void) | undefined)?.(event);
      }}
      error={fieldState.error?.message}
    />
  );
}

export interface FormFieldProps extends Omit<FieldProps, 'children' | 'error' | 'id'> {
  name: string;
  /** Renders the control: spread `control` for the label and error wiring, `field` for the value. */
  children: (control: FieldControlProps, field: ControllerRenderProps) => ReactNode;
}

/** Any control bound to one value of the surrounding Form, with Field's label, hint and error. */
export function FormField({ name, children, ...rest }: FormFieldProps) {
  const { field, fieldState } = useController({ name });
  const id = useFieldId(name);
  return (
    <Field {...rest} id={id} error={fieldState.error?.message}>
      {(control) => children(control, field)}
    </Field>
  );
}

/** The form's submit button: pending (Button loading: aria-disabled, presses ignored) while an async submit runs; the form itself gets aria-busy. */
export function FormSubmit({ children, ...rest }: Omit<ButtonProps, 'type' | 'loading' | 'href'>) {
  const { control } = useFormContext();
  const { isSubmitting } = useFormState({ control });
  return (
    <Button {...rest} type="submit" loading={isSubmitting}>
      {children}
    </Button>
  );
}
