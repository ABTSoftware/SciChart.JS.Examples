(async () => {
  const {
    SciChartSurface, NumericAxis, FastColumnRenderableSeries, XyDataSeries,
    FastErrorBarsRenderableSeries, HlcDataSeries, EErrorMode, EDataPointWidthMode,
    NumberRange, EAxisAlignment, EHorizontalTextPosition, EVerticalTextPosition,
    Thickness, SciChartJsNavyTheme
  } = SciChart;

  await SciChartSurface.loadWasmFromCDN();

  const batches = window.DATA.batches;
  const names = batches.map(b => b.name);
  const xValues = batches.map((_, i) => i);
  const means = batches.map(b => b.mean);
  const highs = batches.map(b => b.mean + b.sd);
  const lows = batches.map(b => b.mean - b.sd);

  const { sciChartSurface, wasmContext } = await SciChartSurface.create("chart", {
    theme: new SciChartJsNavyTheme(),
    title: "Mean Yield by Batch (error bars = ±1 SD)",
    titleStyle: { fontSize: 18 }
  });

  const xAxis = new NumericAxis(wasmContext, {
    axisTitle: "Batch",
    autoTicks: false,
    majorDelta: 1,
    minorDelta: 1,
    drawMinorGridLines: false,
    drawMajorGridLines: false,
    visibleRange: new NumberRange(-0.6, batches.length - 0.4)
  });
  xAxis.labelProvider.formatLabel = (v) => {
    const i = Math.round(v);
    return Math.abs(v - i) < 1e-6 && i >= 0 && i < names.length ? names[i] : "";
  };
  xAxis.labelProvider.formatCursorLabel = xAxis.labelProvider.formatLabel;
  sciChartSurface.xAxes.add(xAxis);

  const maxHigh = Math.max(...highs);
  const minLow = Math.min(...lows);
  const yMin = Math.min(0, minLow * 1.1);
  sciChartSurface.yAxes.add(new NumericAxis(wasmContext, {
    axisTitle: "Mean yield",
    axisAlignment: EAxisAlignment.Left,
    visibleRange: new NumberRange(yMin, maxHigh * 1.12),
    labelPrecision: 1
  }));

  sciChartSurface.renderableSeries.add(new FastColumnRenderableSeries(wasmContext, {
    dataSeries: new XyDataSeries(wasmContext, { xValues, yValues: means, dataSeriesName: "Mean" }),
    fill: "#4C8BF5AA",
    stroke: "#4C8BF5",
    strokeThickness: 2,
    dataPointWidth: 0.6,
    dataLabels: {
      horizontalTextPosition: EHorizontalTextPosition.Right,
      verticalTextPosition: EVerticalTextPosition.Above,
      style: { fontFamily: "Arial", fontSize: 13, padding: new Thickness(0, 0, 4, 6) },
      color: "#FFFFFF",
      precision: 1
    }
  }));

  sciChartSurface.renderableSeries.add(new FastErrorBarsRenderableSeries(wasmContext, {
    dataSeries: new HlcDataSeries(wasmContext, {
      xValues, yValues: means, highValues: highs, lowValues: lows, dataSeriesName: "±1 SD"
    }),
    errorMode: EErrorMode.Both,
    stroke: "#FFFFFF",
    strokeThickness: 2,
    dataPointWidthMode: EDataPointWidthMode.Absolute,
    dataPointWidth: 24
  }));

  window.chartReady(sciChartSurface);
})();
