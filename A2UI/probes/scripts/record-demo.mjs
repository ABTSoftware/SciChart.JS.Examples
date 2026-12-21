// Records the A2UI demo page (probe=demo) to video with Playwright (WebM), then converts it to MP4 if
// ffmpeg with libx264 is available (set FFMPEG to its path, or have it on PATH); otherwise keeps the WebM.
// Needs the probe dev server on :5300. Usage: node scripts/record-demo.mjs [out.mp4] [charts=arm/qid,arm/qid]
import {chromium} from 'playwright';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, renameSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';

const out = resolve(process.argv[2] ?? '../shots/a2ui-scichart-demo.mp4');
const charts = process.argv[3] ?? 'guidance/q03-anomaly,guidance/q09-heatmap';
const W = 1280;
const H = 900;
const videoDir = mkdtempSync(join(tmpdir(), 'a2ui-video-'));
const browser = await chromium.launch({args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist']});
const context = await browser.newContext({viewport: {width: W, height: H}, recordVideo: {dir: videoDir, size: {width: W, height: H}}});
const page = await context.newPage();
let added = false;
page.on('console', m => {
  if (m.text().includes('demo-charts-added')) added = true;
});
await page.goto(`http://localhost:5300/?probe=demo&charts=${encodeURIComponent(charts)}`);
await page.waitForTimeout(8000);
while (!added) await page.waitForTimeout(200);
await page.waitForTimeout(2500);
// Scroll down slowly to the Claude-written charts.
// Scroll the page itself, not with the wheel: wheel events over a chart zoom that chart instead.
for (let i = 0; i < 40; i++) {
  await page.evaluate(() => window.scrollBy(0, 30));
  await page.waitForTimeout(40);
}
await page.waitForTimeout(4000);
// Scroll the page itself, not with the wheel: wheel events over a chart zoom that chart instead.
for (let i = 0; i < 40; i++) {
  await page.evaluate(() => window.scrollBy(0, 30));
  await page.waitForTimeout(40);
}
await page.waitForTimeout(5000);
const video = page.video();
await context.close();
await browser.close();
const webm = await video.path();
const webmOut = out.replace(/\.mp4$/, '.webm');
renameSync(webm, webmOut);
try {
  execFileSync(process.env.FFMPEG ?? 'ffmpeg', ['-y', '-loglevel', 'error', '-i', webmOut, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '23', '-movflags', '+faststart', out]);
  console.log(`video: ${out}`);
} catch (e) {
  console.log(`video: ${webmOut} (no MP4: ffmpeg with libx264 not found, ${String(e.message ?? e).split('\n')[0]})`);
}
