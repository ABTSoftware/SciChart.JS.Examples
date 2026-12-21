// A2UI's McpApp component loads its sandbox proxy pages from /a2ui-sandbox/ on the host's origin.
// Copy them from @a2ui/sandbox into public/ so Vite serves them (run automatically before dev and build).
import {cpSync, mkdirSync} from 'node:fs';
mkdirSync('public/a2ui-sandbox', {recursive: true});
cpSync('node_modules/@a2ui/sandbox/sandbox', 'public/a2ui-sandbox', {recursive: true});
