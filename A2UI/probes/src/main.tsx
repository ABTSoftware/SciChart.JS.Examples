/**
 * Probe host. Renders A2UI 1.0 surfaces with the React renderer and either:
 *  - route 1: SciChart.js charts as native catalog components built on scichart-react, or
 *  - route 2: SciChart.js charts as code running inside the MCP catalog's McpApp sandbox.
 *
 * Select a probe with the query string:
 *   ?probe=p4                 one McpApp chart, 100k points generated inside the frame
 *   ?probe=p5&n=8             n McpApp charts (route 2)
 *   ?probe=p5r1&n=8           n scichart-react catalog charts (route 1)
 *   ?probe=p6&points=100000   McpApp chart fed from the A2UI data model (host -> frame)
 * Every measurement is logged as console.log("PROBE {...}").
 */
import {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {z} from 'zod';
import {MessageProcessor, Catalog, type ComponentApi} from '@a2ui/web_core';
import {DynamicNumberSchema} from '@a2ui/web_core/v1_0';
import {basicCatalog} from '@a2ui/web_core/catalogs/basic/v1';
import {A2uiSurface, createComponentImplementation, type ReactCatalogComponent} from '@a2ui/react';
import {mcpCatalog, MCP_CATALOG_ID} from '@a2ui/catalog-mcp';
import {SciChartReact} from 'scichart-react';
import {
  SciChartSurface,
  NumericAxis,
  FastLineRenderableSeries,
  XyDataSeries,
  ZoomPanModifier,
  MouseWheelZoomModifier,
} from 'scichart';
import {chartAppHtml, chartAppCsp} from './chartApp';
import {p9AppHtml} from './p9App';
// @ts-expect-error plain ES module shared with the Node generator
import {questions} from '../p9/questions.mjs';
import {liveChart, appendData, liveCharts, allSurfaces, latencies, pending} from './route1Live';

const t0 = performance.now();
const report = (label: string, event: string, extra: Record<string, unknown> = {}) =>
  console.log('PROBE ' + JSON.stringify({label, event, ms: Math.round(performance.now() - t0), epoch: Date.now(), ...extra}));

const params = new URLSearchParams(location.search);
const probe = params.get('probe') ?? 'p4';
const n = Number(params.get('n') ?? 1);
const points = Number(params.get('points') ?? 100000);
const shimStorage = params.get('shim') === '1'; // only needed for scichart <= 6.0.18
const echoPoints = Number(params.get('echo') ?? 0);
const version = params.get('ver') ?? undefined;

SciChartSurface.loadWasmFromCDN();

// ---- Route 1: a SciChart chart as a native A2UI catalog component (scichart-react) ----
const SCICHART_CATALOG_ID = 'https://scichart.com/a2ui/probe/catalog.json';
const lineChartApi = {
  name: 'SciChartLine',
  schema: z.object({points: DynamicNumberSchema.optional()}),
} satisfies ComponentApi;

let route1Count = 0;
const lineChart = createComponentImplementation(lineChartApi, ({props, context}) => {
  const count = typeof props.points === 'number' ? props.points : 100000;
  const label = `r1-${context.componentModel.id}`;
  return (
    <div style={{height: 300}}>
      <SciChartReact
        style={{width: '100%', height: '100%'}}
        initChart={async (root: string | HTMLDivElement) => {
          const tA = performance.now();
          const {sciChartSurface, wasmContext} = await SciChartSurface.create(root);
          sciChartSurface.xAxes.add(new NumericAxis(wasmContext));
          sciChartSurface.yAxes.add(new NumericAxis(wasmContext));
          const x = new Float64Array(count);
          const y = new Float64Array(count);
          let v = 0;
          for (let i = 0; i < count; i++) {
            v += Math.random() - 0.5;
            x[i] = i;
            y[i] = v;
          }
          const ds = new XyDataSeries(wasmContext, {isSorted: true, containsNaN: false});
          ds.appendRange(x, y);
          sciChartSurface.renderableSeries.add(new FastLineRenderableSeries(wasmContext, {dataSeries: ds, stroke: '#50C7E0'}));
          sciChartSurface.chartModifiers.add(new ZoomPanModifier(), new MouseWheelZoomModifier());
          const sub = () => {
            sciChartSurface.rendered.unsubscribe(sub);
            route1Count++;
            report(label, 'ready', {points: count, chartMs: Math.round(performance.now() - tA), readyCharts: route1Count});
          };
          sciChartSurface.rendered.subscribe(sub);
          return {sciChartSurface};
        }}
      />
    </div>
  );
});
const scichartCatalog = new Catalog<ReactCatalogComponent>(SCICHART_CATALOG_ID, '1.0', [lineChart, liveChart], [appendData]);

// ---- Messages for each probe ----
const BASIC_ID = basicCatalog.id;
type Msg = Record<string, unknown>;

function walk(count: number, start = 0, v0 = 0) {
  const x: number[] = [];
  const y: number[] = [];
  let v = v0;
  for (let i = 0; i < count; i++) {
    v += Math.random() - 0.5;
    x.push(start + i);
    y.push(v);
  }
  return {x, y};
}

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const nextReady = () => new Promise<void>(r => window.addEventListener('probe-chart-ready', () => r(), {once: true}));
const heapMB = () => Math.round(((performance as unknown as {memory?: {usedJSHeapSize: number}}).memory?.usedJSHeapSize ?? 0) / 1e6);

/** P1: create and delete a surface holding a scichart-react chart, many times. */
async function runP1(p: MessageProcessor<ReactCatalogComponent>) {
  const cycles = Number(params.get('cycles') ?? 100);
  await sleep(500); // let the App subscribe to surface creation first
  const heap0 = heapMB();
  const t = performance.now();
  for (let i = 0; i < cycles; i++) {
    const sid = `p1-${i}`;
    const ready = nextReady();
    p.processMessages([{version: '1.0', createSurface: {surfaceId: sid, catalogId: BASIC_ID, dataModel: walk(1000),
      components: [{id: 'root', component: 'Column', children: ['c'], align: 'stretch'},
        {id: 'c', component: 'SciChartLive', '@catalogId': SCICHART_CATALOG_ID, data: {'@path': '/'}}]}}] as never);
    await ready;
    p.processMessages([{version: '1.0', deleteSurface: {surfaceId: sid}}] as never);
    await sleep(20);
  }
  await sleep(1500);
  const alive = allSurfaces.filter(s => !s.isDeleted).length;
  report('host', 'p1-result', {cycles, created: allSurfaces.length, notDeleted: alive, heapStartMB: heap0, heapEndMB: heapMB(), totalMs: Math.round(performance.now() - t)});
}

/** P2: live data at `rate` updates per second, `batch` new points each, for `secs` seconds. */
async function runP2(p: MessageProcessor<ReactCatalogComponent>) {
  const mode = params.get('mode') ?? 'replace';
  const rate = Number(params.get('rate') ?? 10);
  const batch = Number(params.get('batch') ?? 100);
  const secs = Number(params.get('secs') ?? 10);
  await sleep(1500);
  const sid = `probe-${probe}`;
  const series = walk(points);
  let busy = 0;
  let bytes = 0;
  const ticks = rate * secs;
  const burst = Number(params.get('burst') ?? 1); // messages sent back-to-back per tick
  const t = performance.now();
  for (let i = 0; i < ticks; i++) {
    const next = walk(batch, series.x.length, series.y[series.y.length - 1]);
    const tA = performance.now();
    pending.sentAt = tA;
    if (mode === 'latest') {
      const msg = {version: '1.0', updateDataModel: {surfaceId: sid, path: '/latest', value: next}};
      bytes += JSON.stringify(msg).length;
      p.processMessages([msg] as never);
    } else if (mode === 'child') {
      series.x.push(...next.x);
      series.y.push(...next.y);
      p.processMessages([{version: '1.0', updateDataModel: {surfaceId: sid, path: '/series/y', value: series.y.slice()}},
        {version: '1.0', updateDataModel: {surfaceId: sid, path: '/series/x', value: series.x.slice()}}] as never);
    } else if (mode === 'chunks') {
      const msg = {version: '1.0', updateDataModel: {surfaceId: sid, path: `/series/chunks/${i}`, value: next}};
      bytes += JSON.stringify(msg).length;
      p.processMessages([msg] as never);
    } else if (mode === 'replace') {
      series.x.push(...next.x);
      series.y.push(...next.y);
      const msg = {version: '1.0', updateDataModel: {surfaceId: sid, path: '/series', value: {x: series.x.slice(), y: series.y.slice()}}};
      bytes += JSON.stringify(msg).length;
      p.processMessages([msg] as never);
    } else {
      const msg = {version: '1.0', callRendererFunction: {surfaceId: sid, functionCallId: `f${i}`,
        callFunction: {'@call': 'appendData', catalogId: SCICHART_CATALOG_ID, args: {chartId: 'chart0', x: next.x, y: next.y}}}};
      bytes += JSON.stringify(msg).length;
      const res = await p.processMessagesAsync([msg] as never);
      if (i === 0) report('host', 'p2-first-response', {res: JSON.stringify(res).slice(0, 200)});
    }
    busy += performance.now() - tA;
    await sleep(Math.max(0, 1000 / rate - (performance.now() - tA)));
  }
  await sleep(500);
  const sorted = latencies.slice().sort((a, b) => a - b);
  const pct = (q: number) => Math.round(sorted[Math.floor(q * (sorted.length - 1))] ?? -1);
  report('host', 'p2-result', {mode, startPoints: points, endPoints: liveCharts.get('chart0')?.ds.count(), rate, batch,
    ticks, achievedRate: Math.round((ticks / (performance.now() - t)) * 1000 * 10) / 10,
    hostBusyMsPerTick: Math.round((busy / ticks) * 10) / 10, wireKBPerTick: Math.round(bytes / ticks / 1024),
    drawLatencyMsP50: pct(0.5), drawLatencyMsP95: pct(0.95)});
}

/**
 * Demo for the video: a scripted "agent" builds an A2UI surface step by step.
 *  1. a status line bound to the data model
 *  2. a route 1 SciChart live chart (scichart-react), filled with 1M points, then streamed
 *     with the catalog function appendData through callRendererFunction (A2UI 1.0)
 *  3. two charts whose code Claude wrote, running in McpApp sandboxes (route 2)
 */
async function runDemo(p: MessageProcessor<ReactCatalogComponent>) {
  const sid = 'demo';
  const picks = (params.get('charts') ?? 'guidance/q03-anomaly,guidance/q09-heatmap').split(',');
  await sleep(600);
  const status = (text: string) => p.processMessages([{version: '1.0', updateDataModel: {surfaceId: sid, path: '/status', value: text}}] as never);
  p.processMessages([{version: '1.0', createSurface: {surfaceId: sid, catalogId: BASIC_ID, dataModel: {status: 'Agent: building the dashboard…', series: walk(1)},
    components: [{id: 'root', component: 'Column', children: ['title', 'status'], align: 'stretch'},
      {id: 'title', component: 'Text', text: 'SciChart.js on A2UI 1.0: live data with appendData, plus charts written by Claude'},
      {id: 'status', component: 'Text', text: {'@path': '/status'}}]}}] as never);
  await sleep(1500);
  status('Agent: adding a live chart (scichart-react catalog component) with 1,000,000 points…');
  const big = walk(1000000);
  p.processMessages([{version: '1.0', updateDataModel: {surfaceId: sid, path: '/series', value: big}},
    {version: '1.0', updateComponents: {surfaceId: sid, components: [
      {id: 'root', component: 'Column', children: ['title', 'status', 'live'], align: 'stretch'},
      {id: 'live', component: 'SciChartLive', '@catalogId': SCICHART_CATALOG_ID, data: {'@path': '/series'}}]}}] as never);
  await sleep(2000);
  // Stream with appendData: 1,000 points every 50 ms.
  let n = 0;
  let last = big.y[big.y.length - 1];
  let x0 = big.x.length;
  let streaming = true;
  (async () => {
    while (streaming) {
      const next = walk(1000, x0, last);
      x0 += 1000;
      last = next.y[next.y.length - 1];
      const r = await p.processMessagesAsync([{version: '1.0', callRendererFunction: {surfaceId: sid, functionCallId: `a${n++}`,
        callFunction: {'@call': 'appendData', catalogId: SCICHART_CATALOG_ID, args: {chartId: 'live', ...next}}}}] as never);
      const count = (r as unknown as {rendererFunctionResponse?: {value?: number}}[])[0]?.rendererFunctionResponse?.value;
      if (n % 10 === 0) status(`Agent: streaming with appendData (A2UI 1.0 function call): ${count?.toLocaleString()} points`);
      await sleep(50);
    }
  })();
  await sleep(5000);
  // Add the Claude-written charts, each in its own McpApp sandbox.
  const ids: string[] = [];
  const comps: Msg[] = [];
  for (const [i, pick] of picks.entries()) {
    const [arm, qid] = pick.split('/');
    const q = (questions as {id: string; question: string; gen: string}[]).find(x => x.id === qid)!;
    const code = await (await fetch(`/p9/${arm}/${qid}.js`)).text();
    ids.push(`gq${i}`, `gen${i}`);
    comps.push({id: `gq${i}`, component: 'Text', text: `Question to the agent: “${q.question}” (code written by Claude, running in an McpApp sandbox)`},
      {id: `gen${i}`, component: 'McpApp', '@catalogId': MCP_CATALOG_ID, title: q.question, htmlContent: p9AppHtml({label: `demo-${qid}`, gen: q.gen, code}), csp: chartAppCsp});
  }
  p.processMessages([{version: '1.0', updateComponents: {surfaceId: sid, components: [
    {id: 'root', component: 'Column', children: ['title', 'status', 'live', ...ids], align: 'stretch'}, ...comps]}}] as never);
  report('host', 'demo-charts-added');
  await sleep(20000);
  streaming = false;
  report('host', 'demo-done');
}

/** P9: load one generated chart (arm, question) into an McpApp on an A2UI surface. */
async function runP9(p: MessageProcessor<ReactCatalogComponent>) {
  await sleep(300);
  const arm = params.get('arm') ?? 'none';
  const qid = params.get('q') ?? 'q01-trend';
  const q = (questions as {id: string; question: string; gen: string}[]).find(x => x.id === qid)!;
  const res = await fetch(`/p9/${arm}/${qid}.js`);
  if (!res.ok) {
    report('p9', 'no-code', {arm, qid});
    return;
  }
  const code = await res.text();
  const sid = `p9-${arm}-${qid}`;
  p.processMessages([{version: '1.0', createSurface: {surfaceId: sid, catalogId: BASIC_ID, components: [
    {id: 'root', component: 'Column', children: ['q', 'chart'], align: 'stretch'},
    {id: 'q', component: 'Text', text: `${q.question}  [${arm === 'guidance' ? 'with SciChart guidance' : 'no tools'}]`},
    {id: 'chart', component: 'McpApp', '@catalogId': MCP_CATALOG_ID, title: q.question,
      htmlContent: p9AppHtml({label: `p9-${arm}-${qid}`, gen: q.gen, code}), csp: chartAppCsp}]}}] as never);
}

function surfaceMessages(): Msg[] {
  if (probe === 'p9' || probe === 'demo') return [];
  const sid = `probe-${probe}`;
  const ids = Array.from({length: n}, (_, i) => `chart${i}`);
  const header = {id: 'title', component: 'Text', text: `### Probe ${probe} (n=${n}, points=${points})`};
  let charts: Msg[] = [];
  let dataModel: Msg = {};

  if (probe === 'p4' || probe === 'p5') {
    charts = ids.map(id => ({
      id,
      component: 'McpApp',
      '@catalogId': MCP_CATALOG_ID,
      title: `SciChart ${id}`,
      htmlContent: chartAppHtml({label: `r2-${id}`, dataMode: 'self', points, shimStorage, version}),
      csp: chartAppCsp,
    }));
  } else if (probe === 'p5r1') {
    charts = ids.map(id => ({id, component: 'SciChartLine', '@catalogId': SCICHART_CATALOG_ID, points}));
  } else if (probe === 'p1') {
    return [];
  } else if (probe === 'p2') {
    const {x, y} = walk(points);
    dataModel = {series: {x, y}};
    charts = [{id: 'chart0', component: 'SciChartLive', '@catalogId': SCICHART_CATALOG_ID, data: {'@path': '/series'}, append: {'@path': '/latest'}}];
  } else if (probe === 'p6') {
    const x: number[] = [];
    const y: number[] = [];
    let v = 0;
    for (let i = 0; i < points; i++) {
      v += Math.random() - 0.5;
      x.push(i);
      y.push(Math.round(v * 1000) / 1000);
    }
    dataModel = {series: {x, y}, selection: null};
    report('host', 'data-model-built', {points, jsonBytes: JSON.stringify(dataModel).length});
    charts = [
      {
        id: 'chart0',
        component: 'McpApp',
        '@catalogId': MCP_CATALOG_ID,
        title: 'SciChart bound chart',
        htmlContent: chartAppHtml({label: 'r2-chart0', dataMode: 'bound', shimStorage, echoPoints}),
        csp: chartAppCsp,
        data: {paths: {series: '/series', selection: '/selection'}},
      },
    ];
  }

  return [
    {
      version: '1.0',
      createSurface: {
        surfaceId: sid,
        catalogId: BASIC_ID,
        dataModel,
        components: [{id: 'root', component: 'Column', children: ['title', ...ids], align: 'stretch'}, header, ...charts],
      },
    },
  ];
}

function App() {
  const [processor] = useState(() => {
    const p = new MessageProcessor<ReactCatalogComponent>(
      [basicCatalog as unknown as Catalog<ReactCatalogComponent>, mcpCatalog as unknown as Catalog<ReactCatalogComponent>, scichartCatalog],
      async action => report('host', 'action', {name: action.name}),
    );
    p.model.onSurfaceCreated.subscribe(s => {
      s.onError.subscribe(err => report('host', 'surface-error', {err: JSON.stringify(err).slice(0, 300)}));
    });
    const tA = performance.now();
    try {
      p.processMessages(surfaceMessages() as Parameters<typeof p.processMessages>[0]);
    } catch (e) {
      report('host', 'process-error', {err: String((e as Error).message)});
    }
    report('host', 'messages-processed', {ms: Math.round(performance.now() - tA)});
    (window as unknown as {__probeProcessor?: unknown}).__probeProcessor = p;
    return p;
  });
  const [surfaces, setSurfaces] = useState(() => Array.from(processor.model.surfacesMap.values()));
  useEffect(() => {
    if (probe === 'p9') void runP9(processor);
    if (probe === 'demo') void runDemo(processor);
    if (probe === 'p1') void runP1(processor);
    if (probe === 'p2') void runP2(processor);
  }, [processor]);
  useEffect(() => {
    const sync = () => setSurfaces(Array.from(processor.model.surfacesMap.values()));
    const a = processor.onSurfaceCreated(sync);
    const b = processor.onSurfaceDeleted(sync);
    return () => {
      a.unsubscribe();
      b.unsubscribe();
    };
  }, [processor]);
  return (
    <div style={{padding: 12}}>
      {surfaces.map(s => (
        <A2uiSurface key={s.id} surface={s} />
      ))}
    </div>
  );
}

report('host', 'start', {probe, n, points});
// No StrictMode: its double initialisation in development would create every surface twice.
createRoot(document.getElementById('root')!).render(<App />);

// Report what arrives back in the host's data model from the sandboxed app (P6, app -> host).
setTimeout(() => {
  const s = (window as unknown as {__probeProcessor?: MessageProcessor<ReactCatalogComponent>}).__probeProcessor;
  const sel = s ? Array.from(s.model.surfacesMap.values())[0]?.dataModel.get('/selection') : undefined;
  report('host', 'selection-in-data-model', {points: (sel as {x?: unknown[]} | null)?.x?.length ?? 0});
}, 15000);
