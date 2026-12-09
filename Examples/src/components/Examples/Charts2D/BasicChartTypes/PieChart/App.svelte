<script lang="ts">
    import { SciChartSvelte } from "scichart-svelte";
    import { drawExample } from "./drawExample";
</script>

<div class="sc-chart-wrapper">
    <SciChartSvelte
        initChart={drawExample}
        class="w-full h-full"
    />
    <h2 class="sc-chart-title">Market share of Mobile Phone Manufacturers (2022)</h2>
</div>
