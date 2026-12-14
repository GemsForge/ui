// ProcessMap (GemsForge/ui#98). Contract: contracts/ProcessMap.contract.json. Adopted from the process map
// on the owner's "AI Workspace Jobs and Roles" dashboard (where rules live, how they travel, who reads
// them), in the dashboard kit look (GemsForge/platform#105). Data in, map out: columns, nodes and links
// are props, so any page can draw a flow of sources, carriers and readers. Styled by @gemsforge/tokens
// .gf-pmap.
import { Fragment, useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { cx } from '../../internal/cx.js';
import {
  DASH_STATUSES,
  DashIcon,
  STATUS_ICON,
  StatusPill,
  statusLabels,
  type DashIconName,
  type DashStatus,
  type DashStatusLabel,
} from '../../internal/dashboard.js';
import { Button } from '../Button/index.js';

export type ProcessMapStatus = DashStatus;
export type ProcessMapIcon = DashIconName;
export type ProcessMapStatusLabel = DashStatusLabel;

/** A column of the map, left to right, for example "Where rules live". */
export interface ProcessMapColumn {
  id: string;
  title: string;
  icon?: ProcessMapIcon;
}

/** One labelled fact in the detail panel, for example { label: 'When', text: 'Twice a day.' }. */
export interface ProcessMapDetail {
  label: string;
  text: ReactNode;
  icon?: ProcessMapIcon;
}

/** A box on the map. */
export interface ProcessMapNode {
  /** Unique id, used by links, `highlight` and `selected`. */
  id: string;
  /** The id of the column it sits in. */
  column: string;
  title: string;
  /** One short line under the title. */
  subtitle?: string;
  status: ProcessMapStatus;
  icon?: ProcessMapIcon;
  /** Times of day it runs, shown as clock badges ("8:39 AM"). */
  times?: string[];
  /** Facts for the detail panel, in order. */
  details?: ProcessMapDetail[];
  /** A link to the thing itself, shown in the panel. */
  href?: string;
  /** Text of that link; defaults to "Open it". */
  hrefLabel?: string;
}

/** A line from one node to another; its status sets the line style. */
export interface ProcessMapLink {
  from: string;
  to: string;
  status: ProcessMapStatus;
}

export interface ProcessMapProps {
  /** Accessible name of the map, for example "How rules reach each agent". */
  label: string;
  columns: ProcessMapColumn[];
  nodes: ProcessMapNode[];
  links: ProcessMapLink[];
  /** The page's words for each status; the kit's defaults fill any gap. */
  statusLabels?: Partial<Record<ProcessMapStatus, ProcessMapStatusLabel>>;
  /** Show the status key above the map. */
  showKey?: boolean;
  /** The selected node (controlled). null clears it. */
  selected?: string | null;
  /** The node selected at first (uncontrolled). */
  defaultSelected?: string | null;
  /** Called with the node's id when one is chosen, or null when the selection is cleared. */
  onSelectedChange?: (id: string | null) => void;
  /** Node ids to light up when nothing is selected, for example the steps of one stage. */
  highlight?: string[];
  /** Nodes offered as shortcuts in the panel before anything is chosen. */
  suggestions?: string[];
  /** Heading level of the column titles and the panel title. */
  headingLevel?: 2 | 3 | 4;
  /** Short instruction above the map. */
  instruction?: ReactNode;
  className?: string;
}

/** Every node joined to `id` by links, upstream and downstream, including `id`. */
export function processMapReach(links: readonly ProcessMapLink[], id: string): Set<string> {
  const up = new Set([id]);
  const down = new Set([id]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const { from, to } of links) {
      if (down.has(from) && !down.has(to)) {
        down.add(to);
        changed = true;
      }
      if (up.has(to) && !up.has(from)) {
        up.add(from);
        changed = true;
      }
    }
  }
  return new Set([...up, ...down]);
}

interface Wire {
  key: string;
  d: string;
  status: ProcessMapStatus;
  from: string;
  to: string;
}

/** Process map: columns of status boxes joined by lines; choosing a box lights its whole path. */
export function ProcessMap({
  label,
  columns,
  nodes,
  links,
  statusLabels: custom,
  showKey = true,
  selected: selectedProp,
  defaultSelected = null,
  onSelectedChange,
  highlight,
  suggestions,
  headingLevel = 3,
  instruction = 'Choose any box to light up its whole path. Line style and colour match the key.',
  className,
}: ProcessMapProps) {
  const uid = useId();
  const labels = statusLabels(custom);
  const [inner, setInner] = useState<string | null>(defaultSelected);
  const controlled = selectedProp !== undefined;
  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const rawSelected = controlled ? selectedProp : inner;
  const selected = rawSelected && byId.has(rawSelected) ? rawSelected : null;

  const select = useCallback(
    (id: string | null) => {
      if (!controlled) setInner(id);
      onSelectedChange?.(id);
    },
    [controlled, onSelectedChange],
  );

  const lit = useMemo(() => {
    if (selected) return processMapReach(links, selected);
    if (highlight?.length) return new Set(highlight.filter((id) => byId.has(id)));
    return null;
  }, [selected, highlight, links, byId]);

  const mapRef = useRef<HTMLDivElement>(null);
  const [wires, setWires] = useState<{ box: string; paths: Wire[] }>({ box: '0 0 0 0', paths: [] });
  const nodeId = (id: string) => `${uid}-n-${id}`;

  // Lines need layout, so they are measured after render and again whenever the map changes size.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const draw = () => {
      const r = map.getBoundingClientRect();
      const paths: Wire[] = [];
      for (const [i, link] of links.entries()) {
        const a = map.ownerDocument.getElementById(nodeId(link.from));
        const b = map.ownerDocument.getElementById(nodeId(link.to));
        if (!a || !b) continue;
        const A = a.getBoundingClientRect();
        const B = b.getBoundingClientRect();
        const x1 = A.right - r.left;
        const y1 = A.top + A.height / 2 - r.top;
        const x2 = B.left - r.left;
        const y2 = B.top + B.height / 2 - r.top;
        const m = (x1 + x2) / 2;
        paths.push({ key: `${i}-${link.from}-${link.to}`, d: `M${x1},${y1} C${m},${y1} ${m},${y2} ${x2},${y2}`, status: link.status, from: link.from, to: link.to });
      }
      setWires({ box: `0 0 ${r.width} ${r.height}`, paths });
    };
    draw();
    const RO = map.ownerDocument.defaultView?.ResizeObserver;
    if (!RO) return;
    const ro = new RO(draw);
    ro.observe(map);
    return () => ro.disconnect();
    // nodeId is derived from uid, which never changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [links, nodes, columns]);

  const focusNode = (id: string) => {
    const el = mapRef.current?.ownerDocument.getElementById(nodeId(id));
    el?.focus({ preventScroll: true });
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape' && selected) {
      e.preventDefault();
      select(null);
    }
  };

  const Heading = `h${[2, 3, 4].includes(headingLevel) ? headingLevel : 3}` as 'h3';
  const current = selected ? byId.get(selected) : undefined;
  const connected = selected ? [...processMapReach(links, selected)].filter((x) => x !== selected && byId.has(x)) : [];
  const offers = (suggestions ?? []).filter((id) => byId.has(id));

  const chip = (id: string) => {
    const n = byId.get(id)!;
    return (
      <li key={id}>
        <button
          type="button"
          className="gf-pmap__chip"
          onClick={() => {
            select(id);
            focusNode(id);
          }}
        >
          <DashIcon name={n.icon ?? 'q'} />
          {n.title}
        </button>
      </li>
    );
  };

  return (
    <div className={cx('gf-pmap', className)}>
      {showKey && (
        <ul className="gf-status-key" aria-label="Status key">
          {DASH_STATUSES.map((s) => (
            <li key={s} className={`gf-status-key__item gf-st-${s}`}>
              <span className="gf-status-key__name">
                <DashIcon name={STATUS_ICON[s]} />
                {labels[s].label}
              </span>
              {labels[s].meaning && <span className="gf-status-key__meaning">{labels[s].meaning}</span>}
              <span className="gf-status-key__line" aria-hidden="true" />
            </li>
          ))}
        </ul>
      )}
      {instruction && (
        <p className="gf-pmap__howto">
          <DashIcon name="tap" />
          {instruction}
        </p>
      )}
      <div className="gf-pmap__layout">
        <div
          ref={mapRef}
          role="group"
          aria-label={label}
          className={cx('gf-pmap__map', lit && 'gf-pmap__map--lit')}
          style={{ ['--gf-pmap-cols' as string]: String(Math.max(1, columns.length)) }}
          onKeyDown={onKeyDown}
        >
          <svg className="gf-pmap__wires" viewBox={wires.box} aria-hidden="true" focusable="false">
            {wires.paths.map((w) => (
              <path
                key={w.key}
                className={cx('gf-pmap__wire', `gf-st-${w.status}`, lit && lit.has(w.from) && lit.has(w.to) && 'is-on')}
                d={w.d}
              />
            ))}
          </svg>
          {columns.map((col) => (
            <div key={col.id} className="gf-pmap__col">
              <Heading className="gf-pmap__colh">
                {col.icon && <DashIcon name={col.icon} />}
                {col.title}
              </Heading>
              <ul className="gf-pmap__nodes">
                {nodes
                  .filter((n) => n.column === col.id)
                  .map((n) => (
                    <li key={n.id}>
                      <button
                        type="button"
                        id={nodeId(n.id)}
                        aria-pressed={n.id === selected}
                        className={cx(
                          'gf-pmap__node',
                          `gf-st-${n.status}`,
                          lit && (lit.has(n.id) ? 'is-on' : 'is-off'),
                          n.id === selected && 'is-current',
                        )}
                        onClick={() => select(selected === n.id ? null : n.id)}
                      >
                        <span className="gf-pmap__av">
                          <DashIcon name={n.icon ?? 'q'} />
                        </span>
                        <span className="gf-pmap__title">{n.title}</span>
                        {n.subtitle && <span className="gf-pmap__sub">{n.subtitle}</span>}
                        <span className="gf-pmap__meta">
                          <StatusPill status={n.status} label={labels[n.status].label} />
                          {n.times?.map((t) => (
                            <span key={t} className="gf-time-badge">
                              <DashIcon name="clock" />
                              {t}
                            </span>
                          ))}
                        </span>
                      </button>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="gf-pmap__panel" aria-live="polite">
          {current ? (
            <Fragment>
              <Heading className="gf-pmap__ptitle">
                <span className="gf-pmap__av">
                  <DashIcon name={current.icon ?? 'q'} />
                </span>
                {current.title}
              </Heading>
              <span className="gf-pmap__meta">
                <StatusPill status={current.status} label={labels[current.status].label} />
                {current.times?.map((t) => (
                  <span key={t} className="gf-time-badge">
                    <DashIcon name="clock" />
                    {t}
                  </span>
                ))}
              </span>
              {current.details && current.details.length > 0 && (
                <dl className="gf-pmap__facts">
                  {current.details.map((d, i) => (
                    <div key={i} className="gf-pmap__fact">
                      <dt>
                        <span className="gf-pmap__ficon">
                          <DashIcon name={d.icon ?? 'q'} />
                        </span>
                        {d.label}
                      </dt>
                      <dd>{d.text}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {connected.length > 0 && (
                <Fragment>
                  <p className="gf-pmap__chipsh" id={`${uid}-conn`}>
                    Connected to
                  </p>
                  <ul className="gf-pmap__chips" aria-labelledby={`${uid}-conn`}>
                    {connected.map(chip)}
                  </ul>
                </Fragment>
              )}
              {current.href && (
                <p className="gf-pmap__link">
                  <DashIcon name="link" />
                  <a href={current.href}>{current.hrefLabel ?? 'Open it'}</a>
                </p>
              )}
              <Button variant="outline" tone="neutral" onPress={() => select(null)}>
                Clear
              </Button>
            </Fragment>
          ) : (
            <Fragment>
              <Heading className="gf-pmap__ptitle">
                <span className="gf-pmap__av">
                  <DashIcon name="tap" />
                </span>
                Pick a box
              </Heading>
              <p className="gf-pmap__hint">Its whole path lights up, and this panel says what it is, when it runs and why it exists.</p>
              {offers.length > 0 && <ul className="gf-pmap__chips" aria-label="Suggestions">{offers.map(chip)}</ul>}
            </Fragment>
          )}
        </div>
      </div>
    </div>
  );
}
