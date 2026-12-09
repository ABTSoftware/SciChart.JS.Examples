import { TFrameworkTemplate } from "../../helpers/shared/Helpers/frameworkParametrization";

export type TPage = {
    id: string;
    title: TFrameworkTemplate;
    path: string;
};

export const PAGES: Record<string, TPage> = {
    reactHome: {
        id: "reactHome",
        title: "Homepage",
        path: `/react`,
    },
    jsHome: {
        id: "jsHome",
        title: "Homepage",
        path: `/javascript`,
    },
    angularHome: {
        id: "angularHome",
        title: "Homepage",
        path: `/angular`,
    },
    vueHome: {
        id: "vueHome",
        title: "Homepage",
        path: `/vue`,
    },
    svelteHome: {
        id: "svelteHome",
        title: "Homepage",
        path: `/svelte`,
    },
};
