(async () => {
  const {
    SciChartSurface, SciChartPolarSurface, PolarNumericAxis, EPolarAxisMode, EAxisAlignment,
    NumberRange, XyDataSeries, PolarLineRenderableSeries, PolarMountainRenderableSeries,
    EllipsePointMarker, NumericLabelProvider, PolarPanModifier, PolarZoomExtentsModifier,
    PolarMouseWheelZoomModifier
  } = SciChart;

  await SciChartSurface.loadWasmFromCDN();

  const dirs = DATA.directionDeg;
  const speeds = DATA.meanSpeedMs;

  // Find strongest wind direction
  let maxIdx = 0;
  for (let i = 1; i < speeds.length; i++) if (speeds[i] > speeds[maxIdx]) maxIdx = i;
  const maxDir = dirs[maxIdx];
  const maxSpeed = speeds[maxIdx];

  const COMPASS16 = ["N","NNE","NE","ENE","E","ESE","SE","SSE","S","SSW","SW","WSW","W","WNW","NW","NNW"];
  const compassName = (deg) => COMPASS16[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16];

  class CompassLabelProvider extends NumericLabelProvider {
    get formatLabel() {
      return (v) => {
        const d = ((Math.round(v) % 360) + 360) % 360;
        const labels = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
        if (d % 45 === 0) return labels[d / 45];
        return d.toFixed(0) + "°";
      };
    }
  }

  const { sciChartSurface, wasmContext } = await SciChartPolarSurface.create("chart", {
    title: `Strongest wind comes from ${maxDir}° (${compassName(maxDir)}) — mean ${maxSpeed.toFixed(2)} m/s`,
    titleStyle: { fontSize: 18 }
  });

  const radialAxis = new PolarNumericAxis(wasmContext, {
    polarAxisMode: EPolarAxisMode.Radial,
    axisAlignment: EAxisAlignment.Right,
    visibleRange: new NumberRange(0, Math.ceil(maxSpeed * 1.1)),
    zoomExtentsToInitialRange: true,
    startAngle: Math.PI / 2,
    drawMinorGridLines: false,
    drawMajorTickLines: false,
    drawMinorTickLines: false,
    labelPrecision: 1,
    labelPostfix: " m/s",
    useNativeText: true,
    innerRadius: 0
  });
  sciChartSurface.yAxes.add(radialAxis);

  const angularAxis = new PolarNumericAxis(wasmContext, {
    polarAxisMode: EPolarAxisMode.Angular,
    axisAlignment: EAxisAlignment.Top,
    visibleRange: new NumberRange(0, 360),
    flippedCoordinates: true,   // clockwise
    startAngle: Math.PI / 2,    // North at top
    autoTicks: false,
    majorDelta: 45,
    drawMinorGridLines: false,
    useNativeText: true,
    labelProvider: new CompassLabelProvider(),
    labelStyle: { fontSize: 14 },
    zoomExtentsToInitialRange: true
  });
  sciChartSurface.xAxes.add(angularAxis);

  // Close the loop by appending the 0° value at 360°
  const xValues = dirs.slice();
  const yValues = speeds.slice();
  xValues.push(dirs[0] + 360);
  yValues.push(speeds[0]);

  sciChartSurface.renderableSeries.add(
    new PolarMountainRenderableSeries(wasmContext, {
      dataSeries: new XyDataSeries(wasmContext, { xValues, yValues, dataSeriesName: "Mean speed" }),
      fill: "#4FA3E055",
      stroke: "#4FA3E0",
      strokeThickness: 2
    })
  );

  // Radial line from centre to the max point
  sciChartSurface.renderableSeries.add(
    new PolarLineRenderableSeries(wasmContext, {
      dataSeries: new XyDataSeries(wasmContext, { xValues: [maxDir, maxDir], yValues: [0, maxSpeed] }),
      stroke: "#FF6B3D",
      strokeThickness: 2,
      strokeDashArray: [6, 4]
    })
  );

  // Highlight max point
  sciChartSurface.renderableSeries.add(
    new PolarLineRenderableSeries(wasmContext, {
      dataSeries: new XyDataSeries(wasmContext, { xValues: [maxDir], yValues: [maxSpeed], dataSeriesName: "Max" }),
      stroke: "#FF6B3D",
      strokeThickness: 0,
      pointMarker: new EllipsePointMarker(wasmContext, {
        width: 14, height: 14, fill: "#FF6B3D", stroke: "#FFFFFF", strokeThickness: 2
      })
    })
  );

  sciChartSurface.chartModifiers.add(
    new PolarPanModifier(),
    new PolarZoomExtentsModifier(),
    new PolarMouseWheelZoomModifier()
  );

  window.chartReady(sciChartSurface);
})();
