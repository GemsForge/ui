// A consumer of the built package, type-checked by test/package.test.mjs: the typings in dist/ must
// accept correct use and reject wrong props (the @ts-expect-error lines fail the check if they compile).
import { useRef, useState } from 'react';
import { BannerHeader, Button, Card, Dialog, GlowCard, PrismMark, Tag, TagGroup, TextField, ThemeProvider, useTheme } from '@gemsforge/ui';
import type { ButtonProps, DialogProps, TagGroupItem } from '@gemsforge/ui';
import { validateContract } from '@gemsforge/ui/contracts';

export function App() {
  const [open, setOpen] = useState(false);
  const cancel = useRef<HTMLButtonElement>(null);
  const save: ButtonProps = { variant: 'solid', tone: 'primary', loading: false };
  const dialog: Pick<DialogProps, 'width' | 'tone'> = { width: 'sm', tone: 'danger' };
  void validateContract;
  // @ts-expect-error: not a Button variant
  const wrong = <Button variant="shiny">x</Button>;
  // @ts-expect-error: Dialog needs a title
  const untitled = <Dialog open={false} />;
  // @ts-expect-error: Tag has no removable mode; removable tags are a TagGroup
  const removable = <Tag onRemove={() => {}}>Open</Tag>;
  const [filters, setFilters] = useState<TagGroupItem[]>([{ id: 'open', label: 'Open', tone: 'accent' }]);
  void wrong;
  void untitled;
  void removable;
  return (
    <ThemeProvider>
      <BannerHeader title="Logbook" titleLevel={1} lead="Today at a glance" actions={<Button {...save}>New entry</Button>} />
      <GlowCard title="Week" accent>
        <TextField label="Hours" kind="number" required />
        <Tag tone="ok">Filed</Tag>
        <TagGroup label="Active filters" items={filters} onRemove={(keys) => setFilters((list) => list.filter((f) => !keys.has(f.id)))} />
        <PrismMark size={24} label="GemsForge" />
      </GlowCard>
      <Card title="Plain" variant="quiet" as="article" />
      <Button onClick={() => setOpen(true)}>Delete</Button>
      <Dialog {...dialog} open={open} onClose={() => setOpen(false)} title="Delete entry?" initialFocus={cancel}
        actions={<Button ref={cancel} variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>} />
    </ThemeProvider>
  );
}

export function Mode() {
  return useTheme().mode;
}
