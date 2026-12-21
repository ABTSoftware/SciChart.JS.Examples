(async () => {
  const {
    SciChartSurface, NumericAxis, FastLineRenderableSeries, XyDataSeries,
    ZoomPanModifier, MouseWheelZoomModifier, ZoomExtentsModifier,
    EAutoRange, NumberRange, EXyDirection
  } = SciChart;

  SciChart.SciChartSurface.loadWasmFromCDN();

  const { sciChartSurface, wasmContext } = await SciChartSurface.create("chart", {
    title: "Accelerometer — 1,000,000 samples (wheel: zoom, drag: pan, double-click: reset)",
    titleStyle: { fontSize: 16 }
  });

  const xAxis = new NumericAxis(wasmContext, {
    axisTitle: "Sample index",
    autoRange: EAutoRange.Once,
    labelPrecision: 0
  });
  const yAxis = new NumericAxis(wasmContext, {
    axisTitle: "Acceleration (g)",
    autoRange: EAutoRange.Once,
    growBy: new NumberRange(0.05, 0.05),
    labelPrecision: 2
  });
  sciChartSurface.xAxes.add(xAxis);
  sciChartSurface.yAxes.add(yAxis);

  const dataSeries = new XyDataSeries(wasmContext, {
    dataSeriesName: "Acceleration",
    isSorted: true,
    containsNaN: false
  });
  dataSeries.appendRange(DATA.x, DATA.y);

  sciChartSurface.renderableSeries.add(
    new FastLineRenderableSeries(wasmContext, {
      dataSeries,
      stroke: "#4FC3F7",
      strokeThickness: 1
    })
  );

  sciChartSurface.chartModifiers.add(
    new ZoomPanModifier(),
    new MouseWheelZoomModifier({ xyDirection: EXyDirection.XDirection }),
    new ZoomExtentsModifier()
  );

  sciChartSurface.zoomExtents();

  window.chartReady(sciChartSurface);
})();
