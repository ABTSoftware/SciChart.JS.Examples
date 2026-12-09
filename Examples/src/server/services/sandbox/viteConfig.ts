import { IFiles } from "./sandboxDependencyUtils";
import { getExampleDependencies, jsonFile } from "./sandboxPackages";

const versions = require("../../../../package.json");

/** What a non-React framework adds to the Vite project: its packages and the plugin that compiles its components. */
export type TViteFrameworkSetup = {
    dependencies: Record<string, string>;
    devDependencies: Record<string, string>;
    /** `vite.config.mjs` (not .ts: it imports build tools, which are not runtime dependencies) */
    viteConfig: string;
    /** extra lines for `src/vite-env.d.ts` */
    typeDeclarations?: string;
};

export const viteProjectFiles = (
    name: string,
    files: IFiles,
    react: boolean,
    extraDependencies?: Record<string, string>,
    framework?: TViteFrameworkSetup
): IFiles => ({
    ...files,
    "package.json": jsonFile({
        name: name.replace(/[^a-z0-9-]/gi, "").toLowerCase(),
        version: "1.0.0",
        private: true,
        type: "module",
        scripts: {
            start: "vite --host 0.0.0.0",
            dev: "vite --host 0.0.0.0",
            build: "vite build",
            preview: "vite preview",
        },
        dependencies: {
            ...getExampleDependencies(files, extraDependencies),
            ...(react ? { react: versions.dependencies.react, "react-dom": versions.dependencies["react-dom"] } : {}),
            ...framework?.dependencies,
        },
        devDependencies: {
            vite: "^6.4.4",
            typescript: versions.dependencies.typescript,
            ...(react
                ? {
                      "@types/react": versions.dependencies["@types/react"],
                      "@types/react-dom": versions.devDependencies["@types/react-dom"],
                  }
                : {}),
            ...framework?.devDependencies,
        },
    }),
    ...(framework ? { "vite.config.mjs": { content: framework.viteConfig, isBinary: false } } : {}),
    "tsconfig.json": jsonFile({
        compilerOptions: {
            target: "ES2022",
            lib: ["ES2022", "DOM"],
            module: "ESNext",
            moduleResolution: "Bundler",
            jsx: "react-jsx",
            esModuleInterop: true,
            skipLibCheck: true,
            noEmit: true,
            resolveJsonModule: true,
        },
        include: ["src"],
    }),
    "src/vite-env.d.ts": {
        content: '/// <reference types="vite/client" />\n' + (framework?.typeDeclarations ?? ""),
        isBinary: false,
    },
    "sandbox.config.json": jsonFile({ infiniteLoopProtection: false, view: "browser", template: "node" }),
    ".codesandbox/tasks.json": jsonFile({
        setupTasks: [{ name: "Install dependencies", command: "npm install" }],
        tasks: { start: { name: "Start", command: "npm run start", runAtStart: true, preview: { port: 5173 } } },
    }),
});

export const chartBootstrap = `import { SciChartSurface } from "scichart";

SciChartSurface.UseCommunityLicense();
SciChartSurface.loadWasmFromCDN();
`;
