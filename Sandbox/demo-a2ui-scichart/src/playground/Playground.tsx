/**
 * The playground's side panel: API key, model, datasets, and the conversation with the agent.
 * Model output is shown as plain text only (React escapes it); chart code runs only in sandboxes.
 */
import {useEffect, useRef, useState, type CSSProperties} from 'react';
import {MODELS, PlaygroundAgent} from './agent';
import type {ChartBoard} from './chartBoard';
import {addCsvDataset, listDatasets} from './datasets';

const KEY_STORAGE = 'scichart-a2ui-anthropic-key';

interface Line {
  who: 'you' | 'agent' | 'tool' | 'error';
  text: string;
}

const box: CSSProperties = {background: '#25253a', border: '1px solid #3a3a55', borderRadius: 6, padding: 8, marginBottom: 10};
const input: CSSProperties = {width: '100%', boxSizing: 'border-box', background: '#14142a', color: '#e6e6f0', border: '1px solid #44446a', borderRadius: 4, padding: 6};
const colours: Record<Line['who'], string> = {you: '#9ecbff', agent: '#e6e6f0', tool: '#8a8aa8', error: '#ff8080'};

export function Playground({board}: {board: ChartBoard}) {
  // The key lives only in this browser tab (sessionStorage) and is sent only to api.anthropic.com.
  const [apiKey, setApiKey] = useState(() => sessionStorage.getItem(KEY_STORAGE) ?? '');
  const [model, setModel] = useState(MODELS[0].id);
  const [datasets, setDatasets] = useState(() => listDatasets().map(d => d.name));
  const [lines, setLines] = useState<Line[]>([]);
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [usage, setUsage] = useState({input: 0, output: 0});
  const abort = useRef<AbortController | null>(null);
  const logEnd = useRef<HTMLDivElement>(null);
  const add = (who: Line['who'], text: string) => setLines(l => [...l, {who, text}]);
  const [agent] = useState(
    () =>
      new PlaygroundAgent(board, {
        onText: t => add('agent', t),
        onTool: t => add('tool', t),
        onUsage: u => setUsage(s => ({input: s.input + u.input, output: s.output + u.output})),
      }),
  );

  useEffect(() => {
    logEnd.current?.scrollIntoView({block: 'end'});
  }, [lines]);

  useEffect(() => {
    board.onLateReport = (chart, status) => add(status.state === 'ready' ? 'tool' : 'error', `${chart} reported later: ${status.state}${status.errors.length ? ` (${status.errors[0].slice(0, 120)})` : ''}`);
    return () => {
      board.onLateReport = undefined;
    };
  }, [board]);

  const saveKey = (k: string) => {
    setApiKey(k);
    if (k) sessionStorage.setItem(KEY_STORAGE, k);
    else sessionStorage.removeItem(KEY_STORAGE);
  };

  const send = async () => {
    const text = prompt.trim();
    if (!text || busy) return;
    if (!apiKey) return add('error', 'Enter your Anthropic API key first.');
    setPrompt('');
    add('you', text);
    setBusy(true);
    abort.current = new AbortController();
    try {
      await agent.ask(apiKey, model, text, abort.current.signal);
    } catch (e) {
      const err = e as Error;
      add('error', abort.current.signal.aborted ? 'Stopped.' : `${err.name}: ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  const newConversation = () => {
    abort.current?.abort();
    agent.reset();
    board.reset();
    setLines([]);
    setUsage({input: 0, output: 0});
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const d = addCsvDataset(file.name, await file.text());
      setDatasets(listDatasets().map(x => x.name));
      add('tool', `Added dataset "${d.name}". ${d.description}`);
    } catch (e) {
      add('error', (e as Error).message);
    }
  };

  return (
    <div style={{display: 'flex', flexDirection: 'column', height: '100%', fontSize: 14}}>
      <div style={box}>
        <label>
          Anthropic API key
          <input style={input} type="password" autoComplete="off" value={apiKey} placeholder="sk-ant-…" onChange={e => saveKey(e.target.value.trim())} />
        </label>
        <div style={{display: 'flex', gap: 8, marginTop: 6, alignItems: 'center'}}>
          <select style={{...input, width: 'auto'}} value={model} onChange={e => (setModel(e.target.value), newConversation())}>
            {MODELS.map(m => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
          <button onClick={newConversation}>New conversation</button>
        </div>
        <div style={{fontSize: 12, opacity: 0.7, marginTop: 6}}>
          Your key stays in this browser tab and is sent only to the Anthropic API, which bills your account. Your questions, and the field names, sizes and sample
          values of the datasets, go to Anthropic. The full data stays in the browser. Run this page yourself; don't host it publicly with a key box.
        </div>
      </div>

      <div style={box}>
        <div>Datasets: {datasets.join(', ')}</div>
        <label style={{fontSize: 12, opacity: 0.8}}>
          Add a CSV (with a header row): <input type="file" accept=".csv,text/csv" onChange={e => upload(e.target.files?.[0])} />
        </label>
      </div>

      <div style={{...box, flex: 1, overflowY: 'auto', whiteSpace: 'pre-wrap'}}>
        {lines.length === 0 && (
          <div style={{opacity: 0.6}}>
            Try: “Plot the three sensors and show where sensor 3 starts drifting”, “Candlestick chart of the shares with a 20-day moving average”, or “Heatmap of the plate”.
          </div>
        )}
        {lines.map((l, i) => (
          <div key={i} style={{color: colours[l.who], margin: '4px 0', fontSize: l.who === 'tool' ? 12 : 14}}>
            {l.who === 'you' ? '› ' : ''}
            {l.text}
          </div>
        ))}
        <div ref={logEnd} />
      </div>

      <div style={{display: 'flex', gap: 6}}>
        <textarea
          style={{...input, height: 60, resize: 'vertical'}}
          value={prompt}
          placeholder="Ask for a chart…"
          onChange={e => setPrompt(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey) (e.preventDefault(), send());
          }}
        />
        {busy ? <button onClick={() => abort.current?.abort()}>Stop</button> : <button onClick={send}>Send</button>}
      </div>
      <div style={{fontSize: 12, opacity: 0.6, marginTop: 4}}>
        Tokens this conversation: {usage.input.toLocaleString()} in, {usage.output.toLocaleString()} out
      </div>
    </div>
  );
}
