(async () => {
  const {
    SciChartSurface, NumberRange, DateTimeNumericAxis, NumericAxis, XyDataSeries,
    FastLineRenderableSeries, VerticalLineAnnotation, ELabelPlacement, EAxisAlignment,
    ZoomPanModifier, MouseWheelZoomModifier, ZoomExtentsModifier, SciChartJsNavyTheme,
    EAutoRange
  } = SciChart;

  SciChartSurface.loadWasmFromCDN();

  const { sciChartSurface, wasmContext } = await SciChartSurface.create("chart", {
    theme: new SciChartJsNavyTheme(),
    title: "Pressure trend with maintenance events",
    titleStyle: { fontSize: 16 }
  });

  const t = DATA.t;
  const p = DATA.pressureBar;

  const xAxis = new DateTimeNumericAxis(wasmContext, {
    axisTitle: "Time",
    growBy: new NumberRange(0.01, 0.01)
  });
  const yAxis = new NumericAxis(wasmContext, {
    axisTitle: "Pressure (bar)",
    axisAlignment: EAxisAlignment.Left,
    autoRange: EAutoRange.Always,
    growBy: new NumberRange(0.1, 0.15),
    labelPrecision: 2
  });
  sciChartSurface.xAxes.add(xAxis);
  sciChartSurface.yAxes.add(yAxis);

  const ds = new XyDataSeries(wasmContext, {
    xValues: t,
    yValues: p,
    dataSeriesName: "Pressure (bar)",
    isSorted: true,
    containsNaN: false
  });
  sciChartSurface.renderableSeries.add(
    new FastLineRenderableSeries(wasmContext, {
      dataSeries: ds,
      stroke: "#4FC3F7",
      strokeThickness: 2
    })
  );

  // Mean pressure in the 24 h before / after an event, to quantify the effect
  const meanIn = (from, to) => {
    let s = 0, n = 0;
    for (let i = 0; i < t.length; i++) {
      if (t[i] >= from && t[i] < to && Number.isFinite(p[i])) { s += p[i]; n++; }
    }
    return n ? s / n : NaN;
  };

  const colors = ["#FFB74D", "#E57373", "#81C784"];
  (DATA.events || []).slice().sort((a, b) => a.t - b.t).forEach((ev, i) => {
    const before = meanIn(ev.t - 24 * 3600, ev.t);
    const after = meanIn(ev.t, ev.t + 24 * 3600);
    const delta = after - before;
    const deltaText = Number.isFinite(delta)
      ? ` (24h avg ${delta >= 0 ? "+" : ""}${delta.toFixed(2)} bar)`
      : "";
    const color = colors[i % colors.length];
    sciChartSurface.annotations.add(
      new VerticalLineAnnotation({
        x1: ev.t,
        stroke: color,
        strokeThickness: 2,
        strokeDashArray: [6, 4],
        showLabel: true,
        labelPlacement: ELabelPlacement.TopRight,
        labelValue: ev.label + deltaText,
        axisLabelFill: color,
        axisLabelStroke: "#0B1A2B",
        axisFontSize: 12
      })
    );
  });

  sciChartSurface.chartModifiers.add(
    new ZoomPanModifier(),
    new MouseWheelZoomModifier(),
    new ZoomExtentsModifier()
  );

  sciChartSurface.zoomExtents();
  window.chartReady(sciChartSurface);
})();
