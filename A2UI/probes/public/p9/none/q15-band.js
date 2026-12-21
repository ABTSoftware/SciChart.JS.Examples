(async () => {
  const {
    SciChartSurface,
    NumericAxis,
    DateTimeNumericAxis,
    XyDataSeries,
    XyyDataSeries,
    FastLineRenderableSeries,
    FastBandRenderableSeries,
    VerticalLineAnnotation,
    LegendModifier,
    ZoomPanModifier,
    MouseWheelZoomModifier,
    ZoomExtentsModifier,
    NumberRange,
    EAxisAlignment,
    ELabelPlacement,
    ELegendOrientation,
    ELegendPlacement,
    SciChartJsNavyTheme,
    ENumericFormat
  } = SciChart;

  SciChartSurface.loadWasmFromCDN();

  const D = window.DATA;
  const n = D.t.length;

  const { sciChartSurface, wasmContext } = await SciChartSurface.create("chart", {
    theme: new SciChartJsNavyTheme(),
    title: "Demand Forecast with 90% Confidence Interval",
    titleStyle: { fontSize: 18 }
  });

  // Axes
  const xAxis = new DateTimeNumericAxis(wasmContext, {
    axisTitle: "Date",
    axisTitleStyle: { fontSize: 13 },
    drawMinorGridLines: false
  });
  const yAxis = new NumericAxis(wasmContext, {
    axisTitle: "Demand",
    axisTitleStyle: { fontSize: 13 },
    axisAlignment: EAxisAlignment.Left,
    growBy: new NumberRange(0.08, 0.08),
    labelFormat: ENumericFormat.Decimal,
    labelPrecision: 0,
    drawMinorGridLines: false
  });
  sciChartSurface.xAxes.add(xAxis);
  sciChartSurface.yAxes.add(yAxis);

  // Confidence band (upper / lower)
  const bandData = new XyyDataSeries(wasmContext, {
    dataSeriesName: "90% confidence interval"
  });
  bandData.appendRange(D.t, D.upper, D.lower);

  const bandColor = "#4F9DFF33";
  const bandSeries = new FastBandRenderableSeries(wasmContext, {
    dataSeries: bandData,
    fill: bandColor,
    fillY1: bandColor,
    stroke: "#4F9DFF66",
    strokeY1: "#4F9DFF66",
    strokeThickness: 1
  });
  sciChartSurface.renderableSeries.add(bandSeries);

  // Forecast line
  const fcData = new XyDataSeries(wasmContext, { dataSeriesName: "Forecast" });
  fcData.appendRange(D.t, D.forecast);
  const fcSeries = new FastLineRenderableSeries(wasmContext, {
    dataSeries: fcData,
    stroke: "#4F9DFF",
    strokeThickness: 2,
    strokeDashArray: [6, 4]
  });
  sciChartSurface.renderableSeries.add(fcSeries);

  // Actuals (only non-null values)
  const ax = [];
  const ay = [];
  let lastActualIdx = -1;
  for (let i = 0; i < n; i++) {
    const v = D.actual[i];
    if (v !== null && v !== undefined && isFinite(v)) {
      ax.push(D.t[i]);
      ay.push(v);
      lastActualIdx = i;
    }
  }
  const actData = new XyDataSeries(wasmContext, { dataSeriesName: "Actual" });
  actData.appendRange(ax, ay);
  const actSeries = new FastLineRenderableSeries(wasmContext, {
    dataSeries: actData,
    stroke: "#FFB347",
    strokeThickness: 2.5
  });
  sciChartSurface.renderableSeries.add(actSeries);

  // Marker for where actuals end / forecast-only begins
  if (lastActualIdx >= 0) {
    sciChartSurface.annotations.add(
      new VerticalLineAnnotation({
        x1: D.t[lastActualIdx],
        stroke: "#FFFFFF88",
        strokeThickness: 1,
        strokeDashArray: [3, 3],
        showLabel: true,
        labelPlacement: ELabelPlacement.TopRight,
        labelValue: "Today",
        axisLabelFill: "#334455",
        axisLabelStroke: "#FFFFFF"
      })
    );
  }

  // Modifiers
  sciChartSurface.chartModifiers.add(
    new LegendModifier({
      showCheckboxes: true,
      orientation: ELegendOrientation.Horizontal,
      placement: ELegendPlacement.TopLeft
    }),
    new ZoomPanModifier(),
    new MouseWheelZoomModifier(),
    new ZoomExtentsModifier()
  );

  sciChartSurface.zoomExtents();

  window.chartReady(sciChartSurface);
})();
