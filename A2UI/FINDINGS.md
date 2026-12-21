# SciChart.js and A2UI 1.0: probe findings

Results of the probes in [PLAN.md](PLAN.md). Each row says what was run, what was measured and what it means.

**Setup for every result below** (7 Dec 2026): `scichart` 6.0.18 (loaded from jsDelivr inside sandboxes; P4 and P5 rechecked on 6.0.19; P9 and the demo run on 6.0.19), `scichart-react` 2.3.0, `@a2ui/react` and `@a2ui/web_core` 0.17.0, `@a2ui/catalog-mcp` 0.2.0, `@a2ui/sandbox` 0.1.0. Headless Chromium (Playwright 1.65) with **software WebGL (SwiftShader)** on WSL2, Vite dev server, no React StrictMode. Times are from page navigation unless marked otherwise. **Each figure is a single run.** Absolute times will differ on a real GPU; the comparisons between routes are the point. Route 2 frames download SciChart.js from jsDelivr into a fresh browser profile on every run, while route 1 uses the locally bundled package, so route 2 load times include a network fetch.

Run any probe with `npm run dev` in `probes/`, then `node scripts/run-probe.mjs "probe=<id>&..." <seconds>` (set `VH=<pixels>` for a taller viewport).

## Summary

| # | Question | Answer |
|---|---|---|
| P1 | Does a `scichart-react` chart survive A2UI's component lifecycle? | **Yes.** 100 create/delete cycles: every chart disposed when A2UI deleted its surface, JS heap flat (37 MB before and after; WASM memory not measured), 53 ms per cycle |
| P2 | Live data through A2UI | **Only a catalog function keeps up on large charts.** At 1M points: replacing the series sends 25 MB per update and manages 3.9 of 10 updates/s (245 ms lag); replacing a small "latest batch" value sends 3 KB but manages 5.9/s (163 ms lag); an `appendData` catalog function sends 3 KB, keeps up and lags 11 ms. Writing batches beneath a bound path never reached the chart (see P2) |
| P4 | Does SciChart.js run inside A2UI's `McpApp` sandbox? | **Yes from 6.0.19.** 6.0.18 throws while loading: a `typeof localStorage` check sits outside its `try`, and that check itself throws in a sandboxed frame. 6.0.19 loads and draws normally under the Community licence |
| P5 | What does one engine per sandbox cost? | **A hard limit of 8 sandboxed charts per page here: every chart beyond 8 fails with `[TSR FATAL]`** (checked at 9, 10, 12, 16 and 20). All 20 built-in charts render in 1.1 s. 8 charts: 1.4 s in sandboxes vs 0.9 s built-in |
| P6 | Can data get in and out of a sandboxed chart through A2UI's data model? | **In: yes; no limit hit up to 15 MB** (1M points, arrives in about 1.2 s). **Out: capped at 64 KB per message.** Above that the host logs a warning and drops the write; the chart is never told (5,000 points pass, 10,000 are dropped). The cap is a fixed constant in `@a2ui/sandbox` 0.1.0, although the spec calls it configurable |
| P9 | Can a model write working SciChart.js code for an `McpApp` sandbox, and does scichart-guidance help? | **Yes, both ways, on these 20 questions.** 40 of 40 scripts ran with no errors. A screenshot judge rated 18 of 20 fully right without tools and 19 of 20 with guidance. Guidance cost 4.2 turns vs 1 and about a third more per chart, for one extra pass. The test is too easy to separate the arms, and a screenshot cannot check interaction (both arms added hover modifiers, but the judge could not see them work) |

## P1. `scichart-react` under A2UI's lifecycle (route 1)

`probe=p1&cycles=100`. Each cycle sends `createSurface` with one `SciChartLive` component (1,000 points), waits for the first render, then sends `deleteSurface`.

- 100 of 100 charts created; **0 left undeleted** (`isDeleted` checked on every surface after the run).
- JS heap 37 MB at the start and 37 MB at the end. 5.3 s in total, 53 ms per cycle.
- **So what:** the wrapper's lifecycle handling carries over unchanged. A route 1 catalog component is a thin layer over `SciChartReact`.

## P2. Live data (route 1)

`probe=p2&rate=10&batch=100&secs=10&mode=<replace|append>&points=<N>`: 10 updates per second, 100 new points each, for 10 s, onto a chart that starts with N points.

- **replace**: the agent sends `updateDataModel` with the whole series, because A2UI has no append. The component clears and refills the chart.
- **append**: the agent calls a catalog function, `appendData` (`allowedCallers: agentOnly`), through `callRendererFunction`, with only the new points.

| Start points | Mode | Sent per update | Host time per update | Updates/s achieved (of 10) | Draw lag p50 / p95 |
|---|---|---|---|---|---|
| 10,000 | replace | 364 KB | 1.2 ms | 9.5 | 8 / 16 ms |
| 10,000 | append | 3 KB | 0.7 ms | 9.5 | 2 / 18 ms |
| 100,000 | replace | 2.5 MB | 9.5 ms | 9.5 | 23 / 29 ms |
| 100,000 | append | 3 KB | 1.5 ms | 9.6 | 9 / 18 ms |
| 1,000,000 | replace | **25 MB** | **117 ms** | **3.9** | **245 / 305 ms** |
| 1,000,000 | append | 3 KB | 4.7 ms | 9.5 | 11 / 18 ms |

Two more ways an agent could append using only A2UI's data model, without a custom function:

| Start points | Mode | Sent per update | Updates/s achieved | Draw lag p50 / p95 | Points arrived |
|---|---|---|---|---|---|
| 100,000 | **chunks**: write each batch to `/series/chunks/<n>` beneath the bound path | 3 KB | 9.6 of 10 | n/a | **none** |
| 100,000 | **child**: replace `/series/x` and `/series/y` beneath the bound path | 2.5 MB | 8 of 10 | n/a | **none** |
| 1,000,000 | **latest**: replace a separate small bound value, `/latest`, with each batch; the component appends it | 3 KB | 5.9 of 10 | 163 / 185 ms | all |
| 100,000 | **latest** at 100 updates/s, 10 points each | 0.2 KB | 61.5 of 100 | 17 / 27 ms | all |
| 100,000 | **appendData** at 100 updates/s, 10 points each | 0.3 KB | 99.8 of 100 | 6 / 11 ms | all |

- **Writes beneath a bound path don't reach the component.** A component bound to `/series` re-rendered when `/series` itself was replaced, but not when `/series/x` or `/series/chunks/<n>` was written. `web_core`'s data model does notify parent paths (`notifySignals` in `data-model.ts`), so this looks like an issue in the React renderer's binding. *Needs confirming with a minimal case, then reporting upstream.*
- **"Latest batch" works but costs a re-render of the whole component**, including resolving its other bound props. With 1M points bound to `data`, that cost dominates (5.9 updates/s). A catalog function bypasses React and the data model entirely.

- Measured in the browser only. Over a real network, replace would also have to carry 25 MB per update from the agent, 250 MB/s at 10 updates per second.
- `callRendererFunction` worked as specified: the renderer returned the new point count in `rendererFunctionResponse`.
- **So what:** A2UI 1.0 has no append convention. An agent can approximate one with the data model, but on large charts only a catalog function keeps up. Every chart vendor would need to define its own `appendData`; nothing in A2UI standardises it.

## P4. SciChart.js inside `McpApp`

**Fixed in 6.0.19** (released 2 Dec 2026): `probe=p4&ver=6.0.19` loads with no workaround and draws 100,000 points 0.34 s after the frame starts. The rest of this section records 6.0.18.


- **6.0.18 without a workaround** (`probe=p4&ver=6.0.18`): the bundle throws `Failed to read the 'localStorage' property from 'Window': The document is sandboxed and lacks the 'allow-same-origin' flag`, and `SciChart` is never defined. The stack trace points to the renderer-selection constant (`IS_WEB_GPU` in `constants/app.ts`): its `typeof localStorage` test runs before the `try`, and in a sandboxed frame reading the global throws. The licensing code's own `localStorage` reads are guarded and were not the cause.
- **6.0.18 with an in-memory `localStorage` stand-in** (`probe=p4&ver=6.0.18&shim=1`): 100,000-point line chart drawn 0.32 s after the frame starts, 0.84 s after page navigation. Community licence applied; the SciChart watermark shows.
- The frame's default Content Security Policy blocks two background requests: the local licence wizard (`http://localhost:24278/license`) and telemetry (`dc.services.visualstudio.com`). Neither stops the chart.
- The frame's origin is `null` and its location `about:srcdoc`.
- **So what:** no SDK change needed beyond 6.0.19, but customers on 6.0.18 or earlier can't run SciChart.js in an MCP Apps sandbox. Tested only in A2UI's inline (`srcdoc`) sandbox. A regression test that loads the bundle in a sandboxed frame would stop this coming back. Until then, chart code for sandboxes must include the stand-in. Licensing with a commercial key from an opaque origin is untested.

## P5. Many charts: sandboxes vs built-in components

| Charts | Route 2: `McpApp` sandboxes | Route 1: `scichart-react` catalog components |
|---|---|---|
| 1 | 0.84 s | not run |
| 8 | all 8 ready in 1.37 s | all 8 ready in 0.87 s |
| 20 | **8 ready; 12 fail** (`[TSR FATAL] Fatal error`, no surface created); last ready at 4.0 s | all 20 ready in 1.10 s |

Threshold runs (route 2): n = 9, 10, 12 and 16 gave 8 working charts and 1, 2, 4 and 8 fatal errors. Exactly one failure per chart beyond the eighth. **Same on 6.0.19** (n = 9: 8 working, 1 fatal; n = 20: 8 working, 12 fatal).

- Each sandbox loads its own copy of SciChart.js, its own WASM engine and its own WebGL context. Built-in components share one engine and one WebGL context.
- Browsers limit live WebGL contexts per page (Chrome's limit is commonly 16). A limit of exactly 8 engines would fit two contexts per engine. *Our inference, not verified.* **Needs re-testing on a real GPU** before quoting a number.
- Chrome pauses rendering in off-screen cross-origin frames: in a normal-height window only the sandboxed charts in view drew. Built-in charts draw regardless.
- **So what:** a dashboard of per-request charts in sandboxes stops working somewhere between 8 and 20 charts and loads slower. Many charts need one shared engine, which only the host app can provide.

## P6. Data through the A2UI data model and the MCP Apps bridge

**Host to sandbox** (`data.paths` binding, `ui/notifications/data-model-update`):

| Points | JSON size | Arrived in the frame (from frame start) | Drawn |
|---|---|---|---|
| 1,000 | 10 KB | 0.02 s | yes |
| 10,000 | 126 KB | 0.03 s | yes |
| 100,000 | 1.3 MB | 0.13 s | 0.52 s (draw 32 ms) |
| 1,000,000 | 15 MB | 1.2 s | 2.2 s (draw 73 ms) |

No limit was hit in this direction, up to 15 MB. Above 100,000 points almost all the time goes on JSON (building, sending and parsing the numbers), not on drawing.

**Sandbox to host** (`ui/notifications/data-model-change`, for example a user's selection):

| Points | JSON size | Arrived in the host's data model |
|---|---|---|
| 1,000 | 9 KB | yes |
| 5,000 | 52 KB | yes |
| 10,000 | 107 KB | **no**: the host logs `[McpApp] Data change for selection rejected: Message payload exceeds maximum allowed size of 65536 bytes (106683 bytes)`; the app is not told |

The cap is the bridge's 64 KB limit on every message from the app. The spec describes it as a configurable default; in `@a2ui/sandbox` 0.1.0 it is a constant (`MAX_PAYLOAD_SIZE_BYTES`) that `validateMessagePayload` uses with no option to change it.

**So what:** the data model works for small data and for one-off large loads, but everything is JSON. There is no binary path, no append (every update replaces the whole value), and anything a chart sends back must stay under 64 KB or the host drops it.

## P9. Model-written code in `McpApp` (route 2)

**Method.** 20 chart questions in `probes/p9/questions.mjs`, from a simple trend to candles with moving averages, a 1M-point line, a heatmap, a box plot and a polar chart. Each comes with seeded data in `window.DATA`. Claude Opus 5.5 wrote one script per question through Claude Code's headless mode (`claude -p`, on the user's own Claude login), in two arms:

- **none:** no tools, from the model's own knowledge;
- **guidance:** the scichart-guidance MCP server running locally (corpus of 5 Nov 2026, SciChart 6.0.15, 1,223 items), with only `search_corpus` and `get_items` allowed.

Every script ran in its own `McpApp` sandbox on SciChart 6.0.19 (`p9/evaluate.mjs`). A separate Claude Sonnet call looked at each screenshot and the question and rated it yes, partly or no (`p9/judge.mjs`). **The judge was not blind:** the screenshot's file name carried the arm. One run per question per arm.

| Arm | Ran without errors | Judge: yes | partly | no | Turns (mean) | Time (mean) | Cost estimate (mean) |
|---|---|---|---|---|---|---|---|
| none | 20 / 20 | 18 | 2 | 0 | 1.0 | 21 s | $0.18 |
| guidance | 20 / 20 | 19 | 1 | 0 | 4.2 | 20 s | $0.24 |

The three "partly" ratings:

- **none / q04-distribution:** the p95 label overlaps the annotation text.
- **q13-readout, both arms:** the question asks to read exact values on hover. Both scripts add `RolloverModifier` and `CursorModifier`, but a screenshot cannot show a tooltip, so the judge could not confirm it.

The cost figures are the estimates Claude Code reports. On a subscription, they are not a charge.

**So what:**

- Writing chart code for a sandbox works today. On these questions it worked without errors in every case.
- The guidance corpus made no measurable difference here. Its searches worked: the host logged about 100 MCP calls without errors, and a test search returned the matching example.
- Our inference, not measured: the model already knows SciChart.js well enough for common chart types.
- The places where guidance should matter were not tested:
  - newer or less common APIs;
  - house styles and customer-specific conventions;
  - interaction, which needs a behaviour test rather than a screenshot.
- The next version of this probe should use harder questions and check interaction by driving the chart.

## Demo video

`node scripts/record-demo.mjs` records `shots/a2ui-scichart-demo.webm` (about 22 s, 1280 x 900). It shows:

- a route 1 chart with 1M points, streaming 1,000 points every 50 ms through the `appendData` catalog function;
- two route 2 charts that Claude wrote in P9 (vibration anomalies and a heatmap), added to the same A2UI surface after 5 s, each running in its own sandbox.

The A2UI basic catalog hard-codes its text colour (`#333`), and 1.0 removed `theme`, so the demo page overrides it with CSS to stay readable on a dark background.

The video is only converted to MP4 if an ffmpeg with libx264 is found (on `PATH` or in `FFMPEG`).

## Not yet run

- P3: data by reference.
- P7: two-way interaction.
- P8: linked charts.
