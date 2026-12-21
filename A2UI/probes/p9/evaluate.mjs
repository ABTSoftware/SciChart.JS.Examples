// P9 step 2: load every generated chart inside A2UI's McpApp sandbox in headless Chromium,
// record whether it ran (errors, ready, timeout) and take a screenshot for judging.
// Needs the probe dev server on :5300. Usage: node p9/evaluate.mjs [arm=both]
import {chromium} from 'playwright';
import {existsSync, mkdirSync, writeFileSync} from 'node:fs';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {questions} from './questions.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const arms = (process.argv[2] ?? 'both') === 'both' ? ['none', 'guidance'] : [process.argv[2]];
const onlyIds = process.argv[3] ? new Set(process.argv[3].split(',')) : null;
const shots = join(here, '..', '..', 'shots', 'p9');
mkdirSync(shots, {recursive: true});
const browser = await chromium.launch({args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist']});
const results = [];
for (const arm of arms) {
  for (const q of questions) {
    if (onlyIds && !onlyIds.has(q.id)) continue;
    const codeFile = join(here, '..', 'public', 'p9', arm, `${q.id}.js`);
    if (!existsSync(codeFile)) {
      results.push({arm, id: q.id, status: 'no-code'});
      continue;
    }
    const page = await browser.newPage({viewport: {width: 1200, height: 640}});
    const events = [];
    const errors = [];
    page.on('console', m => {
      const t = m.text();
      if (t.startsWith('PROBE ')) {
        const d = JSON.parse(t.slice(6));
        if (String(d.label).startsWith('p9')) {
          events.push(d.event);
          if (d.event === 'error' && errors.length < 3) errors.push(d.message);
        }
      }
    });
    await page.goto(`http://localhost:5300/?probe=p9&arm=${arm}&q=${q.id}`);
    const t0 = Date.now();
    while (Date.now() - t0 < 24000 && !events.includes('ready') && !events.includes('timeout')) await page.waitForTimeout(250);
    await page.waitForTimeout(1500);
    const shot = join(shots, `${arm}-${q.id}.png`);
    await page.screenshot({path: shot, timeout: 10000}).catch(() => {});
    const status = events.includes('ready') ? (errors.length ? 'ready-with-errors' : 'ready') : events.includes('timeout') ? 'timeout' : 'no-ready';
    results.push({arm, id: q.id, status, errors});
    console.log(`${arm}/${q.id}: ${status}${errors.length ? '  ' + errors[0].slice(0, 140) : ''}`);
    await page.close();
  }
}
await browser.close();
if (!onlyIds) writeFileSync(join(here, '..', 'public', 'p9', 'run-results.json'), JSON.stringify(results, null, 2));
