import { EPageFramework } from "./frameworkTypes";

/** The file in an example's folder that holds each framework's version of the example. */
export const FRAMEWORK_ENTRY_FILES: Record<EPageFramework, string> = {
    [EPageFramework.React]: "index.tsx",
    [EPageFramework.Vanilla]: "vanilla.ts",
    [EPageFramework.Angular]: "angular.ts",
    [EPageFramework.Vue]: "App.vue",
    [EPageFramework.Svelte]: "App.svelte",
};
