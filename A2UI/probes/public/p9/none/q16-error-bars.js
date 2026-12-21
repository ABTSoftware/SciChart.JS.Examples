(async function () {
  await SciChart.SciChartSurface.loadWasmFromCDN();

  const {
    SciChartSurface, NumericAxis, NumberRange, XyDataSeries, HlcDataSeries,
    FastColumnRenderableSeries, FastErrorBarsRenderableSeries, EErrorMode,
    EErrorDirection, EAxisAlignment, SciChartJSLightTheme
  } = SciChart;

  const batches = window.DATA.batches;
  const names = batches.map(b => b.name);
  const xs = batches.map((_, i) => i);
  const means = batches.map(b => b.mean);
  const highs = batches.map(b => b.mean + b.sd);
  const lows = batches.map(b => b.mean - b.sd);

  const { sciChartSurface, wasmContext } = await SciChartSurface.create("chart", {
    theme: new SciChartJSLightTheme(),
    title: "Mean yield by batch (error bars: ±1 SD)",
    titleStyle: { fontSize: 18 }
  });

  // X axis: categorical batches
  const xAxis = new NumericAxis(wasmContext, {
    axisTitle: "Batch",
    axisAlignment: EAxisAlignment.Bottom,
    autoTicks: false,
    majorDelta: 1,
    minorDelta: 1,
    drawMinorGridLines: false,
    drawMajorGridLines: false,
    drawMinorTickLines: false,
    visibleRange: new NumberRange(-0.5, batches.length - 0.5)
  });
  xAxis.labelProvider.formatLabel = (v) => {
    const i = Math.round(v);
    return Math.abs(v - i) < 1e-6 && i >= 0 && i < names.length ? names[i] : "";
  };
  xAxis.labelProvider.formatCursorLabel = xAxis.labelProvider.formatLabel;
  sciChartSurface.xAxes.add(xAxis);

  // Y axis: zero-based for bars
  const maxHigh = Math.max(...highs);
  const minLow = Math.min(0, ...lows);
  const yAxis = new NumericAxis(wasmContext, {
    axisTitle: "Mean yield",
    axisAlignment: EAxisAlignment.Left,
    drawMinorGridLines: false,
    visibleRange: new NumberRange(minLow, maxHigh * 1.1)
  });
  sciChartSurface.yAxes.add(yAxis);

  // Columns: mean
  const columnSeries = new FastColumnRenderableSeries(wasmContext, {
    dataSeries: new XyDataSeries(wasmContext, {
      xValues: xs, yValues: means, dataSeriesName: "Mean yield"
    }),
    fill: "#4C78A8",
    stroke: "#3A5F86",
    strokeThickness: 1,
    dataPointWidth: 0.6
  });
  sciChartSurface.renderableSeries.add(columnSeries);

  // Error bars: ±1 SD
  const errorData = new HlcDataSeries(wasmContext, { dataSeriesName: "±1 SD" });
  errorData.appendRange(xs, means, highs, lows);
  const errorSeries = new FastErrorBarsRenderableSeries(wasmContext, {
    dataSeries: errorData,
    errorMode: EErrorMode.Both,
    errorDirection: EErrorDirection.Vertical,
    stroke: "#222222",
    strokeThickness: 2,
    dataPointWidth: 0.25
  });
  sciChartSurface.renderableSeries.add(errorSeries);

  window.chartReady(sciChartSurface);
})();
