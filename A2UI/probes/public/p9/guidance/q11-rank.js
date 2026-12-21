(async () => {
  await SciChart.SciChartSurface.loadWasmFromCDN();

  const {
    SciChartSurface, NumericAxis, FastRectangleRenderableSeries, XyxDataSeries,
    EColumnMode, EColumnYMode, EAxisAlignment, NumberRange, Thickness,
    TextLabelProvider, EDataLabelSkipMode, EVerticalTextPosition,
    EHorizontalTextPosition, ETextAlignment, ETitlePosition, SciChartJsNavyTheme
  } = SciChart;

  const top10 = [...window.DATA.machines]
    .sort((a, b) => b.downtimeHours - a.downtimeHours)
    .slice(0, 10);

  const { sciChartSurface, wasmContext } = await SciChartSurface.create("chart", {
    theme: new SciChartJsNavyTheme()
  });

  sciChartSurface.title = "Top 10 Machines by Downtime (Last Month)";
  sciChartSurface.titleStyle = {
    fontSize: 20,
    alignment: ETextAlignment.Center,
    position: ETitlePosition.Top,
    placeWithinChart: false,
    padding: Thickness.fromString("10 0 6 0")
  };
  sciChartSurface.padding = new Thickness(10, 30, 10, 10);

  const maxVal = top10.length ? top10[0].downtimeHours : 1;

  // X axis (bottom): downtime hours
  sciChartSurface.xAxes.add(new NumericAxis(wasmContext, {
    axisAlignment: EAxisAlignment.Bottom,
    axisTitle: "Downtime (hours)",
    visibleRange: new NumberRange(0, maxVal * 1.12),
    drawMinorGridLines: false,
    labelPrecision: 0
  }));

  // Y axis (left): rank 0..9, flipped so the largest is at the top, labelled by machine name
  const labelProvider = new TextLabelProvider({
    labels: top10.map((m, i) => `${i + 1}. ${m.name}`)
  });
  const yAxis = new NumericAxis(wasmContext, {
    axisAlignment: EAxisAlignment.Left,
    labelProvider,
    visibleRange: new NumberRange(-0.5, top10.length - 0.5),
    flippedCoordinates: true,
    autoTicks: false,
    majorDelta: 1,
    minorDelta: 1,
    drawMajorBands: false,
    drawMajorGridLines: false,
    drawMinorGridLines: false,
    drawMinorTickLines: false,
    labelStyle: { fontSize: 13 }
  });
  yAxis.axisRenderer.hideOverlappingLabels = false;
  yAxis.axisRenderer.keepLabelsWithinAxis = false;
  sciChartSurface.yAxes.add(yAxis);

  const xValues = [], x1Values = [], yValues = [], metadata = [];
  top10.forEach((m, i) => {
    xValues.push(0);
    x1Values.push(m.downtimeHours);
    yValues.push(i);
    metadata.push({ isSelected: false, name: m.name, hours: m.downtimeHours });
  });

  const dataSeries = new XyxDataSeries(wasmContext, { xValues, yValues, x1Values, metadata });

  sciChartSurface.renderableSeries.add(new FastRectangleRenderableSeries(wasmContext, {
    dataSeries,
    columnXMode: EColumnMode.StartEnd,
    columnYMode: EColumnYMode.CenterHeight,
    defaultY1: 0.7,
    fill: "#4C9BE8",
    stroke: "#2F7BC4",
    strokeThickness: 1,
    dataLabels: {
      skipMode: EDataLabelSkipMode.ShowAll,
      verticalTextPosition: EVerticalTextPosition.Center,
      horizontalTextPosition: EHorizontalTextPosition.Center,
      style: { fontFamily: "Arial", fontSize: 13 },
      color: "#FFFFFF",
      metaDataSelector: (md) => `${Number(md.hours).toLocaleString(undefined, { maximumFractionDigits: 1 })} h`
    }
  }));

  window.chartReady(sciChartSurface);
})();
