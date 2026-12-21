(async () => {
  await SciChart.SciChartSurface.loadWasmFromCDN();
  const {
    SciChartSurface, NumericAxis, NumberRange, EAxisAlignment, EAutoRange,
    FastBoxPlotRenderableSeries, BoxPlotDataSeries, EDataPointWidthMode,
    XyScatterRenderableSeries, XyDataSeries, EllipsePointMarker,
    ZoomPanModifier, ZoomExtentsModifier, MouseWheelZoomModifier
  } = SciChart;

  const lines = window.DATA.lines;
  const names = lines.map(l => l.name);

  const quantile = (sorted, p) => {
    const pos = (sorted.length - 1) * p;
    const lo = Math.floor(pos), hi = Math.ceil(pos);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
  };

  const xs = [], mins = [], q1s = [], meds = [], q3s = [], maxs = [];
  const outX = [], outY = [], ptX = [], ptY = [];
  let seed = 12345;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

  lines.forEach((ln, i) => {
    const v = ln.cycleTimesS.filter(Number.isFinite).slice().sort((a, b) => a - b);
    const q1 = quantile(v, 0.25), med = quantile(v, 0.5), q3 = quantile(v, 0.75);
    const iqr = q3 - q1;
    const loF = q1 - 1.5 * iqr, hiF = q3 + 1.5 * iqr;
    const inside = v.filter(x => x >= loF && x <= hiF);
    xs.push(i);
    q1s.push(q1); meds.push(med); q3s.push(q3);
    mins.push(inside.length ? inside[0] : q1);
    maxs.push(inside.length ? inside[inside.length - 1] : q3);
    v.forEach(x => {
      if (x < loF || x > hiF) { outX.push(i); outY.push(x); }
      else { ptX.push(i + (rand() - 0.5) * 0.5); ptY.push(x); }
    });
  });

  const { sciChartSurface, wasmContext } = await SciChartSurface.create("chart", {
    title: "Cycle time spread by production line (box = IQR, whiskers = 1.5×IQR, red dots = outliers)",
    titleStyle: { fontSize: 16 }
  });

  const xAxis = new NumericAxis(wasmContext, {
    axisTitle: "Production line",
    visibleRange: new NumberRange(-0.6, names.length - 0.4),
    autoRange: EAutoRange.Never,
    autoTicks: false,
    majorDelta: 1,
    minorDelta: 1,
    drawMinorGridLines: false,
    drawMajorGridLines: false
  });
  xAxis.labelProvider.formatLabel = v => {
    const i = Math.round(v);
    return Math.abs(v - i) < 1e-6 && names[i] !== undefined ? names[i] : "";
  };
  xAxis.labelProvider.formatCursorLabel = xAxis.labelProvider.formatLabel;
  sciChartSurface.xAxes.add(xAxis);

  sciChartSurface.yAxes.add(new NumericAxis(wasmContext, {
    axisTitle: "Cycle time (s)",
    axisAlignment: EAxisAlignment.Left,
    growBy: new NumberRange(0.05, 0.05),
    autoRange: EAutoRange.Once
  }));

  // Faint jittered raw points behind the boxes
  sciChartSurface.renderableSeries.add(new XyScatterRenderableSeries(wasmContext, {
    dataSeries: new XyDataSeries(wasmContext, { xValues: ptX, yValues: ptY, dataSeriesName: "Cycles" }),
    pointMarker: new EllipsePointMarker(wasmContext, {
      width: 4, height: 4, strokeThickness: 0, fill: "#9FB8D088", stroke: "#9FB8D088"
    })
  }));

  sciChartSurface.renderableSeries.add(new FastBoxPlotRenderableSeries(wasmContext, {
    dataSeries: new BoxPlotDataSeries(wasmContext, {
      xValues: xs,
      minimumValues: mins,
      lowerQuartileValues: q1s,
      medianValues: meds,
      upperQuartileValues: q3s,
      maximumValues: maxs
    }),
    stroke: "#4FA3E0",
    fill: "#4FA3E055",
    strokeThickness: 2,
    dataPointWidthMode: EDataPointWidthMode.Relative,
    dataPointWidth: 0.55,
    whiskers: { stroke: "#4FA3E0", strokeThickness: 2 },
    cap: { stroke: "#4FA3E0", strokeThickness: 2, dataPointWidth: 0.3 },
    medianLine: { stroke: "#FFB347", strokeThickness: 3 }
  }));

  sciChartSurface.renderableSeries.add(new XyScatterRenderableSeries(wasmContext, {
    dataSeries: new XyDataSeries(wasmContext, { xValues: outX, yValues: outY, dataSeriesName: "Outliers" }),
    pointMarker: new EllipsePointMarker(wasmContext, {
      width: 7, height: 7, strokeThickness: 1, stroke: "#E0524F", fill: "#E0524FAA"
    })
  }));

  sciChartSurface.chartModifiers.add(
    new ZoomPanModifier(),
    new MouseWheelZoomModifier(),
    new ZoomExtentsModifier()
  );

  window.chartReady(sciChartSurface);
})();
