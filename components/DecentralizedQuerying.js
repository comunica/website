import React, { useEffect, useRef, useState } from 'react';

const CENTER = 114;
const NODE_HEIGHT = 28;
const RAMP = 0.12;
const RED = '#9c0510';
const STREAM = 0.45;

// The application's process, with the app on the left and Comunica on the right.
const PROCESS = { x: 0.5, y: 50.5, width: 200, height: 127 };
const APP = { x: 8.5, y: 66.5, width: 80, height: 95 };
const APP_RIGHT = APP.x + APP.width;
const BADGE = { x: 136.5, y: CENTER - 26, size: 52 };
const BADGE_RIGHT = BADGE.x + BADGE.size;
const STREAM_PATH = `M${BADGE.x} ${CENTER}H${APP_RIGHT}`;
const QUERY_PATH = `M${APP_RIGHT} ${CENTER}H${BADGE.x}`;
// Comunica only starts querying sources once the app's query has reached it.
const QUERY_DELAY = 0.6;
const RESULT_ROWS = [62, 48, 56, 40];
const RESULT_INCREMENTS = [2, 1, 3, 1, 2, 2, 1, 3];

// The sources on the right.
const GROUP_X = 322.5;
const NODE_X = 332.5;
const NODE_WIDTH = 177;
const SPINE_X = 262;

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

// A request that leaves Comunica at start, waits at the source, and travels back with data, in seconds.
function trip(start, travel = 0.7, wait = 0.2) {
  return { start, arrive: start + travel, leave: start + travel + wait, end: start + 2 * travel + wait };
}

function percent(time, cycle) {
  return `${Math.max(0, Math.min(100, time / cycle * 100)).toFixed(2)}%`;
}

// A hollow dot carries the request, and a filled dot brings back the data.
function tripFrames(cycle, { start, arrive, leave, end }, color) {
  const p = time => percent(time, cycle);
  return `0%,${p(start)}{offset-distance:0%;opacity:0;fill:#fff}${p(start + 0.05)}{opacity:1}` +
    `${p(arrive)}{offset-distance:100%;fill:#fff}${p(leave)}{offset-distance:100%;fill:${color}}` +
    `${p(end)}{offset-distance:0%;opacity:1;fill:${color}}${p(end + 0.08)},100%{offset-distance:0%;opacity:0;fill:${color}}`;
}

function streamFrames(cycle, time) {
  const p = t => percent(t, cycle);
  return `0%,${p(time)}{offset-distance:0%;opacity:0}${p(time + 0.04)}{opacity:1}` +
    `${p(time + STREAM)}{offset-distance:100%;opacity:1}${p(time + STREAM + 0.06)},100%{offset-distance:100%;opacity:0}`;
}

// Switches to the "on" state during the given time windows, merging windows that overlap.
// Windows that touch the start or end of the cycle continue seamlessly into the next one.
function windowFrames(cycle, windows, on, off, ramp = RAMP) {
  const p = time => percent(time, cycle);
  const merged = [];
  for (const [from, to] of [...windows].sort((a, b) => a[0] - b[0])) {
    const last = merged[merged.length - 1];
    if (last && from <= last[1] + ramp) {
      last[1] = Math.max(last[1], to);
    } else {
      merged.push([from, to]);
    }
  }
  const frames = [];
  if (!merged.length || merged[0][0] > 0) {
    frames.push(`0%{${off}}`);
  }
  for (const [from, to] of merged) {
    frames.push(from > 0 ? `${p(from)}{${off}}${p(from + ramp)},${p(to)}{${on}}` : `0%,${p(to)}{${on}}`);
    if (to < cycle) {
      frames.push(`${p(to + ramp)}{${off}}`);
    }
  }
  if (!merged.length || merged[merged.length - 1][1] < cycle) {
    frames.push(`100%{${off}}`);
  }
  return frames.join('');
}

// Comunica emits results as data comes back, so the app receives them long before the query is done.
function resultTimes(sources) {
  const times = [];
  for (const end of sources.flatMap(source => source.trips.map(t => t.end)).sort((a, b) => a - b)) {
    if (!times.length || end + 0.1 - times[times.length - 1] >= 0.3) {
      times.push(end + 0.1);
    }
  }
  return times;
}

function Sprite() {
  return (
    <svg className="dq-sprite" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="dq-red" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#c9202d" />
          <stop offset="100%" stopColor="#8a0410" />
        </linearGradient>
        <marker id="dq-arrow" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="5" markerHeight="5" orient="auto">
          <path d="M0 0L6 3L0 6z" fill="#d46b74" />
        </marker>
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

// The app and Comunica share one process: the app sends a query, and results stream back as they are produced.
function Process({ cycle, play, results }) {
  const hold = cycle - 0.5;
  const arrivals = results.map(time => time + STREAM);
  const counts = arrivals.map((_, k) => RESULT_INCREMENTS.slice(0, k + 1).reduce((sum, value) => sum + value, 0));
  const pulses = [[STREAM - RAMP, STREAM], ...results.map(time => [time - RAMP, time])];
  const badge = play('badge', windowFrames(cycle, pulses, 'transform:scale(1.06)', 'transform:scale(1)'));
  return (
    <g>
      <g className="dq-process">
        <rect x={PROCESS.x} y={PROCESS.y} width={PROCESS.width} height={PROCESS.height} rx="10" />
        <text x={PROCESS.x + 1} y={PROCESS.y - 7}>in your app’s process</text>
      </g>
      <path className="dq-route" d={STREAM_PATH} />
      <rect className="dq-node" x={APP.x} y={APP.y} width={APP.width} height={APP.height} rx="8" />
      <use className="dq-icon" href="#dq-app" x={APP.x + 8} y={APP.y + 8} width="14" height="14" />
      <text x={APP.x + 27} y={APP.y + 19}>App</text>
      {RESULT_ROWS.map((width, k) => k < arrivals.length ? (
        <rect
          key={k}
          className="dq-row"
          style={play(`row-${k}`, windowFrames(cycle, [[arrivals[k], hold]], 'opacity:1;transform:scaleX(1)', 'opacity:0;transform:scaleX(0.2)'))}
          x={APP.x + 8}
          y={APP.y + 30 + k * 9}
          width={width}
          height="5"
          rx="2.5"
        />
      ) : undefined)}
      {[0, ...counts].map((count, k) => {
        const windows = k === 0 ? [[0, arrivals[0]], [hold, cycle]] : [[arrivals[k - 1], k < counts.length ? arrivals[k] : hold]];
        return (
          <text
            key={k}
            className={`dq-count${k === counts.length ? ' dq-count-final' : ''}`}
            style={play(`count-${k}`, windowFrames(cycle, windows, 'opacity:1', 'opacity:0', 0.02))}
            x={APP.x + 8}
            y={APP.y + APP.height - 10}
          >{count} result{count === 1 ? '' : 's'}</text>
        );
      })}
      <g className="dq-badge" style={badge}>
        <rect x={BADGE.x} y={BADGE.y} width={BADGE.size} height={BADGE.size} rx="7" fill="url(#dq-red)" />
        <use href="#dq-logo" x={BADGE.x + 11} y={BADGE.y + 11} width={BADGE.size - 22} height={BADGE.size - 22} />
      </g>
      <text x={BADGE.x + BADGE.size / 2} y={BADGE.y + BADGE.size + 18} textAnchor="middle">Comunica</text>
      <circle className="dq-dot dq-dot-query" r="3" style={{ offsetPath: `path('${QUERY_PATH}')`, ...play('query', streamFrames(cycle, 0)) }} />
      {results.map((time, k) => (
        <circle key={k} className="dq-dot" r="3" style={{ offsetPath: `path('${STREAM_PATH}')`, ...play(`result-${k}`, streamFrames(cycle, time)) }} />
      ))}
    </g>
  );
}

function Mark({ className, style, children }) {
  return (
    <g className={`dq-mark ${className || ''}`} style={style}>
      <circle r="6.5" />
      {children}
    </g>
  );
}

// Each source gets as many round trips as its part of the query plan needs, on its own schedule.
function Diagram({ id, cycle, icon, marker = 'check', nodeWidth = NODE_WIDTH, sources, links = [] }) {
  const keyframes = [];
  const play = (name, frames) => {
    keyframes.push(`@keyframes ${id}-${name}{${frames}}`);
    return { animation: `${id}-${name} ${cycle}s ease-in-out infinite` };
  };
  const hold = cycle - 0.5;
  const markX = NODE_X + nodeWidth - 14;
  const paths = sources.map(source => route(BADGE_RIGHT, CENTER, SPINE_X, NODE_X, source.y));
  const probeEnd = Math.max(0, ...sources.flatMap(source => (source.probes || []).map(probe => probe.end)));
  const shown = 'opacity:1;transform:scale(1)';
  const hidden = 'opacity:0;transform:scale(0.4)';
  const pruned = sources.map((source, index) => source.pruned ?
    play(`prune-${index}`, windowFrames(cycle, [[probeEnd, hold]], 'opacity:0.35', 'opacity:1')) :
    undefined);

  const nodes = sources.map((source, index) => {
    const top = source.y - NODE_HEIGHT / 2;
    const flash = play(`flash-${index}`, windowFrames(cycle, source.trips.map(t => [t.arrive - RAMP / 2, t.leave]), 'opacity:1', 'opacity:0'));
    let mark;
    if (source.pruned) {
      mark = (
        <Mark className="dq-mark-skip" style={play(`skip-${index}`, windowFrames(cycle, [[probeEnd, hold]], shown, hidden))}>
          <path d="M-2.5-2.5l5 5M2.5-2.5l-5 5" />
        </Mark>
      );
    } else if (marker === 'lock') {
      const open = play(`lock-${index}`, windowFrames(cycle, [[source.trips[0].arrive, hold]], 'transform:translateY(-2.5px)', 'transform:translateY(0)'));
      mark = (
        <g className="dq-lock">
          <path className="dq-shackle" style={open} d="M-3-1v-2.5a3 3 0 0 1 6 0V-1" />
          <rect x="-5" y="-1" width="10" height="7.5" rx="1.5" />
        </g>
      );
    } else {
      const done = source.trips[source.trips.length - 1].end;
      mark = (
        <Mark style={play(`check-${index}`, windowFrames(cycle, [[done, hold]], shown, hidden))}>
          <path d="M-3 0l2 2 4-4" />
        </Mark>
      );
    }
    const content = (
      <>
        <rect className="dq-node" x={NODE_X} y={top} width={nodeWidth} height={NODE_HEIGHT} rx="6" />
        {source.trips.length ? <rect className="dq-flash" style={flash} x={NODE_X} y={top} width={nodeWidth} height={NODE_HEIGHT} rx="6" /> : undefined}
        <use className="dq-icon" href={`#dq-${source.icon || icon}`} x={NODE_X + 9} y={source.y - 7} width="14" height="14" />
        <text x={NODE_X + 29} y={source.y + 4}>{source.label}</text>
        <g transform={`translate(${markX} ${source.y})`}>{mark}</g>
      </>
    );
    // Sources that are only discovered during execution start out as unknown placeholders.
    if (source.discovered) {
      return (
        <g key={source.label}>
          <g className="dq-placeholder" style={play(`unknown-${index}`, windowFrames(cycle, [[0, source.discovered], [hold, cycle]], 'opacity:1', 'opacity:0'))}>
            <rect x={NODE_X} y={top} width={nodeWidth} height={NODE_HEIGHT} rx="6" />
            <text x={NODE_X + nodeWidth / 2} y={source.y + 4} textAnchor="middle">?</text>
          </g>
          <g className="dq-discovered" style={play(`known-${index}`, windowFrames(cycle, [[source.discovered, hold]], 'opacity:1', 'opacity:0'))}>
            {content}
          </g>
        </g>
      );
    }
    return (
      <g key={source.label} className={source.pruned ? 'dq-pruned' : undefined} style={pruned[index]}>
        {content}
      </g>
    );
  });

  // Links between documents, drawn as arrows on the right of the sources.
  const edges = links.map(({ from, to, at }, k) => {
    const x = NODE_X + nodeWidth;
    const y1 = sources[from].y + (to > from ? 4 : -4);
    const y2 = sources[to].y + (to > from ? -4 : 4);
    const bulge = 10 + Math.abs(y2 - y1) * 0.22;
    return (
      <path
        key={k}
        className="dq-edge"
        markerEnd="url(#dq-arrow)"
        style={play(`edge-${k}`, windowFrames(cycle, [[at, hold]], 'opacity:1', 'opacity:0'))}
        d={`M${x} ${y1}C${x + bulge} ${y1} ${x + bulge} ${y2} ${x + 3} ${y2}`}
      />
    );
  });

  const dots = sources.flatMap((source, index) => [
    ...(source.probes || []).map((probe, k) => (
      <circle key={`probe-${index}-${k}`} className="dq-dot dq-dot-probe" r="3" style={{ offsetPath: `path('${paths[index]}')`, ...play(`probe-${index}-${k}`, tripFrames(cycle, probe, '#aaa')) }} />
    )),
    ...source.trips.map((t, k) => (
      <circle key={`trip-${index}-${k}`} className="dq-dot" r="3" style={{ offsetPath: `path('${paths[index]}')`, ...play(`trip-${index}-${k}`, tripFrames(cycle, t, RED)) }} />
    )),
  ]);

  // Called directly, so that its keyframes are registered before the style element is rendered.
  const process = Process({ cycle, play, results: resultTimes(sources) });

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: keyframes.join('') }} />
      <g className="dq-group">
        <rect x={GROUP_X} y="18.5" width={519.5 - GROUP_X} height="191" rx="10" />
        <text x={GROUP_X + 1} y="11">queried as one knowledge graph</text>
      </g>
      {paths.map((path, index) => (
        <path key={path} className={`dq-route${sources[index].pruned ? ' dq-pruned' : ''}`} d={path} style={pruned[index]} />
      ))}
      {process}
      {nodes}
      {edges}
      {dots}
    </>
  );
}

// Delays a diagram's timeline until the app's query has reached Comunica.
function afterQuery({ cycle, sources, links = [], ...config }) {
  const shift = t => ({ start: t.start + QUERY_DELAY, arrive: t.arrive + QUERY_DELAY, leave: t.leave + QUERY_DELAY, end: t.end + QUERY_DELAY });
  return {
    ...config,
    cycle: cycle + QUERY_DELAY,
    sources: sources.map(source => ({
      ...source,
      trips: source.trips.map(shift),
      probes: source.probes && source.probes.map(shift),
      discovered: source.discovered && source.discovered + QUERY_DELAY,
    })),
    links: links.map(link => ({ ...link, at: link.at + QUERY_DELAY })),
  };
}

// A file is downloaded once, while other sources may need several requests, possibly in parallel.
const SOURCES = afterQuery({
  id: 'dq-sources',
  cycle: 8.5,
  sources: [
    { y: 42, icon: 'db', label: 'SPARQL endpoint', trips: [trip(0.2), trip(2.2)] },
    { y: 78, icon: 'pod', label: 'Solid pod', trips: [trip(0, 0.6), trip(1.8, 0.6), trip(3.6, 0.6)] },
    { y: 114, icon: 'tpf', label: 'TPF interface', trips: [trip(0.35, 0.45, 0.1), trip(0.85, 0.45, 0.1), trip(1.9, 0.45, 0.1), trip(2.4, 0.45, 0.1)] },
    { y: 150, icon: 'file', label: 'Turtle / JSON-LD', trips: [trip(0.1, 0.7, 0.6)] },
    { y: 186, icon: 'memory', label: 'In-memory store', trips: [trip(0.5, 0.3, 0.05), trip(1.5, 0.3, 0.05), trip(3, 0.3, 0.05), trip(4.2, 0.3, 0.05)] },
  ],
});

// Source selection probes every endpoint first, then the remaining ones get the subqueries the plan needs.
const probes = index => [trip(index * 0.08, 0.4, 0.05), trip(0.3 + index * 0.08, 0.4, 0.05)];
const FEDERATION = afterQuery({
  id: 'dq-federation',
  cycle: 9,
  icon: 'db',
  sources: [
    { y: 60, label: 'Museum · SPARQL', probes: probes(0), trips: [trip(1.6, 0.7, 0.25)] },
    { y: 96, label: 'Library · SPARQL', probes: probes(1), trips: [trip(1.7, 0.7, 0.25), trip(3.4, 0.7, 0.25), trip(5.1, 0.7, 0.25)] },
    { y: 132, label: 'Archive · SPARQL', probes: probes(2), trips: [trip(1.8, 0.7, 0.25), trip(3.6, 0.7, 0.25)] },
    { y: 168, label: 'Census · SPARQL', probes: probes(3), trips: [], pruned: true },
  ],
});

const SOLID = afterQuery({
  id: 'dq-solid',
  cycle: 8,
  icon: 'pod',
  marker: 'lock',
  sources: [
    { y: 70, label: 'Alice’s pod', trips: [trip(0.15), trip(1.95)] },
    { y: 114, label: 'Bob’s pod', trips: [trip(0), trip(1.8), trip(3.6)] },
    { y: 158, label: 'Carol’s pod', trips: [trip(0.3), trip(2.6)] },
  ],
});

// Comunica fetches every document itself; the links it finds in them reveal the next documents.
const TRAVERSAL = afterQuery({
  id: 'dq-traversal',
  cycle: 8.5,
  icon: 'doc',
  nodeWidth: 150,
  sources: [
    { y: 44, label: 'alice/profile', trips: [trip(0.1)] },
    { y: 86, label: 'bob/profile', discovered: 1.75, trips: [trip(1.85)] },
    { y: 128, label: 'carol/posts', discovered: 3.5, trips: [trip(3.6)] },
    { y: 170, label: 'acme/team', discovered: 1.75, trips: [trip(2.0)] },
  ],
  links: [{ from: 0, to: 1, at: 1.75 }, { from: 0, to: 3, at: 1.75 }, { from: 1, to: 2, at: 3.5 }],
});

const PANELS = [
  {
    id: 'sources',
    tab: 'Any source',
    title: 'Any combination of source types',
    text: 'Combine SPARQL endpoints, Solid pods, Linked Data Fragments, RDF files, HDT files, and in-memory stores in one query. Comunica detects what each source supports, and collects data in as few requests as possible.',
    label: 'An app sends a query to Comunica in the same process. Comunica sends a different number of requests to a SPARQL endpoint, a Solid pod, a TPF interface, an RDF file, and an in-memory store, and streams results into the app as data comes back.',
    link: '/docs/query/advanced/source_types/',
    linkText: 'Supported source types',
    config: SOURCES,
  },
  {
    id: 'federation',
    tab: 'Federation',
    title: 'Federation across organizations',
    text: 'When data is published by different organizations, Comunica splits up the query into smaller parts based on source data and capabilities, sends those query parts to relevant sources, and joins the results locally.',
    label: 'An app sends a query to Comunica in the same process. Comunica probes four SPARQL endpoints, skips one that cannot contribute, sends one or more subqueries to the other three, and streams results into the app.',
    link: '/docs/query/advanced/federation/',
    linkText: 'Federated querying',
    config: FEDERATION,
  },
  {
    id: 'solid',
    tab: 'Solid',
    title: 'Personal data in Solid pods',
    text: 'Personal data can be stored behind access control layers. Comunica fetches data from each pod on behalf of an authenticated user.',
    label: 'An app sends a query to Comunica in the same process. Comunica fetches several documents from each of three Solid pods with authenticated access, and streams results into the app.',
    link: '/docs/query/advanced/solid/',
    linkText: 'Querying Solid pods',
    config: SOLID,
  },
  {
    id: 'traversal',
    tab: 'Link traversal',
    title: 'Link traversal',
    text: 'When you don’t know upfront where the data is located, Comunica follows links between data sources, to discover more relevant data sources during query execution.',
    label: 'An app sends a query to Comunica in the same process. Comunica fetches one document, follows its links to discover and fetch three more, and streams results into the app.',
    link: '/research/link_traversal/',
    linkText: 'Link traversal research',
    config: TRAVERSAL,
  },
];

// Plays the diagrams from their start once the card is mostly in view, and again after it was scrolled away.
// Without JavaScript, they simply play.
function useStartInView(threshold = 0.5) {
  const ref = useRef(undefined);
  const [run, setRun] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    const node = ref.current;
    if (!node || !('IntersectionObserver' in window)) {
      return undefined;
    }
    setPlaying(false);
    let away = true;
    const observer = new IntersectionObserver(([entry]) => {
      if (away && entry.intersectionRatio >= threshold) {
        away = false;
        setRun(count => count + 1);
        setPlaying(true);
      } else if (!entry.isIntersecting) {
        away = true;
        setPlaying(false);
      }
    }, { threshold: [0, threshold] });
    observer.observe(node);
    return () => observer.disconnect();
  }, [threshold]);

  return [ref, run, playing];
}

export default function DecentralizedQuerying() {
  const [active, setActive] = useState(PANELS[0].id);
  const [card, run, playing] = useStartInView();

  return (
    <section className="dq">
      <Sprite />
      <div className="dq-inner">
        <div className="dq-intro">
          <h2>Query decentralized data as if it were centralized</h2>
          <p>
            Data centralization is not always possible.
            Data may be owned by different parties, kept private, updated constantly, or is too large to store in a single location.
            Comunica enables you to leave the <strong>data at its source</strong>, <strong>query</strong> over it live, and <strong>stream the results</strong> into your app.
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
        <div className={`dq-card${playing ? '' : ' dq-paused'}`} ref={card}>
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
              <svg key={run} className="dq-diagram" viewBox="0 0 520 216" role="img" aria-label={panel.label}>
                <Diagram {...panel.config} />
              </svg>
              <a href={panel.link} className="dq-link">{panel.linkText} &rarr;</a>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
