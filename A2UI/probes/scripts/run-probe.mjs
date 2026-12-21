// Opens a probe page in headless Chromium and prints every PROBE line, CSP violation and error
// from the page and all its frames. Usage: node scripts/run-probe.mjs "<query>" [seconds]
import {chromium} from 'playwright';
const query = process.argv[2] ?? 'probe=p4';
const seconds = Number(process.argv[3] ?? 30);
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const profile = mkdtempSync(join(tmpdir(), 'a2ui-probe-'));
const browser = await chromium.launchPersistentContext(profile, {
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'],
  viewport: {width: 1200, height: Number(process.env.VH ?? 900)},
});
const page = await browser.newPage();
const seen = new Set();
let tNav = 0;
let fatalCount = 0;
const readyAt = [];
page.on('console', msg => {
  const t = msg.text();
  if (process.env.ALL) console.log(`[all:${msg.type()}] ${t.slice(0, 300)}`);
  if (t.includes('TSR FATAL')) fatalCount++;
  const interesting = t.startsWith('PROBE ') || msg.type() === 'error' || /Content Security Policy|licen|wasm|refused/i.test(t);
  if (!interesting) return;
  const line = t.startsWith('PROBE ') ? t : `[${msg.type()}] ${t.slice(0, 300)}`;
  if (t.startsWith('PROBE ') && t.includes('"event":"ready"')) readyAt.push(JSON.parse(t.slice(6)).epoch - tNav);
  if (seen.has(line)) return;
  seen.add(line);
  console.log(line);
});
page.on('pageerror', e => console.log('[pageerror] ' + String(e.message).slice(0, 300)));
tNav = Date.now();
await page.goto(`http://localhost:5300/?${query}`);
await page.waitForTimeout(seconds * 1000);
const mem = await page.evaluate(() => performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null);
const cdp = await browser.newCDPSession(page);
const m = await cdp.send('Performance.enable').then(() => cdp.send('Performance.getMetrics'));
const get = k => m.metrics.find(x => x.name === k)?.value;
const {execSync} = await import('node:child_process');
const rssMB = Math.round(Number(execSync(`ps -eo rss=,args= | grep -F -- '${profile}' | grep -v grep | awk '{s+=$1} END {print s+0}'`).toString()) / 1024);
console.log(`SUMMARY ${query} chartsReady=${readyAt.length} fatalErrors=${fatalCount} allReadyMsFromNav=${readyAt.length ? Math.max(...readyAt) : null}`);
console.log(`SUMMARY ${query} hostJsHeapMB=${mem} totalJsHeapMB=${Math.round((get('JSHeapUsedSize') ?? 0) / 1e6)} frames=${page.frames().length}`);
await page.screenshot({timeout: 10000, path: `../shots/${query.replace(/[^a-z0-9]+/gi, '_')}.png`}).catch(e => console.log('[screenshot failed] ' + e.message.split('\n')[0]));
await browser.close();
