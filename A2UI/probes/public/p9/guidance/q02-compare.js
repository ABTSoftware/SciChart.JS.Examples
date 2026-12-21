(async () => {
  const {
    SciChartSurface, NumericAxis, FastLineRenderableSeries, XyDataSeries,
    LegendModifier, ZoomPanModifier, MouseWheelZoomModifier, ZoomExtentsModifier,
    RolloverModifier, HorizontalLineAnnotation, ELabelPlacement, NumberRange,
    EAutoRange, ELegendOrientation, ELegendPlacement, Thickness
  } = SciChart;

  await SciChartSurface.loadWasmFromCDN();

  const DATA = window.DATA;
  const t = DATA.t;
  const sensors = DATA.sensors;
  const colors = ["#4E9AF1", "#F5A623", "#E0457B"];

  // Statistics per sensor
  const stats = sensors.map((s) => {
    let sum = 0, n = 0, min = Infinity, max = -Infinity;
    for (const v of s.values) {
      if (v == null || !isFinite(v)) continue;
      sum += v; n++;
      if (v < min) min = v;
      if (v > max) max = v;
    }
    return { name: s.name, mean: n ? sum / n : NaN, min, max };
  });
  let highestIdx = 0;
  stats.forEach((s, i) => { if (s.mean > stats[highestIdx].mean) highestIdx = i; });

  const { sciChartSurface, wasmContext } = await SciChartSurface.create("chart", {
    title: `Pressure sensors over the shift — highest on average: ${stats[highestIdx].name} (mean ${stats[highestIdx].mean.toFixed(2)} bar)`,
    titleStyle: { fontSize: 16 },
    padding: new Thickness(8, 16, 8, 8)
  });

  const xAxis = new NumericAxis(wasmContext, {
    axisTitle: "Time since shift start (h:mm)",
    autoRange: EAutoRange.Once,
    drawMinorGridLines: false
  });
  xAxis.labelProvider.formatLabel = (v) => {
    const h = Math.floor(v / 3600);
    const m = Math.floor((v % 3600) / 60);
    return `${h}:${String(m).padStart(2, "0")}`;
  };
  xAxis.labelProvider.formatCursorLabel = xAxis.labelProvider.formatLabel;
  sciChartSurface.xAxes.add(xAxis);

  const yAxis = new NumericAxis(wasmContext, {
    axisTitle: "Pressure (bar)",
    autoRange: EAutoRange.Always,
    growBy: new NumberRange(0.08, 0.08),
    drawMinorGridLines: false
  });
  yAxis.labelProvider.formatLabel = (v) => v.toFixed(2);
  sciChartSurface.yAxes.add(yAxis);

  sensors.forEach((s, i) => {
    const color = colors[i % colors.length];
    const dataSeries = new XyDataSeries(wasmContext, {
      dataSeriesName: `${s.name} (mean ${stats[i].mean.toFixed(2)} bar)`,
      isSorted: true,
      containsNaN: true
    });
    dataSeries.appendRange(t, s.values.map((v) => (v == null ? NaN : v)));
    sciChartSurface.renderableSeries.add(new FastLineRenderableSeries(wasmContext, {
      dataSeries,
      stroke: color,
      strokeThickness: i === highestIdx ? 2.5 : 1.5,
      opacity: i === highestIdx ? 1 : 0.85
    }));

    // Dashed mean line per sensor
    sciChartSurface.annotations.add(new HorizontalLineAnnotation({
      y1: stats[i].mean,
      stroke: color,
      strokeThickness: 1,
      strokeDashArray: [6, 4],
      showLabel: true,
      labelPlacement: ELabelPlacement.Axis,
      axisLabelFill: color,
      axisLabelStroke: "#FFFFFF"
    }));
  });

  sciChartSurface.chartModifiers.add(
    new LegendModifier({
      showCheckboxes: true,
      orientation: ELegendOrientation.Vertical,
      placement: ELegendPlacement.TopLeft
    }),
    new RolloverModifier({ showTooltip: true }),
    new ZoomPanModifier({ enableZoom: true }),
    new MouseWheelZoomModifier(),
    new ZoomExtentsModifier()
  );

  sciChartSurface.zoomExtents();
  window.chartReady(sciChartSurface);
})();
