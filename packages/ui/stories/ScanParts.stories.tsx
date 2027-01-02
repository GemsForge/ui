// The default screen look (GemsForge/ui#301): NextUp, FlowMap, ItemLabel, KindIcon, Initials, AppLogo and WorkBoard, one
// story each with its contract matrix, and the strong, grouped StatusTable. The whole screen is Screens/WorkToday. Synthetic data.
import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ReactNode } from 'react';
import appLogo from '../contracts/AppLogo.contract.json';
import flowMap from '../contracts/FlowMap.contract.json';
import initials from '../contracts/Initials.contract.json';
import itemLabel from '../contracts/ItemLabel.contract.json';
import kindIcon from '../contracts/KindIcon.contract.json';
import nextUp from '../contracts/NextUp.contract.json';
import workBoard from '../contracts/WorkBoard.contract.json';
import { AppLogo, Button, FlowMap, Initials, ItemLabel, KindIcon, NextUp, StatusPill, StatusTable, WorkBoard, type AppLogoName } from '../src/index.js';
import { APP_LOGOS } from '../src/components/AppLogo/logos.js';
import { Matrix, ThemeGrid } from './Matrix.js';
import { flowSteps, workColumns, workCounts, workGroups } from './scanSample.js';

const meta = { title: 'Components/Default look', parameters: { layout: 'fullscreen' } } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const still = { disabled: 'it only shows content; nothing in it can be turned off' };
const pad = (children: ReactNode) => <div className="gf-wrap gf-stack" style={{ paddingBlock: 24 }}>{children}</div>;
const up = (p: object) => <NextUp title="2 clients need you today" action={<Button>Call Jordan</Button>} counts={workCounts} children="Start with Jordan Ellis: a form is missing and the return is late." {...p} />;

const matrices: Record<string, ReactNode> = {
  NextUp: (
    <Matrix
      contract={nextUp}
      render={up}
      states={{ 'nothing-waiting': { icon: 'check', title: 'Nothing needs you today', action: undefined, children: 'Everything is on track.', counts: [] } }}
      notApplicable={still}
    />
  ),
  FlowMap: <Matrix contract={flowMap} render={(p) => <FlowMap label="How a return gets filed" steps={flowSteps} {...p} />} notApplicable={still} />,
  ItemLabel: (
    <Matrix
      contract={itemLabel}
      render={(p) => <ItemLabel media={<Initials name="Jordan Ellis" />} note="Call about the missing form" {...p}>Jordan Ellis</ItemLabel>}
      states={{ 'no-picture': { media: undefined }, 'no-note': { note: undefined } }}
      notApplicable={still}
    />
  ),
  KindIcon: <Matrix contract={kindIcon} propNames={{ tones: 'color' }} render={(p) => <ItemLabel media={<KindIcon icon="file" {...p} />}>Tax return</ItemLabel>} notApplicable={still} />,
  Initials: <Matrix contract={initials} render={(p) => <ItemLabel media={<Initials name="Priya Shah" {...p} />}>Priya Shah</ItemLabel>} notApplicable={still} />,
  WorkBoard: (
    <Matrix
      contract={workBoard}
      render={(p) => <WorkBoard label="Work by status" columns={workColumns} groups={workGroups} {...p} />}
      states={{ empty: { groups: workGroups.map((g) => ({ ...g, rows: [] })) } }}
      notApplicable={still}
    />
  ),
  AppLogo: <Matrix contract={appLogo} render={(p) => <AppLogo app="gmail" {...p} />} states={{ 'unknown-app': { app: 'Front desk' } }} notApplicable={still} />,
};

const one = (name: string): Story => ({ render: () => pad(matrices[name]) });

/** Every part in every option its contract lists. */
export const AllOptions: Story = { render: () => pad(Object.entries(matrices).map(([name, el]) => <div key={name}>{el}</div>)) };

export const WhatNeedsYou = one('NextUp');
export const Board = one('WorkBoard');
export const Flow = one('FlowMap');
export const Item = one('ItemLabel');
export const Kind = one('KindIcon');
export const InitialsBadge = one('Initials');
export const Logo = one('AppLogo');

/** Every built-in app logo. */
export const AllLogos: Story = {
  render: () => pad(<div className="gf-grid">{(Object.keys(APP_LOGOS) as AppLogoName[]).map((app) => <AppLogo key={app} app={app} />)}</div>),
};

const strong = <StatusTable caption="Today's work" rowHeader="Client" columns={workColumns} groups={workGroups} rowWords="hidden" emphasis="strong" />;

/** A grouped table in strong status color, with a finished row struck through. */
export const StrongTable: Story = { render: () => pad(strong) };

/** The whole look in every theme, light and dark. */
export const AllThemes: Story = {
  render: () => (
    <ThemeGrid>
      <div className="gf-stack">
        {up({})}
        {strong}
        <WorkBoard label="Work by status" columns={workColumns} groups={workGroups} />
        <FlowMap label="How a return gets filed" steps={flowSteps} />
        <StatusPill status="watch" fill="solid" label="Waiting" />
      </div>
    </ThemeGrid>
  ),
};
