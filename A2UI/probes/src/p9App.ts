/**
 * P9: wraps model-written SciChart.js code in an HTML document for A2UI's McpApp sandbox.
 * The document loads SciChart.js from the CDN, builds window.DATA from the question's seeded
 * generator, runs the generated script, and reports with console.log("PROBE {...}"):
 *   error  - any uncaught error, rejected promise or console.error before the chart is ready
 *   ready  - the script called window.chartReady(surface) and the surface then rendered
 *   timeout- nothing after 20 s
 */
import {CDN} from './chartApp';

export function p9AppHtml(opts: {label: string; gen: string; code: string; version?: string}): string {
  const version = opts.version ?? '6.0.19';
  // Escape "</script" so generated code cannot close the wrapper's script tag early.
  const code = opts.code.replace(/<\/script/gi, '<\\/script');
  return `<!doctype html>
<html><head><meta charset="utf-8">
<style>html,body{margin:0;height:100%;background:#14233c}#chart{width:100%;height:100%}</style>
<script src="${CDN}/npm/scichart@${version}/index.min.js"></script>
</head><body><div id="chart"></div>
<script>
const LABEL = ${JSON.stringify(opts.label)};
const t0 = performance.now();
let done = false;
const report = (event, extra) => console.log('PROBE ' + JSON.stringify({label: LABEL, event, ms: Math.round(performance.now() - t0), ...extra}));
const errors = [];
const fail = m => { if (errors.length < 5) errors.push(String(m).slice(0, 300)); if (!done) report('error', {message: String(m).slice(0, 300)}); };
window.addEventListener('error', e => fail(e.message));
window.addEventListener('unhandledrejection', e => fail(e.reason && (e.reason.stack || e.reason.message) || e.reason));
const origError = console.error.bind(console);
console.error = (...a) => { fail(a.map(String).join(' ')); origError(...a); };
// Seeded PRNG so every arm gets identical data.
let seed = 12345;
const rand = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
window.DATA = (function () { ${opts.gen} })();
window.chartReady = surface => {
  if (done) return;
  const finish = () => { if (done) return; done = true; report('ready', {errorsBeforeReady: errors.length}); };
  try {
    if (surface && surface.rendered && surface.rendered.subscribe) {
      const h = () => { surface.rendered.unsubscribe(h); finish(); };
      surface.rendered.subscribe(h);
      surface.invalidateElement && surface.invalidateElement();
      setTimeout(finish, 3000); // already rendered before we subscribed
    } else { report('ready-without-surface', {}); finish(); }
  } catch (e) { fail(e); finish(); }
};
setTimeout(() => { if (!done) report('timeout', {errors}); }, 20000);
report('start', {points: undefined});
</script>
<script>
try {
${code}
} catch (e) { fail(e && (e.stack || e.message) || e); }
</script>
</body></html>`;
}
