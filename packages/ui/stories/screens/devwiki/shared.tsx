// Shared pieces of the devwiki wireframes (GemsForge/ui#17). Story-only: they compose library components,
// and stand in for devwiki's two signature elements (the system schematic and the collectible card) until
// devwiki builds them (GemsForge/dev-wiki-api #49, #50). Content is synthetic and follows the web API map
// in dev-wiki-api docs/roadmap/Learning-Experience-Milestone.md.
import type { ReactNode } from 'react';
import { AppShell, Button, Card, Tag, type AppShellNavItem } from '../../../src/index.js';

/** Every devwiki screen is reviewed in the grey Wireframe theme; the mode toolbar still applies. */
export const wireframe = { theme: 'wireframe' } as const;
/** The phone story of each screen: the same screen at a 390px-class viewport. */
export const phone = { viewport: { value: 'mobile2' } } as const;
/** The production look (GemsForge/ui#18): the same screen in the devwiki theme, with no component changes. */
export const devwiki = { theme: 'devwiki' } as const;

export const PARTS = ['Request', 'Entry point', 'Routing', 'Logic', 'Data', 'Response'] as const;
export type Part = (typeof PARTS)[number];
/** The learner's stack labels for each part (ASP.NET Core, synthetic). */
export const STACK: Record<Part, string> = {
  Request: 'HTTP client',
  'Entry point': 'Program.cs',
  Routing: 'ASP.NET Core routing',
  Logic: 'Services',
  Data: 'Dapper + SQLite',
  Response: 'JSON result',
};
export const LAYERS = ['Security', 'Modularity', 'Testing'] as const;

type Section = 'map' | 'collection' | 'settings';
const nav = (current: Section): AppShellNavItem[] => [
  { href: '#map', label: 'Map', current: current === 'map' },
  { href: '#collection', label: 'Collection', current: current === 'collection' },
  { href: '#settings', label: 'Settings', current: current === 'settings' },
];

/** The devwiki wordmark as text: "dev" bold, "wiki" light (the logo itself is devwiki's to supply). */
export const brand = (
  <a href="#map" style={{ color: 'inherit', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', minHeight: 44 }}>
    {/* The logo mark: a dark forest circle with a bold lowercase "d." (the brief's §5; --accent is forest in the devwiki theme). */}
    <span aria-hidden="true" style={{ display: 'inline-grid', placeItems: 'center', width: '1.75em', height: '1.75em', marginInlineEnd: '0.4em', borderRadius: '50%', background: 'var(--accent)', color: 'var(--on-accent)', fontWeight: 800 }}>d.</span>
    <strong>dev</strong>
    <span style={{ fontWeight: 300 }}>wiki</span>
  </a>
);

/** AppShell with devwiki's destinations and the review count in the header. */
export function Shell({ current, due = 4, children }: { current: Section; due?: number; children: ReactNode }) {
  return (
    <AppShell brand={brand} nav={nav(current)} actions={<Button variant="ghost" href="#review">{due} due for review</Button>}>
      {children}
    </AppShell>
  );
}

/**
 * Stand-in for the system schematic: the six parts in order as real buttons (the selected part pressed),
 * in a row that pans sideways on a phone instead of collapsing, with the three layers beneath as named
 * traces and the alternative route written out.
 */
export function Schematic({ selected, lit = 0, children }: { selected?: Part; lit?: number; children?: ReactNode }) {
  return (
    <Card title="Here's your system" variant="featured" lead="A web API, labelled in your stack. Lit parts are ones you've studied.">
      <div className="gf-stack">
        <div role="region" aria-label="System schematic" tabIndex={0} style={{ overflowX: 'auto', paddingBlock: 4 }}>
          <ol className="gf-cluster" style={{ flexWrap: 'nowrap', listStyle: 'none', padding: 0, margin: 0, width: 'max-content' }}>
            {PARTS.map((part, i) => (
              <li key={part} className="gf-cluster" style={{ flexWrap: 'nowrap' }}>
                <Button variant={i < lit ? 'solid' : 'outline'} tone="neutral" pressed={part === selected}>
                  {`${part}: ${STACK[part]}`}
                </Button>
                {i < PARTS.length - 1 && <span aria-hidden="true">→</span>}
              </li>
            ))}
          </ol>
        </div>
        <p>Alternative route: validation can sit in a filter or in a service.</p>
        <div className="gf-cluster" aria-label="Layers under every part" role="group">
          {LAYERS.map((layer) => (
            <Tag key={layer} tone="info">{`${layer} trace`}</Tag>
          ))}
        </div>
        {children}
      </div>
    </Card>
  );
}

/** The four rarities in the devwiki brief; the frame colour shows rarity, and the text always names it. */
export type Rarity = 'Common' | 'Rare' | 'Epic' | 'Legendary';

/** Stand-in for a collectible card: frame, title band with part and number, rarity as text, stacks row. */
export function CollectibleCard({ part, number, rarity, question, stacks, children }: { part: Part; number: number; rarity: Rarity; question: string; stacks: string[]; children?: ReactNode }) {
  return (
    <Card title={`${part} · Card ${String(number).padStart(2, '0')}`} hint={`Rarity: ${rarity}`} variant="featured" lead={question}>
      <div className="gf-stack">
        <div className="gf-cluster" role="group" aria-label="Stacks this card covers">
          {stacks.map((s) => (
            <Tag key={s}>{s}</Tag>
          ))}
        </div>
        {children}
      </div>
    </Card>
  );
}

/** A loading stand-in that keeps the object's place and says what is loading. */
export function Loading({ what }: { what: string }) {
  return (
    <Card title={what} variant="quiet" aria-busy="true">
      <p>Loading…</p>
    </Card>
  );
}

/** A failed load: says so in text and offers Try again. */
export function Failed({ what }: { what: string }) {
  return (
    <Card title={`Couldn't load ${what}`} variant="quiet">
      <p>Check your connection, then try again.</p>
      <Button variant="outline">Try again</Button>
    </Card>
  );
}
