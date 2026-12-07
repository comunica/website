import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

// Results exported by `npm run report` in experiments/largerdfbench of https://github.com/comunica/experiments-federated
const DEFAULT_SOURCE = '/performance-federated/results.json';
// Comunica is the accent, one engine to compare with is the second color, and the others recede.
// CSS variables can override them, such as for a dark theme.
const COLOR_COMUNICA = 'var(--perf-comunica, #9C0510)';
const COLOR_SELECTED = 'var(--perf-selected, #2a78d6)';
const COLOR_OTHER = 'var(--perf-other, #8f8e88)';
const SURFACE = 'var(--perf-surface, #ffffff)';
// The configurations of Comunica share a color, so they differ in marker and line.
const SHAPES = { 'comunica-ask': 'diamond', 'comunica-void': 'square', 'comunica-ask-void': 'triangle' };
const DASHES = { 'comunica-ask': '7 3', 'comunica-void': '2 3', 'comunica-ask-void': '7 3 2 3' };
const QUERY_GROUPS = [ 'S', 'C', 'L', 'CH', 'B' ];

// The bytes of the requests and responses between the engine and the sources, including HTTP headers and VoID descriptions.
function transferred(template) {
    return template.bytesSent === null || template.bytesSent === undefined ? null : template.bytesSent + template.bytesReceived;
}

const METRICS = [
    { id: 'time', label: 'Time', short: 'time', noun: 'time', unit: 'time', value: t => t.time },
    { id: 'first', label: 'First result', short: 'first result', noun: 'time to the first result', unit: 'time', value: t => t.first },
    { id: 'requests', label: 'HTTP requests', short: 'requests', noun: 'number of HTTP requests', unit: 'count', value: t => t.requests },
    { id: 'bytes', label: 'Data transferred', short: 'data', noun: 'data transferred', unit: 'bytes', value: transferred },
];

const collator = new Intl.Collator('en', { numeric: true });
const formats = {};
function format(value, digits) {
    formats[digits] ??= new Intl.NumberFormat('en', { minimumFractionDigits: digits, maximumFractionDigits: digits });
    return formats[digits].format(value);
}

function formatTime(ms) {
    if (ms < 1000) {
        return `${format(ms, ms < 1 ? 2 : ms < 10 ? 1 : 0)} ms`;
    }
    return `${format(ms / 1000, ms < 10000 ? 2 : ms < 100000 ? 1 : 0)} s`;
}

function formatCount(count) {
    return count >= 10000 ? `${format(count / 1000, count < 100000 ? 1 : 0)}K` : format(count, 0);
}

function byteUnit(bytes) {
    return [[ 'GB', 1e9 ], [ 'MB', 1e6 ], [ 'kB', 1e3 ]].find(([ , size ]) => bytes >= size) ?? [ 'B', 1 ];
}

function formatBytes(bytes) {
    const [ unit, size ] = byteUnit(bytes);
    const value = bytes / size;
    return `${format(value, size === 1 || value >= 100 ? 0 : value >= 10 ? 1 : 2)} ${unit}`;
}

function formatValue(metric, value) {
    return { time: formatTime, count: formatCount, bytes: formatBytes }[metric.unit](value);
}

// Ticks of a logarithmic axis are powers of ten, such as 0.1 ms, 10 ms, 1 s, 1, 100 and 10K requests, or 10 kB and 1 MB.
function formatLogTick(metric, value) {
    if (metric.unit === 'bytes') {
        const [ unit, size ] = byteUnit(value);
        return `${Number((value / size).toPrecision(3))} ${unit}`;
    }
    if (metric.unit === 'count') {
        return value < 1000 ? String(value) : `${format(value / 1000, 0)}K`;
    }
    return value < 1000 ? `${Number(value.toPrecision(1))} ms` : `${format(value / 1000, 0)} s`;
}

function formatLinearTick(metric, value) {
    if (value === 0 || metric.unit === 'count') {
        return formatCount(value);
    }
    if (metric.unit === 'bytes') {
        const [ unit, size ] = byteUnit(value);
        return `${Number((value / size).toFixed(2))} ${unit}`;
    }
    return value < 1000 ? `${value} ms` : `${Number((value / 1000).toFixed(2))} s`;
}

function formatTriples(triples) {
    return triples >= 1e6 ? `${format(triples / 1e6, triples < 1e7 ? 1 : 0)}M triples` : `${format(triples / 1e3, 0)}K triples`;
}

function delayLabel(delay) {
    return delay ? `${delay} ms` : 'No delay';
}

function geomean(values) {
    return Math.exp(values.reduce((sum, value) => sum + Math.log(value), 0) / values.length);
}

function sortQueries(names) {
    const group = name => {
        const index = QUERY_GROUPS.indexOf(/^[A-Za-z]+/u.exec(name)?.[0]);
        return index < 0 ? QUERY_GROUPS.length : index;
    };
    return [ ...new Set(names) ].sort((a, b) => group(a) - group(b) || collator.compare(a, b));
}

// A query that ran without timeouts or errors.
function measured(template) {
    return Boolean(template) && template.time !== null && template.failed === 0;
}

// A query that ran without timeouts or errors, and returned the expected number of results.
function complete(template) {
    return measured(template) && (template.expected === null || template.expected === undefined || template.results === template.expected);
}

function usable(template, metric) {
    return complete(template) && metric.value(template) !== null && metric.value(template) !== undefined;
}

function failure(template) {
    if (!template) {
        return 'not run';
    }
    if (measured(template)) {
        return null;
    }
    if (template.time !== null && template.failed < template.executions) {
        return `${template.failed} of ${template.executions} failed`;
    }
    return /time ?out|timed out/iu.test(template.error ?? '') ? 'timeout' : 'error';
}

// The metrics that some query in these runs has a value for, such as the data transferred, which not every run measures.
function metricsOf(runs) {
    return METRICS.filter(metric => runs.some(run => run.engines.some(engine => Object.values(engine.templates).some(t => usable(t, metric)))));
}

// Values on a logarithmic scale, and their means, need a lower bound.
function bounded(metric, value) {
    return Math.max(value, metric.unit === 'time' ? 0.01 : 1);
}

function engineStyle(name, selected) {
    const comunica = name.startsWith('comunica');
    return {
        shape: SHAPES[name] ?? 'circle',
        dash: DASHES[name],
        color: name === selected ? COLOR_SELECTED : comunica ? COLOR_COMUNICA : COLOR_OTHER,
        emphasized: comunica || name === selected,
    };
}

function analyze(run, reference, metric) {
    const { engines } = run;
    const queries = sortQueries(engines.flatMap(engine => Object.keys(engine.templates)));
    const ref = engines.find(engine => engine.name === reference);
    const value = template => bounded(metric, metric.value(template));
    // Means and totals are only comparable over the same queries, so they cover those that every engine answered.
    const common = queries.filter(q => engines.every(engine => usable(engine.templates[q], metric)));
    const rows = engines.map(engine => {
        const values = common.map(q => value(engine.templates[q]));
        const shared = ref ? queries.filter(q => usable(engine.templates[q], metric) && usable(ref.templates[q], metric)) : [];
        return {
            engine,
            answered: queries.filter(q => complete(engine.templates[q])).length,
            shared: shared.length,
            relative: shared.length > 0 ? geomean(shared.map(q => value(engine.templates[q]) / value(ref.templates[q]))) : null,
            mean: values.length > 0 ? geomean(values) : null,
            total: values.length > 0 ? values.reduce((sum, v) => sum + v, 0) : null,
        };
    });
    return { engines, queries, common, rows, ref };
}

// The mean and total per engine and delay, over the queries that every engine answered at every delay.
function analyzeDelays(runs, metric) {
    const all = runs.flatMap(run => run.engines);
    const engines = [ ...new Set(all.map(engine => engine.name)) ].map(name => all.find(engine => engine.name === name));
    const queries = sortQueries(all.flatMap(engine => Object.keys(engine.templates)));
    const common = queries.filter(q => all.every(engine => usable(engine.templates[q], metric)));
    const series = engines.map(engine => ({
        engine,
        points: runs.map(run => {
            const current = run.engines.find(e => e.name === engine.name);
            if (!current || common.length === 0) {
                return null;
            }
            const values = common.map(q => bounded(metric, metric.value(current.templates[q])));
            return { delay: run.delay, mean: geomean(values), total: values.reduce((sum, v) => sum + v, 0) };
        }),
    }));
    return { runs, engines, queries, common, series };
}

const loaded = {};
function useResults(src, given) {
    const [ state, setState ] = useState({ data: given ?? null, error: null });
    useEffect(() => {
        if (given) {
            setState({ data: given, error: null });
            return undefined;
        }
        let cancelled = false;
        // The views on one page share one download.
        loaded[src] ??= fetch(src).then(response => response.ok ? response.json() : Promise.reject(new Error(`HTTP ${response.status}`)));
        loaded[src].then(
            data => !cancelled && setState({ data, error: null }),
            error => {
                delete loaded[src];
                if (!cancelled) {
                    setState({ data: null, error });
                }
            },
        );
        return () => {
            cancelled = true;
        };
    }, [ src, given ]);
    return state;
}

function useWidth(ref) {
    const [ width, setWidth ] = useState(0);
    useLayoutEffect(() => {
        const element = ref.current;
        if (!element) {
            return undefined;
        }
        const observer = new ResizeObserver(entries => setWidth(Math.floor(entries[0].contentRect.width)));
        observer.observe(element);
        setWidth(Math.floor(element.getBoundingClientRect().width));
        return () => observer.disconnect();
    }, [ ref ]);
    return width;
}

// Shows the results per query (view "queries", the default), the effect of network delays ("delays"),
// or the results over each type of sources ("sources").
export default function FederatedPerformance({ src = DEFAULT_SOURCE, data, view = 'queries' }) {
    const results = useResults(src, data);
    if (results.error) {
        return <p className="perf-status">The results could not be loaded ({results.error.message}).</p>;
    }
    if (!results.data) {
        return <p className="perf-status">Loading the results…</p>;
    }
    if (view === 'delays') {
        return <DelayResults data={results.data}/>;
    }
    if (view === 'sources') {
        return <SourceResults data={results.data}/>;
    }
    return <QueryResults data={results.data}/>;
}

function Segmented({ label, options, value, onChange }) {
    return (
        <div className="perf-segmented" role="group" aria-label={label}>
            {options.map(option => (
                <button key={option.id} type="button" aria-pressed={option.id === value} onClick={() => onChange(option.id)}>{option.label}</button>
            ))}
        </div>
    );
}

function MetricToggle({ metrics, metric, setMetric }) {
    return metrics.length > 1 && <Segmented label="Metric" options={metrics} value={metric.id} onChange={setMetric}/>;
}

function Marker({ shape, color, hollow, size = 5, x = 0, y = 0 }) {
    const style = { fill: hollow ? SURFACE : color, stroke: hollow ? color : SURFACE, strokeWidth: 2 };
    if (shape === 'diamond') {
        const r = size + 1;
        return <polygon points={`${x},${y - r} ${x + r},${y} ${x},${y + r} ${x - r},${y}`} style={style}/>;
    }
    if (shape === 'square') {
        const r = size - 0.5;
        return <rect x={x - r} y={y - r} width={2 * r} height={2 * r} style={style}/>;
    }
    if (shape === 'triangle') {
        const r = size + 1;
        return <polygon points={`${x},${y - r} ${x + r},${y + r * 0.75} ${x - r},${y + r * 0.75}`} style={style}/>;
    }
    return <circle cx={x} cy={y} r={size} style={style}/>;
}

function Swatch({ shape, color, hollow }) {
    return (
        <svg className="perf-swatch" width={16} height={16} viewBox="-8 -8 16 16" aria-hidden="true">
            <Marker shape={shape} color={color} hollow={hollow}/>
        </svg>
    );
}

function LineSwatch({ style }) {
    return (
        <svg className="perf-swatch" width={30} height={16} viewBox="-15 -8 30 16" aria-hidden="true">
            <line x1={-14} x2={14} y1={0} y2={0} style={{ stroke: style.color, strokeWidth: 2 }} strokeDasharray={style.dash}/>
            <Marker shape={style.shape} color={style.color} size={4}/>
        </svg>
    );
}

function Cross({ x, y, color }) {
    return (
        <path d={`M${x - 4},${y - 4}L${x + 4},${y + 4}M${x - 4},${y + 4}L${x + 4},${y - 4}`} style={{ stroke: color, strokeWidth: 2, strokeLinecap: 'round' }}/>
    );
}

// The best of a column's values, or undefined when all engines share it, as marking every row says nothing.
function best(values, isBetter) {
    const known = values.filter(value => value !== null && value !== undefined);
    if (known.length < 2) {
        return undefined;
    }
    const top = known.reduce((a, b) => isBetter(b, a) ? b : a);
    return known.every(value => value === top) ? undefined : top;
}

function Best({ value, children }) {
    return value ? <strong className="perf-best">{children}</strong> : children;
}

function EngineName({ engine, style, selected, select, isReference }) {
    if (isReference || !select) {
        return <span className="perf-engine"><Swatch shape={style.shape} color={style.color}/>{engine.label}</span>;
    }
    return (
        <button type="button" className="perf-engine" aria-pressed={engine.name === selected}
            title={`Highlight ${engine.label} in the charts`} onClick={() => select(engine.name === selected ? null : engine.name)}>
            <Swatch shape={style.shape} color={style.color}/>{engine.label}
        </button>
    );
}

function QueryResults({ data }) {
    const sources = [ ...new Set(data.runs.map(run => run.sources)) ];
    const [ current, setCurrent ] = useState(sources[0]);
    const [ delays, setDelays ] = useState({});
    const [ metricId, setMetric ] = useState('time');
    const [ selected, setSelected ] = useState(null);
    const [ showTable, setShowTable ] = useState(false);
    // The largest delay comes first and is shown by default, as the closest to sources on the Web, and no delay last.
    const runs = data.runs.filter(run => run.sources === current).sort((a, b) => b.delay - a.delay);
    const run = runs.find(r => r.delay === delays[current]) ?? runs[0];
    const metrics = useMemo(() => metricsOf(data.runs), [ data ]);
    const metric = metrics.find(m => m.id === metricId) ?? METRICS[0];
    const analysis = useMemo(() => analyze(run, data.reference, metric), [ run, data.reference, metric ]);
    const missing = metricsOf([ run ]).includes(metric) ? null : `The ${metric.noun} was not measured for this run.`;
    const style = engine => engineStyle(engine.name, selected);

    return (
        <div className="perf">
            <div className="perf-controls">
                {sources.length > 1 && (
                    <Segmented label="Sources" value={current} onChange={setCurrent}
                        options={sources.map(name => ({ id: name, label: data.runs.find(r => r.sources === name).sourcesLabel }))}/>
                )}
                {runs.length > 1 && (
                    <Segmented label="Round-trip delay to the sources" value={run.delay} onChange={delay => setDelays({ ...delays, [current]: delay })}
                        options={runs.map(r => ({ id: r.delay, label: delayLabel(r.delay) }))}/>
                )}
                <MetricToggle metrics={metrics} metric={metric} setMetric={setMetric}/>
            </div>

            <p className="perf-caption">{describeRun(data, run, analysis, metric)}</p>

            {missing ? <p className="perf-status">{missing}</p> : (
                <>
                    <EngineTable analysis={analysis} metric={metric} selected={selected} select={setSelected} style={style}/>
                    <Legend engines={analysis.engines} style={style}/>
                    <DotPlot analysis={analysis} metric={metric} style={style}/>
                </>
            )}

            <button type="button" className="perf-toggle" aria-expanded={showTable} onClick={() => setShowTable(!showTable)}>
                {showTable ? 'Hide the values per query' : 'Show the values per query as a table'}
            </button>
            {showTable && <ValueTable analysis={analysis}/>}
            <SetupNote data={data} run={run}/>
        </div>
    );
}

function describeRun(data, run, analysis, metric) {
    const dataset = data.dataset ?? {};
    const setup = data.setup ?? {};
    const size = dataset.triples ? `${formatTriples(dataset.triples)} in ` : '';
    const delay = run.delay ? `, with a round-trip delay of ${run.delay} ms to the sources` : '';
    const parts = [ `${data.experiment}${dataset.sample ? ' (CI sample)' : ''}, ${size}${dataset.sources} ${run.sourcesLabel} sources${delay}: ${analysis.queries.length} queries.` ];
    if (setup.replication) {
        const warmup = setup.warmupRounds ?? 0;
        parts.push(`Each query was executed ${setup.replication} times after ${warmup} warm-up round${warmup === 1 ? '' : 's'}, and the values are the ${setup.aggregate ?? 'median'}s.`);
    }
    parts.push(`Mean (geometric) and Total cover the ${analysis.common.length} queries that every engine answered.`);
    if (metric.unit === 'bytes') {
        parts.push('The data transferred counts the requests and responses between the engine and the sources in both directions, including HTTP headers and VoID descriptions.');
    }
    // Such as how a metric was measured, when that differs from the others
    if (setup.metricNotes?.[metric.id]) {
        parts.push(setup.metricNotes[metric.id]);
    }
    return parts.join(' ');
}

function SetupNote({ data, run }) {
    const setup = data.setup ?? {};
    const version = image => image?.replace(/@sha256:\w+$/u, '').replace(/^.*:/u, '');
    const sources = { oxigraph: setup.oxigraphImage && `Oxigraph ${version(setup.oxigraphImage)}`, qlever: setup.qlever && `QLever ${setup.qlever}` }[run.sources];
    const parts = [
        setup.comunicaImage && `Comunica from ${setup.comunicaImage.replace(/@sha256:\w+$/u, '')}`,
        setup.rdf4j && `FedX of RDF4J ${setup.rdf4j}`,
        sources && `${sources} as sources`,
        setup.cpus && `${setup.cpus} CPU core${setup.cpus === 1 ? '' : 's'} per container`,
        setup.queryTimeout && `a timeout of ${setup.queryTimeout} s per query`,
    ].filter(Boolean);
    if (parts.length === 0) {
        return null;
    }
    const last = parts.length > 1 ? `, and ${parts.pop()}` : '';
    return <p className="perf-muted perf-footnote">{`${parts.join(', ')}${last}.`}</p>;
}

function EngineTable({ analysis, metric, selected, select, style }) {
    const lower = (a, b) => a < b;
    const { rows, ref } = analysis;
    const bestAnswered = best(rows.map(row => row.answered), (a, b) => a > b);
    const bestMean = best(rows.map(row => row.mean), lower);
    const bestTotal = best(rows.map(row => row.total), lower);
    return (
        <div className="table-wrapper">
            <table className="perf-engines">
                <thead>
                    <tr>
                        <th scope="col">Engine</th>
                        <th scope="col" title="Queries without timeouts or errors, and with the expected number of results">Answered</th>
                        <th scope="col" title={`Geometric mean of the ${metric.noun} per query, over the ${analysis.common.length} queries that every engine answered`}>Mean {metric.short}</th>
                        <th scope="col" title={`Sum of the ${metric.noun} per query, over the ${analysis.common.length} queries that every engine answered`}>Total {metric.short}</th>
                        {ref && <th scope="col" title={`Geometric mean of the ratio of the ${metric.noun}, over the queries that both engines answered`}>vs {ref.label}</th>}
                    </tr>
                </thead>
                <tbody>
                    {rows.map(row => {
                        const { engine } = row;
                        const isReference = ref && engine.name === ref.name;
                        return (
                            <tr key={engine.name} className={engine.name === selected ? 'perf-selected' : isReference ? 'perf-reference' : undefined}>
                                <th scope="row">
                                    <EngineName engine={engine} style={style(engine)} selected={selected} select={select} isReference={isReference}/>
                                </th>
                                <td><Best value={row.answered === bestAnswered}>{row.answered} of {analysis.queries.length}</Best></td>
                                <td>{row.mean === null ? '–' : <Best value={row.mean === bestMean}>{formatValue(metric, row.mean)}</Best>}</td>
                                <td>{row.total === null ? '–' : <Best value={row.total === bestTotal}>{formatValue(metric, row.total)}</Best>}</td>
                                {ref && <td>{isReference ? 'reference' : <Relative row={row} metric={metric}/>}</td>}
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}

function Relative({ row, metric }) {
    if (row.relative === null) {
        return <span className="perf-muted">no shared queries</span>;
    }
    const ratio = row.relative >= 1 ? row.relative : 1 / row.relative;
    const words = { time: [ 'slower', 'faster' ], count: [ 'more', 'fewer' ], bytes: [ 'more', 'less' ]}[metric.unit];
    const word = words[row.relative >= 1 ? 0 : 1];
    return (
        <span title={`Geometric mean of the ratio over the ${row.shared} queries that both engines answered`}>
            {ratio < 1.05 ? 'about equal' : `${format(ratio, ratio < 10 ? 1 : 0)}× ${word}`} <span className="perf-muted">on {row.shared}</span>
        </span>
    );
}

function Legend({ engines, style }) {
    return (
        <ul className="perf-legend" aria-label="Legend">
            {engines.map(engine => {
                const s = style(engine);
                return <li key={engine.name}><Swatch shape={s.shape} color={s.color}/>{engine.label}</li>;
            })}
            <li><Swatch shape="circle" color={COLOR_OTHER} hollow/>Wrong number of results</li>
            <li>
                <svg className="perf-swatch" width={16} height={16} viewBox="-8 -8 16 16" aria-hidden="true"><Cross x={0} y={0} color={COLOR_OTHER}/></svg>
                Timeout or error
            </li>
        </ul>
    );
}

const ROW_HEIGHT = 26;
const AXIS_HEIGHT = 28;
const LABEL_WIDTH = 46;
const FAIL_WIDTH = 64;

function DotPlot({ analysis, metric, style }) {
    const container = useRef(null);
    const width = useWidth(container);
    const [ hover, setHover ] = useState(null);
    const { engines, queries } = analysis;
    const plotted = template => measured(template) && metric.value(template) !== null && metric.value(template) !== undefined;
    const value = template => bounded(metric, metric.value(template));

    const values = engines.flatMap(engine => queries.map(q => engine.templates[q]).filter(plotted).map(value));
    const lo = values.length > 0 ? 10 ** Math.floor(Math.log10(Math.min(...values))) : 1;
    const hi = Math.max(values.length > 0 ? 10 ** Math.ceil(Math.log10(Math.max(...values))) : 1, lo * 100);
    const plotLeft = LABEL_WIDTH + 10;
    const plotRight = Math.max(plotLeft + 100, width - FAIL_WIDTH - 12);
    const x = v => plotLeft + (Math.log10(v) - Math.log10(lo)) / (Math.log10(hi) - Math.log10(lo)) * (plotRight - plotLeft);
    const height = AXIS_HEIGHT + queries.length * ROW_HEIGHT + 8;
    const ticks = [];
    for (let tick = lo; tick <= hi * 1.001; tick *= 10) {
        ticks.push(tick);
    }
    // On narrow screens, only every other decade is labeled, so that labels do not collide.
    const labelEvery = (plotRight - plotLeft) / Math.max(1, ticks.length - 1) < 56 ? 2 : 1;
    // Emphasized engines are drawn last, so they stay on top.
    const order = [ ...engines ].sort((a, b) => Number(style(a).emphasized) - Number(style(b).emphasized));

    return (
        <div className="perf-plot" ref={container} onMouseLeave={() => setHover(null)}>
            {width > 0 && (
                <svg width={width} height={height} role="img" aria-label={`${metric.label} per query and engine, on a logarithmic scale`}>
                    <rect x={plotRight + 12} y={AXIS_HEIGHT - 6} width={Math.max(0, width - plotRight - 12)} height={height - AXIS_HEIGHT - 2} className="perf-lane"/>
                    {ticks.map((tick, i) => (
                        <g key={tick}>
                            <line x1={x(tick)} x2={x(tick)} y1={AXIS_HEIGHT - 6} y2={height - 8} className="perf-grid"/>
                            {(ticks.length - 1 - i) % labelEvery === 0 && (
                                <text x={x(tick)} y={AXIS_HEIGHT - 12} textAnchor="middle" className="perf-axis">{formatLogTick(metric, tick)}</text>
                            )}
                        </g>
                    ))}
                    <text x={plotRight + 12 + FAIL_WIDTH / 2} y={AXIS_HEIGHT - 12} textAnchor="middle" className="perf-axis">Failed</text>
                    {queries.map((q, i) => {
                        const y = AXIS_HEIGHT + i * ROW_HEIGHT + ROW_HEIGHT / 2;
                        const points = order.map(engine => ({ engine, template: engine.templates[q], style: style(engine) }));
                        const shown = points.filter(p => plotted(p.template));
                        const failed = points.filter(p => !plotted(p.template));
                        const xs = shown.map(p => x(value(p.template)));
                        const show = event => {
                            const bounds = container.current.getBoundingClientRect();
                            setHover({ query: q, y: y + ROW_HEIGHT / 2, x: event && event.clientX ? event.clientX - bounds.left : plotLeft });
                        };
                        return (
                            <g key={q} tabIndex={0} className="perf-row" onMouseMove={show} onFocus={() => show()} onBlur={() => setHover(null)}
                                aria-label={rowSummary(q, points, metric)}>
                                <rect x={0} y={y - ROW_HEIGHT / 2} width={width} height={ROW_HEIGHT} className={hover?.query === q ? 'perf-row-bg perf-row-active' : 'perf-row-bg'}/>
                                <text x={LABEL_WIDTH} y={y + 4} textAnchor="end" className="perf-label">{q}</text>
                                {xs.length > 1 && <line x1={Math.min(...xs)} x2={Math.max(...xs)} y1={y} y2={y} className="perf-range"/>}
                                {shown.map(p => (
                                    <Marker key={p.engine.name} x={x(value(p.template))} y={y} shape={p.style.shape} color={p.style.color}
                                        hollow={!complete(p.template)} size={p.style.emphasized ? 5 : 4}/>
                                ))}
                                {failed.map((p, j) => <Cross key={p.engine.name} x={plotRight + 26 + j * 12} y={y} color={p.style.color}/>)}
                            </g>
                        );
                    })}
                </svg>
            )}
            {hover && <QueryTooltip analysis={analysis} query={hover.query} metric={metric} style={style} top={hover.y} left={hover.x} width={width}/>}
        </div>
    );
}

function describe(template, metric) {
    const status = failure(template);
    if (status) {
        return status;
    }
    const value = metric.value(template);
    return value === null || value === undefined ? 'no results' : formatValue(metric, value);
}

function rowSummary(query, points, metric) {
    return `${query}: ${points.map(p => `${p.engine.label} ${describe(p.template, metric)}`).join(', ')}`;
}

// Other measures of a query, and how its results differ from the expected ones.
function details(template, metric) {
    if (failure(template)) {
        return [];
    }
    const parts = [];
    if (metric.id !== 'time') {
        parts.push(`${formatTime(template.time)} in total`);
    }
    if (metric.id !== 'first' && template.first !== null && template.first !== undefined) {
        parts.push(`first result at ${formatTime(template.first)}`);
    }
    if (metric.id !== 'requests' && template.requests !== null && template.requests !== undefined) {
        parts.push(`${formatCount(template.requests)} requests`);
    }
    if (metric.id !== 'bytes' && transferred(template) !== null) {
        parts.push(`${formatBytes(transferred(template))} transferred`);
    }
    if (metric.id === 'bytes' && transferred(template) !== null) {
        parts.push(`${formatBytes(template.bytesSent)} sent`);
        if (template.voidBytes) {
            parts.push(`${formatBytes(template.voidBytes)} of VoID descriptions`);
        }
    }
    if (!complete(template)) {
        parts.push(`${formatCount(template.results)} of ${formatCount(template.expected)} results`);
    } else if (template.valuesDiffer) {
        parts.push('other result values');
    }
    return parts;
}

function QueryTooltip({ analysis, query, metric, style, top, left, width }) {
    const entries = analysis.engines.map(engine => ({ engine, t: engine.templates[query], s: style(engine) }));
    const rank = e => (failure(e.t) || metric.value(e.t) === null || metric.value(e.t) === undefined ? Infinity : metric.value(e.t));
    entries.sort((a, b) => rank(a) - rank(b));
    const tooltipWidth = Math.min(300, width);
    const x = Math.min(Math.max(left + 14, 0), Math.max(0, width - tooltipWidth));
    return (
        <div className="perf-tooltip" style={{ top, left: x, width: tooltipWidth }} aria-hidden="true">
            <div className="perf-tooltip-title">{query}</div>
            <ul>
                {entries.map(({ engine, t, s }) => (
                    <li key={engine.name}>
                        <span className="perf-key" style={{ background: s.color }}/>
                        <strong>{describe(t, metric)}</strong>
                        <span className="perf-muted">{[ engine.label, ...details(t, metric) ].join(', ')}</span>
                    </li>
                ))}
            </ul>
        </div>
    );
}

function ValueTable({ analysis }) {
    const { engines, queries } = analysis;
    const showBytes = engines.some(engine => Object.values(engine.templates).some(t => transferred(t) !== null));
    const columns = showBytes ? 4 : 3;
    return (
        <div className="table-wrapper">
            <table className="perf-values perf-grouped">
                <thead>
                    <tr>
                        <th scope="col" rowSpan={2}>Query</th>
                        {engines.map(engine => <th key={engine.name} scope="colgroup" colSpan={columns} className="perf-group">{engine.label}</th>)}
                        <th scope="col" rowSpan={2} title="The number of results of a correct execution">Results</th>
                    </tr>
                    <tr>
                        {engines.map(engine => (
                            <React.Fragment key={engine.name}>
                                <th scope="col" className="perf-sub">Time</th>
                                <th scope="col" className="perf-sub" title="Time to the first result">First</th>
                                <th scope="col" className="perf-sub" title="HTTP requests to the sources">Requests</th>
                                {showBytes && <th scope="col" className="perf-sub" title="Data sent to and received from the sources">Data</th>}
                            </React.Fragment>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {queries.map(q => {
                        const expected = engines.map(engine => engine.templates[q]).find(t => t && t.expected !== null && t.expected !== undefined)?.expected;
                        return (
                            <tr key={q}>
                                <th scope="row">{q}</th>
                                {engines.map(engine => {
                                    const t = engine.templates[q];
                                    const status = failure(t);
                                    if (status) {
                                        return (
                                            <React.Fragment key={engine.name}>
                                                <td className="perf-muted">{status}</td><td className="perf-sub">–</td><td className="perf-sub">–</td>
                                                {showBytes && <td className="perf-sub">–</td>}
                                            </React.Fragment>
                                        );
                                    }
                                    const flag = !complete(t) ? ` ≠ ${formatCount(t.results)}` : t.valuesDiffer ? ' ~' : '';
                                    return (
                                        <React.Fragment key={engine.name}>
                                            <td>{formatTime(t.time)}{flag}</td>
                                            <td className="perf-sub">{t.first === null || t.first === undefined ? '–' : formatTime(t.first)}</td>
                                            <td className="perf-sub">{t.requests === null || t.requests === undefined ? '–' : formatCount(t.requests)}</td>
                                            {showBytes && <td className="perf-sub">{transferred(t) === null ? '–' : formatBytes(transferred(t))}</td>}
                                        </React.Fragment>
                                    );
                                })}
                                <td>{expected === undefined ? '–' : formatCount(expected)}</td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
            <p className="perf-muted perf-footnote">
                ≠ n: n results instead of the expected number.
                ~: the expected number of results, but with other values than most engines, such as other datatypes of literals.
            </p>
        </div>
    );
}

function DelayResults({ data }) {
    const [ metricId, setMetric ] = useState('time');
    const [ selected, setSelected ] = useState(null);
    // The type of sources that was run with several delays
    const sources = data.runs.map(run => run.sources).find(name => data.runs.filter(run => run.sources === name).length > 1);
    const runs = useMemo(() => data.runs.filter(run => run.sources === sources).sort((a, b) => a.delay - b.delay), [ data, sources ]);
    // Only the metrics that every delay measured
    const metrics = useMemo(() => metricsOf(runs).filter(m => runs.every(run => metricsOf([ run ]).includes(m))), [ runs ]);
    const metric = metrics.find(m => m.id === metricId) ?? METRICS[0];
    const analysis = useMemo(() => analyzeDelays(runs, metric), [ runs, metric ]);
    if (!sources) {
        return <p className="perf-status">These results have no runs with a network delay.</p>;
    }
    const style = engine => engineStyle(engine.name, selected);
    const lower = (a, b) => a < b;
    const bestMeans = runs.map((_, i) => best(analysis.series.map(s => s.points[i]?.mean), lower));
    const bestTotals = runs.map((_, i) => best(analysis.series.map(s => s.points[i]?.total), lower));
    return (
        <div className="perf">
            <div className="perf-controls">
                <MetricToggle metrics={metrics} metric={metric} setMetric={setMetric}/>
            </div>
            <p className="perf-caption">
                {`The geometric mean of the ${metric.noun} per query over ${runs[0].sourcesLabel} sources, by the round-trip delay between the engine and the sources,
                over the ${analysis.common.length} of ${analysis.queries.length} queries that every engine answered at every delay.`}
            </p>
            <ul className="perf-legend" aria-label="Legend">
                {analysis.engines.map(engine => <li key={engine.name}><LineSwatch style={style(engine)}/>{engine.label}</li>)}
            </ul>
            <LineChart analysis={analysis} metric={metric} style={style}/>
            <div className="table-wrapper">
                <table className="perf-engines perf-grouped">
                    <thead>
                        <tr>
                            <th scope="col" rowSpan={2}>Engine</th>
                            {runs.map(run => <th key={run.delay} scope="colgroup" colSpan={2} className="perf-group">{delayLabel(run.delay)}</th>)}
                        </tr>
                        <tr>
                            {runs.map(run => (
                                <React.Fragment key={run.delay}>
                                    <th scope="col" className="perf-sub" title={`Geometric mean of the ${metric.noun} per query`}>Mean</th>
                                    <th scope="col" className="perf-sub" title={`Sum of the ${metric.noun} per query`}>Total</th>
                                </React.Fragment>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {analysis.series.map(({ engine, points }) => (
                            <tr key={engine.name} className={engine.name === selected ? 'perf-selected' : undefined}>
                                <th scope="row"><EngineName engine={engine} style={style(engine)} selected={selected} select={setSelected}/></th>
                                {points.map((point, i) => (
                                    <React.Fragment key={runs[i].delay}>
                                        <td>{point ? <Best value={point.mean === bestMeans[i]}>{formatValue(metric, point.mean)}</Best> : '–'}</td>
                                        <td className="perf-sub">{point ? <Best value={point.total === bestTotals[i]}>{formatValue(metric, point.total)}</Best> : '–'}</td>
                                    </React.Fragment>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

// Steps of 1, 2, 2.5 or 5 times a power of ten, from 0 to at least the maximum.
function linearTicks(max) {
    const raw = max / 4;
    const magnitude = 10 ** Math.floor(Math.log10(raw));
    const step = [ 1, 2, 2.5, 5, 10 ].find(factor => factor * magnitude >= raw) * magnitude;
    const ticks = [];
    for (let tick = 0; tick < max + step * 0.999; tick += step) {
        ticks.push(Number(tick.toPrecision(12)));
    }
    return ticks;
}

const CHART_HEIGHT = 300;

function LineChart({ analysis, metric, style }) {
    const container = useRef(null);
    const width = useWidth(container);
    const [ hover, setHover ] = useState(null);
    const { runs, series } = analysis;
    const values = series.flatMap(s => s.points.filter(Boolean).map(point => point.mean));
    const ticks = linearTicks(Math.max(...values, { time: 1, count: 10, bytes: 1000 }[metric.unit]));
    const top = ticks[ticks.length - 1];
    const left = 58;
    const right = Math.max(left + 100, width - 20);
    const plotTop = 10;
    const plotBottom = CHART_HEIGHT - 44;
    const maxDelay = Math.max(...runs.map(run => run.delay), 1);
    const x = delay => left + delay / maxDelay * (right - left);
    const y = value => plotBottom - value / top * (plotBottom - plotTop);
    // Each delay has a band to hover or focus, up to halfway to its neighbors.
    const bands = runs.map((run, i) => {
        const from = i === 0 ? left - 20 : (x(runs[i - 1].delay) + x(run.delay)) / 2;
        const to = i === runs.length - 1 ? right + 20 : (x(run.delay) + x(runs[i + 1].delay)) / 2;
        return { from, to };
    });
    const order = [ ...series ].sort((a, b) => Number(style(a.engine).emphasized) - Number(style(b.engine).emphasized));

    return (
        <div className="perf-plot" ref={container} onMouseLeave={() => setHover(null)}>
            {width > 0 && (
                <svg width={width} height={CHART_HEIGHT} role="img" aria-label={`Mean ${metric.noun} by round-trip delay, per engine`}>
                    {ticks.map(tick => (
                        <g key={tick}>
                            <line x1={left} x2={right} y1={y(tick)} y2={y(tick)} className="perf-grid"/>
                            <text x={left - 8} y={y(tick) + 4} textAnchor="end" className="perf-axis">{formatLinearTick(metric, tick)}</text>
                        </g>
                    ))}
                    {runs.map(run => (
                        <text key={run.delay} x={x(run.delay)} y={plotBottom + 18} textAnchor="middle" className="perf-axis">{run.delay} ms</text>
                    ))}
                    <text x={(left + right) / 2} y={CHART_HEIGHT - 6} textAnchor="middle" className="perf-label">Round-trip delay to the sources</text>
                    {hover !== null && (
                        <line x1={x(runs[hover].delay)} x2={x(runs[hover].delay)} y1={plotTop} y2={plotBottom} className="perf-crosshair"/>
                    )}
                    {order.map(({ engine, points }) => {
                        const s = style(engine);
                        const known = points.filter(Boolean);
                        return (
                            <g key={engine.name}>
                                <path d={known.map((point, i) => `${i === 0 ? 'M' : 'L'}${x(point.delay)},${y(point.mean)}`).join('')}
                                    style={{ fill: 'none', stroke: s.color, strokeWidth: 2, strokeLinejoin: 'round' }} strokeDasharray={s.dash}/>
                                {known.map(point => (
                                    <Marker key={point.delay} x={x(point.delay)} y={y(point.mean)} shape={s.shape} color={s.color} size={s.emphasized ? 5 : 4}/>
                                ))}
                            </g>
                        );
                    })}
                    {runs.map((run, i) => (
                        <rect key={run.delay} x={bands[i].from} y={0} width={bands[i].to - bands[i].from} height={plotBottom + 24}
                            className="perf-band" tabIndex={0} aria-label={delaySummary(analysis, i, metric)}
                            onMouseMove={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}/>
                    ))}
                </svg>
            )}
            {hover !== null && width > 0 && (
                <DelayTooltip analysis={analysis} index={hover} metric={metric} style={style} left={x(runs[hover].delay)} width={width}/>
            )}
        </div>
    );
}

function delaySummary(analysis, index, metric) {
    const entries = analysis.series.filter(s => s.points[index]).map(s => `${s.engine.label} ${formatValue(metric, s.points[index].mean)}`);
    return `${delayLabel(analysis.runs[index].delay)}: ${entries.join(', ')}`;
}

function DelayTooltip({ analysis, index, metric, style, left, width }) {
    const entries = analysis.series.filter(s => s.points[index]).sort((a, b) => a.points[index].mean - b.points[index].mean);
    const tooltipWidth = Math.min(280, width);
    // Beside the crosshair, on the side with the most room
    const x = left + 14 + tooltipWidth <= width ? left + 14 : Math.max(0, left - 14 - tooltipWidth);
    return (
        <div className="perf-tooltip" style={{ top: 8, left: x, width: tooltipWidth }} aria-hidden="true">
            <div className="perf-tooltip-title">{`${delayLabel(analysis.runs[index].delay)}, mean ${metric.short}`}</div>
            <ul>
                {entries.map(({ engine, points }) => (
                    <li key={engine.name}>
                        <span className="perf-key" style={{ background: style(engine).color }}/>
                        <strong>{formatValue(metric, points[index].mean)}</strong>
                        <span className="perf-muted">{`${engine.label}, ${formatValue(metric, points[index].total)} in total`}</span>
                    </li>
                ))}
            </ul>
        </div>
    );
}

function SourceResults({ data }) {
    const runs = data.runs.filter(run => !run.delay);
    if (runs.length < 2) {
        return <p className="perf-status">These results have only one type of sources.</p>;
    }
    const [ base, ...others ] = runs;
    return others.map(other => <SourceTable key={other.sources} base={base} other={other}/>);
}

function SourceTable({ base, other }) {
    const time = METRICS[0];
    const value = template => bounded(time, template.time);
    const rows = base.engines.map(engine => {
        const otherEngine = other.engines.find(e => e.name === engine.name);
        const answered = e => (e ? Object.values(e.templates).filter(complete).length : null);
        const shared = otherEngine ? Object.keys(engine.templates).filter(q => complete(engine.templates[q]) && complete(otherEngine.templates[q])) : [];
        const sum = (e, values) => values.reduce((total, q) => total + value(e.templates[q]), 0);
        return {
            engine,
            answered: [ answered(engine), answered(otherEngine) ],
            shared: shared.length,
            means: shared.length > 0 ? [ geomean(shared.map(q => value(engine.templates[q]))), geomean(shared.map(q => value(otherEngine.templates[q]))) ] : null,
            totals: shared.length > 0 ? [ sum(engine, shared), sum(otherEngine, shared) ] : null,
            faster: shared.filter(q => value(otherEngine.templates[q]) < value(engine.templates[q]) * 0.9).length,
        };
    });
    const style = engine => engineStyle(engine.name, null);
    return (
        <div className="perf">
            <p className="perf-caption">
                {`Each engine over ${other.sourcesLabel} sources instead of ${base.sourcesLabel} sources, without delay.
                The mean (geometric) and total time cover the queries that the engine answered over both.`}
            </p>
            <div className="table-wrapper">
                <table className="perf-engines">
                    <thead>
                        <tr>
                            <th scope="col">Engine</th>
                            <th scope="col" title="Queries without timeouts or errors, and with the expected number of results">Answered</th>
                            <th scope="col">Mean time</th>
                            <th scope="col">Total time</th>
                            <th scope="col" title={`Queries that take at least 10% less time over ${other.sourcesLabel}`}>Faster over {other.sourcesLabel}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map(row => (
                            <tr key={row.engine.name}>
                                <th scope="row"><EngineName engine={row.engine} style={style(row.engine)}/></th>
                                <td>{row.answered[1] === null ? '–' : `${row.answered[0]} → ${row.answered[1]}`}</td>
                                <td>
                                    {row.means ? (
                                        <>{formatTime(row.means[0])} → {formatTime(row.means[1])} <span className="perf-muted">{format(row.means[1] / row.means[0], 2)}×</span></>
                                    ) : '–'}
                                </td>
                                <td>{row.totals ? `${formatTime(row.totals[0])} → ${formatTime(row.totals[1])}` : '–'}</td>
                                <td>{row.means ? `${row.faster} of ${row.shared}` : '–'}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
