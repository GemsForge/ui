import type { Meta, StoryObj } from '@storybook/react-vite';
import errorSummary from '../contracts/ErrorSummary.contract.json';
import field from '../contracts/Field.contract.json';
import fieldGroup from '../contracts/FieldGroup.contract.json';
import formActions from '../contracts/FormActions.contract.json';
import { Button, ErrorSummary, Field, FieldGroup, FormActions } from '../src/index.js';
import { Matrix, ThemeGrid } from './Matrix.js';

const meta = { title: 'Forms/Building blocks', component: Field, args: { label: 'Topic', children: <select className="gf-input"><option>Website</option></select> } } satisfies Meta<typeof Field>;
export default meta;
type Story = StoryObj<typeof meta>;

const select = <select className="gf-input"><option>Website</option><option>Workflow</option></select>;
const checks = (
  <>
    <label className="gf-check"><input type="checkbox" /> Email</label>
    <label className="gf-check"><input type="checkbox" /> Phone</label>
  </>
);
let n = 0;
const matrix = (
  <>
    <Matrix
      contract={field}
      render={(p) => <Field label="Topic" id={`f-${n++}`} {...p}>{select}</Field>}
      states={{ invalid: { error: 'Choose a topic' }, required: { required: true }, 'with hint': { hint: 'Pick the closest' }, disabled: { children: <select className="gf-input" disabled><option>Website</option></select> } }}
    />
    <Matrix
      contract={fieldGroup}
      render={(p) => <FieldGroup legend="Contact by" {...p}>{checks}</FieldGroup>}
      states={{ invalid: { error: 'Choose how we should contact you' }, required: { required: true }, 'with hint': { hint: 'Choose any' }, disabled: { disabled: true } }}
    />
    <Matrix
      contract={formActions}
      propNames={{ variants: 'align' }}
      render={(p) => <FormActions {...p}><Button variant="ghost">Cancel</Button><Button>Save</Button></FormActions>}
      states={{ disabled: { children: <><Button variant="ghost">Cancel</Button><Button disabled>Save</Button></> } }}
    />
    <Matrix
      contract={errorSummary}
      render={(p) => <ErrorSummary errors={[{ id: 'x-email', message: 'Enter an email address like name@example.com' }, { id: 'x-topic', message: 'Choose a topic' }]} {...p} />}
      states={{ 'form error only': { errors: [], formError: 'Your session expired. Sign in again.' } }}
      notApplicable={{ disabled: 'a message; it has no disabled state' }}
    />
  </>
);

export const Playground: Story = {};
export const AllOptions: Story = { render: () => matrix };
export const AllThemes: Story = { render: () => <ThemeGrid>{matrix}</ThemeGrid> };
