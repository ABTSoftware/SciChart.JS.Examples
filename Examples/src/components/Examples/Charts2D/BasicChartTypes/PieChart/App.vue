<script setup lang="ts">
import { SciChartVue } from "scichart-vue";
import { drawExample } from "./drawExample";
</script>

<template>
    <div class="sc-chart-wrapper">
        <SciChartVue
            :init-chart="drawExample"
            class="w-full h-full"
        />
        <h2 class="sc-chart-title">Market share of Mobile Phone Manufacturers (2022)</h2>
    </div>
</template>
