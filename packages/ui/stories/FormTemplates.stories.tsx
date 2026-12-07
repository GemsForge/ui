import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import contract from '../contracts/Form.contract.json';
import { Card } from '../src/index.js';
import { SearchForm, SettingsForm, SignInForm, SignUpForm } from '../src/forms/index.js';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
// Form's contract states, and the story that shows each (while submitting, the submit button is busy and
// ignores presses, which is the form's disabled state).
const meta = {
  title: 'Forms/Templates',
  parameters: { layout: 'padded', contract: { name: contract.name, states: { invalid: 'SignUpErrors', submitting: 'SignInServerError', disabled: 'SignInServerError' } } },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const SignIn: Story = { render: () => <Card title="Sign in"><SignInForm onSubmit={async () => { await wait(600); return { formError: 'That email and password don’t match.' }; }} /></Card> };
export const SignUp: Story = { render: () => <Card title="Create an account"><SignUpForm onSubmit={() => {}} /></Card> };
export const Settings: Story = { render: () => <Card title="Settings"><SettingsForm onSubmit={() => {}} onCancel={() => {}} defaultValues={{ name: 'Alex Sample', email: 'alex@example.com' }} /></Card> };
export const Search: Story = { render: () => <SearchForm onSubmit={() => {}} label="Search entries" /> };

/** Submits sign-up empty: the error summary appears and takes focus (Form's invalid and focus states). */
export const SignUpErrors: Story = {
  render: SignUp.render,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Create account' }));
    // The summary and each field's error are alerts; the summary is the one inside the focused .gf-error-summary.
    await waitFor(() => expect(canvasElement.querySelector('.gf-error-summary')).toHaveFocus());
    await expect(canvasElement.querySelector('.gf-error-summary')).toHaveTextContent('Enter your name');
  },
};
/** A valid sign-in that the server rejects: busy while submitting, then the form error. */
export const SignInServerError: Story = {
  render: SignIn.render,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByLabelText(/Email/), 'alex@example.com');
    await userEvent.type(canvas.getByLabelText(/Password/), 'secret');
    await userEvent.click(canvas.getByRole('button', { name: 'Sign in' }));
    await expect(await canvas.findByText('That email and password don’t match.', {}, { timeout: 3000 })).toBeVisible();
  },
};
