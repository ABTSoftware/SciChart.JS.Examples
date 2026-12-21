(async () => {
  const {
    SciChartSurface, NumericAxis, DateTimeNumericAxis, FastLineRenderableSeries,
    XyDataSeries, EAxisAlignment, NumberRange, ZoomPanModifier,
    MouseWheelZoomModifier, ZoomExtentsModifier, RolloverModifier, LegendModifier,
    ELegendPlacement, ELabelAlignment, SciChartJsNavyTheme
  } = SciChart;

  await SciChartSurface.loadWasmFromCDN();

  const TEMP_COLOR = "#FF8C42";
  const RH_COLOR = "#3FA9F5";
  const Y_RH = "yAxisRH";

  const { sciChartSurface, wasmContext } = await SciChartSurface.create("chart", {
    theme: new SciChartJsNavyTheme(),
    title: "Temperature and relative humidity, 3 days",
    titleStyle: { fontSize: 18 }
  });

  // One shared time axis for both series
  sciChartSurface.xAxes.add(new DateTimeNumericAxis(wasmContext, {
    axisAlignment: EAxisAlignment.Bottom,
    axisTitle: "Time"
  }));

  // Left Y axis: temperature (°C)
  sciChartSurface.yAxes.add(new NumericAxis(wasmContext, {
    axisAlignment: EAxisAlignment.Left,
    axisTitle: "Temperature (°C)",
    axisTitleStyle: { color: TEMP_COLOR, fontSize: 14 },
    labelStyle: { color: TEMP_COLOR },
    labelPrecision: 1,
    growBy: new NumberRange(0.1, 0.1),
    axisBorder: { borderRight: 1, color: TEMP_COLOR }
  }));

  // Right Y axis: relative humidity (%)
  sciChartSurface.yAxes.add(new NumericAxis(wasmContext, {
    id: Y_RH,
    axisAlignment: EAxisAlignment.Right,
    axisTitle: "Relative humidity (%)",
    axisTitleStyle: { color: RH_COLOR, fontSize: 14 },
    labelStyle: { color: RH_COLOR, alignment: ELabelAlignment.Right },
    labelPrecision: 0,
    growBy: new NumberRange(0.1, 0.1),
    drawMajorGridLines: false,
    drawMinorGridLines: false,
    axisBorder: { borderLeft: 1, color: RH_COLOR }
  }));

  const t = DATA.t;

  sciChartSurface.renderableSeries.add(new FastLineRenderableSeries(wasmContext, {
    stroke: TEMP_COLOR,
    strokeThickness: 2,
    dataSeries: new XyDataSeries(wasmContext, {
      xValues: t, yValues: DATA.tempC, dataSeriesName: "Temperature (°C)",
      isSorted: true, containsNaN: false
    })
  }));

  sciChartSurface.renderableSeries.add(new FastLineRenderableSeries(wasmContext, {
    stroke: RH_COLOR,
    strokeThickness: 2,
    yAxisId: Y_RH,
    dataSeries: new XyDataSeries(wasmContext, {
      xValues: t, yValues: DATA.rhPct, dataSeriesName: "Relative humidity (%)",
      isSorted: true, containsNaN: false
    })
  }));

  sciChartSurface.chartModifiers.add(
    new ZoomPanModifier(),
    new MouseWheelZoomModifier(),
    new ZoomExtentsModifier(),
    new RolloverModifier({ showTooltip: true }),
    new LegendModifier({ placement: ELegendPlacement.TopLeft, showCheckboxes: false })
  );

  sciChartSurface.zoomExtents();
  window.chartReady(sciChartSurface);
})();
