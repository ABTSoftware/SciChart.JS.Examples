(async function () {
  SciChart.SciChartSurface.loadWasmFromCDN();

  const {
    SciChartSurface, NumericAxis, FastColumnRenderableSeries, XyDataSeries,
    NumberRange, TextAnnotation, EHorizontalAnchorPoint, EVerticalAnchorPoint,
    TextLabelProvider, SciChartJSLightTheme, ECoordinateMode
  } = SciChart;

  const regions = (window.DATA && window.DATA.regions) || [];
  const total = regions.reduce((s, r) => s + (Number(r.sales) || 0), 0);
  const rows = regions
    .map(r => ({ name: r.name, sales: Number(r.sales) || 0, pct: total > 0 ? (Number(r.sales) || 0) / total * 100 : 0 }))
    .sort((a, b) => b.pct - a.pct);

  const names = rows.map(r => r.name);
  const xs = rows.map((_, i) => i);
  const ys = rows.map(r => r.pct);
  const maxPct = ys.length ? Math.max(...ys) : 100;

  const { sciChartSurface, wasmContext } = await SciChartSurface.create("chart", {
    theme: new SciChartJSLightTheme(),
    title: "Share of this year's sales by region",
    titleStyle: { fontSize: 20, color: "#222" }
  });

  const xAxis = new NumericAxis(wasmContext, {
    visibleRange: new NumberRange(-0.5, Math.max(rows.length - 0.5, 0.5)),
    autoTicks: false,
    majorDelta: 1,
    minorDelta: 1,
    drawMajorGridLines: false,
    drawMinorGridLines: false,
    drawMinorTickLines: false,
    labelProvider: new TextLabelProvider({ labels: names }),
    labelStyle: { fontSize: 14, color: "#333" },
    axisTitle: "Region",
    axisTitleStyle: { fontSize: 14, color: "#555" }
  });

  const yAxis = new NumericAxis(wasmContext, {
    visibleRange: new NumberRange(0, Math.ceil((maxPct * 1.18) / 5) * 5 || 100),
    labelPostfix: "%",
    labelPrecision: 0,
    drawMinorGridLines: false,
    labelStyle: { fontSize: 12, color: "#555" },
    axisTitle: "Share of total sales",
    axisTitleStyle: { fontSize: 14, color: "#555" }
  });

  sciChartSurface.xAxes.add(xAxis);
  sciChartSurface.yAxes.add(yAxis);

  const dataSeries = new XyDataSeries(wasmContext, { xValues: xs, yValues: ys, dataSeriesName: "Share" });

  sciChartSurface.renderableSeries.add(new FastColumnRenderableSeries(wasmContext, {
    dataSeries,
    fill: "#3B76C4",
    stroke: "#3B76C4",
    strokeThickness: 0,
    dataPointWidth: 0.6
  }));

  rows.forEach((r, i) => {
    sciChartSurface.annotations.add(new TextAnnotation({
      x1: i,
      y1: r.pct,
      text: r.pct.toFixed(1) + "%",
      horizontalAnchorPoint: EHorizontalAnchorPoint.Center,
      verticalAnchorPoint: EVerticalAnchorPoint.Bottom,
      fontSize: 15,
      fontWeight: "bold",
      textColor: "#222"
    }));
  });

  window.chartReady(sciChartSurface);
})();
