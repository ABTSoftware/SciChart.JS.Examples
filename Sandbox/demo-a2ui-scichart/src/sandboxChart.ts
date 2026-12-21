/**
 * Route 2: wraps chart code written by an agent in an HTML document for A2UI's McpApp component.
 *
 * McpApp runs the document in a sandboxed iframe with an opaque origin and a strict Content Security
 * Policy. The document loads SciChart.js and its WebAssembly from the jsDelivr CDN (the same version
 * as the host page), so the CDN must be allowed in the component's `csp`.
 *
 * With `reportStatus`, the document also tells the host whether the chart drew, through the MCP Apps
 * bridge: it writes `{state, errors, warnings, summary}` to the McpApp's bound `status` key, which A2UI
 * copies into the host's data model. A2UI has no other channel from an McpApp back to the agent, and
 * each message is limited to 64 KB, so the report is kept small.
 *
 * Needs SciChart.js 6.0.19 or later: 6.0.18 throws while loading in a sandboxed frame, where reading
 * localStorage is forbidden.
 */
import {libraryVersion} from 'scichart';

export const CDN = 'https://cdn.jsdelivr.net';
export const SCICHART_VERSION = libraryVersion;

/** The CSP allowlist an McpApp needs to load SciChart.js from the CDN. */
export const sandboxChartCsp = {resourceDomains: [CDN], connectDomains: [CDN]};

/** What a chart document reports to the host. */
export interface ChartStatus {
  state: 'ready' | 'error' | 'timeout';
  /** Uncaught errors and rejected promises. */
  errors: string[];
  /** console.error and console.warn output from the chart code. */
  warnings: string[];
  /** What the chart contains, read back from the SciChartSurface the code passed to chartReady. */
  summary?: unknown;
}

const REPORTER = `
const STATUS = {errors: [], warnings: []};
let reported = false, bridgeReady = false, queued = null;
const post = msg => window.parent.postMessage({jsonrpc: '2.0', ...msg}, '*');
const flush = () => { if (bridgeReady && queued) { post({method: 'ui/notifications/data-model-change', params: {key: 'status', value: queued}}); queued = null; } };
const report = (state, summary) => {
  if (reported) return;
  reported = true;
  queued = {state, errors: STATUS.errors.slice(0, 5), warnings: STATUS.warnings.slice(0, 5), summary};
  flush();
};
// Minimal MCP Apps bridge: initialise, then the host accepts writes to bound keys.
window.addEventListener('message', ev => {
  const m = ev.data;
  if (m && m.jsonrpc === '2.0' && m.id === 1 && (m.result || m.error)) {
    post({method: 'ui/notifications/initialized', params: {}});
    bridgeReady = true;
    flush();
  }
});
post({id: 1, method: 'ui/initialize', params: {protocolVersion: '2026-01-26', appInfo: {name: 'scichart-chart', version: '1.0.0'}, appCapabilities: {}}});
// SciChart's licence check and telemetry are blocked by the sandbox's CSP; that is expected, not a chart error.
const noise = s => /24278|Content Security Policy|visualstudio|Data Distribution flag/i.test(s);
const keep = (list, args) => { const s = args.map(a => (a && a.stack) || String(a)).join(' ').slice(0, 400); if (!noise(s) && list.length < 10) list.push(s); };
const origError = console.error.bind(console), origWarn = console.warn.bind(console);
console.error = (...a) => { keep(STATUS.warnings, a); origError(...a); };
console.warn = (...a) => { keep(STATUS.warnings, a); origWarn(...a); };
const fail = e => { keep(STATUS.errors, [e]); setTimeout(() => report('error'), 300); };
window.addEventListener('error', e => fail(e.error || e.message));
window.addEventListener('unhandledrejection', e => fail(e.reason));
const range = r => (r ? [Number(r.min.toPrecision(6)), Number(r.max.toPrecision(6))] : undefined);
const describe = s => {
  try {
    const axis = a => ({type: a.type, title: a.axisTitle, visibleRange: range(a.visibleRange)});
    return {
      title: s.title,
      xAxes: s.xAxes.asArray().map(axis),
      yAxes: s.yAxes.asArray().map(axis),
      series: s.renderableSeries.asArray().map(r => ({type: r.type, name: r.dataSeries && r.dataSeries.dataSeriesName, points: r.dataSeries && r.dataSeries.count(), visible: r.isVisible})),
      annotations: s.annotations.size(),
      modifiers: s.chartModifiers.asArray().map(m => m.type),
    };
  } catch (e) { return {error: String(e)}; }
};
window.chartReady = surface => {
  if (!surface || !surface.rendered) { report('ready'); return; }
  let done = false;
  const finish = () => { if (!done) { done = true; report('ready', describe(surface)); } };
  const h = () => { surface.rendered.unsubscribe(h); finish(); };
  surface.rendered.subscribe(h);
  surface.invalidateElement();
  setTimeout(finish, 3000);
};
setTimeout(() => report('timeout'), 20000);
`;

export function sandboxChartHtml(code: string, data: unknown, opts: {reportStatus?: boolean} = {}): string {
  // Escape "</script" so the code cannot close the wrapper's script tag early.
  const safeCode = code.replace(/<\/script/gi, '<\\/script');
  const safeData = JSON.stringify(data).replace(/</g, '\\u003c');
  return `<!doctype html>
<html><head><meta charset="utf-8">
<style>html,body{margin:0;height:100%;background:#14233c}#chart{width:100%;height:100%}</style>
<script src="${CDN}/npm/scichart@${SCICHART_VERSION}/index.min.js"></script>
</head><body><div id="chart"></div>
<script>
window.DATA = ${safeData};
${opts.reportStatus ? REPORTER : 'window.chartReady = () => {};'}
</script>
<script>
${safeCode}
</script>
</body></html>`;
}
