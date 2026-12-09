// Replaces a module with an empty default export (used for browser-only Vue/Svelte variants in the server build).
module.exports = function emptyModuleLoader() {
    return "export default null;\n";
};
