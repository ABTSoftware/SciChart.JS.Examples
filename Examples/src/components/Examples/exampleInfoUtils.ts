import { TExampleInfo } from "../AppRouter/examplePages";
import { TFrameworkName } from "../../helpers/shared/Helpers/frameworkParametrization";
import { IExampleMetadata } from "./IExampleMetadata";
import { getExampleImage } from "./exampleImages";
import { EPageLayout } from "../../helpers/types/types";

export enum EExampleProperty {
    Title = "title",
    PageTitle = "pageTitle",
    Subtitle = "subtitle",
    MetaDescription = "metaDescription",
    MarkdownContent = "markdownContent",
}

const createFrameworkPropertyGetter = <T extends string = TFrameworkName, R = string>(
    property: EExampleProperty,
    defaultValue: R = "" as R
) => {
    return (metadata: IExampleMetadata) =>
        (frameworkName: T): R => {
            const normalizedFramework = frameworkName.toLowerCase();
            const framework = metadata.frameworks[normalizedFramework];

            if (!framework) {
                return getDerivedFrameworkValue(metadata, normalizedFramework, property, defaultValue);
            }

            const value = framework[property];
            if (property === EExampleProperty.MarkdownContent) {
                return (value ?? defaultValue) as R;
            }
            return value as R;
        };
};

/** Frameworks added after the generated metadata: until an example has its own block, they reuse the React one. */
const DERIVED_FRAMEWORKS: Record<string, string> = { vue: "Vue", svelte: "Svelte" };

const getDerivedFrameworkValue = <R>(
    metadata: IExampleMetadata,
    framework: string,
    property: EExampleProperty,
    defaultValue: R
): R => {
    const frameworkName = DERIVED_FRAMEWORKS[framework];
    const react = metadata.frameworks.react;
    // The React write-up describes React code, so it is not reused for another framework.
    if (!frameworkName || !react || property === EExampleProperty.MarkdownContent) return defaultValue;
    const value = react[property];
    return (typeof value === "string" ? value.replace(/\bReact\b/g, frameworkName) : value ?? defaultValue) as R;
};

export const createExampleInfo = (metadata: IExampleMetadata): TExampleInfo => ({
    exampleTitle: metadata.exampleTitle,
    description: metadata.description,
    id: metadata.id,
    onWebsite: metadata.onWebsite,
    title: createFrameworkPropertyGetter(EExampleProperty.Title)(metadata),
    pageTitle: createFrameworkPropertyGetter(EExampleProperty.PageTitle)(metadata),
    path: metadata.path,
    filepath: metadata.filepath,
    subtitle: createFrameworkPropertyGetter<string, React.ReactElement | string>(
        EExampleProperty.Subtitle,
        ""
    )(metadata),
    metaDescription: createFrameworkPropertyGetter(EExampleProperty.MetaDescription)(metadata),
    metaKeywords: metadata.metaKeywords,
    thumbnailImage: getExampleImage(metadata.imagePath),
    markdownContent: createFrameworkPropertyGetter(EExampleProperty.MarkdownContent)(metadata),
    documentationLinks: metadata.documentationLinks,
    sandboxConfig: normalizeValue(metadata.sandboxConfig),
    pageLayout: convertPageLayout(metadata.pageLayout),
    extraDependencies: normalizeValue(metadata.extraDependencies) as Record<string, string> | undefined,
    reactComponent: metadata.reactComponent,
    isNew: metadata?.isNew,
    alsoKnownAs: metadata?.alsoKnownAs,
    liveEdit: metadata.liveEdit,
});

function normalizeValue(value: unknown): unknown {
    if (
        value === null ||
        value === undefined ||
        value === "" ||
        (typeof value === "object" && value !== null && Object.keys(value).length === 0)
    ) {
        return undefined;
    }
    return value;
}

function convertPageLayout(value?: string): EPageLayout | undefined {
    if (!value) return undefined;
    if (value === "default") return undefined;
    return value as EPageLayout;
}
