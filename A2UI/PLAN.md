# SciChart.js and A2UI 1.0: probes and demo

**Status:** draft plan, 7 Dec 2026. Nothing is built yet.
**Goal:** find out what A2UI 1.0 can and cannot do with real SciChart.js charts written by an AI, measure each limitation, and build a demo from what works. The limitations are as much the output as the demo.

## 1. A2UI 1.0 in brief

[A2UI](https://a2ui.org) is Google's open protocol (Apache 2.0) for agents that reply with UI instead of text. The agent sends JSON messages (`createSurface`, `updateComponents`, `updateDataModel`, `deleteSurface`), and a renderer (React, Lit, Angular, Flutter and others) draws them using components from **catalogs**. A catalog is a JSON Schema file listing components and functions. Google ships a basic catalog (layout, text, inputs), a `VegaChart` catalog, and an MCP catalog whose `McpApp` component runs HTML from an MCP server in a sandbox.

Version 1.0 was announced on 11 Nov 2026, per press coverage; the agent SDK release that goes with it is dated 10 Nov on GitHub. What matters here, from the spec's evolution guide:

| 1.0 change | Relevance |
|---|---|
| **Two-way function calls**: `callRendererFunction` (agent to renderer) and `callAgentFunction` (renderer to agent), with `allowedCallers` per function | The agent can act on a chart already on screen, and the chart can ask the agent things |
| **Catalogs can be mixed** in one surface | Basic-catalog layout, SciChart components and `McpApp` can share a surface |
| **Whole UI in one message** (`createSurface` can carry components and data) | |
| **`theme` removed** | Styling belongs to the host, so charts follow the host's SciChart theme |
| **`@metadata` extensions** on components and surfaces | A standard place for extra information about a chart |
| **Accessibility rules are normative** | Chart hosts must carry ARIA attributes |

**No executable code crosses the wire.** Catalogs declare components and functions; the renderer implements them. The only sanctioned route for code chosen at run time is `McpApp`.
**No append convention.** `updateDataModel` replaces the value at a path, and the data model is JSON. An agent can only approximate appending (see FINDINGS.md, P2).

## 2. Two ways AI-written chart code can reach a surface

JSON chart definitions are not the target. In SciChart.js's own example set, 5 of 260 examples with code use the builder's JSON definition and 185 build their charts in code. The customisations people rely on (palette providers, label formatting, tooltip templates, custom modifiers and series) are code. Models have also seen far more SciChart.js code than SciChart.js JSON.

So the AI writes code, and the question is where that code runs.

| | **Route 1: before deployment** | **Route 2: per request** |
|---|---|---|
| Who writes the code | A coding agent, with SciChart's examples and docs, writing components for the host app | The A2UI agent, while answering a question |
| Where it runs | In the host app, as catalog components. A2UI's React renderer accepts native React components as catalog entries, so these are built on **`scichart-react`** (and **`scichart-angular`** for Angular; how Angular registers a catalog component is still to check). The wrappers handle mount, resize and disposal | Inside `McpApp`: a double iframe, scripts allowed, no same origin. The HTML comes from an MCP server (`htmlContent`, usually from a `ui://` resource). `@a2ui/catalog-mcp` 0.2.0; its spec is marked "In progress" |
| What the A2UI agent sends | Which component, and data bindings | A reference to the chart app, plus data |
| Flexibility | Only the charts someone built in advance | Any chart the model can write |
| Expected weak points | Fixed set of charts; JSON data model | Sandbox restrictions; one engine per frame; data over `postMessage`; no shared state between charts |

Comparing the two routes is the main finding. Most real apps will probably need both: a set of built components for common views, and per-request code for the long tail.

## 3. Probes

Each probe tests one thing, records a number or a yes/no, and names the limitation it could expose.

| # | Probe | Route | Measure | Limitation it could expose |
|---|---|---|---|---|
| P1 | A `SciChartReact` chart as an A2UI catalog component: create, update components, update data, delete surface | 1 | Leaks after 100 create/delete cycles; whether a data-model change redraws without rebuilding the chart | Lifecycle mismatch between A2UI's component model and the wrapper |
| P2 | Live data: `updateDataModel` replacing an array vs a catalog `appendData` function | 1 and 2 | Points per second and latency at 1k, 10k and 100k points/s | No append; JSON-only data model |
| P3 | Large data: 1M and 10M points inline vs fetched by reference as binary columns (`Float64Array`) | 1 and 2 | Load time, memory, message size | JSON as the only data channel |
| P4 | SciChart.js inside `McpApp`: WASM load under the frame's CSP, licence check from an opaque-origin `srcdoc` frame, WebGL | 2 | Does it load and license at all; time to first frame | The sandbox blocks or slows the engine |
| P5 | 4 and 8 charts on one surface: 8 `McpApp` frames vs 8 Route 1 components | 1 vs 2 | Memory, load time, WebGL contexts | One engine and context per frame |
| P6 | Data across the MCP Apps bridge (JSON-RPC over `postMessage`) at 1M points | 2 | Transfer time; whether binary or transferable buffers can be used | Bridge is JSON only |
| P7 | Two-way: the user zooms and the agent learns the range (Route 1: action plus `sendDataModel`; Route 2: `ui/update-model-context`); the agent zooms the chart (`callRendererFunction` vs an MCP tool) | 1 and 2 | Round trips; what the agent actually knows about the chart afterwards | The agent sees UI state, not what the chart shows or why |
| P8 | Linked charts: shared x-range and cursor across charts on one surface | 1 vs 2 | Works or not; lag | No shared state between sandboxed frames |
| P9 | Per-request code quality: the model writes the chart for 20 questions, with and without SciChart's examples and docs available as an MCP server | 2 | Share that compile, render and answer the question | Model accuracy without SciChart-specific help |

Results go in `A2UI/FINDINGS.md`, one row per probe, with the measurement and the build used.

## 4. What an MCP server could add

The probes are expected to show gaps that the A2UI protocol does not try to fill. An MCP server alongside the A2UI agent could provide, for example:

- **Code help**: search SciChart.js examples and docs, then check that generated code compiles and renders (a headless render returning an image) before it reaches the user.
- **Charts as `ui://` resources**: serve the generated chart as an MCP App with SciChart.js preloaded, so `McpApp` only receives the chart code.
- **Data by reference**: tools that return a handle to binary columns rather than JSON numbers, so large and live data never pass through the model or the JSON data model.
- **Chart state for the agent**: what each chart shows, its visible range and its series, in terms the agent can reason about.

Which of these are needed is decided by the probe results, not in advance.

## 5. Demo

Built from the probes that work:

| Stage | What | Shows |
|---|---|---|
| **D1. Static dashboard, no model** | Vite + React app. One A2UI 1.0 payload: basic-catalog layout with Route 1 SciChart components, one live chart and one 1M-point chart | A2UI with SciChart at full speed |
| **D2. Per-request charts** | The same questions answered by charts that are generated as code and run in `McpApp` | What Route 2 makes possible, and what it costs |
| **D3. Live agent** | A2UI TypeScript agent SDK and a Claude model. The user asks a question; the agent builds the surface (Route 1 where a component fits, Route 2 otherwise); zooming sends the range back and the agent answers about what is visible | The two-way loop |

## 6. Layout in this repo

```
A2UI/
  PLAN.md          this file
  FINDINGS.md      probe results
  probes/          one Vite app hosting every probe, plus scripts/run-probe.mjs
  shots/           screenshots from probe runs
  demo/            Vite + React demo
```

## 7. Open questions

1. SciChart licence for code running in an opaque-origin sandbox (P4), and for a demo that runs from a clean clone.
2. Serving the `McpApp` sandbox relay (`@a2ui/sandbox`) from the demo's origin.
3. Which data endpoints the demo uses for large and live data.
4. Whether the demo later becomes an example in the demo app (`Examples/`).

## Sources

- A2UI repository (`a2ui-project/a2ui`, formerly `google/A2UI`), read at commit `aaf3b14` (4 Dec 2026): `specification/v1_0` (protocol, evolution guide, custom functions), `catalogs/vegachart`, `catalogs/mcp/v1` (catalog and `mcp_app_specification.md`), `typescript/renderers/react`, and the guides on inference formats and on MCP Apps in A2UI.
- npm, 7 Dec 2026: `@a2ui/web_core`, `@a2ui/react`, `@a2ui/lit` and `@a2ui/angular` 0.17.0; `@a2ui/catalog-mcp` 0.2.0; `@modelcontextprotocol/ext-apps` 2.0.4; `scichart-react` 2.3.0; `scichart-angular` 2.0.0.
- [InfoQ: Google releases A2UI 1.0 with bidirectional function calls](https://www.infoq.com/news/2026/12/google-a2ui-1/)
