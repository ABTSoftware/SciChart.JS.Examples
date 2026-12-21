(async function () {
  SciChart.SciChartSurface.loadWasmFromCDN();

  const LIMIT = 3.0;
  const xs = window.DATA.x;
  const ys = window.DATA.y;

  // Find the points that exceed the limit and group them into contiguous episodes
  const exX = [];
  const exY = [];
  const episodes = [];
  let runStart = null;
  let runEnd = null;
  let maxY = -Infinity;
  for (let i = 0; i < xs.length; i++) {
    const y = ys[i];
    if (y > maxY) maxY = y;
    if (y > LIMIT) {
      exX.push(xs[i]);
      exY.push(y);
      if (runStart === null) runStart = xs[i];
      runEnd = xs[i];
    } else if (runStart !== null) {
      episodes.push([runStart, runEnd]);
      runStart = null;
    }
  }
  if (runStart !== null) episodes.push([runStart, runEnd]);

  const title =
    exX.length > 0
      ? `Vibration RMS: ${exX.length} samples above ${LIMIT.toFixed(1)} mm/s alarm limit (${episodes.length} episode${episodes.length === 1 ? "" : "s"})`
      : `Vibration RMS: no samples above ${LIMIT.toFixed(1)} mm/s alarm limit`;

  const { sciChartSurface, wasmContext } = await SciChart.SciChartSurface.create("chart", {
    theme: new SciChart.SciChartJsNavyTheme(),
    title: title,
    titleStyle: { fontSize: 16 },
  });

  sciChartSurface.xAxes.add(
    new SciChart.NumericAxis(wasmContext, {
      axisTitle: "Sample index",
      axisTitleStyle: { fontSize: 13 },
    })
  );
  sciChartSurface.yAxes.add(
    new SciChart.NumericAxis(wasmContext, {
      axisTitle: "Vibration RMS (mm/s)",
      axisTitleStyle: { fontSize: 13 },
      growBy: new SciChart.NumberRange(0.05, 0.1),
      visibleRangeLimit: undefined,
    })
  );

  // Shade each exceedance episode so the affected spans stand out
  const pad = 2;
  episodes.forEach(([x1, x2]) => {
    sciChartSurface.annotations.add(
      new SciChart.BoxAnnotation({
        x1: x1 - pad,
        x2: x2 + pad,
        y1: 0,
        y2: 1,
        yCoordinateMode: SciChart.ECoordinateMode.Relative,
        fill: "rgba(255, 70, 70, 0.15)",
        strokeThickness: 0,
        annotationLayer: SciChart.EAnnotationLayer.BelowChart,
      })
    );
  });

  // Main signal
  const lineSeries = new SciChart.FastLineRenderableSeries(wasmContext, {
    dataSeries: new SciChart.XyDataSeries(wasmContext, {
      xValues: xs,
      yValues: ys,
      dataSeriesName: "Vibration RMS",
      isSorted: true,
      containsNaN: false,
    }),
    stroke: "#5B9BD5",
    strokeThickness: 1.5,
    opacity: 0.85,
  });
  sciChartSurface.renderableSeries.add(lineSeries);

  // Exceedance points highlighted
  if (exX.length > 0) {
    const exceedSeries = new SciChart.XyScatterRenderableSeries(wasmContext, {
      dataSeries: new SciChart.XyDataSeries(wasmContext, {
        xValues: exX,
        yValues: exY,
        dataSeriesName: `Above ${LIMIT.toFixed(1)} mm/s`,
        isSorted: true,
        containsNaN: false,
      }),
      pointMarker: new SciChart.EllipsePointMarker(wasmContext, {
        width: 7,
        height: 7,
        strokeThickness: 1,
        stroke: "#FFFFFF",
        fill: "#FF3B3B",
      }),
    });
    sciChartSurface.renderableSeries.add(exceedSeries);
  }

  // Alarm limit line
  sciChartSurface.annotations.add(
    new SciChart.HorizontalLineAnnotation({
      y1: LIMIT,
      stroke: "#FF3B3B",
      strokeThickness: 2,
      strokeDashArray: [6, 4],
      showLabel: true,
      labelPlacement: SciChart.ELabelPlacement.TopRight,
      labelValue: `Alarm limit ${LIMIT.toFixed(1)} mm/s`,
      axisLabelFill: "#FF3B3B",
      axisLabelStroke: "#FFFFFF",
      fontSize: 12,
    })
  );

  // Interactivity
  sciChartSurface.chartModifiers.add(
    new SciChart.ZoomPanModifier(),
    new SciChart.MouseWheelZoomModifier(),
    new SciChart.ZoomExtentsModifier(),
    new SciChart.LegendModifier({
      placement: SciChart.ELegendPlacement.TopLeft,
      showCheckboxes: false,
    }),
    new SciChart.CursorModifier({
      showTooltip: true,
      showAxisLabels: true,
      crosshairStroke: "rgba(255,255,255,0.4)",
    })
  );

  sciChartSurface.zoomExtents();

  window.chartReady(sciChartSurface);
})();
