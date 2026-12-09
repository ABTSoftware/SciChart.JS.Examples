<script setup lang="ts">
import { ChartGroupLoader, SciChartVue } from "scichart-vue";
import { getChartsInitializationAPI } from "./drawExample";

const charts = getChartsInitializationAPI();
</script>

<template>
    <ChartGroupLoader class="sc-chart-wrapper sc-chart-grid">
        <SciChartVue :init-chart="charts.initJustLineCharts" />
        <SciChartVue :init-chart="charts.initDigitalLineCharts" />
        <SciChartVue :init-chart="charts.initTooltipsOnLineCharts" />
        <SciChartVue :init-chart="charts.initDashedLineCharts" />
        <SciChartVue :init-chart="charts.initPalettedLineCharts" />
        <SciChartVue :init-chart="charts.initHoveredLineCharts" />
        <SciChartVue :init-chart="charts.initGapsInLineCharts" />
        <SciChartVue :init-chart="charts.initVerticalLineCharts" />
        <SciChartVue :init-chart="charts.initThresholdedLineCharts" />
    </ChartGroupLoader>
</template>
