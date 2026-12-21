(async () => {
  const {
    SciChartSurface, NumericAxis, NumberRange, OhlcDataSeries, FastCandlestickRenderableSeries,
    XyDataSeries, FastLineRenderableSeries, XyScatterRenderableSeries, EllipsePointMarker,
    TextAnnotation, ECoordinateMode, EHorizontalAnchorPoint, EVerticalAnchorPoint,
    ZoomPanModifier, MouseWheelZoomModifier, ZoomExtentsModifier, EAutoRange
  } = SciChart;

  SciChartSurface.loadWasmFromCDN();
  const { sciChartSurface, wasmContext } = await SciChartSurface.create("chart", {
    title: "Cycle time spread by production line (box = IQR, whiskers = 1.5×IQR, dots = all 200 cycles)",
    titleStyle: { fontSize: 15 }
  });

  const lines = window.DATA.lines;
  const names = lines.map(l => l.name);

  const quantile = (sorted, p) => {
    const pos = (sorted.length - 1) * p;
    const lo = Math.floor(pos), hi = Math.ceil(pos);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
  };

  const stats = lines.map(l => {
    const s = l.cycleTimesS.filter(v => Number.isFinite(v)).slice().sort((a, b) => a - b);
    const q1 = quantile(s, 0.25), med = quantile(s, 0.5), q3 = quantile(s, 0.75);
    const iqr = q3 - q1;
    const loFence = q1 - 1.5 * iqr, hiFence = q3 + 1.5 * iqr;
    const wLo = s.find(v => v >= loFence);
    const wHi = [...s].reverse().find(v => v <= hiFence);
    return { s, q1, med, q3, iqr, wLo, wHi, min: s[0], max: s[s.length - 1] };
  });

  // X axis: categorical via index -> name
  const xAxis = new NumericAxis(wasmContext, {
    visibleRange: new NumberRange(-0.6, lines.length - 0.4),
    autoTicks: false,
    majorDelta: 1,
    minorDelta: 1,
    drawMinorGridLines: false,
    drawMajorGridLines: false,
    axisTitle: "Production line"
  });
  xAxis.labelProvider.formatLabel = v => {
    const i = Math.round(v);
    return Math.abs(v - i) < 1e-6 && names[i] !== undefined ? names[i] : "";
  };
  sciChartSurface.xAxes.add(xAxis);

  const allMin = Math.min(...stats.map(s => s.min));
  const allMax = Math.max(...stats.map(s => s.max));
  const pad = (allMax - allMin) * 0.12 || 1;
  sciChartSurface.yAxes.add(new NumericAxis(wasmContext, {
    axisTitle: "Cycle time (s)",
    visibleRange: new NumberRange(allMin - pad * 0.4, allMax + pad),
    autoRange: EAutoRange.Never,
    labelPrecision: 1
  }));

  const xs = stats.map((_, i) => i);

  // Raw points (deterministic jitter)
  let seed = 12345;
  const rand = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const ptX = [], ptY = [];
  stats.forEach((st, i) => {
    lines[i].cycleTimesS.forEach(v => {
      if (!Number.isFinite(v)) return;
      ptX.push(i + (rand() - 0.5) * 0.5);
      ptY.push(v);
    });
  });
  sciChartSurface.renderableSeries.add(new XyScatterRenderableSeries(wasmContext, {
    dataSeries: new XyDataSeries(wasmContext, { xValues: ptX, yValues: ptY, isSorted: false, dataSeriesName: "Cycles" }),
    pointMarker: new EllipsePointMarker(wasmContext, {
      width: 5, height: 5, strokeThickness: 0, fill: "#9fb6cc", stroke: "#9fb6cc", opacity: 0.35
    })
  }));

  // Box + whiskers via candlestick: open=Q1, close=Q3, low/high = whiskers
  sciChartSurface.renderableSeries.add(new FastCandlestickRenderableSeries(wasmContext, {
    dataSeries: new OhlcDataSeries(wasmContext, {
      xValues: xs,
      openValues: stats.map(s => s.q1),
      highValues: stats.map(s => s.wHi),
      lowValues: stats.map(s => s.wLo),
      closeValues: stats.map(s => s.q3),
      dataSeriesName: "IQR box"
    }),
    dataPointWidth: 0.4,
    strokeThickness: 2,
    brushUp: "#3a86ff55",
    brushDown: "#3a86ff55",
    strokeUp: "#5fa8ff",
    strokeDown: "#5fa8ff"
  }));

  // Median bars
  const mX = [], mY = [];
  stats.forEach((st, i) => {
    mX.push(i - 0.2, i + 0.2, i + 0.2);
    mY.push(st.med, st.med, NaN);
  });
  sciChartSurface.renderableSeries.add(new FastLineRenderableSeries(wasmContext, {
    dataSeries: new XyDataSeries(wasmContext, { xValues: mX, yValues: mY, isSorted: false, containsNaN: true, dataSeriesName: "Median" }),
    stroke: "#ffb000",
    strokeThickness: 3
  }));

  // IQR labels above each line
  stats.forEach((st, i) => {
    sciChartSurface.annotations.add(new TextAnnotation({
      x1: i,
      y1: st.max + pad * 0.15,
      xCoordinateMode: ECoordinateMode.DataValue,
      yCoordinateMode: ECoordinateMode.DataValue,
      horizontalAnchorPoint: EHorizontalAnchorPoint.Center,
      verticalAnchorPoint: EVerticalAnchorPoint.Bottom,
      text: `median ${st.med.toFixed(1)}s · IQR ${st.iqr.toFixed(1)}s`,
      fontSize: 12,
      textColor: "#e0e6ee"
    }));
  });

  sciChartSurface.chartModifiers.add(
    new ZoomPanModifier(),
    new MouseWheelZoomModifier(),
    new ZoomExtentsModifier()
  );

  window.chartReady(sciChartSurface);
})();
