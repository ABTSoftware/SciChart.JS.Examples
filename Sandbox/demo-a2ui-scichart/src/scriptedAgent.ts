/**
 * A scripted stand-in for an AI agent. A real agent would send these A2UI 1.0 messages over its
 * transport (A2A, MCP, SSE, ...); here they are sent straight to the renderer's MessageProcessor
 * so the demo runs with no backend and no model calls.
 *
 * The script:
 *  1. creates a surface with a title and a status line bound to the data model;
 *  2. adds a SciChartLive chart (route 1) with 1,000,000 points from the data model;
 *  3. streams 1,000 new points every 50 ms with the appendData catalog function;
 *  4. adds two charts whose code an agent wrote, each running in an McpApp sandbox (route 2).
 */
import type {MessageProcessor} from '@a2ui/web_core';
import {basicCatalog} from '@a2ui/web_core/catalogs/basic/v1';
import {MCP_CATALOG_ID} from '@a2ui/catalog-mcp';
import type {ReactCatalogComponent} from '@a2ui/react';
import {SCICHART_CATALOG_ID} from './scichartCatalog';
import {sandboxChartCsp, sandboxChartHtml} from './sandboxChart';
import {plateTemperatures, randomWalk, vibration} from './data';
import vibrationAlarms from './agentCharts/vibrationAlarms.js?raw';
import plateHeatmap from './agentCharts/plateHeatmap.js?raw';

type Message = Record<string, unknown>;
export type MessageLog = (message: Message) => void;

export const DEMO_SURFACE = 'dashboard';
const SURFACE = DEMO_SURFACE;
const STREAM_BATCH = 1000;
const STREAM_INTERVAL_MS = 50;
const STREAM_MAX_POINTS = 5_000_000;

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

const agentCharts = [
  {
    id: 'vibration',
    question: 'Where does the vibration exceed the 3.0 mm/s alarm limit? Make those points stand out.',
    code: vibrationAlarms,
    data: vibration(),
  },
  {
    id: 'plate',
    question: 'Show the temperature field over the plate as a heatmap with a colour legend.',
    code: plateHeatmap,
    data: plateTemperatures(),
  },
];

export async function runAgent(processor: MessageProcessor<ReactCatalogComponent>, log: MessageLog) {
  const send = async (message: Message) => {
    log(message);
    return processor.processMessagesAsync([{version: '1.0', ...message}] as never);
  };
  const setStatus = (text: string) => send({updateDataModel: {surfaceId: SURFACE, path: '/status', value: text}});

  // 1. A surface with a title and a status line.
  await send({
    createSurface: {
      surfaceId: SURFACE,
      catalogId: basicCatalog.id,
      dataModel: {status: 'Agent: building the dashboard…'},
      components: [
        {id: 'root', component: 'Column', children: ['title', 'status'], align: 'stretch'},
        {id: 'title', component: 'Text', text: 'SciChart.js on A2UI 1.0: live data with a catalog function, plus charts written by an agent'},
        {id: 'status', component: 'Text', text: {'@path': '/status'}},
      ],
    },
  });
  await sleep(1500);

  // 2. A route 1 chart, filled from the data model.
  await setStatus('Agent: adding a live chart (SciChartLive, built on scichart-react) with 1,000,000 points…');
  const series = randomWalk(1_000_000);
  await send({updateDataModel: {surfaceId: SURFACE, path: '/series', value: series}});
  await send({
    updateComponents: {
      surfaceId: SURFACE,
      components: [
        {id: 'root', component: 'Column', children: ['title', 'status', 'live'], align: 'stretch'},
        {id: 'live', component: 'SciChartLive', '@catalogId': SCICHART_CATALOG_ID, data: {'@path': '/series'}},
      ],
    },
  });
  await sleep(2000);

  // 3. Stream new points with the appendData catalog function, in the background.
  void stream(send, setStatus, series.x.length, series.y[series.y.length - 1]);
  await sleep(5000);

  // 4. Route 2: charts whose code the agent wrote, each in its own McpApp sandbox.
  const children: string[] = [];
  const components: Message[] = [];
  for (const chart of agentCharts) {
    children.push(`${chart.id}Question`, chart.id);
    components.push(
      {id: `${chart.id}Question`, component: 'Text', text: `Question to the agent: “${chart.question}” (chart code written by the agent, running in an McpApp sandbox)`},
      {
        id: chart.id,
        component: 'McpApp',
        '@catalogId': MCP_CATALOG_ID,
        title: chart.question,
        htmlContent: sandboxChartHtml(chart.code, chart.data),
        csp: sandboxChartCsp,
      },
    );
  }
  await send({
    updateComponents: {
      surfaceId: SURFACE,
      components: [{id: 'root', component: 'Column', children: ['title', 'status', 'live', ...children], align: 'stretch'}, ...components],
    },
  });
}

async function stream(send: (m: Message) => Promise<unknown>, setStatus: (t: string) => Promise<unknown>, x0: number, y0: number) {
  let calls = 0;
  let count = x0;
  while (count < STREAM_MAX_POINTS) {
    const next = randomWalk(STREAM_BATCH, x0, y0);
    x0 += STREAM_BATCH;
    y0 = next.y[next.y.length - 1];
    const responses = (await send({
      callRendererFunction: {
        surfaceId: SURFACE,
        functionCallId: `append${calls++}`,
        callFunction: {'@call': 'appendData', catalogId: SCICHART_CATALOG_ID, args: {chartId: 'live', ...next}},
      },
    })) as {rendererFunctionResponse?: {value?: number}}[];
    count = responses?.[0]?.rendererFunctionResponse?.value ?? count + STREAM_BATCH;
    if (calls % 10 === 0) void setStatus(`Agent: streaming with appendData (an A2UI 1.0 function call): ${count.toLocaleString()} points`);
    await sleep(STREAM_INTERVAL_MS);
  }
  await setStatus(`Agent: finished streaming at ${count.toLocaleString()} points`);
}
