(async function () {
  await SciChart.SciChartSurface.loadWasmFromCDN();

  const { sciChartSurface, wasmContext } = await SciChart.SciChartSurface.create("chart", {
    theme: new SciChart.SciChartJSLightTheme()
  });

  const xAxis = new SciChart.NumericAxis(wasmContext, {
    axisTitle: "Time since shift start (h)",
    growBy: new SciChart.NumberRange(0, 0)
  });
  xAxis.labelProvider.formatLabel = (v) => (v / 3600).toFixed(1);
  xAxis.labelProvider.formatCursorLabel = (v) => {
    const h = Math.floor(v / 3600);
    const m = Math.floor((v % 3600) / 60);
    return h + "h " + String(m).padStart(2, "0") + "m";
  };

  const yAxis = new SciChart.NumericAxis(wasmContext, {
    axisTitle: "Pressure (bar)",
    growBy: new SciChart.NumberRange(0.08, 0.08),
    autoRange: SciChart.EAutoRange.Always
  });
  yAxis.labelProvider.formatLabel = (v) => v.toFixed(2);
  yAxis.labelProvider.formatCursorLabel = (v) => v.toFixed(2) + " bar";

  sciChartSurface.xAxes.add(xAxis);
  sciChartSurface.yAxes.add(yAxis);

  const colors = ["#1f77b4", "#e4572e", "#2a9d58"];
  const t = DATA.t;

  // Compute means so the "highest" sensor is easy to read off
  const stats = DATA.sensors.map((s, i) => {
    let sum = 0, n = 0;
    for (const v of s.values) {
      if (v != null && isFinite(v)) { sum += v; n++; }
    }
    return { i, name: s.name, mean: n ? sum / n : NaN };
  });
  const highest = stats.reduce((a, b) => (b.mean > a.mean ? b : a));

  DATA.sensors.forEach((s, i) => {
    const ds = new SciChart.XyDataSeries(wasmContext, {
      dataSeriesName: s.name + " (mean " + stats[i].mean.toFixed(2) + " bar)" +
        (i === highest.i ? " ▲ highest" : "")
    });
    ds.appendRange(t, s.values);

    sciChartSurface.renderableSeries.add(
      new SciChart.FastLineRenderableSeries(wasmContext, {
        dataSeries: ds,
        stroke: colors[i % colors.length],
        strokeThickness: i === highest.i ? 2.5 : 1.5,
        opacity: i === highest.i ? 1 : 0.85
      })
    );

    // Dashed mean line for each sensor
    sciChartSurface.annotations.add(
      new SciChart.HorizontalLineAnnotation({
        y1: stats[i].mean,
        stroke: colors[i % colors.length],
        strokeThickness: 1,
        strokeDashArray: [6, 4],
        showLabel: true,
        labelPlacement: SciChart.ELabelPlacement.Axis,
        labelValue: stats[i].mean.toFixed(2),
        axisLabelFill: colors[i % colors.length],
        axisLabelStroke: "#ffffff"
      })
    );
  });

  sciChartSurface.chartModifiers.add(
    new SciChart.LegendModifier({
      placement: SciChart.ELegendPlacement.TopLeft,
      orientation: SciChart.ELegendOrientation.Vertical,
      showCheckboxes: true,
      showSeriesMarkers: true
    }),
    new SciChart.RolloverModifier({ showTooltip: true }),
    new SciChart.ZoomPanModifier(),
    new SciChart.MouseWheelZoomModifier(),
    new SciChart.ZoomExtentsModifier()
  );

  sciChartSurface.zoomExtents();

  window.chartReady(sciChartSurface);
})();
