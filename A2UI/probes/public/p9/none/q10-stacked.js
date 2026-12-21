(async function () {
  SciChart.SciChartSurface.loadWasmFromCDN();

  const {
    SciChartSurface,
    NumericAxis,
    XyDataSeries,
    StackedColumnCollection,
    StackedColumnRenderableSeries,
    LegendModifier,
    RolloverModifier,
    ZoomExtentsModifier,
    NumberRange,
    EAxisAlignment,
    ELegendOrientation,
    ELegendPlacement,
    Thickness
  } = SciChart;

  const months = DATA.months;
  const products = DATA.products;
  const colors = ["#4E79A7", "#F28E2B", "#59A14F"];

  const { sciChartSurface, wasmContext } = await SciChartSurface.create("chart", {
    title: "Monthly revenue by product line",
    titleStyle: { fontSize: 18, color: "#333333" },
    background: "#FFFFFF",
    padding: new Thickness(10, 20, 10, 10)
  });

  const xValues = months.map((_, i) => i);
  const totals = xValues.map(i => products.reduce((s, p) => s + (p.revenue[i] || 0), 0));

  const xAxis = new NumericAxis(wasmContext, {
    axisTitle: "Month",
    autoTicks: false,
    majorDelta: 1,
    minorDelta: 1,
    drawMinorGridLines: false,
    drawMajorGridLines: false,
    visibleRange: new NumberRange(-0.6, months.length - 0.4),
    axisTitleStyle: { fontSize: 13, color: "#555555" },
    labelStyle: { fontSize: 12, color: "#444444" },
    majorGridLineStyle: { color: "#EEEEEE" }
  });
  xAxis.labelProvider.formatLabel = v => {
    const i = Math.round(v);
    return i >= 0 && i < months.length && Math.abs(v - i) < 1e-6 ? months[i] : "";
  };
  xAxis.labelProvider.formatCursorLabel = xAxis.labelProvider.formatLabel;
  sciChartSurface.xAxes.add(xAxis);

  const yAxis = new NumericAxis(wasmContext, {
    axisTitle: "Revenue",
    axisAlignment: EAxisAlignment.Left,
    growBy: new NumberRange(0, 0.1),
    labelPrecision: 0,
    drawMinorGridLines: false,
    majorGridLineStyle: { color: "#E6E6E6", strokeThickness: 1 },
    axisTitleStyle: { fontSize: 13, color: "#555555" },
    labelStyle: { fontSize: 12, color: "#444444" }
  });
  sciChartSurface.yAxes.add(yAxis);

  const collection = new StackedColumnCollection(wasmContext);
  collection.dataPointWidth = 0.65;

  products.forEach((p, idx) => {
    const ds = new XyDataSeries(wasmContext, {
      xValues: xValues,
      yValues: p.revenue.slice(0, months.length),
      dataSeriesName: p.name
    });
    const series = new StackedColumnRenderableSeries(wasmContext, {
      dataSeries: ds,
      fill: colors[idx % colors.length],
      stroke: "#FFFFFF",
      strokeThickness: 1,
      stackedGroupId: "revenue"
    });
    series.rolloverModifierProps.tooltipColor = colors[idx % colors.length];
    series.rolloverModifierProps.tooltipTextColor = "#FFFFFF";
    series.rolloverModifierProps.tooltipLabelX = "";
    series.rolloverModifierProps.tooltipLabelY = "";
    series.rolloverModifierProps.tooltipDataTemplate = seriesInfo => {
      const i = Math.round(seriesInfo.xValue);
      const val = p.revenue[i] || 0;
      const share = totals[i] ? (val / totals[i]) * 100 : 0;
      return [
        p.name + " — " + (months[i] || ""),
        val.toLocaleString() + " (" + share.toFixed(1) + "%)"
      ];
    };
    collection.add(series);
  });

  sciChartSurface.renderableSeries.add(collection);

  sciChartSurface.chartModifiers.add(
    new LegendModifier({
      showCheckboxes: true,
      showSeriesMarkers: true,
      orientation: ELegendOrientation.Horizontal,
      placement: ELegendPlacement.TopLeft
    }),
    new RolloverModifier({ showRolloverLine: false }),
    new ZoomExtentsModifier()
  );

  sciChartSurface.zoomExtentsY();

  if (typeof window.chartReady === "function") {
    window.chartReady(sciChartSurface);
  }
})();
