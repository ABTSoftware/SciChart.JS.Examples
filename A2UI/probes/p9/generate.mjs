// P9 step 1: ask Claude (through Claude Code's headless mode, `claude -p`, so it runs on the
// user's own Claude login) to write SciChart.js code for each question, in two arms:
//   guidance: with the scichart-guidance MCP server (search_corpus, get_items)
//   none:     no tools at all, from the model's own knowledge
// Usage: node p9/generate.mjs [arm=both|guidance|none] [concurrency=3] [onlyIds,comma,separated]
import {spawn} from 'node:child_process';
import {mkdirSync, mkdtempSync, writeFileSync, existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {questions} from './questions.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const outRoot = join(here, '..', 'public', 'p9');
const armArg = process.argv[2] ?? 'both';
const concurrency = Number(process.argv[3] ?? 3);
const only = process.argv[4] ? new Set(process.argv[4].split(',')) : null;
const arms = armArg === 'both' ? ['none', 'guidance'] : [armArg];
const GUIDANCE_URL = process.env.GUIDANCE_URL ?? 'http://localhost:5220/mcp';

const contract = data => `You are writing chart code for a web page that is already set up:
- SciChart.js 6.0.19 is loaded as the global \`SciChart\` (the UMD browser bundle). Do not use import or require. Use classes as SciChart.ClassName.
- Call SciChart.SciChartSurface.loadWasmFromCDN() before creating any surface.
- Render into the existing <div id="chart">, which fills the frame (about 1150 x 480 px). You may create child divs inside it if you need more than one surface.
- The data is already in the global window.DATA: ${data}. Do not invent or fetch data. There is no network access.
- When the chart is complete, call window.chartReady(sciChartSurface) with the main surface.
- Reply with ONLY one fenced \`\`\`js code block containing the complete script. No explanation.`;

const DENY = 'Bash Read Write Edit MultiEdit Glob Grep WebFetch WebSearch NotebookEdit Task Agent TodoWrite';

function runClaude(q, arm) {
  const sys =
    contract(q.data) +
    (arm === 'guidance'
      ? '\n- Before writing code, use the scichart-guidance tools (search_corpus, then get_items) to find working SciChart.js examples and APIs for this chart, and build from them.'
      : '\n- Do not use any tools. Write the code from your own knowledge.');
  const args = ['-p', `Question: ${q.question}`, '--output-format', 'json', '--append-system-prompt', sys, '--strict-mcp-config', '--disallowedTools', DENY];
  if (arm === 'guidance') {
    args.push('--mcp-config', JSON.stringify({mcpServers: {guidance: {type: 'http', url: GUIDANCE_URL}}}));
    args.push('--allowedTools', 'mcp__guidance__search_corpus mcp__guidance__get_items');
  }
  const cwd = mkdtempSync(join(tmpdir(), 'p9-gen-'));
  return new Promise(resolve => {
    const t0 = Date.now();
    const env = {...process.env};
    delete env.ANTHROPIC_API_KEY; // make sure the user's Claude login is used, not an API key
    const p = spawn('claude', args, {cwd, env});
    let out = '';
    let err = '';
    p.stdout.on('data', d => (out += d));
    p.stderr.on('data', d => (err += d));
    p.on('close', code => resolve({code, out, err, ms: Date.now() - t0}));
  });
}

function extractCode(text) {
  const m = text.match(/```(?:js|javascript)?\s*\n([\s\S]*?)```/);
  return m ? m[1] : null;
}

const jobs = [];
for (const arm of arms) for (const q of questions) if (!only || only.has(q.id)) jobs.push({arm, q});

let next = 0;
async function worker() {
  while (next < jobs.length) {
    const {arm, q} = jobs[next++];
    const dir = join(outRoot, arm);
    mkdirSync(dir, {recursive: true});
    if (existsSync(join(dir, `${q.id}.json`)) && !process.env.FORCE) {
      console.log(`skip ${arm}/${q.id} (exists)`);
      continue;
    }
    const r = await runClaude(q, arm);
    let meta = {arm, id: q.id, exitCode: r.code, wallMs: r.ms};
    let code = null;
    try {
      const j = JSON.parse(r.out);
      code = extractCode(j.result ?? '');
      meta = {...meta, isError: j.is_error, numTurns: j.num_turns, durationMs: j.duration_ms, costUsdEstimate: j.total_cost_usd,
        models: Object.keys(j.modelUsage ?? {}), hasCode: !!code, resultChars: (j.result ?? '').length};
      if (!code) meta.resultHead = String(j.result ?? '').slice(0, 400);
    } catch (e) {
      meta = {...meta, parseError: String(e), stdoutHead: r.out.slice(0, 400), stderrHead: r.err.slice(0, 400)};
    }
    if (code) writeFileSync(join(dir, `${q.id}.js`), code);
    writeFileSync(join(dir, `${q.id}.json`), JSON.stringify(meta, null, 2));
    console.log(`${arm}/${q.id}: code=${!!code} turns=${meta.numTurns} ${Math.round(r.ms / 1000)}s`);
  }
}
await Promise.all(Array.from({length: concurrency}, worker));
