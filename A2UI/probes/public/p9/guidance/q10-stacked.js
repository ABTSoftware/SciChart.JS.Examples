(async () => {
  const {
    SciChartSurface, NumericAxis, NumberRange, StackedColumnCollection,
    StackedColumnRenderableSeries, XyDataSeries, TextLabelProvider,
    LegendModifier, ELegendOrientation, ELegendPlacement, EAxisAlignment
  } = SciChart;

  SciChartSurface.loadWasmFromCDN();

  const { sciChartSurface, wasmContext } = await SciChartSurface.create("chart", {
    title: "Monthly revenue by product line",
    titleStyle: { fontSize: 18 }
  });

  const months = DATA.months;
  const xValues = months.map((_, i) => i);

  sciChartSurface.xAxes.add(new NumericAxis(wasmContext, {
    axisTitle: "Month",
    labelProvider: new TextLabelProvider({ labels: months }),
    autoTicks: false,
    majorDelta: 1,
    minorDelta: 1,
    drawMajorGridLines: false,
    drawMinorGridLines: false,
    drawMajorBands: false,
    growBy: new NumberRange(0.05, 0.05)
  }));

  sciChartSurface.yAxes.add(new NumericAxis(wasmContext, {
    axisTitle: "Revenue",
    axisAlignment: EAxisAlignment.Left,
    labelPrecision: 0,
    growBy: new NumberRange(0, 0.08),
    drawMinorGridLines: false
  }));

  const colors = ["#4E79A7", "#F28E2B", "#59A14F"];
  const collection = new StackedColumnCollection(wasmContext, { dataPointWidth: 0.6 });

  DATA.products.forEach((p, i) => {
    collection.add(new StackedColumnRenderableSeries(wasmContext, {
      dataSeries: new XyDataSeries(wasmContext, {
        xValues,
        yValues: p.revenue,
        dataSeriesName: p.name
      }),
      fill: colors[i % colors.length],
      stroke: colors[i % colors.length],
      opacity: 0.9,
      stackedGroupId: "revenue"
    }));
  });

  sciChartSurface.renderableSeries.add(collection);

  sciChartSurface.chartModifiers.add(new LegendModifier({
    orientation: ELegendOrientation.Horizontal,
    placement: ELegendPlacement.TopLeft,
    showCheckboxes: false
  }));

  sciChartSurface.zoomExtents();

  window.chartReady(sciChartSurface);
})();
