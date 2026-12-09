<script lang="ts">
    import { ChartGroupLoader, SciChartSvelte } from "scichart-svelte";
    import { getChartsInitializationAPI } from "./drawExample";

    const charts = getChartsInitializationAPI();
</script>

<ChartGroupLoader class="sc-chart-wrapper sc-chart-grid">
    <SciChartSvelte initChart={charts.initJustLineCharts} />
    <SciChartSvelte initChart={charts.initDigitalLineCharts} />
    <SciChartSvelte initChart={charts.initTooltipsOnLineCharts} />
    <SciChartSvelte initChart={charts.initDashedLineCharts} />
    <SciChartSvelte initChart={charts.initPalettedLineCharts} />
    <SciChartSvelte initChart={charts.initHoveredLineCharts} />
    <SciChartSvelte initChart={charts.initGapsInLineCharts} />
    <SciChartSvelte initChart={charts.initVerticalLineCharts} />
    <SciChartSvelte initChart={charts.initThresholdedLineCharts} />
</ChartGroupLoader>
