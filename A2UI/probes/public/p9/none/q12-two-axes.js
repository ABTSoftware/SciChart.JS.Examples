(async function () {
  const {
    SciChartSurface,
    NumericAxis,
    DateTimeNumericAxis,
    FastLineRenderableSeries,
    XyDataSeries,
    NumberRange,
    EAxisAlignment,
    ZoomPanModifier,
    MouseWheelZoomModifier,
    ZoomExtentsModifier,
    RolloverModifier,
    LegendModifier,
    SciChartJSLightTheme
  } = SciChart;

  SciChartSurface.loadWasmFromCDN();

  const TEMP_COLOR = "#D9480F";
  const RH_COLOR = "#1C7ED6";

  const { sciChartSurface, wasmContext } = await SciChartSurface.create("chart", {
    theme: new SciChartJSLightTheme(),
    title: "Temperature and Relative Humidity",
    titleStyle: { fontSize: 18 }
  });

  // Shared time axis
  const xAxis = new DateTimeNumericAxis(wasmContext, {
    axisTitle: "Time",
    growBy: new NumberRange(0.01, 0.01)
  });
  sciChartSurface.xAxes.add(xAxis);

  // Left Y axis: Temperature (°C)
  const yTemp = new NumericAxis(wasmContext, {
    id: "yTemp",
    axisAlignment: EAxisAlignment.Left,
    axisTitle: "Temperature (°C)",
    axisTitleStyle: { color: TEMP_COLOR, fontSize: 14 },
    labelStyle: { color: TEMP_COLOR },
    labelPrecision: 1,
    growBy: new NumberRange(0.1, 0.1)
  });

  // Right Y axis: Relative Humidity (%), fixed to its natural 0–100 range
  const yRH = new NumericAxis(wasmContext, {
    id: "yRH",
    axisAlignment: EAxisAlignment.Right,
    axisTitle: "Relative Humidity (%)",
    axisTitleStyle: { color: RH_COLOR, fontSize: 14 },
    labelStyle: { color: RH_COLOR },
    labelPrecision: 0,
    visibleRange: new NumberRange(0, 100),
    drawMajorGridLines: false,
    drawMinorGridLines: false
  });

  sciChartSurface.yAxes.add(yTemp, yRH);

  // Data
  const t = window.DATA.t;
  const tempDs = new XyDataSeries(wasmContext, { dataSeriesName: "Temperature (°C)" });
  tempDs.appendRange(t, window.DATA.tempC);

  const rhDs = new XyDataSeries(wasmContext, { dataSeriesName: "Relative Humidity (%)" });
  rhDs.appendRange(t, window.DATA.rhPct);

  sciChartSurface.renderableSeries.add(
    new FastLineRenderableSeries(wasmContext, {
      dataSeries: tempDs,
      yAxisId: "yTemp",
      stroke: TEMP_COLOR,
      strokeThickness: 2
    }),
    new FastLineRenderableSeries(wasmContext, {
      dataSeries: rhDs,
      yAxisId: "yRH",
      stroke: RH_COLOR,
      strokeThickness: 2
    })
  );

  // Interaction
  sciChartSurface.chartModifiers.add(
    new ZoomPanModifier(),
    new MouseWheelZoomModifier(),
    new ZoomExtentsModifier(),
    new RolloverModifier(),
    new LegendModifier({ showCheckboxes: true })
  );

  sciChartSurface.zoomExtents();
  yRH.visibleRange = new NumberRange(0, 100);

  window.chartReady(sciChartSurface);
})();
