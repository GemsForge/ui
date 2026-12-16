import type { Meta, StoryObj } from '@storybook/react-vite';
import contract from '../contracts/RenewalCountdown.contract.json';
import { RenewalCountdown } from '../src/index.js';
import { RENEWAL_DATES, TODAY } from './dashboardSample.js';
import { Matrix, ThemeGrid } from './Matrix.js';

const base = { name: 'Sample Pro plan', plan: 'Pro, monthly', today: TODAY, goal: 'cancel' as const, manageHref: '#billing', note: 'Check the date in billing settings.' };

const meta = { title: 'Dashboard/RenewalCountdown', component: RenewalCountdown, args: { ...base, date: RENEWAL_DATES.watch, estimated: true, onDateChange: () => {} } } satisfies Meta<typeof RenewalCountdown>;
export default meta;
type Story = StoryObj<typeof meta>;

const matrix = (
  <Matrix
    contract={contract}
    propNames={{ variants: null }}
    render={({ tone, ...p }) => <RenewalCountdown {...base} date={RENEWAL_DATES[String(tone ?? 'ok')] ?? null} {...p} />}
    states={{ error: { tone: 'unknown', onDateChange: () => {}, dateError: 'Could not save. Try again.' }, 'with date field': { tone: 'watch', onDateChange: () => {} } }}
    notApplicable={{ disabled: 'a container; its date field and button follow their own contracts' }}
  />
);

export const Playground: Story = {};
export const AllOptions: Story = { render: () => matrix };
export const AllThemes: Story = { render: () => <ThemeGrid>{matrix}</ThemeGrid> };
