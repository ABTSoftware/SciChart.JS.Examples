<script setup lang="ts">
import { ChartGroupLoader, SciChartVue } from "scichart-vue";
import { draw3DChart, drawLineChart1, drawLineChart2 } from "./drawExample";
</script>

<template>
    <ChartGroupLoader class="sc-chart-wrapper sc-chart-grid">
        <SciChartVue :init-chart="draw3DChart" />
        <SciChartVue :init-chart="drawLineChart1" />
        <SciChartVue :init-chart="drawLineChart2" />
    </ChartGroupLoader>
</template>
