(async () => {
  const {
    SciChartSurface, NumericAxis, DateTimeNumericAxis, XyDataSeries, FastLineRenderableSeries,
    XyMovingAverageFilter, XyLinearTrendFilter, NumberRange, EAxisAlignment,
    LegendModifier, ELegendPlacement, ELegendOrientation, MouseWheelZoomModifier,
    ZoomPanModifier, ZoomExtentsModifier, RolloverModifier, SciChartJsNavyTheme
  } = SciChart;

  await SciChartSurface.loadWasmFromCDN();

  const { sciChartSurface, wasmContext } = await SciChartSurface.create("chart", {
    theme: new SciChartJsNavyTheme(),
    title: "Daily Temperature over Two Years",
    titleStyle: { fontSize: 18 }
  });

  sciChartSurface.xAxes.add(new DateTimeNumericAxis(wasmContext, {
    axisTitle: "Date",
    growBy: new NumberRange(0.01, 0.01)
  }));

  sciChartSurface.yAxes.add(new NumericAxis(wasmContext, {
    axisTitle: "Temperature (°C)",
    axisAlignment: EAxisAlignment.Left,
    growBy: new NumberRange(0.1, 0.1),
    labelPostfix: " °C",
    labelPrecision: 0
  }));

  const raw = new XyDataSeries(wasmContext, {
    xValues: DATA.t,
    yValues: DATA.temp,
    dataSeriesName: "Daily temperature"
  });

  sciChartSurface.renderableSeries.add(new FastLineRenderableSeries(wasmContext, {
    dataSeries: raw,
    stroke: "#7FB8E6",
    opacity: 0.45,
    strokeThickness: 1
  }));

  sciChartSurface.renderableSeries.add(new FastLineRenderableSeries(wasmContext, {
    dataSeries: new XyMovingAverageFilter(raw, { length: 30, dataSeriesName: "30-day moving average" }),
    stroke: "#FF8A3D",
    strokeThickness: 3
  }));

  sciChartSurface.renderableSeries.add(new FastLineRenderableSeries(wasmContext, {
    dataSeries: new XyLinearTrendFilter(raw, { dataSeriesName: "Linear trend" }),
    stroke: "#E8E8E8",
    strokeDashArray: [6, 4],
    strokeThickness: 2
  }));

  sciChartSurface.chartModifiers.add(
    new ZoomPanModifier({ enableZoom: true }),
    new MouseWheelZoomModifier(),
    new ZoomExtentsModifier(),
    new RolloverModifier({ showTooltip: true }),
    new LegendModifier({ placement: ELegendPlacement.TopLeft, orientation: ELegendOrientation.Horizontal })
  );

  window.chartReady(sciChartSurface);
})();
