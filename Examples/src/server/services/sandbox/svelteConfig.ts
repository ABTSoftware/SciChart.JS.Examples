import { TExampleInfo } from "../../../components/AppRouter/examplePages";
import { SandboxConfig, getSourceFilesForPath } from "./sandboxDependencyUtils";
import { chartBootstrap, viteProjectFiles } from "./viteConfig";
import { indexHtmlTemplate } from "./vanillaTsConfig";

const versions = require("../../../../package.json");

export const getSvelteSandBoxConfig = async (
    folderPath: string,
    currentExample: TExampleInfo,
    baseUrl: string
): Promise<SandboxConfig> => {
    const files = await getSourceFilesForPath(folderPath, "App.svelte", baseUrl);
    files["src/main.ts"] = {
        content: `${chartBootstrap}
import { mount } from "svelte";
import App from "./App.svelte";

mount(App, { target: document.getElementById("app")! });
`,
        isBinary: false,
    };
    files["index.html"] = {
        content: indexHtmlTemplate('<div id="app" style="height: 100%;"></div>'),
        isBinary: false,
    };
    return {
        files: viteProjectFiles(currentExample.path, files, false, currentExample.extraDependencies, {
            dependencies: { svelte: versions.dependencies.svelte },
            devDependencies: { "@sveltejs/vite-plugin-svelte": "^5.1.1" },
            viteConfig: `import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";

export default defineConfig({ plugins: [svelte()] });
`,
            typeDeclarations: '/// <reference types="svelte" />\n',
        }),
    };
};
