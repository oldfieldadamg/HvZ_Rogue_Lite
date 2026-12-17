'use strict';
// Background Christmas music, synthesized live with WebAudio (no audio files).
// All tunes are traditional public-domain carols. Browsers only allow audio after
// a click/tap/key press, so playback starts on the first interaction.
// Volume: CONFIG.audio.volume (0-100) / Settings. Toggle with the speaker button or M.
const Music = {
  ctx: null, master: null, noise: null, started: false, off: false,
  songIdx: 0, noteIdx: 0, nextT: 0, timer: null, songs: [],

  // Notation: "E4:1" = note E4 for 1 beat, "R:1" = rest. '#' for sharps.
  SONGS: [
    { name: 'Jingle Bells', bpm: 138, sleigh: true, notes:
      'E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:.5 E4:4 ' +
      'F4:1 F4:1 F4:1.5 F4:.5 F4:1 E4:1 E4:1 E4:.5 E4:.5 E4:1 D4:1 D4:1 E4:1 D4:2 G4:2 ' +
      'E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:.5 E4:4 ' +
      'F4:1 F4:1 F4:1 F4:1 F4:1 E4:1 E4:1 E4:.5 E4:.5 G4:1 G4:1 F4:1 D4:1 C4:4' },
    { name: 'We Wish You a Merry Christmas', bpm: 150, sleigh: true, notes:
      'G3:1 C4:1 C4:.5 D4:.5 C4:.5 B3:.5 A3:1 A3:1 A3:1 D4:1 D4:.5 E4:.5 D4:.5 C4:.5 B3:1 G3:1 G3:1 ' +
      'E4:1 E4:.5 F4:.5 E4:.5 D4:.5 C4:1 A3:1 G3:.5 G3:.5 A3:1 D4:1 B3:1 C4:3 ' +
      'G3:1 C4:1 C4:1 C4:1 B3:2 B3:1 C4:1 B3:1 A3:1 G3:3 D4:1 E4:.5 D4:.5 D4:.5 C4:.5 G4:1 G3:1 G3:.5 G3:.5 A3:1 D4:1 B3:1 C4:3' },
    { name: 'Deck the Halls', bpm: 132, notes:
      'G4:1.5 F4:.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1 D4:.5 E4:.5 F4:.5 D4:.5 E4:1.5 D4:.5 C4:1 B3:1 C4:2 R:1 ' +
      'G4:1.5 F4:.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1 D4:.5 E4:.5 F4:.5 D4:.5 E4:1.5 D4:.5 C4:1 B3:1 C4:2 R:1 ' +
      'D4:1.5 E4:.5 F4:1 D4:1 E4:1.5 F4:.5 G4:1 D4:1 E4:.5 F4:.5 G4:1 A4:.5 B4:.5 C5:2 R:1 ' +
      'G4:1.5 F4:.5 E4:1 D4:1 C4:1 B3:1 C4:2 R:2' },
    { name: 'Silent Night', bpm: 84, slow: true, notes:
      'G4:1.5 A4:.5 G4:1 E4:3 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 B4:3 C5:2 C5:1 G4:3 ' +
      'A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3 A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3 ' +
      'D5:2 D5:1 F5:1.5 D5:.5 B4:1 C5:3 E5:3 C5:1 G4:1 E4:1 G4:1.5 F4:.5 D4:1 C4:3 R:3' },
  ],

  parse(str) {
    const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
    return str.trim().split(/\s+/).map((tok) => {
      const [n, b] = tok.split(':'), beats = parseFloat(b);
      if (n === 'R') return { midi: null, beats };
      const m = /^([A-G])(#?)(\d)$/.exec(n);
      return { midi: 12 * (parseInt(m[3], 10) + 1) + base[m[1]] + (m[2] ? 1 : 0), beats };
    });
  },

  init() {
    this.songs = this.SONGS.map((s) => Object.assign({}, s, { seq: this.parse(s.notes) }));
    this.off = !!Store.load().musicOff;
    const unlock = () => { this.start(); };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) this.ctx.suspend(); else this.ctx.resume();
    });
  },

  isOn() { return !this.off && CONFIG.audio.volume > 0; },

  toggle() {
    this.off = !this.off;
    const d = Store.load(); d.musicOff = this.off; Store.save(d);
    this.applyVolume();
  },

  applyVolume() {
    if (!this.master) return;
    const v = this.off ? 0 : clamp(CONFIG.audio.volume, 0, 100) / 100 * 0.5;
    this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
  },

  start() {
    if (this.started) { if (this.ctx && this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { this.ctx = new AC(); } catch (e) { return; }
    this.started = true;
    this.master = this.ctx.createGain(); this.master.gain.value = 0; this.master.connect(this.ctx.destination);
    // a second of white noise for the sleigh bells
    const len = this.ctx.sampleRate, buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
    this.applyVolume();
    this.nextT = this.ctx.currentTime + 0.3;
    this.timer = setInterval(() => this.tick(), 80);
  },

  tick() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.applyVolume();
    while (this.nextT < this.ctx.currentTime + 0.3) this.step();
  },

  step() {
    const song = this.songs[this.songIdx], spb = 60 / song.bpm;
    if (this.noteIdx >= song.seq.length) {            // song over: short pause, next carol
      this.noteIdx = 0; this.songIdx = (this.songIdx + 1) % this.songs.length; this.nextT += spb * 3; return;
    }
    const n = song.seq[this.noteIdx++], t = this.nextT, dur = n.beats * spb;
    if (n.midi !== null) {
      this.bell(n.midi, t, dur, 0.5);
      if (n.beats >= 1.5) this.bell(n.midi - 12, t, dur, 0.22, true);   // soft low octave under longer notes
    }
    if (song.sleigh) {                                 // sleigh bells on the beat
      for (let b = 0; b < n.beats; b += 0.5) { this.jingle(t + b * spb, b % 1 === 0 ? 0.07 : 0.035); }
    }
    this.nextT += dur;
  },

  // Music-box style note: sine + octave partial with a bell-like decay.
  bell(midi, t, dur, vel, soft) {
    const f = 440 * Math.pow(2, (midi - 69) / 12), c = this.ctx, g = c.createGain();
    const len = Math.min(Math.max(dur * 1.15, 0.35), 2.4);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vel * (soft ? 0.5 : 0.6), t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    g.connect(this.master);
    const o1 = c.createOscillator(); o1.type = soft ? 'sine' : 'triangle'; o1.frequency.value = f;
    o1.connect(g); o1.start(t); o1.stop(t + len + 0.05);
    if (!soft) {
      const o2 = c.createOscillator(), g2 = c.createGain(); o2.type = 'sine'; o2.frequency.value = f * 2.005; g2.gain.value = 0.28;
      o2.connect(g2); g2.connect(g); o2.start(t); o2.stop(t + len + 0.05);
    }
  },

  jingle(t, vel) {
    const c = this.ctx, src = c.createBufferSource(), hp = c.createBiquadFilter(), g = c.createGain();
    src.buffer = this.noise; hp.type = 'highpass'; hp.frequency.value = 6500;
    g.gain.setValueAtTime(vel, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    src.connect(hp); hp.connect(g); g.connect(this.master);
    src.start(t, Math.random() * 0.8, 0.1);
  },
};
