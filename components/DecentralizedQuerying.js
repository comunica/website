import React, { useState } from 'react';

const CENTER = 114;
const NODE_HEIGHT = 28;
const APP_WIDTH = 132;
const APP_HEIGHT = 70;
const APP_RIGHT = 0.5 + APP_WIDTH;

// The sources on the right of the "Any source", "Federation" and "Solid" diagrams.
const GROUP_X = 322.5;
const NODE_X = 332.5;
const NODE_WIDTH = 177;
const MARK_X = NODE_X + NODE_WIDTH - 14;

// A route that bends along a vertical spine at spineX, with rounded corners.
function route(fromX, fromY, spineX, toX, toY) {
  if (toY === fromY) {
    return `M${fromX} ${fromY}H${toX}`;
  }
  const r = 8;
  const up = toY < fromY;
  const direction = up ? -1 : 1;
  return `M${fromX} ${fromY}H${spineX - r}` +
    `A${r} ${r} 0 0 ${up ? 0 : 1} ${spineX} ${fromY + direction * r}` +
    `V${toY - direction * r}` +
    `A${r} ${r} 0 0 ${up ? 1 : 0} ${spineX + r} ${toY}H${toX}`;
}

function delayed(delay) {
  return delay ? { animationDelay: `${delay}s` } : undefined;
}

function Sprite() {
  return (
    <svg className="dq-sprite" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="dq-red" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#c9202d" />
          <stop offset="100%" stopColor="#8a0410" />
        </linearGradient>
        <symbol id="dq-logo" viewBox="0 0 130 138.67">
          <g fill="#fff">
            <rect y="70.51" width="47.97" height="47.97" />
            <path d="M122,118.48H82v-48h48v40A8,8,0,0,1,122,118.48Z" />
            <path d="M129.67,48H0V8A8,8,0,0,1,8,0H121.67a8,8,0,0,1,8,8Z" />
            <rect x="81.8" y="51.88" width="47.97" height="14.83" />
            <rect y="51.88" width="47.97" height="14.83" />
            <rect x="52.08" y="70.8" width="26.03" height="47.97" />
            <path d="M121.77,138.67h-32a8,8,0,0,1-8-8v-8.15h48v8.15A8,8,0,0,1,121.77,138.67Z" />
            <path d="M40,138.67H8a8,8,0,0,1-8-8v-8.15H48v8.15A8,8,0,0,1,40,138.67Z" />
          </g>
        </symbol>
        <symbol id="dq-app" viewBox="0 0 16 16">
          <rect x="1.5" y="2.5" width="13" height="11" rx="2" />
          <path d="M1.5 6h13" />
        </symbol>
        <symbol id="dq-db" viewBox="0 0 16 16">
          <ellipse cx="8" cy="3.5" rx="5.5" ry="2" />
          <path d="M2.5 3.5v9c0 1.1 2.5 2 5.5 2s5.5-.9 5.5-2v-9M2.5 8c0 1.1 2.5 2 5.5 2s5.5-.9 5.5-2" />
        </symbol>
        <symbol id="dq-file" viewBox="0 0 16 16">
          <path d="M9.5 1.5H4A1.5 1.5 0 0 0 2.5 3v10A1.5 1.5 0 0 0 4 14.5h8a1.5 1.5 0 0 0 1.5-1.5V5.5zM9.5 1.5v4h4" />
        </symbol>
        <symbol id="dq-doc" viewBox="0 0 16 16">
          <path d="M9.5 1.5H4A1.5 1.5 0 0 0 2.5 3v10A1.5 1.5 0 0 0 4 14.5h8a1.5 1.5 0 0 0 1.5-1.5V5.5zM9.5 1.5v4h4M5.5 9h5M5.5 11.5h3" />
        </symbol>
        <symbol id="dq-pod" viewBox="0 0 16 16">
          <circle cx="8" cy="5.5" r="3" />
          <path d="M2.5 14.5c0-3 2.5-5 5.5-5s5.5 2 5.5 5" />
        </symbol>
        <symbol id="dq-tpf" viewBox="0 0 16 16">
          <rect x="2" y="2" width="5" height="5" rx="1" />
          <rect x="9" y="2" width="5" height="5" rx="1" />
          <rect x="2" y="9" width="5" height="5" rx="1" />
          <rect x="9" y="9" width="5" height="5" rx="1" />
        </symbol>
        <symbol id="dq-memory" viewBox="0 0 16 16">
          <rect x="4" y="4" width="8" height="8" rx="1" />
          <path d="M6 1.5V4M10 1.5V4M6 12v2.5M10 12v2.5M1.5 6H4M1.5 10H4M12 6h2.5M12 10h2.5" />
        </symbol>
      </defs>
    </svg>
  );
}

function App({ pulse }) {
  const top = CENTER - APP_HEIGHT / 2;
  const badge = 60;
  const badgeX = APP_RIGHT - badge - 5;
  return (
    <g>
      <rect className="dq-node" x="0.5" y={top} width={APP_WIDTH} height={APP_HEIGHT} rx="8" />
      <use className="dq-icon" href="#dq-app" x="10" y={CENTER - 7} width="14" height="14" />
      <text x="29" y={CENTER + 4}>App</text>
      <g className={`dq-badge ${pulse}`}>
        <rect x={badgeX} y={top + 5} width={badge} height={badge} rx="7" fill="url(#dq-red)" />
        <use href="#dq-logo" x={badgeX + 13} y={top + 13} width={badge - 26} height={badge - 26} />
      </g>
      <text className="dq-caption" x={0.5 + APP_WIDTH / 2} y={top + APP_HEIGHT + 20} textAnchor="middle">runs in-process</text>
    </g>
  );
}

function Group({ x, width }) {
  return (
    <g className="dq-group">
      <rect x={x} y="18.5" width={width} height="191" rx="10" />
      <text x={x + 1} y="11">queried as one knowledge graph</text>
    </g>
  );
}

function Source({ x = NODE_X, y, width = NODE_WIDTH, icon, label, hit, delay, className = '', children }) {
  return (
    <g className={className}>
      <rect className={`dq-node ${hit || ''}`} style={delayed(delay)} x={x} y={y - NODE_HEIGHT / 2} width={width} height={NODE_HEIGHT} rx="6" />
      <use className="dq-icon" href={`#dq-${icon}`} x={x + 9} y={y - 7} width="14" height="14" />
      <text x={x + 29} y={y + 4}>{label}</text>
      {children}
    </g>
  );
}

function Check({ y, animation, delay }) {
  return (
    <g transform={`translate(${MARK_X} ${y})`}>
      <g className={`dq-mark ${animation}`} style={delayed(delay)}>
        <circle r="6.5" />
        <path d="M-3 0l2 2 4-4" />
      </g>
    </g>
  );
}

function Dot({ path, animation, delay, className = '' }) {
  return <circle className={`dq-dot ${animation} ${className}`} r="3" style={{ offsetPath: `path('${path}')`, ...delayed(delay) }} />;
}

const MIX = [
  { y: 42, icon: 'db', label: 'SPARQL endpoint', delay: 0.2 },
  { y: 78, icon: 'pod', label: 'Solid pod', delay: 0 },
  { y: 114, icon: 'tpf', label: 'TPF interface', delay: 0.35 },
  { y: 150, icon: 'file', label: 'Turtle / JSON-LD', delay: 0.1 },
  { y: 186, icon: 'memory', label: 'In-memory store', delay: 0.45 },
];

function MixDiagram() {
  const paths = MIX.map(source => route(APP_RIGHT, CENTER, 240, NODE_X, source.y));
  return (
    <>
      <Group x={GROUP_X} width={197} />
      {paths.map(path => <path key={path} className="dq-route" d={path} />)}
      <App pulse="dq-pulse" />
      {MIX.map(source => (
        <Source key={source.label} {...source} hit="dq-hit">
          <Check y={source.y} animation="dq-check" delay={source.delay} />
        </Source>
      ))}
      {paths.map((path, index) => <Dot key={path} path={path} animation="dq-roundtrip" delay={MIX[index].delay} />)}
    </>
  );
}

const FEDERATION = [
  { y: 60, label: 'Museum · SPARQL', delay: 0.1 },
  { y: 96, label: 'Library · SPARQL', delay: 0 },
  { y: 132, label: 'Archive · SPARQL', delay: 0.25 },
  { y: 168, label: 'Census · SPARQL', pruned: true },
];

function FederationDiagram() {
  const paths = FEDERATION.map(source => route(APP_RIGHT, CENTER, 240, NODE_X, source.y));
  return (
    <>
      <Group x={GROUP_X} width={197} />
      {paths.map((path, index) => (
        <path key={path} className={`dq-route${FEDERATION[index].pruned ? ' dq-pruned' : ''}`} d={path} />
      ))}
      <App pulse="dq-pulse-federation" />
      {FEDERATION.map(source => (
        <Source key={source.label} {...source} icon="db" hit={source.pruned ? undefined : 'dq-hit-federation'} className={source.pruned ? 'dq-pruned' : ''}>
          {source.pruned ? (
            <g transform={`translate(${MARK_X} ${source.y})`}>
              <g className="dq-mark dq-mark-skip dq-skip">
                <circle r="6.5" />
                <path d="M-2.5-2.5l5 5M2.5-2.5l-5 5" />
              </g>
            </g>
          ) : <Check y={source.y} animation="dq-check-federation" delay={source.delay} />}
        </Source>
      ))}
      {paths.map((path, index) => <Dot key={`probe${path}`} path={path} animation="dq-probe" className="dq-dot-probe" delay={index * 0.08} />)}
      {paths.map((path, index) => FEDERATION[index].pruned ? undefined :
        <Dot key={path} path={path} animation="dq-federated" delay={FEDERATION[index].delay} />)}
    </>
  );
}

const PODS = [
  { y: 70, label: 'Alice’s pod', delay: 0.15 },
  { y: 114, label: 'Bob’s pod', delay: 0 },
  { y: 158, label: 'Carol’s pod', delay: 0.3 },
];

function SolidDiagram() {
  const paths = PODS.map(pod => route(APP_RIGHT, CENTER, 240, NODE_X, pod.y));
  return (
    <>
      <Group x={GROUP_X} width={197} />
      {paths.map(path => <path key={path} className="dq-route" d={path} />)}
      <App pulse="dq-pulse" />
      {PODS.map(pod => (
        <Source key={pod.label} {...pod} icon="pod" hit="dq-hit">
          <g className="dq-lock" transform={`translate(${MARK_X} ${pod.y})`}>
            <path className="dq-shackle dq-unlock" style={delayed(pod.delay)} d="M-3-1v-2.5a3 3 0 0 1 6 0V-1" />
            <rect x="-5" y="-1" width="10" height="7.5" rx="1.5" />
          </g>
        </Source>
      ))}
      {paths.map((path, index) => <Dot key={path} path={path} animation="dq-roundtrip" delay={PODS[index].delay} />)}
    </>
  );
}

const SEED = { x: 182.5, width: 136, label: 'alice/profile' };
const LINKED = [
  { y: 50, label: 'bob/profile', delay: 0 },
  { y: 114, label: 'acme/team', delay: 0.15 },
  { y: 178, label: 'carol/posts', delay: 0.3 },
];
const LINKED_X = 379.5;
const LINKED_WIDTH = 130;

function TraversalDiagram() {
  const seedPath = `M${APP_RIGHT} ${CENTER}H${SEED.x}`;
  const paths = LINKED.map(document => route(SEED.x + SEED.width, CENTER, 350, LINKED_X, document.y));
  return (
    <>
      <Group x={170.5} width={349} />
      <path className="dq-route" d={seedPath} />
      {paths.map(path => <path key={path} className="dq-route" d={path} />)}
      <App pulse="dq-pulse-traversal" />
      <Source x={SEED.x} y={CENTER} width={SEED.width} icon="doc" label={SEED.label} hit="dq-hit-seed" />
      {LINKED.map(document => (
        <g key={document.label}>
          <rect className="dq-node dq-reveal" style={delayed(document.delay)} x={LINKED_X} y={document.y - NODE_HEIGHT / 2} width={LINKED_WIDTH} height={NODE_HEIGHT} rx="6" />
          <text className="dq-unknown" style={delayed(document.delay)} x={LINKED_X + LINKED_WIDTH / 2} y={document.y + 4} textAnchor="middle">?</text>
          <g className="dq-discovered" style={delayed(document.delay)}>
            <use className="dq-icon" href="#dq-doc" x={LINKED_X + 9} y={document.y - 7} width="14" height="14" />
            <text x={LINKED_X + 29} y={document.y + 4}>{document.label}</text>
          </g>
        </g>
      ))}
      <Dot path={seedPath} animation="dq-seed" />
      {paths.map((path, index) => <Dot key={path} path={path} animation="dq-follow" delay={LINKED[index].delay} />)}
    </>
  );
}

const PANELS = [
  {
    id: 'sources',
    tab: 'Any source',
    title: 'Any mix of sources',
    text: 'Combine SPARQL endpoints, Solid pods, Linked Data Fragments, RDF files in any serialization, and in-memory stores in a single query. Comunica detects the type of each source automatically.',
    label: 'An app with Comunica inside queries a SPARQL endpoint, a Solid pod, a TPF interface, an RDF file, and an in-memory store as one knowledge graph.',
    link: '/docs/query/advanced/source_types/',
    linkText: 'Supported source types',
    Diagram: MixDiagram,
  },
  {
    id: 'federation',
    tab: 'Federation',
    title: 'Federation across organizations',
    text: 'When data is published by different organizations, Comunica splits your query over their endpoints, skips the sources that cannot contribute, and joins the results as they stream in.',
    label: 'An app with Comunica inside probes four SPARQL endpoints, skips one that cannot contribute, and queries the other three.',
    link: '/docs/query/advanced/federation/',
    linkText: 'Federated querying',
    Diagram: FederationDiagram,
  },
  {
    id: 'solid',
    tab: 'Solid',
    title: 'Personal data in Solid pods',
    text: 'Personal data stays in each person’s pod, under their own access control. Comunica queries across pods on behalf of an authenticated user.',
    label: 'An app with Comunica inside queries three Solid pods with authenticated access.',
    link: '/docs/query/advanced/solid/',
    linkText: 'Querying Solid pods',
    Diagram: SolidDiagram,
  },
  {
    id: 'traversal',
    tab: 'Link traversal',
    title: 'Link traversal',
    text: 'When you don’t know upfront where the data lives, Comunica discovers relevant documents during query execution by following the links between them.',
    label: 'An app with Comunica inside starts from one document, and discovers three more documents by following links.',
    link: '/research/link_traversal/',
    linkText: 'Link traversal research',
    Diagram: TraversalDiagram,
  },
];

export default function DecentralizedQuerying() {
  const [active, setActive] = useState(PANELS[0].id);

  return (
    <section className="dq">
      <Sprite />
      <div className="dq-inner">
        <div className="dq-intro">
          <h2>Decentralized data, queried as one</h2>
          <p>
            Data can’t always be gathered in one place.
            It may be owned by different parties, kept private, updated constantly, or simply too large to copy.
            Comunica leaves the data where it is, and lets your application query it as if it were a single knowledge graph.
          </p>
          <div className="dq-tabs" role="tablist" aria-label="Decentralized querying scenarios">
            {PANELS.map(panel => (
              <button
                key={panel.id}
                type="button"
                role="tab"
                id={`dq-tab-${panel.id}`}
                aria-selected={panel.id === active}
                aria-controls={`dq-panel-${panel.id}`}
                className={panel.id === active ? 'active' : undefined}
                onClick={() => setActive(panel.id)}
              >{panel.tab}</button>
            ))}
          </div>
        </div>
        <div className="dq-card">
          {PANELS.map(panel => (
            <div
              key={panel.id}
              role="tabpanel"
              id={`dq-panel-${panel.id}`}
              aria-labelledby={`dq-tab-${panel.id}`}
              hidden={panel.id !== active}
            >
              <h3>{panel.title}</h3>
              <p>{panel.text}</p>
              <svg className="dq-diagram" viewBox="0 0 520 216" role="img" aria-label={panel.label}>
                <panel.Diagram />
              </svg>
              <a href={panel.link} className="dq-link">{panel.linkText} &rarr;</a>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
