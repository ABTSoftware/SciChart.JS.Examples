(async () => {
  const {
    SciChartSurface, NumericAxis, LogarithmicAxis, FastLineRenderableSeries, XyDataSeries,
    NumberRange, ENumericFormat, EAxisAlignment, ZoomPanModifier, MouseWheelZoomModifier,
    ZoomExtentsModifier, RolloverModifier, Thickness, SciChartJsNavyTheme
  } = SciChart;

  SciChartSurface.loadWasmFromCDN();

  const { sciChartSurface, wasmContext } = await SciChartSurface.create("chart", {
    theme: new SciChartJsNavyTheme(),
    title: "Filter Gain vs Frequency (1 Hz – 1 MHz)",
    titleStyle: { fontSize: 18, padding: new Thickness(8, 0, 4, 0) }
  });

  const fmtHz = (v) => {
    if (!isFinite(v) || v <= 0) return "";
    const units = [[1e6, "MHz"], [1e3, "kHz"], [1, "Hz"]];
    for (const [s, u] of units) {
      if (v >= s * 0.9999) {
        const n = v / s;
        const str = Math.abs(n - Math.round(n)) < 1e-6 ? String(Math.round(n)) : n.toPrecision(3).replace(/\.?0+$/, "");
        return str + " " + u;
      }
    }
    return v.toPrecision(3) + " Hz";
  };

  const xAxis = new LogarithmicAxis(wasmContext, {
    logBase: 10,
    axisTitle: "Frequency",
    labelFormat: ENumericFormat.Decimal,
    minorsPerMajor: 10,
    visibleRange: new NumberRange(1, 1e6),
    autoRange: "Never",
    drawMinorGridLines: true,
    useNativeText: true
  });
  xAxis.labelProvider.formatLabel = fmtHz;
  xAxis.labelProvider.formatCursorLabel = fmtHz;
  sciChartSurface.xAxes.add(xAxis);

  const yAxis = new NumericAxis(wasmContext, {
    axisTitle: "Gain (dB)",
    axisAlignment: EAxisAlignment.Left,
    growBy: new NumberRange(0.08, 0.08),
    labelFormat: ENumericFormat.Decimal,
    labelPrecision: 0
  });
  yAxis.labelProvider.formatCursorLabel = (v) => v.toFixed(2) + " dB";
  sciChartSurface.yAxes.add(yAxis);

  const freq = window.DATA.freqHz;
  const gain = window.DATA.gainDb;

  sciChartSurface.renderableSeries.add(
    new FastLineRenderableSeries(wasmContext, {
      dataSeries: new XyDataSeries(wasmContext, {
        xValues: freq,
        yValues: gain,
        dataSeriesName: "Gain",
        isSorted: true,
        containsNaN: false
      }),
      stroke: "#4FC3F7",
      strokeThickness: 2.5
    })
  );

  sciChartSurface.chartModifiers.add(
    new ZoomPanModifier(),
    new MouseWheelZoomModifier(),
    new ZoomExtentsModifier(),
    new RolloverModifier({ showTooltip: true })
  );

  window.chartReady(sciChartSurface);
})();
