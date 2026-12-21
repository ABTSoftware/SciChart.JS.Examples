(async function () {
  const {
    SciChartSurface, NumericAxis, DateTimeNumericAxis, FastLineRenderableSeries, XyDataSeries,
    ZoomPanModifier, MouseWheelZoomModifier, ZoomExtentsModifier, RolloverModifier, LegendModifier,
    NumberRange, EAxisAlignment
  } = SciChart;

  await SciChartSurface.loadWasmFromCDN();

  const t = DATA.t;
  const temp = DATA.temp;
  const n = Math.min(t.length, temp.length);

  // Centered 30-day moving average
  const win = 30, half = Math.floor(win / 2);
  const ma = new Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0, c = 0;
    for (let j = Math.max(0, i - half); j <= Math.min(n - 1, i + half); j++) {
      const v = temp[j];
      if (Number.isFinite(v)) { s += v; c++; }
    }
    ma[i] = c ? s / c : NaN;
  }

  // Year-over-year means (first 365 days vs remaining)
  const mean = (a) => { let s = 0, c = 0; a.forEach(v => { if (Number.isFinite(v)) { s += v; c++; } }); return c ? s / c : NaN; };
  const split = Math.min(365, n);
  const m1 = mean(temp.slice(0, split));
  const m2 = mean(temp.slice(split, n));
  const diff = m2 - m1;
  const titleText = `Daily temperature over two years — Year 1 mean ${m1.toFixed(1)}°C, Year 2 mean ${m2.toFixed(1)}°C (${diff >= 0 ? "+" : ""}${diff.toFixed(1)}°C)`;

  const { sciChartSurface, wasmContext } = await SciChartSurface.create("chart", {
    title: titleText,
    titleStyle: { fontSize: 16 }
  });

  const xAxis = new DateTimeNumericAxis(wasmContext, {
    axisTitle: "Date",
    growBy: new NumberRange(0.01, 0.01)
  });
  const yAxis = new NumericAxis(wasmContext, {
    axisTitle: "Temperature (°C)",
    axisAlignment: EAxisAlignment.Left,
    growBy: new NumberRange(0.1, 0.1),
    labelPrecision: 0
  });
  sciChartSurface.xAxes.add(xAxis);
  sciChartSurface.yAxes.add(yAxis);

  const xs = t.slice(0, n);

  const rawSeries = new FastLineRenderableSeries(wasmContext, {
    dataSeries: new XyDataSeries(wasmContext, { xValues: xs, yValues: temp.slice(0, n), dataSeriesName: "Daily temperature" }),
    stroke: "#7FB3D5",
    strokeThickness: 1,
    opacity: 0.6
  });

  const maSeries = new FastLineRenderableSeries(wasmContext, {
    dataSeries: new XyDataSeries(wasmContext, { xValues: xs, yValues: ma, dataSeriesName: "30-day moving average" }),
    stroke: "#F39C12",
    strokeThickness: 3
  });

  sciChartSurface.renderableSeries.add(rawSeries, maSeries);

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
