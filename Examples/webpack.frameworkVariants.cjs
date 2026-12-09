// Loaders for the Vue (`App.vue`) and Svelte (`App.svelte`) framework variants of examples.
// They are compiled for the browser only; webpack.server.config.js stubs them out.

const path = require("path");

/**
 * TypeScript inside Vue SFCs (`<script lang="ts">` and the render function compiled from the template): transpile
 * only, and React Refresh must not touch it. VueLoaderPlugin picks the rules that match a bare `test.ts` (ignoring
 * `include`) and checks the copies against both `<abs path>/App.vue` and `<abs path>/App.vue.ts`, so every other
 * absolute path is excluded (`test` keeps real `.vue` files themselves out of the original rule).
 * The main TypeScript rule skips SFC blocks with `resourceQuery: { not: [/vue/] }`.
 */
const vueScriptRule = {
    test: /\.ts$/,
    exclude: (resource) => path.isAbsolute(resource) && !/\.vue(?:\.ts)?$/.test(resource),
    loader: "ts-loader",
    options: { configFile: "tsconfig.browser.json", transpileOnly: true, appendTsSuffixTo: [/\.vue$/] },
};

const frameworkVariantRules = ({ dev }) => [
    { test: /\.vue$/, loader: "vue-loader" },
    vueScriptRule,
    {
        // Components, plus rune modules (`*.svelte.js`) shipped by scichart-svelte.
        test: /\.svelte(\.js)?$/,
        use: { loader: "svelte-loader", options: { emitCss: false, compilerOptions: { dev } } },
    },
];

const variantTests = new Set(frameworkVariantRules({ dev: false }).map((rule) => String(rule.test)));
const isFrameworkVariantRule = (rule) => variantTests.has(String(rule.test));

module.exports = { frameworkVariantRules, isFrameworkVariantRule };
