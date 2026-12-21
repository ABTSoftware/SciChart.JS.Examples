(async function () {
  const {
    SciChartSurface,
    NumericAxis,
    DateTimeNumericAxis,
    OhlcDataSeries,
    XyDataSeries,
    FastCandlestickRenderableSeries,
    FastLineRenderableSeries,
    ZoomPanModifier,
    MouseWheelZoomModifier,
    ZoomExtentsModifier,
    RolloverModifier,
    LegendModifier,
    NumberRange,
    EAutoRange,
    EAxisAlignment,
    SciChartJsNavyTheme
  } = SciChart;

  SciChartSurface.loadWasmFromCDN();

  const { sciChartSurface, wasmContext } = await SciChartSurface.create("chart", {
    theme: new SciChartJsNavyTheme(),
    title: "Price Action with 20-Period SMA",
    titleStyle: { fontSize: 18 }
  });

  const D = window.DATA;
  const n = D.t.length;

  // X axis (Unix seconds)
  const xAxis = new DateTimeNumericAxis(wasmContext, {
    axisTitle: "Time",
    growBy: new NumberRange(0.01, 0.01)
  });
  sciChartSurface.xAxes.add(xAxis);

  // Y axis
  const yAxis = new NumericAxis(wasmContext, {
    axisTitle: "Price",
    axisAlignment: EAxisAlignment.Right,
    autoRange: EAutoRange.Always,
    growBy: new NumberRange(0.05, 0.05),
    labelPrecision: 2
  });
  sciChartSurface.yAxes.add(yAxis);

  // Candlestick series
  const ohlcSeries = new OhlcDataSeries(wasmContext, {
    xValues: D.t,
    openValues: D.open,
    highValues: D.high,
    lowValues: D.low,
    closeValues: D.close,
    dataSeriesName: "Price"
  });

  const candles = new FastCandlestickRenderableSeries(wasmContext, {
    dataSeries: ohlcSeries,
    strokeThickness: 1,
    dataPointWidth: 0.7,
    brushUp: "#26A69A",
    brushDown: "#EF5350",
    strokeUp: "#26A69A",
    strokeDown: "#EF5350"
  });
  sciChartSurface.renderableSeries.add(candles);

  // 20-period simple moving average of close
  const period = 20;
  const smaX = [];
  const smaY = [];
  let sum = 0;
  for (let i = 0; i < n; i++) {
    sum += D.close[i];
    if (i >= period) sum -= D.close[i - period];
    if (i >= period - 1) {
      smaX.push(D.t[i]);
      smaY.push(sum / period);
    }
  }

  const smaSeries = new XyDataSeries(wasmContext, {
    xValues: smaX,
    yValues: smaY,
    dataSeriesName: "SMA (20)"
  });

  const smaLine = new FastLineRenderableSeries(wasmContext, {
    dataSeries: smaSeries,
    stroke: "#FFB300",
    strokeThickness: 2
  });
  sciChartSurface.renderableSeries.add(smaLine);

  // Interactivity
  sciChartSurface.chartModifiers.add(
    new ZoomPanModifier(),
    new MouseWheelZoomModifier(),
    new ZoomExtentsModifier(),
    new LegendModifier({ showCheckboxes: true })
  );

  sciChartSurface.zoomExtents();

  window.chartReady(sciChartSurface);
})();
