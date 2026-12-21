/**
 * Builds the HTML document of a SciChart.js chart that runs inside A2UI's McpApp sandbox
 * (route 2). The document loads SciChart.js and its WASM from the jsDelivr CDN, talks to the
 * host over a minimal hand-written MCP Apps bridge, and reports every measurement with
 * console.log("PROBE {...}") so a test driver can collect it from any frame.
 */

export const SCICHART_VERSION = '6.0.19';
export const CDN = 'https://cdn.jsdelivr.net';

export interface ChartAppOptions {
  /** Label used in PROBE lines. */
  label: string;
  /** 'self': generate `points` inside the frame. 'bound': wait for data from the host's data model. */
  dataMode: 'self' | 'bound';
  points?: number;
  /** Replace localStorage with an in-memory stand-in before SciChart.js loads (the sandbox forbids storage). */
  shimStorage?: boolean;
  /** In bound mode, write this many points back to the host's data model after drawing. */
  echoPoints?: number;
  /** SciChart.js version loaded from the CDN. */
  version?: string;
}

const STORAGE_SHIM = `<script>
try { window.localStorage; } catch (e) {
  const m = new Map();
  Object.defineProperty(window, 'localStorage', {configurable: true, value: {
    getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)),
    removeItem: k => m.delete(k), clear: () => m.clear(), key: i => [...m.keys()][i] ?? null,
    get length() { return m.size; }
  }});
  window.__storageShimmed = true;
}
</script>`;

export function chartAppHtml(o: ChartAppOptions): string {
  const opts = JSON.stringify(o);
  return `<!doctype html>
<html><head><meta charset="utf-8">
${o.shimStorage ? STORAGE_SHIM : ''}
<style>html,body{margin:0;height:100%;background:#14233c}#chart{width:100%;height:100%}</style>
<script src="${CDN}/npm/scichart@${o.version ?? SCICHART_VERSION}/index.min.js"></script>
</head><body><div id="chart"></div>
<script>
const O = ${opts};
const t0 = performance.now();
const report = (event, extra) => console.log('PROBE ' + JSON.stringify({label: O.label, event, ms: Math.round(performance.now() - t0), epoch: Date.now(), ...extra}));
window.addEventListener('error', e => report('error', {message: String(e.message)}));
window.addEventListener('unhandledrejection', e => report('error', {message: String(e.reason && (e.reason.message || e.reason))}));
report('start', {origin: String(window.origin), scichartLoaded: typeof SciChart !== 'undefined', storageShimmed: !!window.__storageShimmed});

// Minimal MCP Apps bridge: ui/initialize, then listen for A2UI data-model updates.
let nextId = 1;
const send = msg => window.parent.postMessage({jsonrpc: '2.0', ...msg}, '*');
window.addEventListener('message', ev => {
  const m = ev.data;
  if (!m || m.jsonrpc !== '2.0') return;
  if (m.id === 1 && (m.result || m.error)) {
    report('bridge-initialized', {error: m.error ? m.error.message : undefined});
    send({method: 'ui/notifications/initialized', params: {}});
  }
  if (m.method === 'ui/notifications/data-model-update') {
    const v = m.params && m.params.value;
    const bytes = JSON.stringify(m.params).length;
    report('data-received', {key: m.params.key, bytes, points: v && v.x ? v.x.length : undefined});
    if (v && v.x) {
      if (window.__setData) window.__setData(v.x, v.y); else window.__pending = v;
    }
  }
});
send({id: nextId++, method: 'ui/initialize', params: {
  protocolVersion: '2026-01-26',
  appInfo: {name: 'scichart-probe', version: '0.0.1'},
  appCapabilities: {}
}});

async function main() {
  const {SciChartSurface, NumericAxis, FastLineRenderableSeries, XyDataSeries, ZoomPanModifier, MouseWheelZoomModifier} = SciChart;
  SciChartSurface.loadWasmFromCDN();
  const {sciChartSurface, wasmContext} = await SciChartSurface.create('chart');
  report('surface-created');
  sciChartSurface.xAxes.add(new NumericAxis(wasmContext));
  sciChartSurface.yAxes.add(new NumericAxis(wasmContext));
  const ds = new XyDataSeries(wasmContext, {isSorted: true, containsNaN: false});
  sciChartSurface.renderableSeries.add(new FastLineRenderableSeries(wasmContext, {dataSeries: ds, stroke: '#50C7E0'}));
  sciChartSurface.chartModifiers.add(new ZoomPanModifier(), new MouseWheelZoomModifier());
  const firstFrame = () => new Promise(r => {
    const sub = sciChartSurface.rendered.subscribe(() => { sciChartSurface.rendered.unsubscribe(sub); r(); });
  });
  window.__setData = async (x, y) => {
    const tA = performance.now();
    ds.clear();
    ds.appendRange(Float64Array.from(x), Float64Array.from(y));
    sciChartSurface.zoomExtents();
    await firstFrame();
    report('data-drawn', {points: x.length, drawMs: Math.round(performance.now() - tA)});
  };
  if (window.__pending) { const v = window.__pending; window.__pending = null; await window.__setData(v.x, v.y); }
  if (O.dataMode === 'bound' && O.echoPoints) {
    // App -> host: write a slice of the data back to the data model (e.g. a user's selection).
    const k = O.echoPoints;
    send({method: 'ui/notifications/data-model-change', params: {key: 'selection', value: {x: Array.from({length: k}, (_, i) => i), y: Array.from({length: k}, (_, i) => i * 0.5)}}});
    report('echo-sent', {points: k, bytes: JSON.stringify({x: Array.from({length: k}, (_, i) => i), y: Array.from({length: k}, (_, i) => i * 0.5)}).length});
  }
  if (O.dataMode === 'self') {
    const n = O.points || 100000;
    const x = new Float64Array(n), y = new Float64Array(n);
    let v = 0;
    for (let i = 0; i < n; i++) { v += Math.random() - 0.5; x[i] = i; y[i] = v; }
    await window.__setData(x, y);
  }
  // Licence state as the library sees it (best effort; property names may differ by version).
  const wm = document.querySelector('#chart [class*="watermark" i], #chart a[href*="scichart.com"]');
  report('ready', {watermarkOrLicenceLink: !!wm, location: String(location.href).slice(0, 40)});
}
main().catch(e => report('error', {message: String(e && (e.message || e))}));
</script></body></html>`;
}

/** CSP allowlists the chart app needs: scripts and WASM from the CDN. */
export const chartAppCsp = {
  resourceDomains: [CDN],
  connectDomains: [CDN],
};
