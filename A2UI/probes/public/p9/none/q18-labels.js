(async function () {
  await SciChart.SciChartSurface.loadWasmFromCDN();

  var t = window.DATA.t;
  var cost = window.DATA.costUsd;

  // Aggregate 15-minute costs into hourly totals
  var buckets = {};
  var keys = [];
  for (var i = 0; i < t.length; i++) {
    var c = cost[i];
    if (c === null || c === undefined || isNaN(c)) continue;
    var h = Math.floor(t[i] / 3600) * 3600;
    if (!(h in buckets)) { buckets[h] = 0; keys.push(h); }
    buckets[h] += c;
  }
  keys.sort(function (a, b) { return a - b; });
  var xs = [], ys = [];
  var maxY = 0;
  for (var k = 0; k < keys.length; k++) {
    xs.push(keys[k] + 1800); // center column within its hour
    ys.push(buckets[keys[k]]);
    if (buckets[keys[k]] > maxY) maxY = buckets[keys[k]];
  }

  var res = await SciChart.SciChartSurface.create("chart", {
    theme: new SciChart.SciChartJsNavyTheme(),
    title: "Hourly Cost Through the Day",
    titleStyle: { fontSize: 18 }
  });
  var sciChartSurface = res.sciChartSurface;
  var wasmContext = res.wasmContext;

  function pad(n) { return n < 10 ? "0" + n : "" + n; }

  var xMin = keys.length ? keys[0] : 0;
  var xMax = keys.length ? keys[keys.length - 1] + 3600 : 86400;

  var xAxis = new SciChart.NumericAxis(wasmContext, {
    axisTitle: "Time of day (UTC)",
    autoRange: SciChart.EAutoRange.Never,
    visibleRange: new SciChart.NumberRange(xMin, xMax),
    autoTicks: false,
    majorDelta: 3 * 3600,
    minorDelta: 3600,
    drawMinorGridLines: false
  });
  xAxis.labelProvider.formatLabel = function (v) {
    var d = new Date(v * 1000);
    return pad(d.getUTCHours()) + ":" + pad(d.getUTCMinutes());
  };
  xAxis.labelProvider.formatCursorLabel = xAxis.labelProvider.formatLabel;

  var yAxis = new SciChart.NumericAxis(wasmContext, {
    axisTitle: "Cost (USD)",
    autoRange: SciChart.EAutoRange.Never,
    visibleRange: new SciChart.NumberRange(0, maxY > 0 ? maxY * 1.1 : 1)
  });
  yAxis.labelProvider.formatLabel = function (v) {
    var digits = maxY < 10 ? 2 : maxY < 1000 ? 1 : 0;
    return "$" + Number(v).toLocaleString(undefined, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits
    });
  };
  yAxis.labelProvider.formatCursorLabel = function (v) {
    return "$" + Number(v).toFixed(2);
  };

  sciChartSurface.xAxes.add(xAxis);
  sciChartSurface.yAxes.add(yAxis);

  var dataSeries = new SciChart.XyDataSeries(wasmContext, {
    xValues: xs,
    yValues: ys,
    dataSeriesName: "Hourly cost"
  });

  var columns = new SciChart.FastColumnRenderableSeries(wasmContext, {
    dataSeries: dataSeries,
    fill: "#4C9BE8",
    stroke: "#2F7BC8",
    strokeThickness: 1,
    dataPointWidth: 0.8,
    zeroLineY: 0
  });
  sciChartSurface.renderableSeries.add(columns);

  sciChartSurface.chartModifiers.add(
    new SciChart.RolloverModifier({ showTooltip: true }),
    new SciChart.ZoomExtentsModifier()
  );

  window.chartReady(sciChartSurface);
})();
