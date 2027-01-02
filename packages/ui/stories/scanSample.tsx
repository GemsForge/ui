// Synthetic data for the default screen look stories (GemsForge/ui#301). No real people or records.
import { AppLogo, Initials, ItemLabel, KindIcon, type FlowMapStep, type KindColor, type NextUpCount, type StatusTableColumn, type StatusTableGroup, type StatusTableRow } from '../src/index.js';
import type { DashIconName } from '../src/index.js';

const kinds: Record<string, [DashIconName, KindColor]> = { 'Tax return': ['file', 'blue'], Letter: ['send', 'purple'], Booking: ['cal', 'orange'] };
const kind = (word: string) => {
  const [icon, color] = kinds[word] ?? ['q', 'gray'];
  return <ItemLabel media={<KindIcon icon={icon} color={color} />}>{word}</ItemLabel>;
};
const person = (name: string, note: string) => <ItemLabel media={<Initials name={name} />} note={note}>{name}</ItemLabel>;

export const workColumns: StatusTableColumn[] = [{ label: 'Kind' }, { label: 'Came from' }, { label: 'Due' }];

const workRows: StatusTableRow[] = [
  { header: person('Jordan Ellis', 'Call about the missing form'), tone: 'broken', cells: [kind('Tax return'), <AppLogo app="gmail" />, { value: 'Late, Jan 4', pill: 'broken', icon: 'clock' }] },
  { header: person('Priya Shah', 'Review and sign'), tone: 'broken', cells: [kind('Letter'), <AppLogo app="google-drive" />, 'Today'] },
  { header: person('Marcus Lee', 'Bank papers'), tone: 'watch', cells: [kind('Tax return'), <AppLogo app="whatsapp" />, 'Jan 12'] },
  { header: person('Ana Torres', 'Visit at 2:00 PM'), tone: 'ok', cells: [kind('Booking'), <AppLogo app="google-calendar" />, 'Jan 9'] },
  { header: person('Sam Okafor', 'Filed'), done: true, cells: [kind('Tax return'), <AppLogo app="gmail" />, 'Jan 2'] },
];

export const workGroups: StatusTableGroup[] = [
  { name: 'Needs you', tone: 'broken', icon: 'alert', rows: workRows.slice(0, 2) },
  { name: 'Waiting on client', tone: 'watch', rows: workRows.slice(2, 3) },
  { name: 'On track', tone: 'ok', rows: workRows.slice(3, 4) },
  { name: 'Done', tone: 'neutral', rows: workRows.slice(4) },
];

export const workCounts: NextUpCount[] = [
  { value: 1, label: 'Waiting', status: 'watch' },
  { value: 1, label: 'On track', status: 'ok' },
  { value: 1, label: 'Done' },
];

export const flowSteps: FlowMapStep[] = [
  { title: 'Papers come in', icon: 'folder', color: 'blue', who: 'Client' },
  { title: 'Return is drafted', icon: 'file', color: 'purple', who: 'Automatic' },
  { title: 'You check it', icon: 'eye', color: 'orange', who: 'You', you: true },
  { title: 'It gets filed', icon: 'send', color: 'mint', who: 'Automatic' },
];
