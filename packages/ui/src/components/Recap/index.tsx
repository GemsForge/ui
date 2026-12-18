// Recap (GemsForge/ui#151). Contract: contracts/Recap.contract.json. What happened: three columns, Done,
// Blocked and Follow-ups, each with an icon, a word and a count in its heading and the tone's line style
// (solid, dotted, dashed), so a column is never told apart by colour alone. Each item is a lead line, a link
// when its URL is http or https, and an optional day-first date ("18 Dec 2026"). An empty column says
// "None.". Styled by @gemsforge/tokens .gf-recap.
import type { ReactNode } from 'react';
import { formatDayFirst, isoDate, safeHref } from '../../internal/cards.js';
import { cx } from '../../internal/cx.js';
import { DashIcon, type DashIconName, type DashStatus } from '../../internal/dashboard.js';

export interface RecapItem {
  /** The line, for example "Shipped the meter card". */
  lead: ReactNode;
  /** Makes the lead a link; only http: and https: URLs become links. */
  link?: string;
  /** YYYY-MM-DD (or a Date), shown day first, for example "18 Dec 2026". */
  date?: string | Date;
}

export type RecapColumn = 'done' | 'blocked' | 'followUps';

export interface RecapProps {
  done?: readonly RecapItem[];
  blocked?: readonly RecapItem[];
  followUps?: readonly RecapItem[];
  /** Accessible name of the recap. Default "Recap". */
  label?: string;
  /** Column headings. Default Done, Blocked, Follow-ups. */
  titles?: Partial<Record<RecapColumn, string>>;
  /** Shown in an empty column. Default "None.". */
  empty?: ReactNode;
  /** Heading level of the column headings. Default 3. */
  headingLevel?: 2 | 3 | 4;
  /** compact: the dense notebook size. Same as .gf-compact on a container. Default default. */
  density?: 'default' | 'compact';
  className?: string;
}

export const DEFAULT_RECAP_TITLES: Record<RecapColumn, string> = { done: 'Done', blocked: 'Blocked', followUps: 'Follow-ups' };
const TONE: Record<RecapColumn, DashStatus> = { done: 'ok', blocked: 'broken', followUps: 'watch' };
const ICON: Record<RecapColumn, DashIconName> = { done: 'check', blocked: 'unlink', followUps: 'flag' };

/** Done, Blocked and Follow-ups side by side. */
export function Recap({ done = [], blocked = [], followUps = [], label = 'Recap', titles, empty = 'None.', headingLevel = 3, density = 'default', className }: RecapProps) {
  const names = { ...DEFAULT_RECAP_TITLES, ...titles };
  const Heading = `h${[2, 3, 4].includes(headingLevel) ? headingLevel : 3}` as 'h3';
  const cols: [RecapColumn, readonly RecapItem[]][] = [['done', done], ['blocked', blocked], ['followUps', followUps]];
  return (
    <section className={cx('gf-recap', density === 'compact' && 'gf-compact', className)} aria-label={label}>
      {cols.map(([key, items]) => (
        <div key={key} className={`gf-recap__col gf-st-${TONE[key]}`}>
          <Heading className="gf-recap__title">
            <DashIcon name={ICON[key]} />
            {names[key]} <span className="gf-recap__count">{items.length}</span>
          </Heading>
          {items.length ? (
            <ul className="gf-recap__list">
              {items.map((item, i) => {
                const href = safeHref(item.link);
                return (
                  <li key={i} className="gf-recap__item">
                    {href ? <a href={href}>{item.lead}</a> : <span>{item.lead}</span>}
                    {item.date !== undefined && item.date !== '' && (
                      <time className="gf-recap__date" dateTime={isoDate(item.date)}>
                        {formatDayFirst(item.date)}
                      </time>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="gf-recap__empty">{empty}</p>
          )}
        </div>
      ))}
    </section>
  );
}
