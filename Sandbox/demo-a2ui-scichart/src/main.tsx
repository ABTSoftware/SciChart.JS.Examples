/**
 * Host page: renders A2UI 1.0 surfaces with the React renderer and three catalogs:
 *  - the A2UI basic catalog (Text, Column, ...);
 *  - the A2UI MCP catalog (McpApp: sandboxed HTML apps), used for agent-written charts;
 *  - a SciChart catalog (SciChartLive and the appendData function).
 *
 * Two tabs:
 *  - "Ask the agent": Claude, with your own API key, writes charts onto an A2UI surface.
 *  - "Scripted demo": a fixed script of A2UI messages, no key needed.
 */
import {useEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Catalog, MessageProcessor} from '@a2ui/web_core';
import {basicCatalog} from '@a2ui/web_core/catalogs/basic/v1';
import {mcpCatalog} from '@a2ui/catalog-mcp';
import {A2uiSurface, type ReactCatalogComponent} from '@a2ui/react';
import {SciChartSurface} from 'scichart';
import {scichartCatalog} from './scichartCatalog';
import {runAgent, DEMO_SURFACE} from './scriptedAgent';
import {BOARD_SURFACE, ChartBoard} from './playground/chartBoard';
import {Playground} from './playground/Playground';

// Load SciChart's WebAssembly from the CDN, so the bundler needs no extra setup.
SciChartSurface.loadWasmFromCDN();

interface LogEntry {
  type: string;
  detail: string;
  bytes: number;
}

function describe(message: Record<string, unknown>): LogEntry {
  const [type, body] = Object.entries(message)[0] as [string, Record<string, unknown>];
  const detail =
    type === 'updateDataModel' ? `path ${body.path}` :
    type === 'callRendererFunction' ? `${(body.callFunction as {'@call': string})['@call']}` :
    type === 'updateComponents' ? `${(body.components as unknown[]).length} components` :
    '';
  return {type, detail, bytes: JSON.stringify(message).length};
}

type Tab = 'agent' | 'demo';

function App() {
  const [processor] = useState(
    () =>
      new MessageProcessor<ReactCatalogComponent>(
        [basicCatalog as unknown as Catalog<ReactCatalogComponent>, mcpCatalog as unknown as Catalog<ReactCatalogComponent>, scichartCatalog],
        async action => console.log('A2UI action from the UI:', action),
      ),
  );
  const [board] = useState(() => {
    const b = new ChartBoard(processor);
    b.reset();
    return b;
  });
  const [surfaces, setSurfaces] = useState(() => Array.from(processor.model.surfacesMap.values()));
  const [tab, setTab] = useState<Tab>('agent');
  const [log, setLog] = useState<LogEntry[]>([]);
  const demoStarted = useRef(false);

  useEffect(() => {
    const sync = () => setSurfaces(Array.from(processor.model.surfacesMap.values()));
    const created = processor.onSurfaceCreated(sync);
    const deleted = processor.onSurfaceDeleted(sync);
    sync();
    return () => {
      created.unsubscribe();
      deleted.unsubscribe();
    };
  }, [processor]);

  useEffect(() => {
    if (tab === 'demo' && !demoStarted.current) {
      demoStarted.current = true;
      void runAgent(processor, message => setLog(l => [describe(message), ...l].slice(0, 8)));
    }
  }, [tab, processor]);

  const surface = (id: string) => surfaces.filter(s => s.id === id).map(s => <A2uiSurface key={s.id} surface={s} />);
  const tabButton = (t: Tab, label: string) => (
    <button onClick={() => setTab(t)} style={{padding: '6px 14px', background: tab === t ? '#3a3a6a' : '#25253a', color: '#e6e6f0', border: '1px solid #44446a', borderRadius: 4}}>
      {label}
    </button>
  );

  return (
    <div style={{padding: 12, height: '100vh', boxSizing: 'border-box', display: 'flex', flexDirection: 'column'}}>
      <div style={{display: 'flex', gap: 8, alignItems: 'center', marginBottom: 10}}>
        <strong style={{marginRight: 12}}>SciChart.js + A2UI 1.0</strong>
        {tabButton('agent', 'Ask the agent')}
        {tabButton('demo', 'Scripted demo')}
      </div>

      <div style={{display: tab === 'agent' ? 'flex' : 'none', gap: 12, flex: 1, minHeight: 0}}>
        <div style={{width: 380, flexShrink: 0}}>
          <Playground board={board} />
        </div>
        <div style={{flex: 1, overflowY: 'auto'}}>{surface(BOARD_SURFACE)}</div>
      </div>

      <div style={{display: tab === 'demo' ? 'block' : 'none', flex: 1, overflowY: 'auto'}}>
        {surface(DEMO_SURFACE)}
        <div style={{marginTop: 12, font: '12px ui-monospace, monospace', opacity: 0.75}}>
          <div>Latest A2UI messages from the scripted agent:</div>
          {log.map((e, i) => (
            <div key={i}>
              {e.type} {e.detail} ({e.bytes.toLocaleString()} bytes)
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// No React StrictMode: in development it would run the scripted agent twice.
createRoot(document.getElementById('root')!).render(<App />);
