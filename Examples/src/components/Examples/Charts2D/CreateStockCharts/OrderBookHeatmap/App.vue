<script setup lang="ts">
import { ChartGroupLoader, SciChartVue } from "scichart-vue";
import { drawExample } from "./drawExample";
const charts = [{ name: "chart", initChart: drawExample }];
</script>

<template>
    <ChartGroupLoader class="flex flex-col w-full flex-auto">
        <SciChartVue v-for="chart in charts" :key="chart.name" :init-chart="chart.initChart" />
    </ChartGroupLoader>
</template>
