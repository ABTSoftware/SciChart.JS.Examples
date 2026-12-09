<script lang="ts">
    import { SciChartSvelte } from "scichart-svelte";
    import { drawExample } from "./drawExample";
</script>

<SciChartSvelte initChart={drawExample} class="w-full h-full" />
