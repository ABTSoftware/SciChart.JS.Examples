<script lang="ts">
    import { ChartGroupLoader, SciChartSvelte } from "scichart-svelte";
    import { drawExample } from "./drawExample";
    const charts = [{ name: "chart", initChart: drawExample }];
</script>

<ChartGroupLoader class="flex flex-col w-full flex-auto">
    {#each charts as chart (chart.name)}
        <SciChartSvelte initChart={chart.initChart} />
    {/each}
</ChartGroupLoader>
