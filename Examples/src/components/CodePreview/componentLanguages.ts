import xml from "react-syntax-highlighter/dist/esm/languages/hljs/xml";

/**
 * highlight.js grammars for Vue and Svelte components, built on its HTML grammar: `<script>` is TypeScript,
 * `<style>` is CSS, and the template expressions of each framework are TypeScript too. They need the
 * "typescript" and "css" languages to be registered.
 */
type TMode = { [key: string]: any };
type TLanguage = { contains: TMode[]; [key: string]: any };
type TLanguageFactory = (hljs: unknown) => TLanguage;

const htmlWithScripts = (hljs: unknown, name: string) => {
    const language = (xml as unknown as TLanguageFactory)(hljs);
    for (const mode of language.contains) {
        if (String(mode.begin) === String(/<script(?=\s|>)/)) mode.starts.subLanguage = ["typescript"];
        if (String(mode.begin) === String(/<style(?=\s|>)/)) mode.starts.subLanguage = ["css"];
    }
    // The attributes of every tag: the open tag's name starts them.
    const tagInternals: TMode = language.contains.find((mode) => mode.contains?.[0]?.starts)?.contains[0].starts;
    if (!tagInternals) throw new Error("Unexpected highlight.js HTML grammar");
    return {
        // Keeps `case_insensitive`: the HTML grammar's tag patterns rely on it.
        language: { ...language, name, aliases: [] } as TLanguage,
        tagInternals,
        /** the mode after `=` in an attribute, which holds its value */
        attributeValue: tagInternals.contains.find((mode: TMode) => String(mode.begin) === String(/=\s*/)) as TMode,
    };
};

/** TypeScript between delimiters, which stay outside the sub-language. */
const expression = (begin: RegExp, end: RegExp, extra: TMode = {}): TMode => ({
    begin,
    end,
    subLanguage: "typescript",
    excludeBegin: true,
    excludeEnd: true,
    ...extra,
});

/** TypeScript that runs from where the previous mode ended up to `end`, which stays outside the sub-language. */
const expressionUntil = (end: RegExp): TMode => ({ end, subLanguage: "typescript", excludeEnd: true });

export const svelteLanguage = (hljs: unknown) => {
    const { language, tagInternals, attributeValue } = htmlWithScripts(hljs, "Svelte");
    // `initChart={drawExample}`
    attributeValue.contains.unshift(expression(/\{/, /\}/, { endsParent: true }));
    // `{initChart}`, `{...props}`
    tagInternals.contains.unshift(expression(/\{/, /\}/));
    language.contains.push(
        // `{#if x}`, `{:else}`, `{/if}`, `{@render children()}`
        { className: "keyword", begin: /\{[#:/@][a-z]+/, starts: expressionUntil(/\}/) },
        expression(/\{/, /\}/)
    );
    return language;
};

export const vueLanguage = (hljs: unknown) => {
    const { language, tagInternals } = htmlWithScripts(hljs, "Vue");
    // `:init-chart="drawExample"`, `@click="..."`, `v-if="..."`: the name, then `="`, then the expression.
    tagInternals.contains.unshift({
        className: "attr",
        begin: /(?:[:@#]|v-)[\w.:[\]-]*(?=\s*=\s*")/,
        relevance: 0,
        starts: { end: /"/, relevance: 0, starts: expressionUntil(/"/) },
    });
    // `{{ value }}`
    language.contains.push(expression(/\{\{/, /\}\}/));
    return language;
};
