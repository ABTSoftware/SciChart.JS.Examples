(async () => {
  SciChart.SciChartSurface.loadWasmFromCDN();

  const {
    SciChartSurface, NumericAxis, XyDataSeries, XyScatterRenderableSeries,
    FastLineRenderableSeries, EllipsePointMarker, TextAnnotation, ECoordinateMode,
    EHorizontalAnchorPoint, EVerticalAnchorPoint, NumberRange, ZoomPanModifier,
    MouseWheelZoomModifier, ZoomExtentsModifier, LegendModifier, SciChartJsNavyTheme
  } = SciChart;

  const rpmRaw = window.DATA.rpm;
  const fuelRaw = window.DATA.fuel;

  // Keep only finite pairs, sort by RPM
  const pairs = [];
  for (let i = 0; i < Math.min(rpmRaw.length, fuelRaw.length); i++) {
    const x = rpmRaw[i], y = fuelRaw[i];
    if (Number.isFinite(x) && Number.isFinite(y)) pairs.push([x, y]);
  }
  pairs.sort((a, b) => a[0] - b[0]);
  const xs = pairs.map(p => p[0]);
  const ys = pairs.map(p => p[1]);
  const n = xs.length;

  // Least-squares linear regression + Pearson r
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

  const xMin = xs[0], xMax = xs[n - 1];

  const { sciChartSurface, wasmContext } = await SciChartSurface.create("chart", {
    theme: new SciChartJsNavyTheme(),
    title: "Engine Speed vs Fuel Flow",
    titleStyle: { fontSize: 18 }
  });

  sciChartSurface.xAxes.add(new NumericAxis(wasmContext, {
    axisTitle: "Engine speed (RPM)",
    growBy: new NumberRange(0.02, 0.02),
    labelPrecision: 0
  }));
  sciChartSurface.yAxes.add(new NumericAxis(wasmContext, {
    axisTitle: "Fuel flow (L/h)",
    growBy: new NumberRange(0.05, 0.05),
    labelPrecision: 1
  }));

  const scatter = new XyScatterRenderableSeries(wasmContext, {
    dataSeries: new XyDataSeries(wasmContext, {
      xValues: xs, yValues: ys, isSorted: true, containsNaN: false,
      dataSeriesName: "Samples"
    }),
    pointMarker: new EllipsePointMarker(wasmContext, {
      width: 5, height: 5, strokeThickness: 0, fill: "#4FC3F7", opacity: 0.55
    })
  });

  const trend = new FastLineRenderableSeries(wasmContext, {
    dataSeries: new XyDataSeries(wasmContext, {
      xValues: [xMin, xMax],
      yValues: [intercept + slope * xMin, intercept + slope * xMax],
      dataSeriesName: "Linear trend"
    }),
    stroke: "#FF7043",
    strokeThickness: 3
  });

  sciChartSurface.renderableSeries.add(scatter, trend);

  const strength = Math.abs(r) >= 0.7 ? "strong" : Math.abs(r) >= 0.4 ? "moderate" : Math.abs(r) >= 0.2 ? "weak" : "negligible";
  const dir = r >= 0 ? "positive" : "negative";

  sciChartSurface.annotations.add(new TextAnnotation({
    xCoordinateMode: ECoordinateMode.Relative,
    yCoordinateMode: ECoordinateMode.Relative,
    x1: 0.02, y1: 0.03,
    horizontalAnchorPoint: EHorizontalAnchorPoint.Left,
    verticalAnchorPoint: EVerticalAnchorPoint.Top,
    fontSize: 14,
    textColor: "#FFFFFF",
    background: "#00000080",
    padding: { left: 6, top: 4, right: 6, bottom: 4 },
    text: `y = ${slope.toFixed(5)}·x ${intercept >= 0 ? "+" : "−"} ${Math.abs(intercept).toFixed(2)}   |   r = ${r.toFixed(3)}, R² = ${r2.toFixed(3)} (${strength} ${dir})`
  }));

  sciChartSurface.chartModifiers.add(
    new ZoomPanModifier(),
    new MouseWheelZoomModifier(),
    new ZoomExtentsModifier(),
    new LegendModifier({ showCheckboxes: false })
  );

  sciChartSurface.zoomExtents();
  window.chartReady(sciChartSurface);
})();
