(async () => {
  const {
    SciChartSurface, NumericAxis, DateTimeNumericAxis, XyDataSeries,
    FastMountainRenderableSeries, EAutoRange, NumberRange,
    ZoomPanModifier, MouseWheelZoomModifier, ZoomExtentsModifier, RolloverModifier,
    SciChartJsNavyTheme, EAxisAlignment
  } = SciChart;

  SciChartSurface.loadWasmFromCDN();

  const { sciChartSurface, wasmContext } = await SciChartSurface.create("chart", {
    theme: new SciChartJsNavyTheme(),
    title: "Cost through the day",
    titleStyle: { fontSize: 18 }
  });

  const t = DATA.t;
  const cost = DATA.costUsd;
  const useUtc = t.length > 0 && t[0] % 86400 === 0;
  const pad = n => (n < 10 ? "0" : "") + n;
  const fmtTime = sec => {
    const d = new Date(sec * 1000);
    return useUtc
      ? pad(d.getUTCHours()) + ":" + pad(d.getUTCMinutes())
      : pad(d.getHours()) + ":" + pad(d.getMinutes());
  };

  const xAxis = new DateTimeNumericAxis(wasmContext, {
    axisTitle: "Time of day (HH:mm)",
    axisAlignment: EAxisAlignment.Bottom,
    autoRange: EAutoRange.Once,
    drawMinorGridLines: false
  });
  xAxis.labelProvider.formatLabel = v => fmtTime(v);
  xAxis.labelProvider.formatCursorLabel = v => fmtTime(v);
  sciChartSurface.xAxes.add(xAxis);

  const yAxis = new NumericAxis(wasmContext, {
    axisTitle: "Cost (USD)",
    axisAlignment: EAxisAlignment.Left,
    labelPrefix: "$",
    labelPrecision: 2,
    cursorLabelPrefix: "$",
    cursorLabelPrecision: 2,
    autoRange: EAutoRange.Always,
    growBy: new NumberRange(0, 0.1)
  });
  sciChartSurface.yAxes.add(yAxis);

  const dataSeries = new XyDataSeries(wasmContext, {
    xValues: t,
    yValues: cost,
    dataSeriesName: "Cost (USD)",
    isSorted: true,
    containsNaN: false
  });

  sciChartSurface.renderableSeries.add(new FastMountainRenderableSeries(wasmContext, {
    dataSeries,
    stroke: "#4FC3F7",
    strokeThickness: 2,
    fill: "rgba(79,195,247,0.25)"
  }));

  sciChartSurface.chartModifiers.add(
    new ZoomPanModifier(),
    new MouseWheelZoomModifier(),
    new ZoomExtentsModifier(),
    new RolloverModifier({ showTooltip: true })
  );

  sciChartSurface.zoomExtents();
  window.chartReady(sciChartSurface);
})();
