(async () => {
  const {
    SciChartSurface, NumericAxis, DateTimeNumericAxis, XyDataSeries, XyyDataSeries,
    FastLineRenderableSeries, FastBandRenderableSeries, ZoomPanModifier, MouseWheelZoomModifier,
    ZoomExtentsModifier, RolloverModifier, LegendModifier, VerticalLineAnnotation, TextAnnotation,
    EVerticalAnchorPoint, EHorizontalAnchorPoint, ELabelPlacement, NumberRange, EAxisAlignment
  } = SciChart;

  SciChartSurface.loadWasmFromCDN();

  const D = window.DATA;
  const { wasmContext, sciChartSurface } = await SciChartSurface.create("chart", {
    title: "Demand Forecast with 90% Confidence Interval",
    titleStyle: { fontSize: 18 }
  });

  sciChartSurface.xAxes.add(new DateTimeNumericAxis(wasmContext, { axisTitle: "Date" }));
  sciChartSurface.yAxes.add(new NumericAxis(wasmContext, {
    axisTitle: "Demand",
    axisAlignment: EAxisAlignment.Left,
    growBy: new NumberRange(0.05, 0.1)
  }));

  // 90% CI band (lower/upper)
  const bandDs = new XyyDataSeries(wasmContext, { dataSeriesName: "90% CI" });
  bandDs.appendRange(D.t, D.lower, D.upper);
  sciChartSurface.renderableSeries.add(new FastBandRenderableSeries(wasmContext, {
    dataSeries: bandDs,
    fill: "#4C9AFF40",
    fillY1: "#4C9AFF40",
    stroke: "#4C9AFF80",
    strokeY1: "#4C9AFF80",
    strokeThickness: 1
  }));

  // Forecast line
  const fcDs = new XyDataSeries(wasmContext, { dataSeriesName: "Forecast" });
  fcDs.appendRange(D.t, D.forecast);
  sciChartSurface.renderableSeries.add(new FastLineRenderableSeries(wasmContext, {
    dataSeries: fcDs,
    stroke: "#4C9AFF",
    strokeThickness: 2,
    strokeDashArray: [6, 4]
  }));

  // Actuals (only non-null values)
  const ax = [], ay = [];
  for (let i = 0; i < D.t.length; i++) {
    const v = D.actual[i];
    if (v !== null && v !== undefined && isFinite(v)) { ax.push(D.t[i]); ay.push(v); }
  }
  const actDs = new XyDataSeries(wasmContext, { dataSeriesName: "Actual" });
  actDs.appendRange(ax, ay);
  sciChartSurface.renderableSeries.add(new FastLineRenderableSeries(wasmContext, {
    dataSeries: actDs,
    stroke: "#FF8C42",
    strokeThickness: 2.5
  }));

  // Marker where actuals end / forecast-only begins
  if (ax.length > 0) {
    const lastX = ax[ax.length - 1];
    sciChartSurface.annotations.add(new VerticalLineAnnotation({
      x1: lastX,
      stroke: "#AAAAAA",
      strokeThickness: 1,
      strokeDashArray: [3, 3],
      showLabel: true,
      labelPlacement: ELabelPlacement.TopRight,
      labelValue: "Today",
      axisLabelFill: "#666666"
    }));
  }

  sciChartSurface.chartModifiers.add(
    new ZoomPanModifier(),
    new MouseWheelZoomModifier(),
    new ZoomExtentsModifier(),
    new RolloverModifier({ showTooltip: true }),
    new LegendModifier({ showCheckboxes: true })
  );

  sciChartSurface.zoomExtents();
  window.chartReady(sciChartSurface);
})();
