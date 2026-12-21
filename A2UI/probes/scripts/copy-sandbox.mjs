// Copies A2UI's sandbox proxy pages to public/a2ui-sandbox, where McpApp loads them from.
import {cpSync, mkdirSync} from 'node:fs';
mkdirSync('public/a2ui-sandbox', {recursive: true});
cpSync('node_modules/@a2ui/sandbox/sandbox', 'public/a2ui-sandbox', {recursive: true});
console.log('copied @a2ui/sandbox proxy to public/a2ui-sandbox');
