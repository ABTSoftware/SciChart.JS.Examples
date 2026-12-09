import { TExampleInfo } from "../../../components/AppRouter/examplePages";
import { SandboxConfig, getSourceFilesForPath } from "./sandboxDependencyUtils";
import { chartBootstrap, viteProjectFiles } from "./viteConfig";
import { indexHtmlTemplate } from "./vanillaTsConfig";

const versions = require("../../../../package.json");

export const getVueSandBoxConfig = async (
    folderPath: string,
    currentExample: TExampleInfo,
    baseUrl: string
): Promise<SandboxConfig> => {
    const files = await getSourceFilesForPath(folderPath, "App.vue", baseUrl);
    files["src/main.ts"] = {
        content: `${chartBootstrap}
import { createApp } from "vue";
import App from "./App.vue";

createApp(App).mount("#app");
`,
        isBinary: false,
    };
    files["index.html"] = {
        content: indexHtmlTemplate('<div id="app" style="height: 100%;"></div>'),
        isBinary: false,
    };
    return {
        files: viteProjectFiles(currentExample.path, files, false, currentExample.extraDependencies, {
            dependencies: { vue: versions.dependencies.vue },
            devDependencies: { "@vitejs/plugin-vue": "^5.2.4" },
            viteConfig: `import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

export default defineConfig({ plugins: [vue()] });
`,
            typeDeclarations: `
declare module "*.vue" {
    import type { DefineComponent } from "vue";
    const component: DefineComponent;
    export default component;
}
`,
        }),
    };
};
