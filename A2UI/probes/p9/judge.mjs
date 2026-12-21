// P9 step 3: a separate Claude call (claude -p, Sonnet) looks at each screenshot and judges
// whether the chart answers the question. It sees only the image and the question, not which arm
// produced it. Usage: node p9/judge.mjs [concurrency=3]
import {spawn} from 'node:child_process';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {questions} from './questions.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const shots = join(here, '..', '..', 'shots', 'p9');
const concurrency = Number(process.argv[2] ?? 3);
const runs = JSON.parse(readFileSync(join(here, '..', 'public', 'p9', 'run-results.json'), 'utf8'));

const SYS = `You judge charts. Read the PNG file you are given with the Read tool. The top line of the image is the question; ignore any text in square brackets. Judge only the chart below it.
Reply with ONLY a JSON object: {"verdict": "yes" | "partly" | "no", "reason": "<one sentence>"}
- yes: the chart clearly answers the question, with the requested chart type and features.
- partly: a chart is drawn but something asked for is missing or wrong.
- no: no chart, a blank or broken chart, or it does not address the question.`;

function judge(file, question) {
  return new Promise(resolve => {
    const env = {...process.env};
    delete env.ANTHROPIC_API_KEY;
    const p = spawn('claude', ['-p', `Question: ${question}\nImage file: ${file}`, '--output-format', 'json', '--model', 'sonnet',
      '--append-system-prompt', SYS, '--strict-mcp-config', '--allowedTools', 'Read', '--disallowedTools', 'Bash Write Edit WebFetch WebSearch Task Agent'], {cwd: shots, env});
    let out = '';
    p.stdout.on('data', d => (out += d));
    p.on('close', () => {
      try {
        const j = JSON.parse(out);
        const m = String(j.result).match(/\{[\s\S]*\}/);
        resolve(m ? JSON.parse(m[0]) : {verdict: 'error', reason: String(j.result).slice(0, 200)});
      } catch (e) {
        resolve({verdict: 'error', reason: String(e).slice(0, 200)});
      }
    });
  });
}

const jobs = runs.filter(r => r.status !== 'no-code');
let next = 0;
async function worker() {
  while (next < jobs.length) {
    const r = jobs[next++];
    const file = join(shots, `${r.arm}-${r.id}.png`);
    if (!existsSync(file)) {
      r.judge = {verdict: 'no', reason: 'no screenshot'};
      continue;
    }
    const q = questions.find(x => x.id === r.id);
    r.judge = await judge(file, q.question);
    console.log(`${r.arm}/${r.id}: ${r.judge.verdict} - ${r.judge.reason}`);
  }
}
await Promise.all(Array.from({length: concurrency}, worker));
writeFileSync(join(here, '..', 'public', 'p9', 'run-results.json'), JSON.stringify(runs, null, 2));
