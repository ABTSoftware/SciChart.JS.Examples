<script lang="ts">
    import { onMount } from "svelte";
    import { createExample } from "./createExample";

    let root: HTMLDivElement;
    onMount(() => {
        const demo = createExample(root);
        return () => demo.dispose();
    });
</script>

<div bind:this={root} class="sc-chart-wrapper"></div>
