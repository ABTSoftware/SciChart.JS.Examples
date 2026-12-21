(async function () {
  const {
    SciChartSurface,
    LogarithmicAxis,
    NumericAxis,
    NumberRange,
    EAutoRange,
    EAxisAlignment,
    XyDataSeries,
    FastLineRenderableSeries,
    ZoomPanModifier,
    MouseWheelZoomModifier,
    ZoomExtentsModifier,
    CursorModifier
  } = SciChart;

  SciChartSurface.loadWasmFromCDN();

  const { sciChartSurface, wasmContext } = await SciChartSurface.create("chart");

  const fmtFreq = (v) => {
    const n = (x) => String(Number(x.toPrecision(3)));
    if (v >= 1e6) return n(v / 1e6) + " MHz";
    if (v >= 1e3) return n(v / 1e3) + " kHz";
    return n(v) + " Hz";
  };

  const xAxis = new LogarithmicAxis(wasmContext, {
    logBase: 10,
    axisTitle: "Frequency",
    visibleRange: new NumberRange(1, 1e6),
    autoRange: EAutoRange.Never,
    axisAlignment: EAxisAlignment.Bottom
  });
  xAxis.labelProvider.formatLabel = fmtFreq;
  xAxis.labelProvider.formatCursorLabel = fmtFreq;
  sciChartSurface.xAxes.add(xAxis);

  const yAxis = new NumericAxis(wasmContext, {
    axisTitle: "Gain (dB)",
    growBy: new NumberRange(0.1, 0.1),
    autoRange: EAutoRange.Once,
    axisAlignment: EAxisAlignment.Left
  });
  yAxis.labelProvider.formatLabel = (v) => Number(v.toFixed(1)) + " dB";
  yAxis.labelProvider.formatCursorLabel = (v) => v.toFixed(2) + " dB";
  sciChartSurface.yAxes.add(yAxis);

  const dataSeries = new XyDataSeries(wasmContext, {
    xValues: DATA.freqHz,
    yValues: DATA.gainDb,
    dataSeriesName: "Gain",
    isSorted: true,
    containsNaN: false
  });

  sciChartSurface.renderableSeries.add(
    new FastLineRenderableSeries(wasmContext, {
      dataSeries,
      stroke: "#4FC3F7",
      strokeThickness: 2
    })
  );

  sciChartSurface.chartModifiers.add(
    new ZoomPanModifier(),
    new MouseWheelZoomModifier(),
    new ZoomExtentsModifier(),
    new CursorModifier({ showTooltip: true, showAxisLabels: true })
  );

  sciChartSurface.zoomExtentsY();

  window.chartReady(sciChartSurface);
})();
