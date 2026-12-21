(async () => {
  await SciChart.SciChartSurface.loadWasmFromCDN();

  const { SciChartPieSurface, PieSegment, EPieType, ESizingMode, ELegendOrientation, ELegendPlacement, SciChartJsNavyTheme } = SciChart;

  const regions = (window.DATA && window.DATA.regions) || [];
  const total = regions.reduce((s, r) => s + (Number(r.sales) || 0), 0);
  const pct = (v) => (total > 0 ? (v / total) * 100 : 0);

  const pieSurface = await SciChartPieSurface.create("chart", {
    theme: new SciChartJsNavyTheme(),
    pieType: EPieType.Donut,
    holeRadius: 0.55,
    holeRadiusSizingMode: ESizingMode.Relative,
    animate: true,
    seriesSpacing: 4,
    showLegend: true,
    showLegendSeriesMarkers: true,
    animateLegend: false,
    title: "Share of This Year's Sales by Region",
    titleStyle: { fontSize: 20, color: "#EEEEEE" }
  });

  pieSurface.legend.orientation = ELegendOrientation.Vertical;
  pieSurface.legend.placement = ELegendPlacement.TopLeft;

  // Show "Region\nxx.x%" as segment labels
  if (pieSurface.labelProvider) {
    pieSurface.labelProvider.getSegmentText = (segment, totalValue) => {
      const t = totalValue || total;
      const p = t > 0 ? (segment.value / t) * 100 : 0;
      return `${segment.text}\n${p.toFixed(1)}%`;
    };
  }

  const colors = ["#4E79A7", "#F28E2B", "#59A14F", "#E15759", "#B07AA1", "#76B7B2", "#EDC948"];

  const segments = regions.map((r, i) =>
    new PieSegment({
      value: Number(r.sales) || 0,
      text: `${r.name} (${pct(Number(r.sales) || 0).toFixed(1)}%)`,
      color: colors[i % colors.length],
      showLabel: true,
      labelStyle: { color: "#FFFFFF", fontSize: 14 }
    })
  );

  // Use plain region names inside the segment labels, percentages added by label provider
  segments.forEach((seg, i) => {
    if (pieSurface.labelProvider && pieSurface.labelProvider.getSegmentText) {
      // keep legend text with percent; label provider formats from segment.text, so strip duplicate
      const name = regions[i].name;
      const p = pct(Number(regions[i].sales) || 0).toFixed(1);
      pieSurface.labelProvider.getSegmentText = (segment, totalValue) => {
        const t = totalValue || total;
        const pp = t > 0 ? (segment.value / t) * 100 : 0;
        const nm = String(segment.text).replace(/\s*\([\d.]+%\)$/, "");
        return `${nm}\n${pp.toFixed(1)}%`;
      };
    }
  });

  pieSurface.pieSegments.add(...segments);

  window.chartReady(pieSurface);
})();
