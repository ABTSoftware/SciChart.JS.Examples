// P9 questions. Each has a deterministic data generator that runs inside the chart frame and
// sets window.DATA, so the model never handles the numbers: it only sees `data`, the description.
// `gen` is the source of a function body; `rand()` is a seeded PRNG supplied by the harness.

export const questions = [
  {
    id: 'q01-trend',
    question: 'How has the daily temperature changed over these two years?',
    data: 'DATA.t: number[] (Unix time in seconds, one per day, 730 days), DATA.temp: number[] (degrees C)',
    gen: `const t=[],temp=[];const s=Date.UTC(2024,0,1)/1000;for(let i=0;i<730;i++){t.push(s+i*86400);temp.push(12+9*Math.sin((i/365)*2*Math.PI-1.6)+i*0.004+(rand()-0.5)*4);}return {t,temp};`,
  },
  {
    id: 'q02-compare',
    question: 'Compare the readings of the three pressure sensors over the shift. Which one runs highest?',
    data: 'DATA.t: number[] (seconds from shift start, 0..28800 step 10), DATA.sensors: {name: string, values: number[]}[] (3 sensors, bar)',
    gen: `const t=[];for(let i=0;i<=2880;i++)t.push(i*10);const mk=(b,a)=>t.map((x,i)=>b+a*Math.sin(i/150)+(rand()-0.5)*0.3);return {t,sensors:[{name:'PT-101',values:mk(4.2,0.4)},{name:'PT-102',values:mk(4.8,0.3)},{name:'PT-103',values:mk(3.9,0.6)}]};`,
  },
  {
    id: 'q03-anomaly',
    question: 'Where does the vibration exceed the 3.0 mm/s alarm limit? Make those points stand out.',
    data: 'DATA.x: number[] (sample index 0..4999), DATA.y: number[] (vibration RMS, mm/s)',
    gen: `const x=[],y=[];for(let i=0;i<5000;i++){x.push(i);let v=1.5+0.4*Math.sin(i/300)+(rand()-0.5)*0.6;if(i%900>880)v+=2.2*rand()+0.6;y.push(v);}return {x,y};`,
  },
  {
    id: 'q04-distribution',
    question: 'What does the distribution of request latency look like? Show a histogram.',
    data: 'DATA.latencyMs: number[] (10,000 request latencies in ms, unsorted, not binned)',
    gen: `const l=[];for(let i=0;i<10000;i++){const u=rand(),v=rand();const n=Math.sqrt(-2*Math.log(u+1e-9))*Math.cos(2*Math.PI*v);l.push(Math.max(1,Math.exp(4+0.45*n)));}return {latencyMs:l};`,
  },
  {
    id: 'q05-part-to-whole',
    question: "What share of this year's sales comes from each region?",
    data: 'DATA.regions: {name: string, sales: number}[] (5 regions)',
    gen: `return {regions:[{name:'Europe',sales:4.2e6},{name:'North America',sales:5.1e6},{name:'Asia',sales:3.3e6},{name:'South America',sales:1.1e6},{name:'Africa',sales:0.6e6}]};`,
  },
  {
    id: 'q06-correlation',
    question: 'Is engine speed correlated with fuel flow? Add a linear trend line.',
    data: 'DATA.rpm: number[] (2,000 values), DATA.fuel: number[] (litres per hour, same length)',
    gen: `const rpm=[],fuel=[];for(let i=0;i<2000;i++){const r=800+rand()*3200;rpm.push(r);fuel.push(2+r*0.0045+(rand()-0.5)*3);}return {rpm,fuel};`,
  },
  {
    id: 'q07-candles',
    question: 'Show the price action as candlesticks with a 20-period moving average.',
    data: 'DATA.t: number[] (Unix seconds, hourly), DATA.open, DATA.high, DATA.low, DATA.close: number[] (500 candles)',
    gen: `const t=[],o=[],h=[],l=[],c=[];let p=100;const s=Date.UTC(2026,10,1)/1000;for(let i=0;i<500;i++){const op=p;const cl=op+(rand()-0.5)*2;t.push(s+i*3600);o.push(op);c.push(cl);h.push(Math.max(op,cl)+rand());l.push(Math.min(op,cl)-rand());p=cl;}return {t,open:o,high:h,low:l,close:c};`,
  },
  {
    id: 'q08-log-axis',
    question: "Show the filter's gain across the whole frequency range, 1 Hz to 1 MHz.",
    data: 'DATA.freqHz: number[] (400 log-spaced frequencies from 1 to 1e6), DATA.gainDb: number[]',
    gen: `const f=[],g=[];for(let i=0;i<400;i++){const fr=Math.pow(10,(i/399)*6);f.push(fr);g.push(-10*Math.log10(1+Math.pow(fr/1000,4)));}return {freqHz:f,gainDb:g};`,
  },
  {
    id: 'q09-heatmap',
    question: 'Show the temperature field over the plate as a heatmap with a colour legend.',
    data: 'DATA.z: number[][] (100 rows x 100 columns of temperatures, deg C; row index is y, column index is x)',
    gen: `const z=[];for(let r=0;r<100;r++){const row=[];for(let c=0;c<100;c++){row.push(20+60*Math.exp(-((c-60)**2+(r-40)**2)/600)+15*Math.exp(-((c-25)**2+(r-70)**2)/300)+rand());}z.push(row);}return {z};`,
  },
  {
    id: 'q10-stacked',
    question: 'How is monthly revenue split between the three product lines?',
    data: 'DATA.months: string[] (12 labels Jan..Dec), DATA.products: {name: string, revenue: number[]}[] (3 products x 12 months)',
    gen: `const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];const mk=b=>months.map(()=>Math.round(b*(0.8+rand()*0.4)));return {months,products:[{name:'Basic',revenue:mk(120)},{name:'Pro',revenue:mk(260)},{name:'Enterprise',revenue:mk(400)}]};`,
  },
  {
    id: 'q11-rank',
    question: 'Which ten machines had the most downtime last month? Show them ranked, largest first.',
    data: 'DATA.machines: {name: string, downtimeHours: number}[] (25 machines, unsorted)',
    gen: `const m=[];for(let i=1;i<=25;i++)m.push({name:'M-'+String(i).padStart(2,'0'),downtimeHours:Math.round(rand()*60*10)/10});return {machines:m};`,
  },
  {
    id: 'q12-two-axes',
    question: 'Plot temperature and relative humidity together. They have different units.',
    data: 'DATA.t: number[] (Unix seconds, every 10 minutes for 3 days), DATA.tempC: number[], DATA.rhPct: number[]',
    gen: `const t=[],a=[],b=[];const s=Date.UTC(2026,5,1)/1000;for(let i=0;i<432;i++){t.push(s+i*600);a.push(18+7*Math.sin(i/72*2*Math.PI)+(rand()-0.5));b.push(60-20*Math.sin(i/72*2*Math.PI)+(rand()-0.5)*3);}return {t,tempC:a,rhPct:b};`,
  },
  {
    id: 'q13-readout',
    question: 'I need to read exact values as I move the mouse over the chart. Show power and current.',
    data: 'DATA.x: number[] (time in seconds, 0..600), DATA.powerKw: number[], DATA.currentA: number[]',
    gen: `const x=[],p=[],c=[];for(let i=0;i<=600;i++){x.push(i);p.push(50+20*Math.sin(i/40)+(rand()-0.5)*3);c.push(80+30*Math.sin(i/40+0.3)+(rand()-0.5)*4);}return {x,powerKw:p,currentA:c};`,
  },
  {
    id: 'q14-big-data',
    question: 'Let me explore one million accelerometer readings: zoom with the mouse wheel and pan by dragging.',
    data: 'DATA.x: Float64Array (1,000,000 sample indices), DATA.y: Float64Array (acceleration, g)',
    gen: `const n=1e6,x=new Float64Array(n),y=new Float64Array(n);let v=0;for(let i=0;i<n;i++){v+=(rand()-0.5)*0.02;v*=0.999;x[i]=i;y[i]=v+0.3*Math.sin(i/2000);}return {x,y};`,
  },
  {
    id: 'q15-band',
    question: 'Show the demand forecast with its 90% confidence interval as a shaded band, plus the actuals so far.',
    data: 'DATA.t: number[] (Unix seconds, daily, 120 days), DATA.actual: (number|null)[] (null after day 80), DATA.forecast: number[], DATA.lower: number[], DATA.upper: number[]',
    gen: `const t=[],a=[],f=[],lo=[],hi=[];const s=Date.UTC(2026,0,1)/1000;for(let i=0;i<120;i++){t.push(s+i*86400);const base=100+i*0.5+10*Math.sin(i/7*2*Math.PI);f.push(base);const w=i<80?4:4+(i-80)*0.6;lo.push(base-w);hi.push(base+w);a.push(i<80?base+(rand()-0.5)*8:null);}return {t,actual:a,forecast:f,lower:lo,upper:hi};`,
  },
  {
    id: 'q16-error-bars',
    question: 'Compare the mean yield of the six batches, with one standard deviation as error bars.',
    data: 'DATA.batches: {name: string, mean: number, sd: number}[] (6 batches)',
    gen: `const b=[];for(let i=1;i<=6;i++)b.push({name:'B'+i,mean:Math.round((70+rand()*20)*10)/10,sd:Math.round((1+rand()*5)*10)/10});return {batches:b};`,
  },
  {
    id: 'q17-annotations',
    question: 'Mark the three maintenance events on the pressure trend so I can see their effect.',
    data: 'DATA.t: number[] (Unix seconds, hourly, 30 days), DATA.pressureBar: number[], DATA.events: {t: number, label: string}[] (3 events)',
    gen: `const t=[],p=[];const s=Date.UTC(2026,8,1)/1000;const ev=[{t:s+5*86400,label:'Filter change'},{t:s+14*86400,label:'Pump overhaul'},{t:s+23*86400,label:'Valve replaced'}];let lvl=6;for(let i=0;i<720;i++){const ti=s+i*3600;if(ev.some(e=>Math.abs(e.t-ti)<1))lvl=6;lvl-=0.004;t.push(ti);p.push(lvl+(rand()-0.5)*0.15);}return {t,pressureBar:p,events:ev};`,
  },
  {
    id: 'q18-labels',
    question: 'Show hourly cost through the day: time of day as HH:mm on the x axis and cost in dollars on the y axis.',
    data: 'DATA.t: number[] (Unix seconds, every 15 minutes for one day), DATA.costUsd: number[]',
    gen: `const t=[],c=[];const s=Date.UTC(2026,11,7)/1000;for(let i=0;i<96;i++){t.push(s+i*900);c.push(Math.round((1200+900*Math.sin((i-30)/96*2*Math.PI)+rand()*100)*100)/100);}return {t,costUsd:c};`,
  },
  {
    id: 'q19-box-plot',
    question: 'Compare the spread of cycle times across the five production lines.',
    data: 'DATA.lines: {name: string, cycleTimesS: number[]}[] (5 lines, 200 raw cycle times each, not summarised)',
    gen: `const lines=[];for(let k=1;k<=5;k++){const a=[];for(let i=0;i<200;i++){const u=rand(),v=rand();a.push(40+k*3+Math.sqrt(-2*Math.log(u+1e-9))*Math.cos(2*Math.PI*v)*(2+k));}lines.push({name:'Line '+k,cycleTimesS:a});}return {lines};`,
  },
  {
    id: 'q20-polar',
    question: 'Which direction does the strongest wind come from? Show speed against direction on a polar chart.',
    data: 'DATA.directionDeg: number[] (0..359, one per degree), DATA.meanSpeedMs: number[]',
    gen: `const d=[],s=[];for(let i=0;i<360;i++){d.push(i);s.push(4+6*Math.exp(-((i-235)**2)/1800)+2*Math.exp(-((i-60)**2)/900)+rand()*0.5);}return {directionDeg:d,meanSpeedMs:s};`,
  },
];
