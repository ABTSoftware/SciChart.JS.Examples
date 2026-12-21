/** Seeded data for the demo, so every run looks the same. */

/** mulberry32: a small seeded random number generator. */
export function seededRandom(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = seededRandom(12345);

/** A random walk of `count` points starting at x = `start`, y = `y0`. */
export function randomWalk(count: number, start = 0, y0 = 0) {
  const x: number[] = new Array(count);
  const y: number[] = new Array(count);
  let v = y0;
  for (let i = 0; i < count; i++) {
    v += rand() - 0.5;
    x[i] = start + i;
    y[i] = v;
  }
  return {x, y};
}

/** 5,000 vibration readings (mm/s RMS) with a few bursts above 3.0. */
export function vibration() {
  const x: number[] = [];
  const y: number[] = [];
  for (let i = 0; i < 5000; i++) {
    let v = 1.5 + 0.4 * Math.sin(i / 300) + (rand() - 0.5) * 0.6;
    if (i % 900 > 880) v += 2.2 * rand() + 0.6;
    x.push(i);
    y.push(v);
  }
  return {x, y};
}

/** A 100 x 100 temperature field (deg C) with two hot spots. */
export function plateTemperatures() {
  const z: number[][] = [];
  for (let r = 0; r < 100; r++) {
    const row: number[] = [];
    for (let c = 0; c < 100; c++) {
      row.push(20 + 60 * Math.exp(-((c - 60) ** 2 + (r - 40) ** 2) / 600) + 15 * Math.exp(-((c - 25) ** 2 + (r - 70) ** 2) / 300) + rand());
    }
    z.push(row);
  }
  return {z};
}

/** 500 trading days of a made-up share price (OHLC + volume), dates as Unix seconds. */
export function sharePrices() {
  const date: number[] = [], open: number[] = [], high: number[] = [], low: number[] = [], close: number[] = [], volume: number[] = [];
  let t = Date.UTC(2024, 0, 2) / 1000;
  let price = 100;
  for (let i = 0; i < 500; i++) {
    const o = price;
    const c = o * (1 + (rand() - 0.48) * 0.04);
    date.push(t);
    open.push(o);
    close.push(c);
    high.push(Math.max(o, c) * (1 + rand() * 0.015));
    low.push(Math.min(o, c) * (1 - rand() * 0.015));
    volume.push(Math.round(1e6 * (0.5 + rand())));
    price = c;
    t += (new Date(t * 1000).getUTCDay() === 5 ? 3 : 1) * 86400;
  }
  return {date, open, high, low, close, volume};
}

/** Three temperature sensors sampled once a second for 10,000 s. */
export function sensorTemperatures() {
  const time: number[] = [], sensor1: number[] = [], sensor2: number[] = [], sensor3: number[] = [];
  let a = 21, b = 22, c = 20;
  for (let i = 0; i < 10000; i++) {
    a += (rand() - 0.5) * 0.05 + (21 - a) * 0.001;
    b += (rand() - 0.5) * 0.05 + (22 + 3 * Math.sin(i / 1500) - b) * 0.002;
    c += (rand() - 0.5) * 0.08 + (i > 6000 ? 0.002 : 0);
    time.push(i);
    sensor1.push(a);
    sensor2.push(b);
    sensor3.push(c);
  }
  return {time, sensor1, sensor2, sensor3};
}
