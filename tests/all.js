// Every suite, split into parts that run side by side: node tests/all.js   (or: node tests/all.js v10 sim)
// Prints only failures and the totals. A failure on the known-flaky list (docs/HANDOFF.md) gets one rerun.
'use strict';
const { spawn } = require('child_process'), path = require('path'), os = require('os');
const PARTS = { v10: 4, v11: 4, sim: 6, v19: 6, v20: 6, v21: 5, v22: 1, v23: 9, v24: 1, v25: 6, v26: 6, v27: 6, v28: 4, v29: 5, stars: 4, missions: 11, twists: 14, armory: 5, crawl: 1, net: 1, direct: 1, classic: 1 }, want = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(PARTS);
const jobs = []; for (const s of want) for (let i = 0; i < PARTS[s]; i++) jobs.push([s, i]);
const max = Math.max(2, Math.min(7, Math.floor(os.cpus().length * 0.6))), t0 = Date.now(), sum = {}; let live = 0, bad = 0;
function next() {
  if (!jobs.length) { if (!live) { for (const s of want) console.log(s + ': ' + sum[s][0] + ' passed, ' + sum[s][1] + ' failed'); console.log('took ' + Math.round((Date.now() - t0) / 1000) + 's'); process.exit(bad ? 1 : 0); } return; }
  if (live >= max) return;
  const [s, i] = jobs.shift(); live++; let out = '';
  const p = spawn(process.execPath, [path.join(__dirname, s + '.js')], { env: Object.assign({}, process.env, { SHARD: i + '/' + PARTS[s] }) });
  p.stdout.on('data', (d) => out += d); p.stderr.on('data', (d) => out += d);
  p.on('close', (code) => {
    live--; const m = /(\d+) passed, (\d+) failed/.exec(out), t = sum[s] = sum[s] || [0, 0];
    if (m) { t[0] += +m[1]; t[1] += +m[2]; } else { t[1]++; console.log('CRASH ' + s + ' part ' + i + '\n' + out.slice(-1500)); }
    if (code) bad++;
    for (const l of out.split('\n')) if (/^\s*FAIL/.test(l)) console.log(s + ' ' + l.trim());
    next();
  });
  next();
}
next();
