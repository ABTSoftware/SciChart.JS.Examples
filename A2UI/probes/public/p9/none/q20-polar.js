(async function () {
  const {
    SciChartPolarSurface,
    PolarNumericAxis,
    EPolarAxisMode,
    EAxisAlignment,
    NumberRange,
    XyDataSeries,
    PolarLineRenderableSeries,
    PolarMountainRenderableSeries,
    EllipsePointMarker,
    SciChartJsNavyTheme
  } = SciChart;

  SciChart.SciChartSurface.loadWasmFromCDN();

  const dirs = window.DATA.directionDeg;
  const speeds = window.DATA.meanSpeedMs;

  // Find strongest wind direction
  let maxIdx = 0;
  for (let i = 1; i < speeds.length; i++) {
    if (speeds[i] > speeds[maxIdx]) maxIdx = i;
  }
  const maxDir = dirs[maxIdx];
  const maxSpeed = speeds[maxIdx];
  const compass16 = ["N","NNE","NE","ENE","E","ESE","SE","SSE","S","SSW","SW","WSW","W","WNW","NW","NNW"];
  const compassName = compass16[Math.round(((maxDir % 360) / 22.5)) % 16];

  const { sciChartSurface, wasmContext } = await SciChartPolarSurface.create("chart", {
    theme: new SciChartJsNavyTheme(),
    title: `Strongest mean wind comes from ${maxDir}° (${compassName}) at ${maxSpeed.toFixed(2)} m/s`,
    titleStyle: { fontSize: 18 }
  });

  // Angular axis: compass direction, 0° (N) at top, clockwise
  const angularAxis = new PolarNumericAxis(wasmContext, {
    polarAxisMode: EPolarAxisMode.Angular,
    axisAlignment: EAxisAlignment.Top,
    visibleRange: new NumberRange(0, 360),
    autoTicks: false,
    majorDelta: 45,
    minorDelta: 15,
    startAngle: Math.PI / 2,
    flippedCoordinates: true,
    drawMinorGridLines: false,
    useNativeText: true
  });
  const compass8 = ["N","NE","E","SE","S","SW","W","NW"];
  angularAxis.labelProvider.formatLabel = (v) => {
    const d = ((Math.round(v) % 360) + 360) % 360;
    return d % 45 === 0 ? `${compass8[d / 45]} (${d}°)` : `${d}°`;
  };
  sciChartSurface.xAxes.add(angularAxis);

  // Radial axis: mean speed
  const radialAxis = new PolarNumericAxis(wasmContext, {
    polarAxisMode: EPolarAxisMode.Radial,
    axisAlignment: EAxisAlignment.Right,
    visibleRange: new NumberRange(0, maxSpeed * 1.1),
    axisTitle: "Mean speed (m/s)",
    labelPrecision: 1,
    drawMinorGridLines: false,
    useNativeText: true
  });
  sciChartSurface.yAxes.add(radialAxis);

  // Close the loop by appending 360° = first value
  const xs = dirs.slice();
  const ys = speeds.slice();
  xs.push(360);
  ys.push(speeds[0]);

  const mainSeries = new XyDataSeries(wasmContext, {
    xValues: xs,
    yValues: ys,
    dataSeriesName: "Mean wind speed"
  });

  if (PolarMountainRenderableSeries) {
    sciChartSurface.renderableSeries.add(
      new PolarMountainRenderableSeries(wasmContext, {
        dataSeries: mainSeries,
        fill: "rgba(70,130,220,0.30)",
        stroke: "#5B9BE6",
        strokeThickness: 2
      })
    );
  } else {
    sciChartSurface.renderableSeries.add(
      new PolarLineRenderableSeries(wasmContext, {
        dataSeries: mainSeries,
        stroke: "#5B9BE6",
        strokeThickness: 2
      })
    );
  }

  // Highlight the strongest direction: a radial spoke plus marker
  const peakSeries = new XyDataSeries(wasmContext, {
    xValues: [maxDir, maxDir],
    yValues: [0, maxSpeed],
    dataSeriesName: `Max: ${maxDir}° ${compassName}`
  });
  sciChartSurface.renderableSeries.add(
    new PolarLineRenderableSeries(wasmContext, {
      dataSeries: peakSeries,
      stroke: "#FF6B3D",
      strokeThickness: 3,
      pointMarker: new EllipsePointMarker(wasmContext, {
        width: 12,
        height: 12,
        fill: "#FF6B3D",
        stroke: "#FFFFFF",
        strokeThickness: 2
      })
    })
  );

  // Optional interactivity if available
  try {
    if (SciChart.PolarMouseWheelZoomModifier) {
      sciChartSurface.chartModifiers.add(new SciChart.PolarMouseWheelZoomModifier());
    }
    if (SciChart.PolarZoomExtentsModifier) {
      sciChartSurface.chartModifiers.add(new SciChart.PolarZoomExtentsModifier());
    }
    if (SciChart.PolarCursorModifier) {
      sciChartSurface.chartModifiers.add(new SciChart.PolarCursorModifier());
    }
  } catch (e) {
    // ignore modifier errors
  }

  window.chartReady(sciChartSurface);
})();
