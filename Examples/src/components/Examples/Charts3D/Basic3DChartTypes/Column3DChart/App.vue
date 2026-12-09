<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { createExample } from "./createExample";

const root = ref<HTMLDivElement>();
let demo: ReturnType<typeof createExample> | undefined;
onMounted(() => {
    demo = createExample(root.value!);
});
onBeforeUnmount(() => demo?.dispose());
</script>

<template>
    <div ref="root" class="sc-chart-wrapper" />
</template>
