<script setup lang="ts">
import { SciChartVue } from "scichart-vue";
import { drawExample } from "./drawExample";
</script>

<template>
    <SciChartVue
        :init-chart="drawExample"
        class="sc-chart-wrapper"
    />
</template>
