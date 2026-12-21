// Written by Claude (Opus 5.5) in answer to: "Where does the vibration exceed the 3.0 mm/s alarm limit? Make those points stand out."
// It runs inside an A2UI McpApp sandbox: SciChart.js is the global `SciChart`, the data is in
// window.DATA, and window.chartReady(surface) is a hook the
// page provides (a no-op in the scripted demo). See sandboxChart.ts.
(async () => {
  const {
    SciChartSurface, NumericAxis, FastLineRenderableSeries, XyScatterRenderableSeries,
    XyDataSeries, EllipsePointMarker, HorizontalLineAnnotation, BoxAnnotation, TextAnnotation,
    ECoordinateMode, EHorizontalAnchorPoint, EVerticalAnchorPoint, ELabelPlacement, NumberRange,
    ZoomPanModifier, MouseWheelZoomModifier, ZoomExtentsModifier, SciChartJsNavyTheme, EAxisAlignment
  } = SciChart;

  SciChartSurface.loadWasmFromCDN();

  const LIMIT = 3.0;
  const xs = DATA.x, ys = DATA.y;

  // Collect points exceeding the alarm limit
  const exX = [], exY = [];
  for (let i = 0; i < ys.length; i++) {
    if (ys[i] > LIMIT) { exX.push(xs[i]); exY.push(ys[i]); }
  }

  const { sciChartSurface, wasmContext } = await SciChartSurface.create("chart", {
    theme: new SciChartJsNavyTheme(),
    title: `Vibration RMS — ${exX.length} sample(s) exceed the ${LIMIT.toFixed(1)} mm/s alarm limit`,
    titleStyle: { fontSize: 18 }
  });

  sciChartSurface.xAxes.add(new NumericAxis(wasmContext, {
    axisTitle: "Sample index",
    axisTitleStyle: { fontSize: 14 }
  }));
  sciChartSurface.yAxes.add(new NumericAxis(wasmContext, {
    axisTitle: "Vibration RMS (mm/s)",
    axisTitleStyle: { fontSize: 14 },
    axisAlignment: EAxisAlignment.Left,
    growBy: new NumberRange(0.05, 0.1)
  }));

  // Shaded alarm zone above the limit
  sciChartSurface.annotations.add(new BoxAnnotation({
    x1: 0, x2: 1, xCoordinateMode: ECoordinateMode.Relative,
    y1: LIMIT, y2: 1e6,
    fill: "#FF3B3B18",
    strokeThickness: 0
  }));

  // Base signal in a muted color
  sciChartSurface.renderableSeries.add(new FastLineRenderableSeries(wasmContext, {
    dataSeries: new XyDataSeries(wasmContext, { xValues: xs, yValues: ys, dataSeriesName: "Vibration RMS" }),
    stroke: "#6FA8DC",
    strokeThickness: 1,
    opacity: 0.85
  }));

  // Exceedance points highlighted
  if (exX.length > 0) {
    sciChartSurface.renderableSeries.add(new XyScatterRenderableSeries(wasmContext, {
      dataSeries: new XyDataSeries(wasmContext, { xValues: exX, yValues: exY, dataSeriesName: "Above limit" }),
      pointMarker: new EllipsePointMarker(wasmContext, {
        width: 9, height: 9,
        fill: "#FF3B3B",
        stroke: "#FFFFFF",
        strokeThickness: 1
      })
    }));
  }

  // Alarm limit line
  sciChartSurface.annotations.add(new HorizontalLineAnnotation({
    y1: LIMIT,
    stroke: "#FF3B3B",
    strokeThickness: 2,
    strokeDashArray: [6, 4],
    showLabel: true,
    labelPlacement: ELabelPlacement.Axis,
    axisLabelFill: "#FF3B3B",
    axisLabelStroke: "#FFFFFF",
    axisFontSize: 12
  }));
  sciChartSurface.annotations.add(new TextAnnotation({
    x1: 0, xCoordinateMode: ECoordinateMode.Relative,
    y1: LIMIT,
    xCoordShift: 8, yCoordShift: -4,
    text: `Alarm limit ${LIMIT.toFixed(1)} mm/s`,
    textColor: "#FF6B6B",
    fontSize: 13,
    horizontalAnchorPoint: EHorizontalAnchorPoint.Left,
    verticalAnchorPoint: EVerticalAnchorPoint.Bottom
  }));

  sciChartSurface.chartModifiers.add(
    new ZoomPanModifier(),
    new MouseWheelZoomModifier(),
    new ZoomExtentsModifier()
  );

  sciChartSurface.zoomExtents();
  window.chartReady(sciChartSurface);
})();
