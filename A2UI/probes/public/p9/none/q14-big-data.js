(async () => {
  const {
    SciChartSurface,
    NumericAxis,
    XyDataSeries,
    FastLineRenderableSeries,
    MouseWheelZoomModifier,
    ZoomPanModifier,
    ZoomExtentsModifier,
    EAutoRange,
    EXyDirection,
    NumberRange,
    SciChartJsNavyTheme,
    EResamplingMode
  } = SciChart;

  SciChartSurface.loadWasmFromCDN();

  const { sciChartSurface, wasmContext } = await SciChartSurface.create("chart", {
    theme: new SciChartJsNavyTheme(),
    title: "Accelerometer — 1,000,000 samples (wheel: zoom, drag: pan, double-click: reset)",
    titleStyle: { fontSize: 16 }
  });

  const xAxis = new NumericAxis(wasmContext, {
    axisTitle: "Sample index",
    axisTitleStyle: { fontSize: 13 },
    labelPrecision: 0,
    autoRange: EAutoRange.Once
  });

  const yAxis = new NumericAxis(wasmContext, {
    axisTitle: "Acceleration (g)",
    axisTitleStyle: { fontSize: 13 },
    labelPrecision: 2,
    autoRange: EAutoRange.Always,
    growBy: new NumberRange(0.05, 0.05)
  });

  sciChartSurface.xAxes.add(xAxis);
  sciChartSurface.yAxes.add(yAxis);

  const dataSeries = new XyDataSeries(wasmContext, {
    xValues: DATA.x,
    yValues: DATA.y,
    isSorted: true,
    containsNaN: false,
    dataSeriesName: "Acceleration"
  });

  sciChartSurface.renderableSeries.add(
    new FastLineRenderableSeries(wasmContext, {
      dataSeries,
      stroke: "#4FC3F7",
      strokeThickness: 1,
      resamplingMode: EResamplingMode.Auto
    })
  );

  sciChartSurface.chartModifiers.add(
    new MouseWheelZoomModifier({ xyDirection: EXyDirection.XDirection }),
    new ZoomPanModifier({ xyDirection: EXyDirection.XDirection }),
    new ZoomExtentsModifier()
  );

  sciChartSurface.zoomExtents();

  window.chartReady(sciChartSurface);
})();
