<script setup lang="ts">
import { ChartGroupLoader, SciChartVue } from "scichart-vue";
import { drawExample } from "./drawExample";
const charts = [{ name: "chart", initChart: drawExample }];
</script>

<template>
    <ChartGroupLoader class="sc-overview-chart">
        <SciChartVue v-for="chart in charts" :key="chart.name" :init-chart="chart.initChart" />
    </ChartGroupLoader>
</template>
