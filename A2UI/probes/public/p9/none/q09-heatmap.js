(async function () {
  const {
    SciChartSurface,
    NumericAxis,
    UniformHeatmapDataSeries,
    UniformHeatmapRenderableSeries,
    HeatmapColorMap,
    HeatmapLegend,
    ZoomPanModifier,
    ZoomExtentsModifier,
    MouseWheelZoomModifier,
    CursorModifier,
    NumberRange,
    EAutoRange,
    SciChartJsNavyTheme,
    Thickness
  } = SciChart;

  SciChartSurface.loadWasmFromCDN();

  const zValues = window.DATA.z;
  const nRows = zValues.length;
  const nCols = zValues[0].length;

  // Data range for the colour scale
  let zMin = Infinity, zMax = -Infinity;
  for (let r = 0; r < nRows; r++) {
    const row = zValues[r];
    for (let c = 0; c < nCols; c++) {
      const v = row[c];
      if (Number.isFinite(v)) {
        if (v < zMin) zMin = v;
        if (v > zMax) zMax = v;
      }
    }
  }
  if (!Number.isFinite(zMin)) { zMin = 0; zMax = 1; }
  if (zMin === zMax) { zMax = zMin + 1; }

  // Sequential thermal palette (dark = cold, bright = hot)
  const gradientStops = [
    { offset: 0.0, color: "#000004" },
    { offset: 0.15, color: "#280B54" },
    { offset: 0.35, color: "#65156E" },
    { offset: 0.55, color: "#B63655" },
    { offset: 0.75, color: "#ED6925" },
    { offset: 0.9, color: "#FBB61A" },
    { offset: 1.0, color: "#FCFFA4" }
  ];

  // Layout: heatmap on the left, legend on the right
  const host = document.getElementById("chart");
  host.style.display = "flex";
  host.style.flexDirection = "row";
  host.style.width = host.style.width || "100%";
  host.style.height = host.style.height || "100%";

  const chartDiv = document.createElement("div");
  chartDiv.id = "chart-heatmap";
  chartDiv.style.flex = "1 1 auto";
  chartDiv.style.height = "100%";
  chartDiv.style.minWidth = "0";

  const legendDiv = document.createElement("div");
  legendDiv.id = "chart-legend";
  legendDiv.style.flex = "0 0 110px";
  legendDiv.style.height = "100%";

  host.appendChild(chartDiv);
  host.appendChild(legendDiv);

  const theme = new SciChartJsNavyTheme();

  const { sciChartSurface, wasmContext } = await SciChartSurface.create("chart-heatmap", {
    theme,
    title: "Plate temperature field",
    titleStyle: { fontSize: 18 },
    padding: new Thickness(10, 10, 10, 10)
  });

  const xAxis = new NumericAxis(wasmContext, {
    axisTitle: "x (grid column)",
    autoRange: EAutoRange.Never,
    visibleRange: new NumberRange(0, nCols),
    drawMajorGridLines: false,
    drawMinorGridLines: false
  });
  const yAxis = new NumericAxis(wasmContext, {
    axisTitle: "y (grid row)",
    autoRange: EAutoRange.Never,
    visibleRange: new NumberRange(0, nRows),
    drawMajorGridLines: false,
    drawMinorGridLines: false
  });
  sciChartSurface.xAxes.add(xAxis);
  sciChartSurface.yAxes.add(yAxis);

  const dataSeries = new UniformHeatmapDataSeries(wasmContext, {
    xStart: 0,
    xStep: 1,
    yStart: 0,
    yStep: 1,
    zValues: zValues,
    dataSeriesName: "Temperature (°C)"
  });

  const colorMap = new HeatmapColorMap({
    minimum: zMin,
    maximum: zMax,
    gradientStops
  });

  const heatmapSeries = new UniformHeatmapRenderableSeries(wasmContext, {
    dataSeries,
    colorMap,
    useLinearTextureFiltering: false
  });
  sciChartSurface.renderableSeries.add(heatmapSeries);

  sciChartSurface.chartModifiers.add(
    new ZoomPanModifier(),
    new MouseWheelZoomModifier(),
    new ZoomExtentsModifier(),
    new CursorModifier({ showTooltip: true, showAxisLabels: true })
  );

  // Colour legend
  try {
    await HeatmapLegend.create("chart-legend", {
      theme,
      yAxisOptions: {
        axisTitle: "Temperature (°C)",
        isInnerAxis: true,
        labelStyle: { fontSize: 12 },
        axisTitleStyle: { fontSize: 13 },
        labelPrecision: 1
      },
      colorMap: {
        minimum: zMin,
        maximum: zMax,
        gradientStops
      }
    });
  } catch (e) {
    console.warn("HeatmapLegend could not be created:", e);
  }

  window.chartReady(sciChartSurface);
})();
