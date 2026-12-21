(async function () {
  const {
    SciChartSurface, NumericAxis, FastColumnRenderableSeries, XyDataSeries,
    NumberRange, VerticalLineAnnotation, TextAnnotation, ECoordinateMode,
    EHorizontalAnchorPoint, EVerticalAnchorPoint, ZoomPanModifier,
    MouseWheelZoomModifier, ZoomExtentsModifier, SciChartJsNavyTheme,
    EAxisAlignment
  } = SciChart;

  await SciChartSurface.loadWasmFromCDN();

  // ---- Data prep ----
  const raw = (window.DATA && window.DATA.latencyMs) || [];
  const vals = raw.filter(v => typeof v === "number" && isFinite(v)).slice().sort((a, b) => a - b);
  const n = vals.length;
  const q = p => {
    if (!n) return 0;
    const idx = (n - 1) * p, lo = Math.floor(idx), hi = Math.ceil(idx);
    return vals[lo] + (vals[hi] - vals[lo]) * (idx - lo);
  };
  const minV = vals[0], maxV = vals[n - 1];
  const p50 = q(0.5), p95 = q(0.95), p99 = q(0.99), cap = q(0.995);
  const mean = vals.reduce((s, v) => s + v, 0) / n;

  // Freedman–Diaconis bin width over the main body (min..p99.5); long tail summarised separately
  const iqr = q(0.75) - q(0.25);
  let bw = iqr > 0 ? (2 * iqr) / Math.cbrt(n) : (cap - minV) / 50 || 1;
  let span = Math.max(cap - minV, 1e-9);
  let nb = Math.ceil(span / bw);
  nb = Math.min(120, Math.max(20, nb));
  // nice-ish bin width
  bw = span / nb;
  const mag = Math.pow(10, Math.floor(Math.log10(bw)));
  const steps = [1, 2, 2.5, 5, 10];
  bw = steps.map(s => s * mag).find(s => s >= bw) || bw;
  const start = Math.floor(minV / bw) * bw;
  nb = Math.ceil((cap - start) / bw) || 1;

  const counts = new Array(nb).fill(0);
  let overflow = 0;
  for (const v of vals) {
    let i = Math.floor((v - start) / bw);
    if (i >= nb) { if (v <= cap) i = nb - 1; else { overflow++; continue; } }
    if (i < 0) i = 0;
    counts[i]++;
  }
  const xs = counts.map((_, i) => start + (i + 0.5) * bw);
  const maxCount = Math.max(...counts);

  // ---- Surface ----
  const { sciChartSurface, wasmContext } = await SciChartSurface.create("chart", {
    theme: new SciChartJsNavyTheme(),
    title: `Request latency distribution (n = ${n.toLocaleString()}, bin width ${+bw.toFixed(3)} ms)`,
    titleStyle: { fontSize: 16 }
  });

  const fmt = v => (v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2));

  sciChartSurface.xAxes.add(new NumericAxis(wasmContext, {
    axisTitle: "Latency (ms)",
    visibleRange: new NumberRange(start, start + nb * bw),
    drawMinorGridLines: false
  }));
  sciChartSurface.yAxes.add(new NumericAxis(wasmContext, {
    axisTitle: "Requests per bin",
    axisAlignment: EAxisAlignment.Left,
    visibleRange: new NumberRange(0, maxCount * 1.15),
    drawMinorGridLines: false,
    labelPrecision: 0
  }));

  const ds = new XyDataSeries(wasmContext, { dataSeriesName: "Requests" });
  ds.appendRange(xs, counts);

  sciChartSurface.renderableSeries.add(new FastColumnRenderableSeries(wasmContext, {
    dataSeries: ds,
    fill: "#4C9BE8CC",
    stroke: "#2F6FB0",
    strokeThickness: 1,
    dataPointWidth: 0.92
  }));

  // ---- Percentile markers ----
  const markers = [
    { v: p50, label: "p50", color: "#7CE38B" },
    { v: p95, label: "p95", color: "#F2C14E" },
    { v: p99, label: "p99", color: "#F26B6B" }
  ];
  markers.forEach((m, i) => {
    sciChartSurface.annotations.add(new VerticalLineAnnotation({
      x1: m.v, stroke: m.color, strokeThickness: 2, strokeDashArray: [6, 4], showLabel: false
    }));
    sciChartSurface.annotations.add(new TextAnnotation({
      x1: m.v, y1: 0.03 + i * 0.07,
      xCoordinateMode: ECoordinateMode.DataValue,
      yCoordinateMode: ECoordinateMode.Relative,
      horizontalAnchorPoint: EHorizontalAnchorPoint.Left,
      verticalAnchorPoint: EVerticalAnchorPoint.Top,
      text: ` ${m.label} = ${fmt(m.v)} ms`,
      textColor: m.color,
      fontSize: 13
    }));
  });

  // ---- Summary box ----
  const summary = [
    `min ${fmt(minV)} ms · mean ${fmt(mean)} ms · median ${fmt(p50)} ms · max ${fmt(maxV)} ms`,
    overflow > 0
      ? `${overflow} slowest requests (> p99.5 = ${fmt(cap)} ms, up to ${fmt(maxV)} ms) not shown`
      : `All requests shown`
  ];
  summary.forEach((t, i) => {
    sciChartSurface.annotations.add(new TextAnnotation({
      x1: 0.98, y1: 0.03 + i * 0.07,
      xCoordinateMode: ECoordinateMode.Relative,
      yCoordinateMode: ECoordinateMode.Relative,
      horizontalAnchorPoint: EHorizontalAnchorPoint.Right,
      verticalAnchorPoint: EVerticalAnchorPoint.Top,
      text: t,
      textColor: "#D0D8E8",
      fontSize: 12
    }));
  });

  sciChartSurface.chartModifiers.add(
    new ZoomPanModifier(),
    new MouseWheelZoomModifier(),
    new ZoomExtentsModifier()
  );

  window.chartReady(sciChartSurface);
})();
