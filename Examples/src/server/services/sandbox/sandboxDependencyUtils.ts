import * as path from "path";
import * as fs from "fs";
import * as ts from "typescript";

export interface IFiles {
    [key: string]: {
        content: string;
        isBinary: boolean;
    };
}

const folderPath = path.join(__dirname, "Examples");

export let csStyles: IFiles;
let csStylesModified = 0;
export const loadStyles = async (stylesPath = path.join(folderPath, "styles")) => {
    const file = path.join(stylesPath, "sc-ui.css");
    // Re-read when the stylesheet changes, so edits reach exports without restarting the server.
    const modified = (await fs.promises.stat(file)).mtimeMs;
    if (!csStyles || modified !== csStylesModified) {
        const ui = await fs.promises.readFile(file, "utf8");
        csStyles = {
            "src/index.css": { content: ui, isBinary: false },
        };
        csStylesModified = modified;
    }
};

export type SandboxConfig = { files: IFiles };

export const handleInvalidFrameworkValue = (value: never): never => {
    throw new Error(`Invalid framework value=${value}!`);
};

const resolveSuffixes = ["", ".ts", ".tsx", ".js", ".jsx", "/index.ts", "/index.tsx"];

const resolveModuleFile = async (basePath: string) => {
    for (const suffix of resolveSuffixes) {
        const filepath = path.normalize(basePath + suffix);
        try {
            return { filepath, content: await fs.promises.readFile(filepath, "utf8") };
        } catch (error) {
            if (!["ENOENT", "EISDIR", "ENOTDIR"].includes((error as NodeJS.ErrnoException).code)) throw error;
        }
    }
    throw new Error(`Example import not found: ${basePath}`);
};

/** Vue and Svelte components keep their imports in `<script>` blocks; everything else in them is markup. */
export const isComponentFile = (filename: string) => /\.(?:vue|svelte)$/.test(filename);

const scriptBlocks = (source: string) =>
    [...source.matchAll(/(<script\b[^>]*>)([\s\S]*?)<\/script>/g)].map((match) => ({
        start: match.index + match[1].length,
        code: match[2],
    }));

/** Rewrites each `<script>` block of a Vue/Svelte component and leaves the markup untouched. */
const rewriteScriptBlocks = async (source: string, rewrite: (code: string) => Promise<string>) => {
    let output = source;
    for (const block of scriptBlocks(source).reverse()) {
        const code = await rewrite(block.code);
        output = output.slice(0, block.start) + code + output.slice(block.start + block.code.length);
    }
    return output;
};

/**
 * Literal module references, including lazy imports and CommonJS helpers. For a Vue/Svelte component they come
 * from all its `<script>` blocks, and only their `text` is meaningful (positions are relative to each block).
 */
export const moduleReferences = (source: string, filename: string): ts.StringLiteralLike[] =>
    isComponentFile(filename)
        ? scriptBlocks(source).flatMap((block) => scriptModuleReferences(block.code, filename + ".ts"))
        : scriptModuleReferences(source, filename);

const scriptModuleReferences = (source: string, filename: string) => {
    const references: ts.StringLiteralLike[] = [];
    const visit = (node: ts.Node) => {
        if (
            (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
            node.moduleSpecifier &&
            ts.isStringLiteral(node.moduleSpecifier)
        )
            references.push(node.moduleSpecifier);
        if (
            ts.isCallExpression(node) &&
            node.arguments.length === 1 &&
            ts.isStringLiteralLike(node.arguments[0]) &&
            (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
                (ts.isIdentifier(node.expression) && node.expression.text === "require"))
        )
            references.push(node.arguments[0]);
        if (
            ts.isImportTypeNode(node) &&
            ts.isLiteralTypeNode(node.argument) &&
            ts.isStringLiteral(node.argument.literal)
        )
            references.push(node.argument.literal);
        if (ts.isExternalModuleReference(node) && node.expression && ts.isStringLiteral(node.expression))
            references.push(node.expression);
        ts.forEachChild(node, visit);
    };
    visit(
        ts.createSourceFile(
            filename,
            source,
            ts.ScriptTarget.Latest,
            true,
            /\.[jt]sx$/.test(filename) ? ts.ScriptKind.TSX : ts.ScriptKind.TS
        )
    );
    return references;
};

/** Export helpers beside the example; disambiguate duplicate basenames without leaking app paths. */
export const includeExternalModules = async (
    exampleFolderPath: string,
    folderPath: string,
    files: IFiles,
    content: string,
    includeImages: boolean,
    updateImports: boolean,
    baseUrl = "https://www.scichart.com/demo/images/",
    entryPath = "src/__entry.ts",
    sourceFilename?: string
) => {
    const targets = new Map<string, string>();
    const iconModules = new Set<string>();
    const occupied = new Set([...Object.keys(files), entryPath, "src/main.tsx", "src/main.ts", "src/styles.css"]);
    if (sourceFilename) targets.set(path.resolve(folderPath, sourceFilename), entryPath);
    const outputPath = (filepath: string) => {
        if (targets.has(filepath)) return targets.get(filepath)!;
        const basename = path.basename(filepath);
        const isIcons = path.basename(path.dirname(filepath)) === "icons";
        const name =
            isIcons && basename === "index.tsx"
                ? "icons.tsx"
                : isIcons && basename === "native.ts"
                ? "nativeIcons.ts"
                : basename === "theme.ts" && path.dirname(filepath) !== exampleFolderPath
                ? "appTheme.ts"
                : basename;
        let target = "src/" + name;
        let suffix = 2;
        while (occupied.has(target)) {
            const extension = path.extname(name);
            target = `src/${path.basename(name, extension)}${suffix++}${extension}`;
        }
        targets.set(filepath, target);
        if (isIcons) iconModules.add(target);
        occupied.add(target);
        return target;
    };

    const visit = async (source: string, directory: string, ownerPath: string): Promise<string> => {
        // `source` is plain script here, also for a component's `<script>` block.
        const imports = moduleReferences(source, ownerPath.replace(/\.(?:vue|svelte)$/, ".ts")).filter((specifier) =>
            specifier.text.startsWith(".")
        );
        const replacements: { start: number; end: number; text: string }[] = [];
        for (const match of imports) {
            const specifier = match.text;
            const basePath = path.resolve(directory, specifier);
            const isImage = /\.(?:png|jpe?g|gif|svg|webp|ico)$/i.test(specifier);
            if (isImage && !includeImages) continue;
            if (isImage && updateImports && ts.isImportDeclaration(match.parent) && match.parent.importClause?.name) {
                const url = new URL("/demo/images/" + path.basename(basePath), baseUrl || "https://www.scichart.com")
                    .href;
                // StackBlitz files are text-only: keep hosted images as URLs instead of counterfeit image files.
                replacements.push({
                    start: match.parent.getStart(),
                    end: match.parent.getEnd(),
                    text: `const ${match.parent.importClause.name.text} = ${JSON.stringify(url)};`,
                });
                continue;
            }
            const resolved = isImage ? { filepath: basePath, content: "" } : await resolveModuleFile(basePath);
            const targetPath = outputPath(resolved.filepath);
            if (!files[targetPath]) {
                // Store before recursing so circular imports terminate.
                files[targetPath] = {
                    content: isImage
                        ? new URL("/demo/images/" + path.basename(basePath), baseUrl || "https://www.scichart.com").href
                        : resolved.content,
                    isBinary: isImage,
                };
                if (/\.[jt]sx?$/.test(resolved.filepath)) {
                    files[targetPath].content = await visit(
                        resolved.content,
                        path.dirname(resolved.filepath),
                        targetPath
                    );
                }
            }
            if (updateImports) {
                let relative = path.posix.relative(path.posix.dirname(ownerPath), targetPath);
                if (/\.[jt]sx?$/.test(relative)) relative = relative.replace(/\.[jt]sx?$/, "");
                if (!relative.startsWith(".")) relative = "./" + relative;
                const start = match.getStart() + 1;
                replacements.push({ start, end: start + specifier.length, text: relative });
            }
        }
        for (const replacement of replacements.sort((a, b) => b.start - a.start)) {
            source = source.slice(0, replacement.start) + replacement.text + source.slice(replacement.end);
        }
        return source;
    };

    let rewritten = isComponentFile(entryPath)
        ? await rewriteScriptBlocks(content, (code) => visit(code, folderPath, entryPath))
        : await visit(content, folderPath, entryPath);
    for (const target of iconModules) {
        const names = new Set<string>();
        let keepAll = false;
        for (const [name, file] of [...Object.entries(files), [entryPath, { content: rewritten }] as const]) {
            if (name === target || !/\.[jt]sx?$/.test(name)) continue;
            const source = ts.createSourceFile(
                name,
                file.content,
                ts.ScriptTarget.Latest,
                true,
                name.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS
            );
            const used = new Set<string>();
            const collect = (node: ts.Node) => {
                if (ts.isImportDeclaration(node)) return;
                if (ts.isIdentifier(node)) used.add(node.text);
                ts.forEachChild(node, collect);
            };
            collect(source);
            const edits: { start: number; end: number; text: string }[] = [];
            for (const statement of source.statements) {
                if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) continue;
                const resolved = path.posix.normalize(
                    path.posix.join(path.posix.dirname(name), statement.moduleSpecifier.text)
                );
                if (resolved !== target && resolved !== target.replace(/\.[jt]sx?$/, "")) continue;
                const bindings = statement.importClause?.namedBindings;
                if (bindings && ts.isNamedImports(bindings)) {
                    const retained = bindings.elements.filter((element) => used.has(element.name.text));
                    retained.forEach((element) => names.add((element.propertyName ?? element.name).text));
                    if (retained.length !== bindings.elements.length) {
                        edits.push(
                            retained.length
                                ? {
                                      start: bindings.getStart(),
                                      end: bindings.getEnd(),
                                      text: `{ ${retained.map((element) => element.getText()).join(", ")} }`,
                                  }
                                : { start: statement.getStart(), end: statement.getEnd(), text: "" }
                        );
                    }
                } else keepAll = true;
            }
            let updated = file.content;
            for (const edit of edits.sort((a, b) => b.start - a.start))
                updated = updated.slice(0, edit.start) + edit.text + updated.slice(edit.end);
            if (name === entryPath) rewritten = updated;
            else files[name].content = updated;
        }
        if (keepAll) continue;
        const source = ts.createSourceFile(
            target,
            files[target].content,
            ts.ScriptTarget.Latest,
            true,
            ts.ScriptKind.TSX
        );
        for (const statement of [...source.statements].reverse()) {
            if (
                ts.isVariableStatement(statement) &&
                statement.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword) &&
                statement.declarationList.declarations.every(
                    (declaration) => ts.isIdentifier(declaration.name) && !names.has(declaration.name.text)
                )
            ) {
                files[target].content =
                    files[target].content.slice(0, statement.getFullStart()) +
                    files[target].content.slice(statement.getEnd());
            }
        }
    }
    return rewritten;
};

export const getSourceFilesForPath = async (
    folderPath: string,
    startFile: string,
    baseUrl: string,
    targetName = startFile
) => {
    const tsPath = path.join(folderPath, startFile);
    const code = await fs.promises.readFile(tsPath, "utf8");
    const entryPath = "src/" + targetName;
    const files: IFiles = { [entryPath]: { content: code, isBinary: false } };
    files[entryPath].content = await includeExternalModules(
        folderPath,
        folderPath,
        files,
        code,
        true,
        true,
        baseUrl,
        entryPath,
        startFile
    );
    return files;
};
