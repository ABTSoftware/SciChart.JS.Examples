<script lang="ts">
    import { ChartGroupLoader, SciChartSvelte } from "scichart-svelte";
    import { draw3DChart, drawLineChart1, drawLineChart2 } from "./drawExample";
</script>

<ChartGroupLoader class="sc-chart-wrapper sc-chart-grid">
    <SciChartSvelte initChart={draw3DChart} />
    <SciChartSvelte initChart={drawLineChart1} />
    <SciChartSvelte initChart={drawLineChart2} />
</ChartGroupLoader>
