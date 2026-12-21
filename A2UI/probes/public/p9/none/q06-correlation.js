(async () => {
  const {
    SciChartSurface, NumericAxis, XyDataSeries, XyScatterRenderableSeries,
    FastLineRenderableSeries, EllipsePointMarker, SciChartJsNavyTheme,
    ZoomPanModifier, MouseWheelZoomModifier, ZoomExtentsModifier,
    LegendModifier, RolloverModifier, NumberRange, EAutoRange
  } = SciChart;

  SciChartSurface.loadWasmFromCDN();

  // --- Prepare data (filter invalid points, sort by RPM for performance) ---
  const rpmRaw = window.DATA.rpm;
  const fuelRaw = window.DATA.fuel;
  const pts = [];
  for (let i = 0; i < Math.min(rpmRaw.length, fuelRaw.length); i++) {
    const x = rpmRaw[i], y = fuelRaw[i];
    if (Number.isFinite(x) && Number.isFinite(y)) pts.push([x, y]);
  }
  pts.sort((a, b) => a[0] - b[0]);
  const xs = pts.map(p => p[0]);
  const ys = pts.map(p => p[1]);
  const n = xs.length;

  // --- Linear regression (least squares) + Pearson correlation ---
  let sx = 0, sy = 0;
  for (let i = 0; i < n; i++) { sx += xs[i]; sy += ys[i]; }
  const mx = sx / n, my = sy / n;
  let sxx = 0, syy = 0, sxy = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx, dy = ys[i] - my;
    sxx += dx * dx; syy += dy * dy; sxy += dx * dy;
  }
  const slope = sxx > 0 ? sxy / sxx : 0;
  const intercept = my - slope * mx;
  const r = (sxx > 0 && syy > 0) ? sxy / Math.sqrt(sxx * syy) : 0;
  const r2 = r * r;

  const absR = Math.abs(r);
  const strength = absR >= 0.7 ? "Strong" : absR >= 0.4 ? "Moderate" : absR >= 0.2 ? "Weak" : "Negligible";
  const direction = r > 0 ? "positive" : r < 0 ? "negative" : "";
  const title =
    `Engine Speed vs Fuel Flow — ${strength} ${direction} correlation ` +
    `(r = ${r.toFixed(3)}, R² = ${r2.toFixed(3)})`;

  // --- Surface ---
  const { wasmContext, sciChartSurface } = await SciChartSurface.create("chart", {
    theme: new SciChartJsNavyTheme(),
    title,
    titleStyle: { fontSize: 16 }
  });

  sciChartSurface.xAxes.add(new NumericAxis(wasmContext, {
    axisTitle: "Engine speed (RPM)",
    growBy: new NumberRange(0.02, 0.02),
    labelPrecision: 0
  }));
  sciChartSurface.yAxes.add(new NumericAxis(wasmContext, {
    axisTitle: "Fuel flow (L/h)",
    growBy: new NumberRange(0.05, 0.05),
    autoRange: EAutoRange.Once,
    labelPrecision: 1
  }));

  // --- Scatter of observations ---
  const scatterDs = new XyDataSeries(wasmContext, {
    xValues: xs,
    yValues: ys,
    dataSeriesName: `Observations (n = ${n})`
  });
  sciChartSurface.renderableSeries.add(new XyScatterRenderableSeries(wasmContext, {
    dataSeries: scatterDs,
    opacity: 0.55,
    pointMarker: new EllipsePointMarker(wasmContext, {
      width: 5,
      height: 5,
      strokeThickness: 0,
      fill: "#4FA3E0",
      stroke: "#4FA3E0"
    })
  }));

  // --- Linear trend line ---
  const xMin = xs[0], xMax = xs[n - 1];
  const sign = intercept >= 0 ? "+" : "−";
  const trendDs = new XyDataSeries(wasmContext, {
    xValues: [xMin, xMax],
    yValues: [slope * xMin + intercept, slope * xMax + intercept],
    dataSeriesName: `Linear fit: y = ${slope.toFixed(4)}·x ${sign} ${Math.abs(intercept).toFixed(2)}`
  });
  sciChartSurface.renderableSeries.add(new FastLineRenderableSeries(wasmContext, {
    dataSeries: trendDs,
    stroke: "#FF8C42",
    strokeThickness: 3
  }));

  // --- Interaction ---
  sciChartSurface.chartModifiers.add(
    new ZoomPanModifier(),
    new MouseWheelZoomModifier(),
    new ZoomExtentsModifier(),
    new LegendModifier({ showCheckboxes: false })
  );

  sciChartSurface.zoomExtents();

  window.chartReady(sciChartSurface);
})();
