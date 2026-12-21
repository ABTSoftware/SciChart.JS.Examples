(async () => {
  const S = SciChart;
  await S.SciChartSurface.loadWasmFromCDN();

  // ---- Data prep ----
  const raw = (window.DATA && window.DATA.latencyMs) || [];
  const vals = raw.filter((v) => typeof v === "number" && isFinite(v)).slice().sort((a, b) => a - b);
  const n = vals.length;
  const q = (p) => {
    if (!n) return 0;
    const idx = (n - 1) * p;
    const lo = Math.floor(idx), hi = Math.ceil(idx);
    return vals[lo] + (vals[hi] - vals[lo]) * (idx - lo);
  };
  const p50 = q(0.5), p95 = q(0.95), p99 = q(0.99), pMax = n ? vals[n - 1] : 0;
  const minV = n ? vals[0] : 0;

  // Bin range: from 0 (or min) up to p99.5 so the long tail does not squash the body
  const lo = Math.min(0, minV);
  const upper = Math.max(q(0.995), lo + 1);
  const niceStep = (rough) => {
    const pow = Math.pow(10, Math.floor(Math.log10(rough)));
    const m = rough / pow;
    return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * pow;
  };
  const binW = niceStep((upper - lo) / 60);
  const start = Math.floor(lo / binW) * binW;
  const nBins = Math.ceil((upper - start) / binW);
  const counts = new Array(nBins).fill(0);
  let overflow = 0;
  for (const v of vals) {
    const b = Math.floor((v - start) / binW);
    if (b >= nBins) overflow++;
    else counts[Math.max(0, b)]++;
  }
  const xValues = [], x1Values = [], yValues = [], y1Values = [];
  for (let i = 0; i < nBins; i++) {
    xValues.push(start + i * binW);
    x1Values.push(start + (i + 1) * binW);
    yValues.push(counts[i]);
    y1Values.push(0);
  }

  // ---- Surface ----
  const fmt = (v) => (v >= 100 ? v.toFixed(0) : v.toFixed(1));
  const { sciChartSurface, wasmContext } = await S.SciChartSurface.create("chart", {
    theme: new S.SciChartJsNavyTheme(),
    title: `Request latency distribution (n = ${n.toLocaleString()}, bin = ${binW} ms)`,
    titleStyle: { fontSize: 18 },
  });

  const xAxis = new S.NumericAxis(wasmContext, {
    axisTitle: "Latency (ms)",
    drawMinorGridLines: false,
    drawMajorBands: false,
    growBy: new S.NumberRange(0.01, 0.01),
  });
  const yAxis = new S.NumericAxis(wasmContext, {
    axisTitle: "Number of requests",
    axisAlignment: S.EAxisAlignment.Left,
    drawMinorGridLines: false,
    drawMajorBands: false,
    growBy: new S.NumberRange(0, 0.15),
    labelPrecision: 0,
  });
  sciChartSurface.xAxes.add(xAxis);
  sciChartSurface.yAxes.add(yAxis);

  const series = new S.FastRectangleRenderableSeries(wasmContext, {
    dataSeries: new S.XyxyDataSeries(wasmContext, { xValues, yValues, x1Values, y1Values, dataSeriesName: "Requests" }),
    columnXMode: S.EColumnMode.StartEnd,
    columnYMode: S.EColumnYMode.TopBottom,
    dataPointWidthMode: S.EDataPointWidthMode.Range,
    fill: "#4C9BE8",
    stroke: "#1B2A41",
    strokeThickness: 1,
    opacity: 0.9,
  });
  sciChartSurface.renderableSeries.add(series);

  // ---- Percentile markers ----
  const markers = [
    { v: p50, label: "p50", color: "#7BD389" },
    { v: p95, label: "p95", color: "#F5B041" },
    { v: p99, label: "p99", color: "#EC6B5E" },
  ];
  markers.forEach((m, i) => {
    if (m.v > start + nBins * binW) return;
    sciChartSurface.annotations.add(
      new S.VerticalLineAnnotation({
        x1: m.v,
        stroke: m.color,
        strokeThickness: 2,
        strokeDashArray: [6, 4],
        showLabel: false,
      })
    );
    sciChartSurface.annotations.add(
      new S.TextAnnotation({
        x1: m.v,
        y1: 0.02 + i * 0.07,
        yCoordinateMode: S.ECoordinateMode.Relative,
        horizontalAnchorPoint: S.EHorizontalAnchorPoint.Left,
        verticalAnchorPoint: S.EVerticalAnchorPoint.Top,
        text: ` ${m.label} = ${fmt(m.v)} ms`,
        textColor: m.color,
        fontSize: 13,
      })
    );
  });

  // Note about the clipped tail
  sciChartSurface.annotations.add(
    new S.TextAnnotation({
      x1: 0.99,
      y1: 0.02,
      xCoordinateMode: S.ECoordinateMode.Relative,
      yCoordinateMode: S.ECoordinateMode.Relative,
      horizontalAnchorPoint: S.EHorizontalAnchorPoint.Right,
      verticalAnchorPoint: S.EVerticalAnchorPoint.Top,
      text: `${overflow.toLocaleString()} requests > ${fmt(start + nBins * binW)} ms not shown (max ${fmt(pMax)} ms)`,
      textColor: "#B0B8C8",
      fontSize: 12,
    })
  );

  sciChartSurface.chartModifiers.add(
    new S.ZoomPanModifier(),
    new S.MouseWheelZoomModifier(),
    new S.ZoomExtentsModifier()
  );

  window.chartReady(sciChartSurface);
})();
