/**
 * The playground agent: Claude, called from the browser with the user's own API key, writes
 * SciChart.js code and shows it on the chart board through three tools.
 *
 * The key is sent only to the Anthropic API. Calling the API from a browser exposes the key to any
 * script on the page, which is acceptable for a page you run yourself on localhost but not for a
 * public site: there, put a small server between the page and the API.
 */
import Anthropic from '@anthropic-ai/sdk';
import {betaZodTool} from '@anthropic-ai/sdk/helpers/beta/zod';
import {z} from 'zod/v4';
import {SCICHART_VERSION} from '../sandboxChart';
import type {ChartBoard} from './chartBoard';
import {describeDataset, getDataset, listDatasets} from './datasets';

/** API requests allowed per question, so a confused run can't spend without limit. */
const MAX_STEPS = 12;

export const MODELS = [
  {id: 'claude-opus-5-5', label: 'Claude Opus 5.5'},
  {id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5'},
];

const SYSTEM = `You make charts with SciChart.js for the user. You write the chart code; the page runs it.

How the code runs:
- SciChart.js ${SCICHART_VERSION} is loaded as the global \`SciChart\` (the UMD browser bundle). Do not use import or require. Use classes as SciChart.ClassName.
- Call SciChart.SciChartSurface.loadWasmFromCDN() before creating any surface.
- Render into the existing <div id="chart">, which fills the frame (about 900 x 420 px). You may create child divs inside it if you need more than one surface.
- The chosen dataset is already in the global window.DATA. Do not invent or fetch data. There is no network access.
- When the chart is complete, call window.chartReady(sciChartSurface) with the main surface.
- Each chart runs in its own sandboxed frame, so charts cannot share variables.

How to work:
- Call list_datasets to see what data there is, unless you already know.
- Show each chart with show_chart, passing the complete script. It reports whether the chart drew, any errors, and a summary of the chart's axes and series. If it failed, fix the code and call show_chart again with the same chart id. Try at most three times, then explain the problem to the user.
- "not-confirmed" means the chart did not report back; it does not mean the code is wrong. Do not rewrite the code for that alone.
- Add zoom and pan (ZoomPanModifier, MouseWheelZoomModifier, ZoomExtentsModifier) and a tooltip or cursor where it helps reading values.
- Keep your replies to the user short: say what you showed and anything they should know. Do not paste the code into your reply.`;

export interface AgentEvents {
  onText: (text: string) => void;
  onTool: (text: string) => void;
  onUsage: (usage: {input: number; output: number}) => void;
}

export class PlaygroundAgent {
  private messages: Anthropic.Beta.Messages.BetaMessageParam[] = [];
  private tools;

  constructor(
    private board: ChartBoard,
    private events: AgentEvents,
  ) {
    this.tools = [
      betaZodTool({
        name: 'list_datasets',
        description: 'List the datasets that can be charted, with the fields each one puts in window.DATA.',
        inputSchema: z.object({}),
        run: async () => listDatasets().map(describeDataset).join('\n\n'),
      }),
      betaZodTool({
        name: 'show_chart',
        description:
          'Run SciChart.js code in a new sandboxed chart on the board, or replace an existing chart. Returns whether it drew, errors and warnings, and a summary of the chart.',
        inputSchema: z.object({
          dataset: z.string().describe('Name of the dataset to put in window.DATA'),
          title: z.string().describe('Short title shown above the chart'),
          code: z.string().describe('The complete script'),
          chart: z.string().optional().describe('Id of an existing chart to replace, e.g. chart2. Omit to add a new chart.'),
        }),
        run: async (input, context) => {
          const dataset = getDataset(input.dataset);
          if (!dataset) throw new Error(`No dataset called ${input.dataset}. Call list_datasets.`);
          this.events.onTool(`Showing "${input.title}" (${input.chart ? `replacing ${input.chart}` : 'new chart'})…`);
          const status = await this.board.show({chart: input.chart, title: input.title, code: input.code, data: dataset.data}, context?.signal ?? undefined);
          this.events.onTool(`${status.chart}: ${status.state}${'errors' in status && status.errors.length ? ` (${status.errors[0].slice(0, 120)})` : ''}`);
          return JSON.stringify(status);
        },
      }),
      betaZodTool({
        name: 'remove_chart',
        description: 'Remove a chart from the board.',
        inputSchema: z.object({chart: z.string().describe('Chart id, e.g. chart2')}),
        run: async input => {
          this.board.remove(input.chart);
          this.events.onTool(`Removed ${input.chart}.`);
          return `Removed ${input.chart}. Charts now on the board: ${JSON.stringify(this.board.list())}`;
        },
      }),
    ];
  }

  reset() {
    this.messages = [];
  }

  async ask(apiKey: string, model: string, prompt: string, signal: AbortSignal) {
    const client = new Anthropic({apiKey, dangerouslyAllowBrowser: true});
    const before = this.messages;
    const last = before[before.length - 1];
    if (last?.role === 'user' && Array.isArray(last.content)) {
      // The previous run ended on tool results (the step limit): add the question to that turn.
      this.messages = [...before.slice(0, -1), {role: 'user', content: [...last.content, {type: 'text', text: prompt}]}];
    } else {
      this.messages = [...before, {role: 'user', content: prompt}];
    }
    const runner = client.beta.messages.toolRunner(
      {
        model,
        max_tokens: 16000,
        max_iterations: MAX_STEPS,
        thinking: {type: 'adaptive'},
        output_config: {effort: 'medium'},
        // If a safety classifier declines the request, let the API retry it on a suitable model.
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system: SYSTEM,
        tools: this.tools,
        messages: this.messages,
      },
      {signal},
    );
    try {
      let lastStop: string | null = null;
      for await (const message of runner) {
        lastStop = message.stop_reason;
        this.events.onUsage({input: message.usage.input_tokens, output: message.usage.output_tokens});
        for (const block of message.content) if (block.type === 'text' && block.text.trim()) this.events.onText(block.text);
        if (message.stop_reason === 'refusal') this.events.onText('The model declined this request.');
        if (message.stop_reason === 'max_tokens') this.events.onText('The reply was cut off at the output limit.');
      }
      // Keep the whole exchange, tool calls and results included, for the next question.
      const history = [...runner.params.messages];
      const last = history[history.length - 1];
      const unanswered = last?.role === 'assistant' && Array.isArray(last.content) ? last.content.filter(b => b.type === 'tool_use') : [];
      if (unanswered.length) {
        // Tool calls left without results would make the next request invalid: answer them.
        history.push({
          role: 'user',
          content: unanswered.map(b => ({type: 'tool_result' as const, tool_use_id: (b as {id: string}).id, content: 'Not run: the step limit for one question was reached.', is_error: true})),
        });
      }
      // The run ended while the model still wanted to use tools: it hit the step limit.
      if (lastStop === 'tool_use') this.events.onText(`Stopped after ${MAX_STEPS} steps. Ask again to continue.`);
      this.messages = history;
    } catch (e) {
      // Stopped or failed part-way: forget this question, so the conversation stays well formed.
      this.messages = before;
      throw e;
    }
  }
}
