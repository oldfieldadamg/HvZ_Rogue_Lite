'use strict';
// Blaster sounds for the armory and the firing range, all synthesized here (no recordings, nothing to license).
// s = the blaster's stats: { kind: springer | flywheel | special, prime, id, fps, mag, rev, ammo, quiet }.
// BlasterSfx.fire(s) .prime(s, 0 back | 1 forward) .revStart(s) .revSag() .revStop() .dry(s) .magOut(s) .magIn(s) .jam() .hit(kind, far 0..1) .ui(kind) .stop()
// Volume follows the game's sound-effects setting. Its own low-delay AudioContext: the music one is tuned for steady playback, not for triggers.
const BlasterSfx = (() => {
  let c = null, bus = null, noise = null, motor = null, last = {};
  const vol = () => { const v = typeof CONFIG === 'undefined' || !CONFIG.audio || CONFIG.audio.sfx == null ? 60 : CONFIG.audio.sfx; return Math.max(0, Math.min(100, v)) / 100 * 0.9; };
  function wake() {                            // call it from a tap or a key press at least once
    if (!c) {
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return null;
      try { c = new A({ latencyHint: 'interactive' }); } catch (e) { try { c = new A(); } catch (e2) { return null; } }
      const cp = c.createDynamicsCompressor(); cp.threshold.value = -14; cp.ratio.value = 5; cp.attack.value = 0.002; cp.release.value = 0.12; bus = c.createGain(); bus.gain.value = vol(); bus.connect(cp); cp.connect(c.destination);
      noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (c.state !== 'running' && !document.hidden) { const p = c.resume(); if (p && p.catch) p.catch(() => {}); }
    bus.gain.value = vol(); return c;
  }
  const ok = (k, gap) => { if (!wake() || c.state !== 'running') return false; const n = c.currentTime; if (k && last[k] !== undefined && n - last[k] < gap) return false; if (k) last[k] = n; return true; };
  const env = (v, at, a, d) => { const g = c.createGain(), t = c.currentTime + 0.002 + at; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); g.connect(bus); return [g, t, t + a + d + 0.03]; };
  const tone = (type, f0, f1, d, v, at, a) => { const [g, t, e] = env(v, at || 0, a || 0.001, d), o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + d); o.connect(g); o.start(t); o.stop(e); };
  const hiss = (type, f0, f1, q, d, v, at, a) => { const [g, t, e] = env(v, at || 0, a || 0.001, d), n = c.createBufferSource(), f = c.createBiquadFilter(); n.buffer = noise; n.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + d); n.connect(f); f.connect(g); n.start(t, Math.random() * 0.8); n.stop(e); };
  const clack = (f, v, at) => { hiss('bandpass', f, 0, 3, 0.022, v, at); tone('triangle', f * 0.42, f * 0.3, 0.03, v * 0.5, at); hiss('highpass', 5200, 0, 0.7, 0.008, v * 0.5, at); };      // hard plastic on plastic
  const r = (a) => 1 + (Math.random() - 0.5) * a;

  function fire(s) {
    const id = s.id, k = Math.max(0.5, Math.min(1.5, (s.fps || 100) / 130)), q = s.quiet ? 0.5 : 1; if (!ok('fire', id === 'moab' ? 0.055 : 0.012)) return;
    if (id === 'proton' || s.ammo === 'ball') { hiss('bandpass', 620 * r(0.16), 260, 1.6, 0.075, 0.75 * q); tone('sine', 330 * r(0.1), 150, 0.07, 0.4 * q); clack(1500 * r(0.1), 0.12, 0.018); return; }      // hollow, like a tennis ball leaving a pipe
    if (id === 'moab') { hiss('bandpass', 1500 * r(0.2), 800, 1.4, 0.045, 0.55); tone('square', 150 * r(0.08), 90, 0.03, 0.16); clack(2400 * r(0.12), 0.2, 0.004); return; }
    if (s.kind === 'flywheel') { clack(1900 * r(0.08), 0.22 * q); hiss('bandpass', 1900 * k * r(0.1), 900, 1.1, 0.07, 0.75 * q, 0.014); tone('sine', 240 * r(0.08), 120, 0.05, 0.22 * q, 0.012); return; }      // pusher, then the wheels grab the dart
    const big = s.ammo === 'mega' ? 0.7 : 1;                                       // a spring: the plunger slams home, the air follows, the spring rings after
    clack(1100 * r(0.06), 0.3 * q); tone('sine', 175 * big * r(0.06), 58, 0.10 + 0.03 * k, 0.75 * k * q); hiss('lowpass', 900 * big, 300, 0.8, 0.07, 0.6 * k * q); hiss('bandpass', 2500 * big * k * r(0.08), 1100, 0.9, 0.085, 0.55 * k * q, 0.006); if (s.quiet) return;
    for (const [f, v] of [[1240, 0.035], [1890, 0.026], [2730, 0.016]]) tone('sine', f * big * r(0.02), 0, 0.2, v * k, 0.012);
  }
  // back: pull against the spring until the catch clicks. forward: it runs home. Revolver hammers and slides are short and light.
  function prime(s, home) {
    if (!ok()) return; const p = s.prime, light = p === 'hammer' || p === 'slide', v = light ? 0.32 : 0.5;
    if (p === 'hammer') { if (!home) { clack(2500, 0.28); clack(1700, 0.4, 0.07); } else clack(3000, 0.12); return; }
    if (!home) { clack(1500 * r(0.06), v * 0.8); for (let i = 0; i < 7; i++) hiss('bandpass', (1500 + i * 190) * r(0.06), 0, 5, 0.018, 0.1 + i * 0.012, 0.018 + i * 0.013); clack(950 * r(0.05), v, 0.115); tone('sine', 130, 80, 0.05, 0.2, 0.115); if (p === 'bolt' || p === 'lever') clack(2600, 0.22, 0.145); }
    else { hiss('bandpass', 2200, 1200, 2, 0.05, 0.18); clack(1250 * r(0.05), v * 1.1, 0.045); tone('sine', 165, 85, 0.05, 0.28, 0.045); if (p === 'bolt') clack(2900, 0.2, 0.09); }
  }
  // two motors that are never quite the same speed, brushes, and the air the wheels drag round. Runs until revStop.
  function revStart(s) {
    if (!ok()) return; if (motor && motor.id === s.id) { motor.to(1, s.rev); return; } if (motor) kill();
    const mini = s.id === 'moab', ball = s.id === 'proton', top = mini ? 172 : ball ? 235 : 330 + Math.min(260, (s.fps || 100)) * 0.9, g = c.createGain(), lp = c.createBiquadFilter(), n = c.createBufferSource(), nf = c.createBiquadFilter(), ng = c.createGain(), os = [];
    g.gain.value = 0.0001; g.connect(bus); lp.type = 'lowpass'; lp.frequency.value = 500; lp.Q.value = 1; lp.connect(g); n.buffer = noise; n.loop = true; nf.type = 'bandpass'; nf.Q.value = 0.9; nf.frequency.value = 400; ng.gain.value = 0.5; n.connect(nf); nf.connect(ng); ng.connect(g); n.start();
    for (const [m, type, v] of [[1, 'sawtooth', 0.30], [1.013, 'sawtooth', 0.26], [2.98, 'triangle', 0.14], [mini ? 0.25 : 0.5, 'sine', 0.3]].concat(mini ? [[0.125, 'square', 0.22]] : [])) { const o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.value = 40 * m; a.gain.value = v; o.connect(a); a.connect(lp); o.start(); os.push([o, m]); }
    const M = motor = { id: s.id, dead: 0, stop: 0, to(k, sec) { const t = c.currentTime, T = Math.max(0.03, (sec || 0.4) / 3); clearTimeout(M.stop); const S = (p, v) => { p.cancelScheduledValues(t); p.setTargetAtTime(v, t, T); }; for (const [o, m] of os) S(o.frequency, (30 + (top - 30) * k) * m); S(lp.frequency, 380 + 2500 * k); S(nf.frequency, 350 + 2100 * k); S(g.gain, k ? (s.quiet ? 0.11 : 0.23) * k : 0.0001); },
      sag() { const t = c.currentTime; for (const [o, m] of os) { o.frequency.cancelScheduledValues(t); o.frequency.setTargetAtTime(top * 0.88 * m, t, 0.012); o.frequency.setTargetAtTime(top * m, t + 0.045, 0.06); } }, end() { for (const [o] of os) { try { o.stop(); } catch (e) { /* already */ } } try { n.stop(); } catch (e) { /* already */ } g.disconnect(); } };
    M.to(1, s.rev);
  }
  const kill = () => { if (motor) { clearTimeout(motor.stop); motor.end(); motor = null; } };
  function revStop(s) { if (!motor || !c) return; const M = motor, d = (s && s.revDown) || 1.1; M.to(0, d); M.stop = setTimeout(() => { if (motor === M) kill(); }, d * 2200); }
  const api = {
    wake, fire, prime, revStart, revStop, revSag() { if (motor && ok('sag', 0.09)) motor.sag(); },
    dry(s) { if (ok('dry', 0.08)) { clack(2700, 0.26); if (s && s.kind !== 'springer') clack(2100, 0.12, 0.05); } },
    magOut() { if (ok()) { clack(2100, 0.3); hiss('bandpass', 1700, 900, 2, 0.09, 0.2, 0.03); clack(1300, 0.18, 0.11); } },
    magIn() { if (ok()) { hiss('bandpass', 900, 1900, 2, 0.07, 0.2); clack(1500, 0.45, 0.07); tone('sine', 150, 80, 0.05, 0.35, 0.07); } },
    shell() { if (ok('shell', 0.05)) { clack(1900 * r(0.2), 0.2); hiss('bandpass', 1200, 700, 2, 0.04, 0.12); } },      // one dart pushed in by hand
    jam() { if (ok()) { tone('sawtooth', 120, 70, 0.16, 0.16); hiss('lowpass', 700, 300, 1, 0.16, 0.4); clack(800, 0.3, 0.05); } },
    hit(kind, far) {
      const v = 1 - 0.55 * Math.max(0, Math.min(1, far || 0)); if (!ok('hit' + kind, 0.03)) return;
      if (kind === 'screen') { tone('square', 880, 0, 0.05, 0.10 * v); tone('square', 1320, 0, 0.09, 0.10 * v, 0.05); hiss('lowpass', 700, 300, 1, 0.05, 0.5 * v); }
      else if (kind === 'disc') { tone('triangle', 1320 * r(0.03), 0, 0.22, 0.24 * v); tone('sine', 2640, 0, 0.12, 0.09 * v); clack(1700, 0.24 * v); }
      else if (kind === 'card') { hiss('lowpass', 850 * r(0.2), 260, 0.9, 0.09, 0.95 * v); tone('sine', 130 * r(0.1), 65, 0.10, 0.5 * v); }
      else if (kind === 'can') { for (const [f, d, a] of [[1130, 0.13, 0.2], [2210, 0.10, 0.13], [3480, 0.06, 0.09]]) tone('triangle', f * r(0.12), 0, d, a * v); hiss('highpass', 3000, 0, 0.7, 0.03, 0.25 * v); }
      else if (kind === 'gong') { for (const [f, d, a] of [[196, 2.4, 0.34], [297, 1.9, 0.2], [431, 1.5, 0.15], [688, 1.0, 0.09], [1123, 0.6, 0.05]]) tone('sine', f, f * 0.992, d, a, 0, 0.004); hiss('bandpass', 900, 400, 1, 0.05, 0.4); }
      else { hiss('lowpass', 520 * r(0.3), 220, 0.8, 0.05, 0.28 * v); }            // net, floor, wood
    },
    ui(kind) {
      if (!ok()) return; const t = (l, ty, d, v) => l.forEach(([f, at]) => tone(ty, f, 0, d, v, at));
      if (kind === 'beep') t([[660, 0]], 'square', 0.11, 0.10); else if (kind === 'go') t([[1320, 0]], 'square', 0.32, 0.12); else if (kind === 'bad') t([[196, 0], [155, 0.12]], 'sawtooth', 0.16, 0.12); else if (kind === 'streak') t([[784, 0], [1047, 0.05], [1319, 0.1]], 'square', 0.09, 0.08);
      else if (kind === 'best') t([[523, 0], [659, 0.09], [784, 0.18], [1047, 0.27], [1319, 0.4]], 'square', 0.2, 0.09); else if (kind === 'end') t([[784, 0], [784, 0.16], [523, 0.32]], 'square', 0.2, 0.09); else clack(2300, 0.16);
    },
    squeak() { if (ok('squeak', 0.12)) { tone('triangle', 900 * r(0.2), 1900, 0.07, 0.3); tone('triangle', 1900, 820, 0.12, 0.26, 0.075); } },      // a rubber duck, or a chicken
    ding() { if (ok('ding', 0.12)) for (const [f, d, v] of [[2093, 0.7, 0.2], [4310, 0.4, 0.09], [5480, 0.25, 0.05]]) for (const at of [0, 0.09]) tone('sine', f, 0, d, v, at); },
    toot() { if (ok('toot', 0.14)) { tone('sawtooth', 392 * r(0.05), 415, 0.2, 0.13, 0.01, 0.015); tone('square', 587 * r(0.05), 622, 0.18, 0.07, 0.01, 0.015); } },      // the party horn
    stop() { kill(); last = {}; }, get running() { return !!motor; }, get state() { return c ? c.state : 'none'; },
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { kill(); if (c && c.state === 'running') c.suspend().catch(() => {}); } });
  return api;
})();
window.BlasterSfx = BlasterSfx;
