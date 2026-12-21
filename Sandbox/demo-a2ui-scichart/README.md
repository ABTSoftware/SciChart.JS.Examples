# SciChart.js + A2UI 1.0

This example shows two ways to put SciChart.js charts into an agent-driven UI built with Google's [A2UI](https://a2ui.org) 1.0:

1. **As a catalog component.** `SciChartLive` is a chart built with [scichart-react](https://www.npmjs.com/package/scichart-react) and registered in an A2UI catalog. The agent places it on a surface and binds it to data. A catalog function, `appendData`, streams new points into it.
2. **As code the agent writes.** The agent writes SciChart.js code for a question and sends it in an `McpApp` component from A2UI's MCP catalog. Each chart then runs in its own sandboxed iframe.

The page has two tabs.

**Ask the agent.** Ask for charts in plain English, using your own Anthropic API key. Claude writes SciChart.js code, and the page runs each chart in a sandbox on an A2UI surface. Each sandbox tells the page whether its chart drew, so Claude sees its own errors and fixes them. You can chart the sample datasets or upload a CSV.

**Scripted demo.** A scripted "agent" plays a fixed series of A2UI messages, so this tab needs no key and makes no model calls. It shows these steps:

- It builds a dashboard with a status line bound to the data model.
- It adds a live chart with 1,000,000 points.
- It streams 1,000 more points every 50 ms.
- It adds two charts whose code was written by an AI agent (Claude), each running in a sandbox:
  - vibration readings with the points above an alarm limit highlighted;
  - a temperature heatmap with a colour legend.

At the bottom of the tab you can watch the A2UI messages as they are sent.

## Run it

```bash
npm install
npm run dev
```

Then open the address Vite prints (usually http://localhost:5173).

For **Ask the agent**, paste an Anthropic API key into the box. You can create one in the [Claude Console](https://platform.claude.com). Usage is billed to that Console account; a Claude subscription doesn't cover API use. Then ask, for example:

- "Plot the three sensors and show where sensor 3 starts drifting"
- "Candlestick chart of the shares with a 20-day moving average"
- "Heatmap of the plate"

In the scripted demo, on the live chart, drag to pan and use the mouse wheel to zoom. Double-click to go back to following the live data.

Requirements:

- Node 20.19 or later (Vite 8).
- SciChart.js **6.0.19 or later**. 6.0.18 throws while loading in a sandboxed iframe, where reading `localStorage` is not allowed.
- A connection to the internet. The sandboxed charts load SciChart.js from the jsDelivr CDN.

## How it works

| File | What it does |
|---|---|
| `src/main.tsx` | The host page. It renders A2UI surfaces with `@a2ui/react` and three catalogs: A2UI's basic catalog, A2UI's MCP catalog (`McpApp`) and the SciChart catalog. |
| `src/scichartCatalog.tsx` | The SciChart catalog: the `SciChartLive` component and the `appendData` function. |
| `src/playground/agent.ts` | The "Ask the agent" loop: the Claude API with three tools (`list_datasets`, `show_chart`, `remove_chart`) and the instructions for writing chart code. |
| `src/playground/chartBoard.ts` | Puts each chart on the A2UI board surface as an `McpApp` and waits for the sandbox to report whether it drew. |
| `src/playground/datasets.ts` | The sample datasets and CSV upload, and the short description of each one that the model sees. |
| `src/playground/Playground.tsx` | The side panel: key, model, datasets and the conversation. |
| `src/scriptedAgent.ts` | The scripted demo: the A2UI messages it sends, in order. |
| `src/sandboxChart.ts` | Wraps agent-written chart code in an HTML page for `McpApp`. The page loads SciChart.js from the CDN, provides the data as `window.DATA` and allows the CDN in the sandbox's Content Security Policy. In the agent tab it also reports back whether the chart drew (below). |
| `src/agentCharts/*.js` | The two charts the agent wrote. The code is unchanged; only a header comment was added. |
| `scripts/copy-sandbox.mjs` | Copies A2UI's sandbox pages into `public/a2ui-sandbox/`, where `McpApp` loads them. It runs automatically before `dev` and `build`. |

### How the agent checks its own charts

A2UI 1.0 has no channel for an `McpApp` to report errors back to the agent. This example builds one from the data model:

1. Each chart's `McpApp` binds a `status` key to its own path in the data model (`data.paths`).
2. Inside the sandbox, the page catches errors and waits for the chart to draw. It then writes `{state, errors, warnings, summary}` to that key through the MCP Apps bridge.
3. The host subscribes to the path and returns the report as the result of the `show_chart` tool.

The summary lists the chart's axes, visible ranges, series and point counts. If the chart failed, Claude sees the error message and tries again, at most three times.

Every attempt gets a new component id and status path, so an old report can't be mistaken for a new one.

### Your key and your data

- **Your key** stays in the browser tab (`sessionStorage`) and is sent only to the Anthropic API. The page calls the API directly from the browser. That is fine for a page you run yourself, but any script on the page could read the key, so **don't host this page publicly with a key box**: put a small server between the page and the API instead.
- **Your data:** only your questions and a short description of each dataset go to Anthropic: field names, sizes, ranges and the first few values. The full data goes straight into the chart sandboxes in your browser.
- **The model's code** runs only inside the sandboxes. They can't reach the page, your key or the network, apart from the CDN.
- **Model output** in the side panel is shown as plain text.

### Why stream with a function?

The A2UI data model can only *replace* a value.

- **Through the data model:** a chart bound to a growing series gets the whole array again on every update. At 1M points that is about 25 MB of JSON per update.
- **Through `appendData`:** the function is called with A2UI 1.0's `callRendererFunction` message and sends only the new points (about 27 KB per 1,000 points here). SciChart.js appends them to the existing data series.

### Choosing between the two routes

| | Catalog component | Agent-written code in `McpApp` |
|---|---|---|
| What the agent can do | Use the components and properties the catalog defines | Anything SciChart.js can do |
| Live data | Fast, through catalog functions | Through the MCP Apps bridge, as JSON. Messages from the chart back to the host are limited to 64 KB (`@a2ui/sandbox` 0.1.0) |
| Cost per chart | One shared SciChart.js engine for the page | Each sandbox loads and starts its own copy of SciChart.js, so keep sandboxed charts to a handful per page and use the catalog component for larger dashboards |
| Security | Your own reviewed code | The sandbox contains the code: no same-origin access, and network access only to the domains you allow |

### Notes

- **Text colour:** A2UI's basic catalog sets its text to `#333`, and A2UI 1.0 has no theme setting. `index.html` overrides the colour so the text is readable on the dark page.
- **Blocked requests are expected:** inside the sandbox, SciChart.js's licence check and usage telemetry requests are blocked by the Content Security Policy, and show as errors in the console. The charts still run under the Community licence.
- **Commercial licences:** using a commercial licence key inside a sandbox is not covered here.
- **Scrolling:** the mouse wheel zooms a chart when the pointer is over it. Scroll the page with the pointer beside the charts, or with the scrollbar.
- **Chart limit:** the agent's board holds at most 6 charts. Each sandbox starts its own copy of SciChart.js, and in our tests a page could start only about 8 of them, including the 2 in the scripted demo.
- **Charts off screen:** browsers may pause frames that are off screen, so new and replaced charts go to the top of the board.
- **No StrictMode:** the example doesn't use React StrictMode, because in development it would run the scripted agent twice.
