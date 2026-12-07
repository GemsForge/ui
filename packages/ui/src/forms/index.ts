// @gemsforge/ui/forms (GemsForge/ui#9): the form kit. Needs the optional peers react-hook-form, zod and
// @hookform/resolvers; the main '@gemsforge/ui' entry doesn't, so apps without forms don't install them.
// Field, FieldGroup, FormActions and ErrorSummary have no form-library dependency and are re-exported here.
export { Form, flattenErrors, useFieldId } from './Form.js';
export type { FormProps, FormSubmitResult } from './Form.js';
export { FormField, FormSubmit, FormTextField } from './fields.js';
export type { FormFieldProps, FormTextFieldProps } from './fields.js';
export {
  PASSWORD_MIN,
  SearchForm,
  SettingsForm,
  SignInForm,
  SignUpForm,
  searchSchema,
  settingsSchema,
  signInSchema,
  signUpSchema,
} from './templates.js';
export type { SearchFormProps, SearchValues, SettingsFormProps, SettingsValues, SignInValues, SignUpValues, TemplateProps } from './templates.js';
export { ErrorSummary } from '../components/ErrorSummary/index.js';
export type { ErrorSummaryItem, ErrorSummaryProps } from '../components/ErrorSummary/index.js';
export { Field } from '../components/Field/index.js';
export type { FieldControlProps, FieldProps } from '../components/Field/index.js';
export { FieldGroup } from '../components/FieldGroup/index.js';
export type { FieldGroupProps } from '../components/FieldGroup/index.js';
export { FormActions } from '../components/FormActions/index.js';
export type { FormActionsProps } from '../components/FormActions/index.js';
