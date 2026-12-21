/**
 * Datasets the agent can chart. The model only ever sees a short description of each one (field
 * names, types, sizes, ranges and a few sample values); the full data goes straight into the chart's
 * sandbox as window.DATA.
 */
import {plateTemperatures, sensorTemperatures, sharePrices, vibration} from '../data';

export interface Dataset {
  name: string;
  description: string;
  data: Record<string, unknown>;
}

const builtIn: Dataset[] = [
  {name: 'vibration', description: 'Vibration RMS (mm/s) by sample index; the alarm limit is 3.0 mm/s.', data: vibration()},
  {name: 'plate', description: 'Temperature field over a metal plate (deg C): z[row][column], row index is y, column index is x.', data: plateTemperatures()},
  {name: 'shares', description: 'Daily share price: open, high, low, close and volume; date is Unix time in seconds.', data: sharePrices()},
  {name: 'sensors', description: 'Three temperature sensors (deg C) sampled once a second; time is in seconds.', data: sensorTemperatures()},
];

const datasets = new Map(builtIn.map(d => [d.name, d]));

export const listDatasets = () => Array.from(datasets.values());
export const getDataset = (name: string) => datasets.get(name);

/** Parse a CSV file with a header row. Numeric columns become number arrays, the rest stay strings. */
export function addCsvDataset(fileName: string, text: string): Dataset {
  const lines = text.split(/\r?\n/).filter(l => l.trim() !== '');
  if (lines.length < 2) throw new Error('The CSV needs a header row and at least one data row.');
  const split = (line: string) => {
    const out: string[] = [];
    let cur = '';
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (quoted) {
        if (ch === '"' && line[i + 1] === '"') (cur += '"'), i++;
        else if (ch === '"') quoted = false;
        else cur += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ',') out.push(cur), (cur = '');
      else cur += ch;
    }
    out.push(cur);
    return out.map(s => s.trim());
  };
  const header = split(lines[0]).map((h, i) => h || `column${i + 1}`);
  const columns: string[][] = header.map(() => []);
  for (const line of lines.slice(1)) {
    const cells = split(line);
    header.forEach((_, i) => columns[i].push(cells[i] ?? ''));
  }
  const data: Record<string, unknown> = {};
  header.forEach((h, i) => {
    const col = columns[i];
    const numeric = col.every(v => v === '' || Number.isFinite(Number(v)));
    data[h] = numeric ? col.map(v => (v === '' ? NaN : Number(v))) : col;
  });
  const name = fileName.replace(/\.[^.]*$/, '').replace(/[^A-Za-z0-9_]+/g, '_').slice(0, 40) || 'upload';
  const dataset = {name, description: `Uploaded from ${fileName}: ${lines.length - 1} rows.`, data};
  datasets.set(name, dataset);
  return dataset;
}

const round = (v: number) => Number(v.toPrecision(5));

function minMax(values: Iterable<number>) {
  let min = Infinity;
  let max = -Infinity;
  for (const v of values) if (Number.isFinite(v)) (min = Math.min(min, v)), (max = Math.max(max, v));
  return `min ${round(min)}, max ${round(max)}`;
}

/** The text the model sees for one dataset. */
export function describeDataset(d: Dataset): string {
  const fields = Object.entries(d.data).map(([key, value]) => {
    if (Array.isArray(value) && Array.isArray(value[0])) {
      return `  DATA.${key}: number[][] (${value.length} rows x ${(value[0] as unknown[]).length} columns), ${minMax((value as number[][]).flat())}`;
    }
    if (Array.isArray(value) && typeof value[0] === 'number') {
      const missing = (value as number[]).filter(v => !Number.isFinite(v)).length;
      const gaps = missing ? `, ${missing} missing (NaN)` : '';
      return `  DATA.${key}: number[${value.length}], ${minMax(value as number[])}${gaps}, first values ${(value as number[]).slice(0, 4).map(round).join(', ')}`;
    }
    if (Array.isArray(value)) {
      return `  DATA.${key}: string[${value.length}], first values ${(value as string[]).slice(0, 4).map(v => JSON.stringify(v.slice(0, 40))).join(', ')}`;
    }
    return `  DATA.${key}: ${typeof value}`;
  });
  return `${d.name}: ${d.description}\n${fields.join('\n')}`;
}
