import { ComponentType, createElement, useEffect, useRef } from "react";
import { EPageFramework } from "../../helpers/shared/Helpers/frameworkTypes";
import { EXAMPLES_PAGES } from "./examplePages";

declare const require: any;

type TUnmount = () => void;
type TMount = (target: HTMLElement, load: () => Promise<{ default: unknown }>) => Promise<TUnmount>;

/**
 * Vue and Svelte examples are their own apps (`App.vue` / `App.svelte` beside `index.tsx`), mounted into the React
 * page as islands. "lazy": each variant, with its framework runtime, is a separate chunk loaded only on its page.
 * The server build replaces the components with empty modules; it only needs to know which variants exist.
 */
const variants: Partial<Record<EPageFramework, { files: any; fileName: string; mount: TMount }>> = {
    [EPageFramework.Vue]: {
        files: require.context("../Examples", true, /\/App\.vue$/, "lazy"),
        fileName: "App.vue",
        mount: async (target, load) => {
            const [{ createApp }, component] = await Promise.all([import("vue"), load()]);
            const app = createApp(component.default as Parameters<typeof createApp>[0]);
            app.mount(target);
            return () => app.unmount();
        },
    },
    [EPageFramework.Svelte]: {
        files: require.context("../Examples", true, /\/App\.svelte$/, "lazy"),
        fileName: "App.svelte",
        mount: async (target, load) => {
            const [{ mount, unmount }, component] = await Promise.all([import("svelte"), load()]);
            const instance = mount(
                component.default as Parameters<typeof mount>[0],
                { target } as Parameters<typeof mount>[1]
            );
            return () => void unmount(instance);
        },
    },
};

const components = new Map<string, ComponentType>();

/** The example's own component for a Vue or Svelte page, or undefined when it has none (the page shows React). */
export const getFrameworkVariantComponent = (
    exampleId: string,
    framework: EPageFramework
): ComponentType | undefined => {
    const variant = variants[framework];
    const info = EXAMPLES_PAGES[exampleId];
    if (!variant || !info) return undefined;
    const key = "./" + info.exampleDirectory.replace(/^(\.\.\/)+Examples\//, "") + "/" + variant.fileName;
    if (!variant.files.keys().includes(key)) return undefined;

    const cacheKey = `${framework}:${exampleId}`;
    if (!components.has(cacheKey)) {
        // Cached so that a re-render does not recreate the island, and with it the charts.
        components.set(cacheKey, function FrameworkVariant() {
            const hostRef = useRef<HTMLDivElement>(null);
            useEffect(() => {
                let unmount: TUnmount | undefined;
                let disposed = false;
                variant
                    .mount(hostRef.current, () => variant.files(key))
                    .then((dispose) => {
                        if (disposed) dispose();
                        else unmount = dispose;
                    })
                    .catch((error) => console.error(`Unable to mount the ${framework} example`, error));
                return () => {
                    disposed = true;
                    unmount?.();
                };
            }, []);
            // `display: contents` keeps the example's own root a direct child of the page's chart area.
            return createElement("div", {
                ref: hostRef,
                className: `sc-framework-variant sc-framework-variant-${framework}`,
                style: { display: "contents" },
            });
        });
    }
    return components.get(cacheKey);
};
