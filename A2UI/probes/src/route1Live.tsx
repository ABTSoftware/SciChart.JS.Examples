/**
 * Route 1 pieces for probes P1 (lifecycle) and P2 (live data):
 *  - SciChartLive: a scichart-react catalog component whose data is bound to the A2UI data model.
 *    Every data-model update replaces the whole array, so the chart is cleared and refilled.
 *  - appendData: a catalog function (agent only) that appends points to a live chart by component
 *    id, which is what A2UI's replace-only data model cannot express.
 */
import {useEffect, useRef} from 'react';
import {z} from 'zod';
import {type ComponentApi, createFunctionImplementation} from '@a2ui/web_core';
import {DynamicValueSchema} from '@a2ui/web_core/v1_0';
import {createComponentImplementation} from '@a2ui/react';
import {SciChartReact} from 'scichart-react';
import {SciChartSurface, NumericAxis, FastLineRenderableSeries, XyDataSeries, type TSciChart} from 'scichart';

interface LiveChart {
  surface: SciChartSurface;
  ds: XyDataSeries;
  wasm: TSciChart;
}

/** Live charts by A2UI component id. A real package would key by surface id too. */
export const liveCharts = new Map<string, LiveChart>();
/** Every surface ever created, to check that deleting the A2UI surface disposes the chart (P1). */
export const allSurfaces: SciChartSurface[] = [];

/** Send-to-drawn latencies for P2, in ms. */
export const latencies: number[] = [];
export const pending = {sentAt: 0};

const liveApi = {
  name: 'SciChartLive',
  schema: z.object({data: DynamicValueSchema.optional(), append: DynamicValueSchema.optional()}),
} satisfies ComponentApi;

export const liveChart = createComponentImplementation(liveApi, ({props, context}) => {
  const id = context.componentModel.id;
  const data = props.data as {x: number[]; y: number[]; chunks?: Record<string, {x: number[]; y: number[]}>} | undefined;
  const ready = useRef(false);
  const chunksApplied = useRef(0);
  const lastData = useRef<{len: number; last: number} | null>(null);

  useEffect(() => {
    const c = liveCharts.get(id);
    if (!c || !data?.x) return;
    if (data.chunks) {
      // Append convention: the agent writes each batch to /series/chunks/<n>; apply only new ones.
      const keys = Object.keys(data.chunks).map(Number).sort((a, b) => a - b);
      for (const k of keys) {
        if (k < chunksApplied.current) continue;
        c.ds.appendRange(data.chunks[k].x, data.chunks[k].y);
        chunksApplied.current = k + 1;
      }
      c.surface.zoomExtents();
      return;
    }
    // Replace semantics: the data model hands us the whole array every time. The resolved prop can
    // be a new object on every render, so reload only when the series itself has changed.
    const sig = {len: data.x.length, last: data.y[data.y.length - 1]};
    if (lastData.current && lastData.current.len === sig.len && lastData.current.last === sig.last) return;
    lastData.current = sig;
    c.ds.clear();
    c.ds.appendRange(data.x, data.y);
    c.surface.zoomExtents();
  }, [data, id]);

  const batch = props.append as {x: number[]; y: number[]} | undefined;
  useEffect(() => {
    const c = liveCharts.get(id);
    if (!c || !batch?.x) return;
    // Append convention over replace: the agent replaces /latest with each new batch.
    c.ds.appendRange(batch.x, batch.y);
    c.surface.zoomExtents();
  }, [batch, id]);

  return (
    <div style={{height: 300}}>
      <SciChartReact
        style={{width: '100%', height: '100%'}}
        initChart={async (root: string | HTMLDivElement) => {
          const {sciChartSurface, wasmContext} = await SciChartSurface.create(root);
          sciChartSurface.xAxes.add(new NumericAxis(wasmContext));
          sciChartSurface.yAxes.add(new NumericAxis(wasmContext));
          const ds = new XyDataSeries(wasmContext, {isSorted: true, containsNaN: false});
          sciChartSurface.renderableSeries.add(new FastLineRenderableSeries(wasmContext, {dataSeries: ds, stroke: '#50C7E0'}));
          liveCharts.set(id, {surface: sciChartSurface, ds, wasm: wasmContext});
          allSurfaces.push(sciChartSurface);
          sciChartSurface.rendered.subscribe(() => {
            if (pending.sentAt) {
              latencies.push(performance.now() - pending.sentAt);
              pending.sentAt = 0;
            }
            if (!ready.current) {
              ready.current = true;
              window.dispatchEvent(new CustomEvent('probe-chart-ready', {detail: id}));
            }
          });
          if (data?.x) {
            ds.appendRange(data.x, data.y);
            lastData.current = {len: data.x.length, last: data.y[data.y.length - 1]};
          }
          return {sciChartSurface};
        }}
      />
    </div>
  );
});

export const appendData = createFunctionImplementation(
  {
    name: 'appendData',
    returnType: 'number',
    allowedCallers: 'agentOnly',
    description: 'Append points to a live chart, by the chart component id.',
    schema: z.object({chartId: z.string(), x: z.array(z.number()), y: z.array(z.number())}),
  },
  args => {
    const c = liveCharts.get(args.chartId);
    if (!c) throw new Error(`No live chart ${args.chartId}`);
    c.ds.appendRange(args.x, args.y);
    c.surface.zoomExtents();
    return c.ds.count();
  },
);
