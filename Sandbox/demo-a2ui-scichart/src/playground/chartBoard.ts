/**
 * The chart board: an A2UI surface the agent's charts are placed on, newest first.
 *
 * Every attempt at a chart gets a fresh McpApp component id and a fresh status path in the data model,
 * so a report from an earlier attempt can never be mistaken for the new one, and the host never has to
 * reload a live sandbox. The sandbox writes its report to its bound `status` key; we subscribe to that
 * path and hand the result back to the model.
 */
import type {MessageProcessor} from '@a2ui/web_core';
import {basicCatalog} from '@a2ui/web_core/catalogs/basic/v1';
import {MCP_CATALOG_ID} from '@a2ui/catalog-mcp';
import type {ReactCatalogComponent} from '@a2ui/react';
import {sandboxChartCsp, sandboxChartHtml, type ChartStatus} from '../sandboxChart';

export const BOARD_SURFACE = 'board';

/**
 * Each sandbox runs its own copy of SciChart.js. In our tests a page could start only about 8 of
 * them, and the scripted demo may use 2, so the board keeps at most 6.
 */
export const MAX_CHARTS = 6;
/** How long to wait for a sandbox to report before giving up. */
const REPORT_TIMEOUT_MS = 25000;

interface BoardChart {
  /** The id the model uses: chart1, chart2, ... */
  id: string;
  title: string;
  /** The current attempt's component id, e.g. chart1v2. */
  componentId: string;
  attempts: number;
}

type Processor = MessageProcessor<ReactCatalogComponent>;

export class ChartBoard {
  private charts: BoardChart[] = [];
  private nextNumber = 1;

  /** Called when a chart reports after its tool call has already given up waiting. */
  onLateReport?: (chart: string, status: ChartStatus) => void;

  constructor(private processor: Processor) {}

  private send(messages: Record<string, unknown>[]) {
    this.processor.processMessages(messages.map(m => ({version: '1.0', ...m})) as never);
  }

  private get surface() {
    return this.processor.model.surfacesMap.get(BOARD_SURFACE);
  }

  /** Create (or recreate) the empty board. */
  reset() {
    if (this.surface) this.send([{deleteSurface: {surfaceId: BOARD_SURFACE}}]);
    this.charts = [];
    this.nextNumber = 1;
    this.send([
      {
        createSurface: {
          surfaceId: BOARD_SURFACE,
          catalogId: basicCatalog.id,
          dataModel: {status: {}},
          components: [
            {id: 'root', component: 'Column', children: ['empty'], align: 'stretch'},
            {id: 'empty', component: 'Text', text: 'Charts the agent makes appear here, newest first.'},
          ],
        },
      },
    ]);
  }

  list() {
    return this.charts.map(c => ({id: c.id, title: c.title, attempts: c.attempts}));
  }

  /** Show a chart, or replace an existing one, and wait for its sandbox to report. */
  async show(args: {chart?: string; title: string; code: string; data: unknown}, signal?: AbortSignal): Promise<{chart: string} & (ChartStatus | {state: 'not-confirmed'; note: string})> {
    let chart = args.chart ? this.charts.find(c => c.id === args.chart) : undefined;
    if (args.chart && !chart) throw new Error(`There is no chart ${args.chart}. Existing charts: ${this.charts.map(c => c.id).join(', ') || 'none'}.`);
    if (!chart) {
      if (this.charts.length >= MAX_CHARTS) {
        throw new Error(`The board already has ${MAX_CHARTS} charts, the most it can hold. Replace one (pass its id as chart) or remove one first.`);
      }
      chart = {id: `chart${this.nextNumber++}`, title: args.title, componentId: '', attempts: 0};
      this.charts.unshift(chart);
    } else {
      // Move a replaced chart to the top, where it is on screen: browsers may not run off-screen frames.
      this.charts = [chart, ...this.charts.filter(c => c !== chart)];
    }
    chart.title = args.title;
    chart.attempts++;
    chart.componentId = `${chart.id}v${chart.attempts}`;
    const statusPath = `/status/${chart.componentId}`;

    const surface = this.surface;
    if (!surface) throw new Error('The chart board is not ready.');
    const report = new Promise<ChartStatus | {state: 'not-confirmed'; note: string}>(resolve => {
      const sub = surface.dataModel.subscribe<ChartStatus>(statusPath, value => {
        if (value && value.state) finish(value);
      });
      const chartId = chart.id;
      const timer = setTimeout(() => {
        finish({state: 'not-confirmed', note: 'The chart did not report back in time. It may still be loading, or the browser may have paused it because it is off screen. Do not rewrite it for this reason alone.'});
        // Keep listening, so the user still hears when it draws (e.g. after scrolling to it).
        const late = surface.dataModel.subscribe<ChartStatus>(statusPath, value => {
          if (value && value.state) {
            late.unsubscribe();
            this.onLateReport?.(chartId, value);
          }
        });
      }, REPORT_TIMEOUT_MS);
      const onAbort = () => finish({state: 'not-confirmed', note: 'Stopped by the user.'});
      signal?.addEventListener('abort', onAbort);
      function finish(v: ChartStatus | {state: 'not-confirmed'; note: string}) {
        clearTimeout(timer);
        sub.unsubscribe();
        signal?.removeEventListener('abort', onAbort);
        resolve(v);
      }
    });

    this.send([
      {updateDataModel: {surfaceId: BOARD_SURFACE, path: statusPath, value: null}},
      {
        updateComponents: {
          surfaceId: BOARD_SURFACE,
          components: [
            this.root(),
            {id: `${chart.componentId}Title`, component: 'Text', text: `${chart.id}: ${chart.title}`},
            {
              id: chart.componentId,
              component: 'McpApp',
              '@catalogId': MCP_CATALOG_ID,
              title: chart.title,
              htmlContent: sandboxChartHtml(args.code, args.data, {reportStatus: true}),
              csp: sandboxChartCsp,
              data: {paths: {status: statusPath}},
            },
          ],
        },
      },
    ]);
    return {chart: chart.id, ...(await report)};
  }

  remove(id: string) {
    const before = this.charts.length;
    this.charts = this.charts.filter(c => c.id !== id);
    if (this.charts.length === before) throw new Error(`There is no chart ${id}.`);
    this.send([{updateComponents: {surfaceId: BOARD_SURFACE, components: [this.root()]}}]);
  }

  private root() {
    const children = this.charts.flatMap(c => [`${c.componentId}Title`, c.componentId]);
    return {id: 'root', component: 'Column', children: children.length ? children : ['empty'], align: 'stretch'};
  }
}
