(async function () {
  await SciChart.SciChartSurface.loadWasmFromCDN();

  const {
    SciChartSurface, NumericAxis, DateTimeNumericAxis, XyDataSeries,
    FastLineRenderableSeries, VerticalLineAnnotation, TextAnnotation, LineAnnotation,
    ZoomPanModifier, MouseWheelZoomModifier, ZoomExtentsModifier,
    NumberRange, ECoordinateMode, EHorizontalAnchorPoint, EVerticalAnchorPoint, EAxisAlignment
  } = SciChart;

  const D = window.DATA;
  const t = D.t, p = D.pressureBar;
  const events = (D.events || []).slice().sort((a, b) => a.t - b.t);

  const { sciChartSurface, wasmContext } = await SciChartSurface.create("chart", {
    title: "Pressure trend with maintenance events",
    titleStyle: { fontSize: 16 }
  });

  const xAxis = new DateTimeNumericAxis(wasmContext, {
    axisTitle: "Time",
    axisTitleStyle: { fontSize: 12 }
  });
  const yAxis = new NumericAxis(wasmContext, {
    axisTitle: "Pressure (bar)",
    axisTitleStyle: { fontSize: 12 },
    axisAlignment: EAxisAlignment.Left,
    growBy: new NumberRange(0.1, 0.15),
    labelPrecision: 2
  });
  sciChartSurface.xAxes.add(xAxis);
  sciChartSurface.yAxes.add(yAxis);

  const ds = new XyDataSeries(wasmContext, { dataSeriesName: "Pressure (bar)" });
  ds.appendRange(t, p);
  sciChartSurface.renderableSeries.add(new FastLineRenderableSeries(wasmContext, {
    dataSeries: ds,
    stroke: "#4FC3F7",
    strokeThickness: 1.5
  }));

  // Mean pressure in a window [a, b)
  function meanBetween(a, b) {
    let s = 0, n = 0;
    for (let i = 0; i < t.length; i++) {
      if (t[i] >= a && t[i] < b && isFinite(p[i])) { s += p[i]; n++; }
    }
    return n ? s / n : null;
  }

  const WINDOW = 24 * 3600; // 24h before/after comparison
  const colors = ["#FFB74D", "#E57373", "#BA68C8"];

  events.forEach((ev, idx) => {
    const c = colors[idx % colors.length];

    sciChartSurface.annotations.add(new VerticalLineAnnotation({
      x1: ev.t,
      stroke: c,
      strokeThickness: 2,
      strokeDashArray: [6, 4],
      showLabel: false
    }));

    sciChartSurface.annotations.add(new TextAnnotation({
      x1: ev.t,
      y1: 0.02,
      yCoordinateMode: ECoordinateMode.Relative,
      horizontalAnchorPoint: EHorizontalAnchorPoint.Center,
      verticalAnchorPoint: EVerticalAnchorPoint.Top,
      text: ev.label,
      textColor: c,
      fontSize: 13,
      fontWeight: "bold",
      background: "rgba(20,20,30,0.75)"
    }));

    // 24h mean before vs after to show the event's effect
    const before = meanBetween(ev.t - WINDOW, ev.t);
    const after = meanBetween(ev.t, ev.t + WINDOW);
    if (before !== null) {
      sciChartSurface.annotations.add(new LineAnnotation({
        x1: ev.t - WINDOW, x2: ev.t, y1: before, y2: before,
        stroke: "rgba(255,255,255,0.7)", strokeThickness: 2
      }));
    }
    if (after !== null) {
      sciChartSurface.annotations.add(new LineAnnotation({
        x1: ev.t, x2: ev.t + WINDOW, y1: after, y2: after,
        stroke: c, strokeThickness: 3
      }));
    }
    if (before !== null && after !== null) {
      const d = after - before;
      sciChartSurface.annotations.add(new TextAnnotation({
        x1: ev.t,
        y1: 0.09,
        yCoordinateMode: ECoordinateMode.Relative,
        horizontalAnchorPoint: EHorizontalAnchorPoint.Center,
        verticalAnchorPoint: EVerticalAnchorPoint.Top,
        text: "24h mean Δ " + (d >= 0 ? "+" : "") + d.toFixed(3) + " bar",
        textColor: "#DDDDDD",
        fontSize: 11
      }));
    }
  });

  sciChartSurface.chartModifiers.add(
    new ZoomPanModifier(),
    new MouseWheelZoomModifier(),
    new ZoomExtentsModifier()
  );

  sciChartSurface.zoomExtents();
  window.chartReady(sciChartSurface);
})();
