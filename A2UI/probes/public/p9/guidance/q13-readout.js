(async () => {
  const {
    SciChartSurface, NumericAxis, NumberRange, XyDataSeries, FastLineRenderableSeries,
    CursorModifier, MouseWheelZoomModifier, ZoomExtentsModifier, EAxisAlignment, ENumericFormat
  } = SciChart;

  await SciChartSurface.loadWasmFromCDN();

  const { sciChartSurface, wasmContext } = await SciChartSurface.create("chart");

  const POWER_COLOR = "#FF9F1C";
  const CURRENT_COLOR = "#2EC4F1";

  sciChartSurface.xAxes.add(new NumericAxis(wasmContext, {
    axisTitle: "Time (s)",
    labelFormat: ENumericFormat.Decimal,
    labelPrecision: 1,
    growBy: new NumberRange(0.01, 0.01)
  }));

  sciChartSurface.yAxes.add(new NumericAxis(wasmContext, {
    id: "powerAxis",
    axisTitle: "Power (kW)",
    axisAlignment: EAxisAlignment.Left,
    labelFormat: ENumericFormat.Decimal,
    labelPrecision: 2,
    growBy: new NumberRange(0.1, 0.1),
    axisTitleStyle: { color: POWER_COLOR },
    labelStyle: { color: POWER_COLOR }
  }));

  sciChartSurface.yAxes.add(new NumericAxis(wasmContext, {
    id: "currentAxis",
    axisTitle: "Current (A)",
    axisAlignment: EAxisAlignment.Right,
    labelFormat: ENumericFormat.Decimal,
    labelPrecision: 2,
    growBy: new NumberRange(0.1, 0.1),
    axisTitleStyle: { color: CURRENT_COLOR },
    labelStyle: { color: CURRENT_COLOR }
  }));

  sciChartSurface.renderableSeries.add(new FastLineRenderableSeries(wasmContext, {
    yAxisId: "powerAxis",
    stroke: POWER_COLOR,
    strokeThickness: 2,
    dataSeries: new XyDataSeries(wasmContext, {
      xValues: DATA.x,
      yValues: DATA.powerKw,
      dataSeriesName: "Power (kW)"
    })
  }));

  sciChartSurface.renderableSeries.add(new FastLineRenderableSeries(wasmContext, {
    yAxisId: "currentAxis",
    stroke: CURRENT_COLOR,
    strokeThickness: 2,
    dataSeries: new XyDataSeries(wasmContext, {
      xValues: DATA.x,
      yValues: DATA.currentA,
      dataSeriesName: "Current (A)"
    })
  }));

  const legendTemplate = (seriesInfos) => {
    let out = "";
    if (seriesInfos.length > 0) {
      out += `<text x="10" y="20" font-size="14" font-family="Verdana" fill="#FFFFFF">t = ${seriesInfos[0].formattedXValue} s</text>`;
    }
    seriesInfos.forEach((si, i) => {
      out += `<text x="10" y="${42 + i * 22}" font-size="14" font-family="Verdana" fill="${si.stroke}">${si.seriesName}: ${si.formattedYValue}</text>`;
    });
    return `<svg width="100%" height="100%">${out}</svg>`;
  };

  sciChartSurface.chartModifiers.add(
    new CursorModifier({
      crosshairStroke: "#AAAAAA",
      crosshairStrokeThickness: 1,
      showXLine: true,
      showYLine: true,
      showTooltip: true,
      showAxisLabels: true,
      tooltipContainerBackground: "#333333",
      tooltipTextStroke: "#FFFFFF",
      axisLabelFill: "#555555",
      axisLabelStroke: "#FFFFFF",
      tooltipLegendTemplate: legendTemplate
    }),
    new MouseWheelZoomModifier(),
    new ZoomExtentsModifier()
  );

  window.chartReady(sciChartSurface);
})();
