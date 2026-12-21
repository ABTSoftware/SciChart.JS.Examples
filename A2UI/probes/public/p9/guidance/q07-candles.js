(async () => {
  const {
    SciChartSurface,
    SciChartJsNavyTheme,
    DateTimeNumericAxis,
    NumericAxis,
    NumberRange,
    EAutoRange,
    ENumericFormat,
    OhlcDataSeries,
    FastCandlestickRenderableSeries,
    FastLineRenderableSeries,
    XyMovingAverageFilter,
    ZoomExtentsModifier,
    ZoomPanModifier,
    MouseWheelZoomModifier,
    CursorModifier,
    LegendModifier,
  } = SciChart;

  SciChartSurface.loadWasmFromCDN();

  const { sciChartSurface, wasmContext } = await SciChartSurface.create("chart", {
    theme: new SciChartJsNavyTheme(),
    title: "Price Action with 20-Period Moving Average",
    titleStyle: { fontSize: 18 },
  });

  const xAxis = new DateTimeNumericAxis(wasmContext, {
    axisTitle: "Time",
    growBy: new NumberRange(0.01, 0.01),
  });
  sciChartSurface.xAxes.add(xAxis);

  const yAxis = new NumericAxis(wasmContext, {
    axisTitle: "Price",
    growBy: new NumberRange(0.1, 0.1),
    labelFormat: ENumericFormat.Decimal,
    labelPrecision: 2,
    autoRange: EAutoRange.Always,
  });
  sciChartSurface.yAxes.add(yAxis);

  const candleDataSeries = new OhlcDataSeries(wasmContext, {
    xValues: DATA.t,
    openValues: DATA.open,
    highValues: DATA.high,
    lowValues: DATA.low,
    closeValues: DATA.close,
    dataSeriesName: "Price",
  });

  const green = "#67BDAF";
  const red = "#DC7969";

  sciChartSurface.renderableSeries.add(
    new FastCandlestickRenderableSeries(wasmContext, {
      dataSeries: candleDataSeries,
      stroke: "#FFFFFF",
      strokeThickness: 1,
      dataPointWidth: 0.7,
      brushUp: green + "AA",
      brushDown: red + "AA",
      strokeUp: green,
      strokeDown: red,
    })
  );

  sciChartSurface.renderableSeries.add(
    new FastLineRenderableSeries(wasmContext, {
      dataSeries: new XyMovingAverageFilter(candleDataSeries, {
        dataSeriesName: "SMA (20)",
        length: 20,
      }),
      stroke: "#F5A623",
      strokeThickness: 2,
    })
  );

  sciChartSurface.chartModifiers.add(
    new ZoomExtentsModifier(),
    new ZoomPanModifier({ enableZoom: true }),
    new MouseWheelZoomModifier(),
    new CursorModifier({ showTooltip: true }),
    new LegendModifier({ showCheckboxes: true })
  );

  sciChartSurface.zoomExtents();

  window.chartReady(sciChartSurface);
})();
