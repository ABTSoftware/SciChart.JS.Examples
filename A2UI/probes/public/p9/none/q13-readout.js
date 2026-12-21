(async function () {
  const {
    SciChartSurface,
    NumericAxis,
    FastLineRenderableSeries,
    XyDataSeries,
    RolloverModifier,
    ZoomPanModifier,
    MouseWheelZoomModifier,
    ZoomExtentsModifier,
    LegendModifier,
    EAxisAlignment,
    ENumericFormat,
    NumberRange,
    SciChartJsNavyTheme
  } = SciChart;

  SciChartSurface.loadWasmFromCDN();

  const { sciChartSurface, wasmContext } = await SciChartSurface.create("chart", {
    theme: new SciChartJsNavyTheme(),
    title: "Power & Current vs Time (hover to read values)",
    titleStyle: { fontSize: 16 }
  });

  const POWER_COLOR = "#FFB547";
  const CURRENT_COLOR = "#4FC3F7";

  // X axis (time, seconds)
  const xAxis = new NumericAxis(wasmContext, {
    axisTitle: "Time (s)",
    labelFormat: ENumericFormat.Decimal,
    labelPrecision: 0,
    cursorLabelFormat: ENumericFormat.Decimal,
    cursorLabelPrecision: 1,
    growBy: new NumberRange(0.01, 0.01)
  });
  sciChartSurface.xAxes.add(xAxis);

  // Left Y axis: Power
  const powerAxis = new NumericAxis(wasmContext, {
    id: "powerAxis",
    axisTitle: "Power (kW)",
    axisAlignment: EAxisAlignment.Left,
    labelFormat: ENumericFormat.Decimal,
    labelPrecision: 1,
    cursorLabelFormat: ENumericFormat.Decimal,
    cursorLabelPrecision: 2,
    growBy: new NumberRange(0.1, 0.1),
    axisTitleStyle: { color: POWER_COLOR },
    labelStyle: { color: POWER_COLOR }
  });

  // Right Y axis: Current
  const currentAxis = new NumericAxis(wasmContext, {
    id: "currentAxis",
    axisTitle: "Current (A)",
    axisAlignment: EAxisAlignment.Right,
    labelFormat: ENumericFormat.Decimal,
    labelPrecision: 1,
    cursorLabelFormat: ENumericFormat.Decimal,
    cursorLabelPrecision: 2,
    growBy: new NumberRange(0.1, 0.1),
    drawMajorGridLines: false,
    drawMinorGridLines: false,
    axisTitleStyle: { color: CURRENT_COLOR },
    labelStyle: { color: CURRENT_COLOR }
  });
  sciChartSurface.yAxes.add(powerAxis, currentAxis);

  const x = DATA.x;

  const powerDs = new XyDataSeries(wasmContext, {
    dataSeriesName: "Power",
    xValues: x,
    yValues: DATA.powerKw,
    dataIsSortedInX: true,
    containsNaN: false
  });
  const currentDs = new XyDataSeries(wasmContext, {
    dataSeriesName: "Current",
    xValues: x,
    yValues: DATA.currentA,
    dataIsSortedInX: true,
    containsNaN: false
  });

  const powerSeries = new FastLineRenderableSeries(wasmContext, {
    dataSeries: powerDs,
    yAxisId: "powerAxis",
    stroke: POWER_COLOR,
    strokeThickness: 2
  });
  const currentSeries = new FastLineRenderableSeries(wasmContext, {
    dataSeries: currentDs,
    yAxisId: "currentAxis",
    stroke: CURRENT_COLOR,
    strokeThickness: 2
  });

  // Tooltip styling + exact value formatting
  powerSeries.rolloverModifierProps.tooltipColor = POWER_COLOR;
  powerSeries.rolloverModifierProps.tooltipTextColor = "#1B1B1B";
  powerSeries.rolloverModifierProps.markerColor = POWER_COLOR;
  powerSeries.rolloverModifierProps.tooltipDataTemplate = (seriesInfo) => [
    "Power: " + Number(seriesInfo.yValue).toFixed(3) + " kW",
    "t = " + Number(seriesInfo.xValue).toFixed(2) + " s"
  ];

  currentSeries.rolloverModifierProps.tooltipColor = CURRENT_COLOR;
  currentSeries.rolloverModifierProps.tooltipTextColor = "#1B1B1B";
  currentSeries.rolloverModifierProps.markerColor = CURRENT_COLOR;
  currentSeries.rolloverModifierProps.tooltipDataTemplate = (seriesInfo) => [
    "Current: " + Number(seriesInfo.yValue).toFixed(3) + " A",
    "t = " + Number(seriesInfo.xValue).toFixed(2) + " s"
  ];

  sciChartSurface.renderableSeries.add(powerSeries, currentSeries);

  // Interaction: rollover for exact values, plus zoom/pan to inspect detail
  sciChartSurface.chartModifiers.add(
    new RolloverModifier({
      showTooltip: true,
      showRolloverLine: true,
      rolloverLineStroke: "#FFFFFF",
      rolloverLineStrokeThickness: 1
    }),
    new ZoomPanModifier(),
    new MouseWheelZoomModifier(),
    new ZoomExtentsModifier(),
    new LegendModifier({ showCheckboxes: true })
  );

  sciChartSurface.zoomExtents();

  window.chartReady(sciChartSurface);
})();
