/**
 * Route 1: SciChart.js as a native A2UI catalog component, built at deploy time on scichart-react.
 *
 *  - SciChartLive: a line chart whose initial data is bound to the A2UI data model. scichart-react
 *    creates the chart when A2UI mounts the component and deletes it when A2UI removes it.
 *  - appendData: a catalog function the agent calls (A2UI 1.0 `callRendererFunction`) to append
 *    points to a chart by its component id. The A2UI data model can only replace a value, so
 *    streaming through it would resend the whole series on every update; a function call sends
 *    only the new points.
 */
import {useEffect, useRef} from 'react';
import {z} from 'zod';
import {Catalog, createFunctionImplementation, type ComponentApi} from '@a2ui/web_core';
import {DynamicValueSchema} from '@a2ui/web_core/v1_0';
import {createComponentImplementation, type ReactCatalogComponent} from '@a2ui/react';
import {SciChartReact} from 'scichart-react';
import {
  EZoomState,
  FastLineRenderableSeries,
  MouseWheelZoomModifier,
  NumericAxis,
  SciChartJsNavyTheme,
  SciChartSurface,
  XyDataSeries,
  ZoomExtentsModifier,
  ZoomPanModifier,
} from 'scichart';

export const SCICHART_CATALOG_ID = 'https://scichart.com/a2ui/demo/catalog.json';

interface LiveChart {
  surface: SciChartSurface;
  dataSeries: XyDataSeries;
}

/** Live charts by A2UI component id, so appendData can find them. */
const liveCharts = new Map<string, LiveChart>();

type Series = {x: number[]; y: number[]};

const liveChartApi = {
  name: 'SciChartLive',
  schema: z.object({
    data: DynamicValueSchema.optional().describe('Initial series, {x: number[], y: number[]}, usually bound to the data model'),
    title: z.string().optional(),
  }),
} satisfies ComponentApi;

const liveChart = createComponentImplementation(liveChartApi, ({props, context}) => {
  const id = context.componentModel.id;
  const data = props.data as Series | undefined;
  const loaded = useRef<Series | undefined>(undefined);

  // If the agent replaces the bound series, reload the chart. A2UI hands the component the whole
  // array each time, so compare against what is already loaded before doing any work.
  useEffect(() => {
    const chart = liveCharts.get(id);
    if (!chart || !data?.x || data === loaded.current) return;
    loaded.current = data;
    chart.dataSeries.clear();
    chart.dataSeries.appendRange(data.x, data.y);
    chart.surface.zoomExtents();
  }, [data, id]);

  return (
    <SciChartReact
      style={{width: '100%', height: 320}}
      initChart={async (root: string | HTMLDivElement) => {
        const {sciChartSurface, wasmContext} = await SciChartSurface.create(root, {
          theme: new SciChartJsNavyTheme(),
          title: props.title as string | undefined,
          titleStyle: {fontSize: 16},
        });
        sciChartSurface.xAxes.add(new NumericAxis(wasmContext, {labelPrecision: 0}));
        sciChartSurface.yAxes.add(new NumericAxis(wasmContext));
        const dataSeries = new XyDataSeries(wasmContext, {isSorted: true, containsNaN: false});
        sciChartSurface.renderableSeries.add(new FastLineRenderableSeries(wasmContext, {dataSeries, stroke: '#50C7E0'}));
        // Drag to pan, wheel to zoom, double-click to go back to following the live data.
        sciChartSurface.chartModifiers.add(new ZoomPanModifier(), new MouseWheelZoomModifier(), new ZoomExtentsModifier());
        if (data?.x) {
          dataSeries.appendRange(data.x, data.y);
          loaded.current = data;
        }
        liveCharts.set(id, {surface: sciChartSurface, dataSeries});
        return {sciChartSurface};
      }}
      onDelete={() => {
        liveCharts.delete(id);
      }}
    />
  );
});

const appendData = createFunctionImplementation(
  {
    name: 'appendData',
    returnType: 'number',
    allowedCallers: 'agentOnly',
    description: 'Append points to a SciChartLive chart, by its component id. Returns the new point count.',
    schema: z.object({chartId: z.string(), x: z.array(z.number()), y: z.array(z.number())}),
  },
  args => {
    const chart = liveCharts.get(args.chartId);
    if (!chart) throw new Error(`No SciChartLive chart with id ${args.chartId}`);
    chart.dataSeries.appendRange(args.x, args.y);
    // Follow the new data unless the user has zoomed or panned.
    if (chart.surface.zoomState !== EZoomState.UserZooming) chart.surface.zoomExtents();
    return chart.dataSeries.count();
  },
);

export const scichartCatalog = new Catalog<ReactCatalogComponent>(SCICHART_CATALOG_ID, '1.0', [liveChart], [appendData]);
