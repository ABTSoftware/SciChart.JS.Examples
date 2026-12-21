(async () => {
  const {
    SciChartSurface, NumericAxis, FastColumnRenderableSeries, XyDataSeries,
    NumberRange, EAxisAlignment, SciChartJsNavyTheme, EAutoRange
  } = SciChart;

  await SciChartSurface.loadWasmFromCDN();

  const top = DATA.machines
    .slice()
    .sort((a, b) => b.downtimeHours - a.downtimeHours)
    .slice(0, 10);

  const names = top.map(m => m.name);
  const xs = top.map((_, i) => i);
  const ys = top.map(m => m.downtimeHours);

  const { sciChartSurface, wasmContext } = await SciChartSurface.create("chart", {
    theme: new SciChartJsNavyTheme(),
    title: "Top 10 Machines by Downtime (Last Month), Ranked",
    titleStyle: { fontSize: 18 }
  });

  const xAxis = new NumericAxis(wasmContext, {
    axisTitle: "Machine (ranked, most downtime first)",
    axisTitleStyle: { fontSize: 14 },
    visibleRange: new NumberRange(-0.5, top.length - 0.5),
    autoRange: EAutoRange.Never,
    autoTicks: false,
    majorDelta: 1,
    minorDelta: 1,
    drawMajorGridLines: false,
    drawMinorGridLines: false,
    drawMinorTickLines: false,
    labelStyle: { fontSize: 12 }
  });
  xAxis.labelProvider.formatLabel = v => {
    const i = Math.round(v);
    return i >= 0 && i < names.length && Math.abs(v - i) < 1e-6 ? names[i] : "";
  };
  xAxis.labelProvider.formatCursorLabel = xAxis.labelProvider.formatLabel;

  const yAxis = new NumericAxis(wasmContext, {
    axisTitle: "Downtime (hours)",
    axisTitleStyle: { fontSize: 14 },
    axisAlignment: EAxisAlignment.Left,
    growBy: new NumberRange(0, 0.12),
    autoRange: EAutoRange.Always,
    drawMinorGridLines: false,
    labelStyle: { fontSize: 12 }
  });
  yAxis.labelProvider.numericFormat = undefined;
  yAxis.labelProvider.formatLabel = v => Number(v).toLocaleString(undefined, { maximumFractionDigits: 1 });

  sciChartSurface.xAxes.add(xAxis);
  sciChartSurface.yAxes.add(yAxis);

  const dataSeries = new XyDataSeries(wasmContext, {
    xValues: xs,
    yValues: ys,
    dataSeriesName: "Downtime (hours)"
  });

  const series = new FastColumnRenderableSeries(wasmContext, {
    dataSeries,
    fill: "#4C8BF5",
    stroke: "#4C8BF5",
    strokeThickness: 0,
    dataPointWidth: 0.65,
    dataLabels: {
      style: { fontSize: 12 },
      color: "#FFFFFF",
      numericFormat: undefined
    }
  });
  if (series.dataLabelProvider) {
    series.dataLabelProvider.getText = state =>
      Number(state.yVal()).toLocaleString(undefined, { maximumFractionDigits: 1 });
  }
  sciChartSurface.renderableSeries.add(series);

  window.chartReady(sciChartSurface);
})();
