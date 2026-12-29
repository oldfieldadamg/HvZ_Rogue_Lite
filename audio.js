'use strict';
// Music and sound effects, synthesized live with WebAudio. V28: plus a few recorded tracks (TRACKS), all CC0 / public domain.
// All tunes are traditional public-domain carols. Each stage has its own playlist; the music is
// auto-arranged: the melody is harmonized bar by bar (I / IV / V / vi ...), with a bass line,
// chords, a 16-bit arpeggio and drums that come in as the action heats up. Zanta gets a boss
// arrangement of Carol of the Bells. Browsers only allow audio after a tap/click/key press.
// Volumes: CONFIG.audio.volume (music) and CONFIG.audio.sfx (effects), 0-100. Toggle music: M / speaker.
const Music = {
  ctx: null, master: null, sfxBus: null, noise: null, started: false, off: false,
  playlist: ['jingle', 'wish', 'deck', 'silent'], plIdx: 0, song: null, noteIdx: 0, nextT: 0, timer: null,
  intensity: 0.3, boss: false, songs: {}, songBeat: 0,   // intensity is fixed now (decoupled from the game): drums on, no arpeggio

  // Notation: "E4:1" = E4 for 1 beat, "R:1" = rest, sharps "F#4", flats "Bb4".
  // key: harmonization key; bar: beats per bar; pickup: beats before bar 1; lead: bell | chip | flute | brass.
  SONGS: {
    jingle: { name: 'Jingle Bells', bpm: 140, key: 'C', bar: 4, lead: 'chip', drums: true, sleigh: true, notes:
      'E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:.5 E4:4 ' +
      'F4:1 F4:1 F4:1.5 F4:.5 F4:1 E4:1 E4:1 E4:.5 E4:.5 E4:1 D4:1 D4:1 E4:1 D4:2 G4:2 ' +
      'E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:.5 E4:4 ' +
      'F4:1 F4:1 F4:1 F4:1 F4:1 E4:1 E4:1 E4:.5 E4:.5 G4:1 G4:1 F4:1 D4:1 C4:4' },
    wish: { name: 'We Wish You a Merry Christmas', bpm: 150, key: 'C', bar: 3, pickup: 1, lead: 'bell', drums: true, sleigh: true, notes:
      'G3:1 C4:1 C4:.5 D4:.5 C4:.5 B3:.5 A3:1 A3:1 A3:1 D4:1 D4:.5 E4:.5 D4:.5 C4:.5 B3:1 G3:1 G3:1 ' +
      'E4:1 E4:.5 F4:.5 E4:.5 D4:.5 C4:1 A3:1 G3:.5 G3:.5 A3:1 D4:1 B3:1 C4:2 ' +
      'G3:1 C4:1 C4:1 C4:1 B3:2 B3:1 C4:1 B3:1 A3:1 G3:2 D4:1 E4:1 D4:.5 D4:.5 C4:.5 C4:.5 G4:1 G3:1 G3:.5 G3:.5 A3:1 D4:1 B3:1 C4:3' },
    deck: { name: 'Deck the Halls', bpm: 132, key: 'C', bar: 4, lead: 'chip', drums: true, notes:
      'G4:1.5 F4:.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1 D4:.5 E4:.5 F4:.5 D4:.5 E4:1.5 D4:.5 C4:1 B3:1 C4:4 ' +
      'G4:1.5 F4:.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1 D4:.5 E4:.5 F4:.5 D4:.5 E4:1.5 D4:.5 C4:1 B3:1 C4:4 ' +
      'D4:1.5 E4:.5 F4:1 D4:1 E4:1.5 F4:.5 G4:1 D4:1 E4:.5 F4:.5 G4:1 A4:.5 B4:.5 C5:1 B4:1 A4:1 G4:1 ' +
      'G4:1.5 F4:.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1 A4:.5 A4:.5 A4:.5 A4:.5 G4:1.5 F4:.5 E4:1 D4:1 C4:4' },
    silent: { name: 'Silent Night', bpm: 84, key: 'C', bar: 3, lead: 'flute', slow: true, notes:
      'G4:1.5 A4:.5 G4:1 E4:3 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 B4:3 C5:2 C5:1 G4:3 ' +
      'A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3 A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3 ' +
      'D5:2 D5:1 F5:1.5 D5:.5 B4:1 C5:3 E5:3 C5:1 G4:1 E4:1 G4:1.5 F4:.5 D4:1 C4:3 R:3' },
    carol: { name: 'Carol of the Bells', bpm: 168, key: 'Gm', bar: 3, lead: 'bell', drums: true, notes:
      'Bb4:1 A4:.5 Bb4:.5 G4:1 Bb4:1 A4:.5 Bb4:.5 G4:1 Bb4:1 A4:.5 Bb4:.5 G4:1 Bb4:1 A4:.5 Bb4:.5 G4:1 ' +
      'D5:1 C5:.5 D5:.5 Bb4:1 D5:1 C5:.5 D5:.5 Bb4:1 D5:1 C5:.5 D5:.5 Bb4:1 D5:1 C5:.5 D5:.5 Bb4:1 ' +
      'G5:.5 G5:.5 G5:.5 F5:.5 Eb5:.5 D5:.5 C5:.5 C5:.5 C5:.5 D5:.5 C5:.5 Bb4:.5 Bb4:.5 Bb4:.5 Bb4:.5 C5:.5 Bb4:.5 A4:.5 G4:1 A4:.5 Bb4:.5 G4:1 ' +
      'G5:.5 G5:.5 G5:.5 F5:.5 Eb5:.5 D5:.5 C5:.5 C5:.5 C5:.5 D5:.5 C5:.5 Bb4:.5 Bb4:.5 Bb4:.5 Bb4:.5 C5:.5 Bb4:.5 A4:.5 G4:1 A4:.5 Bb4:.5 G4:1 ' +
      'D4:.5 E4:.5 F#4:.5 G4:.5 A4:.5 Bb4:.5 C5:.5 D5:.5 C5:1 Bb4:1 A4:1 Bb4:1 A4:.5 Bb4:.5 G4:1 Bb4:1 A4:.5 Bb4:.5 G4:1 R:3' },
    firstnoel: { name: 'The First Noel', bpm: 120, key: 'C', bar: 3, pickup: 1, lead: 'flute', notes:
      'E4:.5 D4:.5 C4:1.5 D4:.5 E4:.5 F4:.5 G4:2 A4:.5 B4:.5 C5:1 B4:1 A4:1 G4:2 A4:.5 B4:.5 C5:1 B4:1 A4:1 G4:1 A4:1 B4:1 C5:1 G4:1 F4:1 E4:2 ' +
      'E4:.5 D4:.5 C4:1.5 D4:.5 E4:.5 F4:.5 G4:2 A4:.5 B4:.5 C5:1 B4:1 A4:1 G4:2 A4:.5 B4:.5 C5:1 B4:1 A4:1 G4:1 A4:1 B4:1 C5:1 G4:1 F4:1 E4:2 ' +
      'E4:.5 D4:.5 C4:1.5 D4:.5 E4:.5 F4:.5 G4:2 C5:.5 B4:.5 A4:2 A4:1 G4:3 C5:1 B4:1 A4:1 G4:1 A4:1 B4:1 C5:1 G4:1 F4:1 E4:3 R:1' },
    housetop: { name: 'Up on the Housetop', bpm: 132, key: 'C', bar: 4, lead: 'chip', drums: true, sleigh: true, notes:
      'G4:1 G4:1 A4:1 G4:1 E4:1 C4:1 E4:1 G4:1 A4:1 A4:1 G4:1 E4:1 G4:4 ' +
      'G4:1 G4:1 A4:1 G4:1 E4:1 C4:1 E4:1 G4:1 A4:1 A4:1 G4:1 E4:1 D4:4 ' +
      'F4:1 F4:1 D4:2 G4:1 G4:1 E4:2 C4:1 D4:1 E4:1 C4:1 D4:1 F4:1 A4:2 ' +
      'G4:1 G4:1 A4:1 G4:1 E4:1 C4:1 E4:1 G4:1 A4:.5 A4:.5 G4:1 E4:1 D4:1 C4:4' },
    jolly: { name: 'Jolly Old Saint Nicholas', bpm: 120, key: 'C', bar: 4, lead: 'bell', drums: true, notes:
      'E4:1 E4:1 E4:1 E4:1 D4:1 D4:1 D4:2 C4:1 C4:1 C4:1 C4:1 E4:4 A3:1 A3:1 A3:1 A3:1 G3:1 G3:1 G3:2 D4:1 D4:1 E4:1 D4:1 G4:4 ' +
      'E4:1 E4:1 E4:1 E4:1 D4:1 D4:1 D4:2 C4:1 C4:1 C4:1 C4:1 E4:4 A3:1 A3:1 A3:1 A3:1 G3:1 G3:1 C4:2 D4:1 E4:1 D4:1 B3:1 C4:4' },
    wenceslas: { name: 'Good King Wenceslas', bpm: 126, key: 'G', bar: 4, lead: 'brass', drums: true, notes:
      'G4:1 G4:1 G4:1 A4:1 G4:1 G4:1 D4:2 E4:1 D4:1 E4:1 F#4:1 G4:2 G4:2 ' +
      'G4:1 G4:1 G4:1 A4:1 G4:1 G4:1 D4:2 E4:1 D4:1 E4:1 F#4:1 G4:2 G4:2 ' +
      'D5:1 C5:1 B4:1 A4:1 B4:1 A4:1 G4:2 E4:1 D4:1 E4:1 F#4:1 G4:2 G4:2 ' +
      'D4:1 D4:1 E4:1 F#4:1 G4:1 G4:1 A4:2 D5:1 C5:1 B4:1 A4:1 G4:2 C5:2 G4:4' },
    tannenbaum: { name: 'O Christmas Tree', bpm: 108, key: 'G', bar: 3, pickup: 1, lead: 'flute', notes:
      'D4:1 G4:.75 G4:.25 G4:1.5 A4:.5 B4:.75 B4:.25 B4:1.5 B4:.5 A4:.5 B4:.5 C5:1 F#4:1 A4:1 G4:2 ' +
      'D5:.5 D5:.5 B4:.5 E5:1.5 D5:.5 D5:.5 C5:.5 C5:1.5 C5:.5 C5:.5 A4:.5 D5:1.5 C5:.5 C5:.5 B4:.5 B4:2 ' +
      'D4:1 G4:.75 G4:.25 G4:1.5 A4:.5 B4:.75 B4:.25 B4:1.5 B4:.5 A4:.5 B4:.5 C5:1 F#4:1 A4:1 G4:2 R:1' },
    godrest: { name: 'God Rest Ye Merry Gentlemen', bpm: 132, key: 'Em', bar: 4, lead: 'brass', drums: true, notes:
      'E4:1 E4:1 B4:1 B4:1 A4:1 G4:1 F#4:1 E4:1 D4:1 E4:1 F#4:1 G4:1 A4:1 B4:3 ' +
      'E4:1 E4:1 B4:1 B4:1 A4:1 G4:1 F#4:1 E4:1 D4:1 E4:1 F#4:1 G4:1 A4:1 B4:3 ' +
      'B4:1 C5:1 A4:1 B4:1 C5:1 D5:1 E5:1 B4:1 A4:1 G4:1 E4:1 F#4:1 G4:1 A4:2 G4:1 A4:1 ' +
      'B4:2 C5:1 B4:1 A4:1 G4:1 F#4:1 E4:2 G4:.5 F#4:.5 E4:1 D4:2 G4:1 A4:1 B4:2 C5:1 B4:1 A4:1 G4:1 F#4:1 E4:4' },
    joy: { name: 'Joy to the World', bpm: 112, key: 'C', bar: 4, lead: 'brass', drums: true, notes:
      'C5:1.5 B4:.5 A4:1.5 G4:.5 F4:1.5 E4:1 D4:1 C4:3 G4:.5 A4:1.5 A4:.5 B4:1.5 B4:.5 C5:3.5 ' +
      'C5:.5 C5:.5 B4:.5 A4:.5 G4:.5 G4:.75 F4:.25 E4:.5 C5:.5 C5:.5 B4:.5 A4:.5 G4:.5 G4:.75 F4:.25 E4:.5 ' +
      'E4:.5 E4:.5 E4:.5 E4:.5 E4:.25 F4:.25 G4:1.5 F4:.25 E4:.25 D4:.5 D4:.5 D4:.5 D4:.25 E4:.25 F4:1.5 E4:.25 D4:.25 ' +
      'C4:.5 C5:1 A4:.5 G4:.75 F4:.25 E4:.5 F4:.5 E4:1 D4:1 C4:4' },
    // V19, normal theme: original EDM tracks. Eight bars over a chord loop, played four times over: a quiet build, the
    // beat dropping in, the full thing, and a breakdown (see edm() below).
    foam: { name: 'Foam Party', bpm: 128, bar: 4, lead: 'super', edm: true, drums: true, prog: ['Am', 'F', 'C', 'G'], notes:
      'A4:.75 C5:.75 E5:.5 D5:.5 C5:.5 A4:1 F4:.75 A4:.75 C5:.5 E5:.5 D5:.5 C5:1 G4:.75 C5:.75 E5:.5 G5:.5 E5:.5 C5:1 B4:.75 D5:.75 G5:.5 F5:.5 D5:.5 B4:1 ' +
      'A5:.75 E5:.75 C5:.5 D5:.5 E5:.5 A4:1 A5:.75 F5:.75 C5:.5 D5:.5 F5:.5 A4:1 G5:.75 E5:.75 C5:.5 D5:.5 E5:.5 G4:1 G5:.5 F5:.5 D5:.5 B4:.5 G4:1 R:1' },
    fullauto: { name: 'Full Auto', bpm: 140, bar: 4, lead: 'super', edm: true, drums: true, prog: ['Em', 'C', 'G', 'D'], notes:
      'E5:.5 E5:.5 R:.5 E5:.5 D5:.5 E5:.5 G5:.5 E5:.5 C5:.5 C5:.5 R:.5 C5:.5 B4:.5 C5:.5 E5:.5 G5:.5 D5:.5 D5:.5 R:.5 D5:.5 B4:.5 D5:.5 G5:.5 B5:.5 A5:.5 F#5:.5 D5:.5 F#5:.5 A4:1 R:1 ' +
      'B5:.5 B5:.5 R:.5 A5:.5 G5:.5 E5:.5 D5:.5 E5:.5 G5:.5 G5:.5 R:.5 E5:.5 C5:.5 D5:.5 E5:1 D5:.5 B4:.5 D5:.5 G5:.5 B5:1 A5:1 F#5:1 A5:1 D5:2' },
    nightshift: { name: 'Night Shift', bpm: 124, bar: 4, lead: 'super', edm: true, drums: true, prog: ['Dm', 'Bb', 'F', 'C'], notes:
      'D5:1.5 F5:.5 E5:1 C5:1 D5:1.5 Bb4:.5 F4:2 A4:1.5 C5:.5 F5:1 E5:1 G5:1 E5:1 C5:2 D5:.5 F5:.5 A5:1 G5:.5 F5:.5 E5:1 F5:1 D5:1 Bb4:2 C5:.5 F5:.5 A5:1 G5:1 F5:1 E5:1 G5:1 C5:2' },
    flywheel: { name: 'Flywheel', bpm: 132, bar: 4, lead: 'super', edm: true, drums: true, prog: ['Gm', 'Eb', 'Bb', 'F'], notes:
      'G4:.5 Bb4:.5 D5:.5 G5:.5 F5:.5 D5:.5 Bb4:.5 D5:.5 Eb5:.5 Bb4:.5 G4:.5 Bb4:.5 Eb5:1 D5:1 D5:.5 F5:.5 Bb5:.5 F5:.5 D5:.5 F5:.5 Bb4:1 C5:.5 F5:.5 A5:.5 F5:.5 C5:1 A4:1 ' +
      'G5:.75 G5:.75 F5:.5 D5:1 Bb4:1 G5:.75 G5:.75 Eb5:.5 Bb4:2 F5:.75 F5:.75 D5:.5 Bb4:1 D5:1 C5:1 A4:1 F4:2' },
    lastdart: { name: 'Last Dart', bpm: 126, bar: 4, lead: 'super', edm: true, drums: true, prog: ['Cm', 'Ab', 'Eb', 'Bb'], notes:
      'C5:.5 Eb5:.5 G5:1 F5:.5 Eb5:.5 D5:1 C5:.5 Eb5:.5 Ab5:1 G5:1 Eb5:1 Bb4:.5 Eb5:.5 G5:1 F5:.5 G5:.5 Eb5:1 D5:.5 F5:.5 Bb5:1 F5:2 ' +
      'G5:1 Eb5:1 C5:1 D5:1 Eb5:1 C5:1 Ab4:2 G5:1 F5:1 Eb5:1 Bb4:1 D5:1 F5:1 Bb4:2' },
    // ZTDM: an original heavy track - chugging E minor riff, double-kick drums, a distorted lead
    doom: { name: 'Bandana Rip (ZTDM)', bpm: 172, key: 'Em', bar: 4, lead: 'guitar', drums: true, heavy: true, notes:
      'E3:.5 E3:.5 G3:.5 E3:.5 A3:.5 E3:.5 Bb3:.5 A3:.5 E3:.5 E3:.5 G3:.5 E3:.5 D4:.5 C4:.5 B3:1 ' +
      'E3:.5 E3:.5 G3:.5 E3:.5 A3:.5 E3:.5 Bb3:.5 A3:.5 G3:.5 G3:.5 F#3:.5 F#3:.5 E3:2 ' +
      'E4:.5 G4:.5 A4:.5 B4:1 A4:.5 G4:.5 E4:.5 D4:.5 E4:1 B3:.5 D4:1.5 ' +
      'C4:.5 C4:.5 D4:.5 E4:1 D4:.5 C4:.5 B3:.5 A3:.5 B3:1 F#3:.5 B3:1.5 ' +
      'E4:.5 G4:.5 A4:.5 B4:1 A4:.5 G4:.5 E4:.5 D4:.5 E4:1 G4:.5 A4:1.5 ' +
      'Bb4:.5 A4:.5 G4:.5 F#4:.5 G4:.5 F#4:.5 E4:.5 D4:.5 E4:3 R:1 ' +
      'B3:.5 B3:.5 B3:.5 C4:.5 B3:.5 A3:.5 G3:.5 A3:.5 B3:.5 B3:.5 D4:.5 C4:.5 B3:2 ' +
      'E3:.5 E3:.5 E3:.5 G3:.5 E3:.5 E3:.5 A3:.5 G3:.5 Bb3:.5 A3:.5 G3:.5 F#3:.5 E3:2' },
  },

  KEYS: {   // chord candidates: [root semitone, major/minor, prior]
    C: [[0, 'M', 1], [5, 'M', 0.9], [7, 'M', 0.95], [9, 'm', 0.7], [2, 'm', 0.6], [4, 'm', 0.5]],
    G: [[7, 'M', 1], [0, 'M', 0.9], [2, 'M', 0.95], [4, 'm', 0.7], [9, 'm', 0.6], [11, 'm', 0.5]],
    F: [[5, 'M', 1], [10, 'M', 0.9], [0, 'M', 0.95], [2, 'm', 0.7], [7, 'm', 0.6]],
    Em: [[4, 'm', 1], [9, 'm', 0.85], [11, 'M', 0.9], [0, 'M', 0.8], [7, 'M', 0.85], [2, 'M', 0.75]],
    Gm: [[7, 'm', 1], [0, 'm', 0.85], [2, 'M', 0.9], [3, 'M', 0.8], [10, 'M', 0.85], [5, 'M', 0.75]],
  },

  parse(str) {
    const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
    return str.trim().split(/\s+/).map((tok) => {
      const [n, b] = tok.split(':'), beats = parseFloat(b);
      if (n === 'R') return { midi: null, beats };
      const m = /^([A-G])([#b]?)(\d)$/.exec(n);
      return { midi: 12 * (parseInt(m[3], 10) + 1) + base[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0), beats };
    });
  },
  // Pick a chord for each bar from the melody notes in it (longer / downbeat notes count more).
  harmonize(song) {
    const bar = song.bar, cands = this.KEYS[song.key] || this.KEYS.C, out = [];
    let t = -(song.pickup || 0);
    const notes = song.seq.map((n) => { const o = { n, t }; t += n.beats; return o; });
    const nBars = Math.max(1, Math.ceil(t / bar));
    for (let b = 0; b < nBars; b++) {
      let best = cands[0], bs = -1e9;
      for (const c of cands) {
        const tri = [c[0], (c[0] + (c[1] === 'M' ? 4 : 3)) % 12, (c[0] + 7) % 12];
        let sc = c[2] * 0.6;
        for (const o of notes) {
          if (o.n.midi === null || o.t + o.n.beats <= b * bar || o.t >= (b + 1) * bar) continue;
          const pc = ((o.n.midi % 12) + 12) % 12, w = Math.min(o.t + o.n.beats, (b + 1) * bar) - Math.max(o.t, b * bar);
          if (tri.includes(pc)) sc += w * (Math.abs(o.t - b * bar) < 0.01 ? 1.8 : 1); else sc -= w * 0.6;
        }
        if ((b === nBars - 1 || b === 0) && c === cands[0]) sc += 3;    // start and end on the home chord
        if (sc > bs) { bs = sc; best = c; }
      }
      out.push(best);
    }
    return out;
  },

  init() {
    for (const id in this.SONGS) { const s = this.SONGS[id]; s.id = id; s.seq = this.parse(s.notes); s.chords = s.prog ? this.progression(s) : this.harmonize(s); this.songs[id] = s; }
    for (const id in this.TRACKS) this.songs[id] = Object.assign({ id, bpm: 120, seq: [], chords: [] }, this.TRACKS[id]);
    // V13: the music is its own radio, decoupled from the game: every song in a shuffled loop, no stage
    // playlists, boss switches or tempo changes (those caused the glitches)
    this.playlist = this.themed();
    while (this.songs[this.playlist[0]].file) this.playlist.push(this.playlist.shift());   // start with one that needs no download
    this.song = this.songs[this.playlist[0]];
    this.off = !!Store.load().musicOff;
    const unlock = () => { this.start(); this.iosUnlock(); };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('touchend', unlock);     // iOS Safari unlocks audio on touchend
    window.addEventListener('keydown', unlock);
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) { this.ctx.suspend(); if (this.el) this.el.pause(); } else if (this.ctx.state !== 'running') this.ctx.resume();
    });
  },
  // carols at Christmas, EDM otherwise (the ZTDM metal track plays in both)
  // V28: recorded tracks (OpenGameArt, licence CC0). They come over the network one at a time while another song plays, and stay
  // on the phone after that; without signal the radio simply skips them. gain evens out how loud they are.
  TRACKS: {
    heavybattle: { name: 'Heavy Battle', by: 'MintoDog', file: 'heavy-battle', gain: 0.86 }, angryduck: { name: 'Ente Evil', by: 'TinyWorlds', file: 'angry-duck', gain: 0.8 },
    chase: { name: 'Chase', by: 'Wolfgang_', file: 'chase', gain: 1 }, awake: { name: 'Awake!', by: 'cynicmusic', file: 'awake', gain: 1 },
    blackdiamond: { name: 'Black Diamond', by: 'Joth', file: 'black-diamond', gain: 1.15, winter: true }, became: { name: 'I Became a Zombie', by: 'megupets', file: 'became-a-zombie', gain: 1 },
    ghostland: { name: 'Ghost Land', by: 'HydroGene', file: 'ghost-land', gain: 1.2, winter: true }, drive: { name: 'Drive', by: 'Zane Little Music', file: 'drive', gain: 1 },
  },
  MUSIC_CACHE: 'hvz-z13-music', el: null, elGain: null, elSong: null, blobs: {}, loading: null,
  fetchTrack(id) {                                    // -> blobs[id]; one at a time, at most two kept in memory
    const s = this.songs[id]; if (!s || !s.file || this.blobs[id] || this.loading || typeof fetch === 'undefined') return;
    const cn = typeof navigator !== 'undefined' && navigator.connection; if (cn && cn.saveData) return;
    this.loading = id; const url = 'assets/music/' + s.file + '.mp3';
    (async () => {
      let c = null, r = null; try { c = await caches.open(this.MUSIC_CACHE); r = await c.match(url); } catch (e) { /* no storage: just play it */ }
      if (!r) { r = await fetch(url); if (!r.ok) throw new Error(url); if (c) await c.put(url, r.clone()).catch(() => {}); }
      const u = URL.createObjectURL(await r.blob()); this.blobs[id] = u;
      for (const k of Object.keys(this.blobs)) if (Object.keys(this.blobs).length > 2 && k !== id && k !== this.elSong) { URL.revokeObjectURL(this.blobs[k]); delete this.blobs[k]; }
    })().catch(() => { s.missing = true; }).then(() => { this.loading = null; });
  },
  // the next song that can start right now; the first recorded one after it is fetched meanwhile
  advance(skip) {
    const L = this.playlist, n = L.length; let k = 1; while (k < n) { const s = this.songs[L[(this.plIdx + k) % n]]; if (!s.file || this.blobs[s.id]) break; k++; }
    const was = !!this.song.file; this.stopTrack(); this.plIdx = (this.plIdx + k) % n; this.song = this.songs[L[this.plIdx]]; this.noteIdx = 0; this.pass = 0; this.ahead();
    if (this.ctx) { this.nextT = was ? this.ctx.currentTime + 0.3 : skip ? Math.max(this.nextT, this.ctx.currentTime + 0.3) : this.nextT; this.fileAt = this.nextT; }   // notes already queued ring out first
  },
  ahead() { const L = this.playlist; for (let k = 1; k < L.length; k++) { const s = this.songs[L[(this.plIdx + k) % L.length]]; if (s.file && !s.missing) { this.fetchTrack(s.id); return; } } },
  stopTrack() { if (this.el) this.el.pause(); this.elSong = null; },
  playTrack(song) {                                   // called again and again while it plays: keeps it in step with pause and mute
    const c = this.ctx;
    if (!this.el) { this.el = new Audio(); this.elGain = c.createGain(); c.createMediaElementSource(this.el).connect(this.elGain); this.elGain.connect(this.master); this.el.onended = () => { if (this.elSong) this.advance(true); }; this.el.onerror = () => { if (this.elSong) { this.songs[this.elSong].missing = true; this.advance(true); } }; }
    if (this.elSong !== song.id) { this.elSong = song.id; this.elGain.gain.value = song.gain * 0.6; this.el.src = this.blobs[song.id]; this.elTries = 0; }
    if (this.el.paused && !this.el.ended && this.isOn()) { const p = this.el.play(); if (p && p.catch) p.catch(() => { if (++this.elTries > 6 && this.elSong === song.id) this.advance(true); }); }
    else if (!this.el.paused && !this.isOn()) this.el.pause();
  },
  nowPlaying() { const s = this.song; return s ? s.name + (s.by ? ' - ' + s.by : '') : ''; },
  themed() { const x = typeof Theme === 'undefined' || Theme.xmas; return Object.keys(this.songs).filter((id) => id === 'doom' || (this.songs[id].file ? !x || this.songs[id].winter : false) || (!this.songs[id].file && !this.songs[id].edm === x)).sort(() => Math.random() - 0.5); },
  retheme() { if (!Object.keys(this.songs).length) return; this.playlist = this.themed(); while (this.songs[this.playlist[0]].file) this.playlist.push(this.playlist.shift()); this.stopTrack(); this.plIdx = 0; this.pass = 0; this.switchTo(this.playlist[0]); if (this.started) this.ahead(); },
  // 'Am F C G' -> one chord per bar, for as long as the tune is
  progression(s) {
    const N = { C: 0, D: 2, Eb: 3, E: 4, F: 5, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 }, bars = Math.ceil(s.seq.reduce((a, n) => a + n.beats, 0) / s.bar), out = [];
    for (let i = 0; i < bars; i++) { const c = s.prog[i % s.prog.length], m = /m$/.test(c); out.push([N[m ? c.slice(0, -1) : c], m ? 'm' : 'M', 1]); }
    return out;
  },
  // iOS: the game is 'ambient' audio, so the phone's silent switch mutes it (and it mixes with the player's
  // own music). The context can be 'interrupted' (calls, Siri): resume it on every tap.
  iosUnlock() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) { /* not supported */ }
    if (this.ctx && this.ctx.state !== 'running' && !document.hidden) { const pr = this.ctx.resume(); if (pr && pr.catch) pr.catch(() => {}); }
  },

  isOn() { return !this.off && CONFIG.audio.volume > 0; },
  toggle() {
    this.off = !this.off;
    const d = Store.load(); d.musicOff = this.off; Store.save(d);
    this.applyVolume();
  },
  applyVolume() {
    if (!this.master) return;
    const v = this.off ? 0 : clamp(CONFIG.audio.volume, 0, 100) / 100 * 0.42;
    this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
    this.sfxBus.gain.setTargetAtTime(clamp(CONFIG.audio.sfx == null ? 60 : CONFIG.audio.sfx, 0, 100) / 100 * 0.5, this.ctx.currentTime, 0.05);
  },

  // ---- game hooks ----
  setPlaylist() {},                                   // decoupled: the game no longer steers the music
  setIntensity() {},
  // boss music only flips after the request has held for a moment (a flickering check restarted songs)
  setBoss() {},
  applyBoss() {
    if (this.bossWant === undefined || this.bossWant === this.boss || performance.now() - this.bossAt < 1200) return;
    this.boss = this.bossWant;
    this.switchTo(this.boss ? 'carol' : this.playlist[this.plIdx % this.playlist.length]);
  },
  switchTo(id) {
    if (!this.songs[id]) return;
    this.song = this.songs[id]; this.noteIdx = 0;
    if (this.ctx) this.nextT = Math.max(this.nextT, this.ctx.currentTime + 0.4);
  },

  start() {
    if (this.started) { if (this.ctx && this.ctx.state !== 'running' && !document.hidden) this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { this.ctx = new AC({ latencyHint: 'playback' }); } catch (e) { try { this.ctx = new AC(); } catch (e2) { return; } }
    this.started = true;
    if (this.ctx.state !== 'running') this.ctx.resume();
    const c = this.ctx;
    // gentle compression so drums + effects never clip on phone speakers
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(c.destination);
    this.master = c.createGain(); this.master.gain.value = 0; this.master.connect(comp);
    this.sfxBus = c.createGain(); this.sfxBus.gain.value = 0; this.sfxBus.connect(comp);
    // a little room reverb for the music
    const conv = c.createConvolver(), irLen = Math.floor(c.sampleRate * 1.4), ir = c.createBuffer(2, irLen, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < irLen; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / irLen, 3); }
    conv.buffer = ir; this.wet = c.createGain(); this.wet.gain.value = 0.18; conv.connect(this.wet); this.wet.connect(this.master);
    this.verb = conv;
    const len = c.sampleRate, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
    this.applyVolume();
    this.nextT = c.currentTime + 0.3;
    this.timer = setInterval(() => this.tick(), 100); if (this.isOn()) this.ahead();
  },

  // V19: called by the timer AND by every drawn frame. Phones hold timers back while a heavy page (3D) keeps drawing,
  // which left the sound effects (played from the frame) going and the music silent.
  tick() {
    if (!this.ctx) return;
    const now0 = performance.now(); if (now0 - (this.tickAt || -1e9) < 90) return; this.tickAt = now0;
    if (this.ctx.state !== 'running') {               // suspended / interrupted (calls, other apps): keep asking to resume
      const now = performance.now();
      if (!document.hidden && this.ctx.state !== 'closed' && now - (this.resumeAt || 0) > 800) { this.resumeAt = now; const pr = this.ctx.resume(); if (pr && pr.catch) pr.catch(() => {}); }
      return;
    }
    this.applyVolume();
    let guard = 0;
    if (this.nextT < this.ctx.currentTime - 1) this.nextT = this.ctx.currentTime + 0.05;   // came back from a long pause: rejoin
    try {                                             // two seconds of notes queued ahead: slow frames can't starve it
      while (this.nextT < this.ctx.currentTime + 2.0 && guard++ < 96) this.step();
    } catch (e) {                                     // a bad note must never stop the music for good
      this.song = this.songs[this.playlist[0]] || this.songs.jingle; this.noteIdx = 0; this.pass = 0; this.nextT = this.ctx.currentTime + 0.3;
    }
  },

  // half-beats of a bar that get a kick, a snare, and the bass (in half steps above the root)
  BEATS: {
    half: { kick: [0, 5], snare: [4], bass: [0, null, null, 0, null, 7, null, null], len: 1.2 },
    funk: { kick: [0, 3, 5], snare: [2, 6], bass: [0, null, 0, 12, null, 0, 10, null], len: 0.4, busy: true },
    march: { kick: [0, 4], snare: [2, 6, 7], bass: [0, null, 7, null, 0, null, 7, null], len: 0.5 },
  },
  // One melody note of an EDM track plus everything under it. pass 0 = build, 1 = drop, 2 = full (lead an octave up), 3 = breakdown.
  // song.form = its own order of those parts, song.beat = other drums (half time, funk, march), song.synth = another lead
  edm(song, n, t, dur, spb) {
    const P = song.form ? song.form[this.pass || 0] : this.pass || 0, beatOn = P === 1 || P === 2;
    if (n.midi !== null && song.synth) this.voice(song.synth, n.midi + (P === 2 && song.synth !== 'bell' ? 0 : P === 0 || P === 2 ? 0 : -12), t, dur, beatOn ? 0.42 : 0.3);
    else if (n.midi !== null) this.voice(P === 0 || P === 3 ? 'arp' : 'super', n.midi + (P === 2 ? 0 : -12) + (P === 0 || P === 3 ? 12 : 0), t, dur, beatOn ? 0.42 : 0.2);
    // half-beats on a fixed grid (notes may start between them)
    for (let h = Math.ceil(this.songBeat * 2 - 1e-6); h < (this.songBeat + n.beats) * 2 - 1e-6; h++) {
      const beat = h / 2, tt = t + (beat - this.songBeat) * spb, bar = Math.floor(beat / 4 + 1e-6), inBar = beat - bar * 4, ch = song.chords[bar % song.chords.length];
      const root = 48 + ch[0] - (ch[0] > 6 ? 12 : 0), third = ch[1] === 'M' ? 4 : 3, on = h % 2 === 0;
      if (inBar === 0) this.chord(root + 12, third, tt, spb * 3.8, beatOn ? 0.035 : 0.055);
      if (beatOn && song.beat) {
        const k = inBar * 2, B = this.BEATS[song.beat]; if (B.kick.includes(k)) this.kick(tt, 0.6); if (B.snare.includes(k)) this.snare(tt, 0.22);
        if (B.bass[k] !== undefined && B.bass[k] !== null) this.voice('bass', root - 12 + B.bass[k], tt, spb * B.len, 0.6); this.hat(tt, on ? 0.035 : 0.06); if (B.busy) this.hat(tt + spb * 0.25, 0.022);
      } else if (beatOn) {
        if (on) this.kick(tt, 0.62); else this.voice('bass', root - 12, tt, spb * 0.46, 0.62);    // four on the floor, the bass answers off the beat
        if (on && (inBar === 1 || inBar === 3)) this.snare(tt, 0.2);
        this.hat(tt, on ? 0.03 : 0.075);
      } else {
        if (on && inBar === 0) this.voice('bass', root - 12, tt, spb * 3, 0.4);
        if (P === 0 && bar >= 6) this.snare(tt, 0.05 + 0.02 * (beat - 24));                        // the roll into the drop
        else if (!on) this.hat(tt, 0.03);
      }
      if (P !== 0 || bar >= 4) for (const q of [0, 0.25]) this.voice('arp', root + 24 + [0, third, 7, 12][(h * 2 + (q ? 1 : 0)) % 4], tt + q * spb, spb * 0.2, beatOn ? 0.07 : 0.05);
    }
  },

  tempo() { return this.song.bpm; },                  // steady: no speeding up with the action (it sounded like glitching)

  step() {
    const song = this.song, spb = 60 / this.tempo();
    if (song.file) { if (!this.blobs[song.id]) { this.advance(); return; } if (this.ctx.currentTime >= (this.fileAt || 0) - 0.1) this.playTrack(song); this.nextT = this.ctx.currentTime + 2.05; return; }
    if ((song.edm || song.loops) && this.noteIdx >= song.seq.length && (this.pass = (this.pass || 0) + 1) < (song.form ? song.form.length : song.loops || 4)) this.noteIdx = 0;   // the next section of the same track
    else if (this.noteIdx >= song.seq.length) this.pass = 0;
    if (this.noteIdx >= song.seq.length) {            // song over: short pause, next carol in the playlist
      if (!this.boss) this.advance();
      this.noteIdx = 0; this.nextT += spb * 2; return;
    }
    if (this.noteIdx === 0) this.songBeat = -(song.pickup || 0);
    const n = song.seq[this.noteIdx++], t = this.nextT, dur = n.beats * spb;
    const lead = this.boss ? 'brass' : song.lead;
    if (song.edm) { this.edm(song, n, t, dur, spb); this.songBeat += n.beats; this.nextT += dur; return; }
    if (n.midi !== null) this.voice(lead, n.midi + (lead === 'chip' ? 12 : 0), t, dur, 0.45);
    // accompaniment: walk through the half-beats this note covers
    const I = this.intensity, drums = (song.drums || this.boss) && (I > 0.12 || this.boss);
    for (let b = 0; b < n.beats - 1e-6; b += 0.5) {
      const beat = this.songBeat + b, tt = t + b * spb;
      if (beat < -1e-6) continue;
      const barIdx = Math.floor(beat / song.bar + 1e-6), inBar = beat - barIdx * song.bar, ch = song.chords[Math.min(barIdx, song.chords.length - 1)];
      const root = 48 + ch[0] - (ch[0] > 6 ? 12 : 0), third = ch[1] === 'M' ? 4 : 3;
      const onBeat = Math.abs(inBar - Math.round(inBar)) < 1e-6, at = (x) => Math.abs(inBar - x) < 1e-6;
      if (onBeat) {
        if (at(0)) this.voice('bass', root - 12, tt, spb * (song.bar === 3 ? 1.5 : 1.8), 0.5);
        else if (song.bar === 4 && at(2)) this.voice('bass', root - 5, tt, spb * 1.5, 0.42);
        else if (song.bar === 3) { this.voice('pad', root + third, tt, spb * 0.7, 0.05); this.voice('pad', root + 7, tt, spb * 0.7, 0.05); }
        if (at(0) && (song.slow || !song.drums)) this.chord(root, third, tt, spb * song.bar * 0.95, 0.05);
      }
      if (I > 0.45 || this.boss) {                     // 16-bit arpeggio
        const arp = [0, third, 7, 12][Math.round(beat * 2) % 4];
        this.voice('arp', root + 12 + arp, tt, spb * 0.45, 0.06 + 0.05 * I);
      }
      if (song.heavy && !this.boss) {                 // ZTDM: palm-muted chugs on every half-beat, double kicks
        this.voice('chug', root - 12, tt, spb * 0.42, 0.32 + 0.1 * I);
        this.kick(tt, onBeat ? 0.45 : 0.3);
      }
      if (drums) {
        if (onBeat && (at(0) || (song.bar === 4 && at(2)))) this.kick(tt, 0.5);
        if (onBeat && ((song.bar === 4 && (at(1) || at(3))) || (song.bar === 3 && !at(0)))) this.snare(tt, 0.16 + 0.12 * I);
        this.hat(tt, onBeat ? 0.045 : 0.028);
      } else if (song.sleigh) this.hat(tt, onBeat ? 0.05 : 0.025);   // sleigh bells
    }
    this.songBeat += n.beats;
    this.nextT += dur;
  },

  // ---- instruments ----
  out(g, wet) { g.connect(this.master); if (wet && this.verb) g.connect(this.verb); },
  voice(kind, midi, t, dur, vel) {
    const c = this.ctx, f = 440 * Math.pow(2, (midi - 69) / 12), g = c.createGain();
    if (kind === 'bell') {
      const len = Math.min(Math.max(dur * 1.15, 0.35), 2.4);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vel * 0.6, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      this.out(g, true);
      const o1 = c.createOscillator(); o1.type = 'triangle'; o1.frequency.value = f; o1.connect(g); o1.start(t); o1.stop(t + len + 0.05);
      const o2 = c.createOscillator(), g2 = c.createGain(); o2.type = 'sine'; o2.frequency.value = f * 2.005; g2.gain.value = 0.3; o2.connect(g2); g2.connect(g); o2.start(t); o2.stop(t + len + 0.05);
    } else if (kind === 'chip' || kind === 'arp') {
      const len = kind === 'arp' ? dur : Math.max(0.08, dur * 0.92);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vel * (kind === 'arp' ? 0.5 : 0.3), t + 0.008);
      g.gain.setValueAtTime(vel * (kind === 'arp' ? 0.35 : 0.24), t + len * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3600; lp.connect(g); this.out(g, kind === 'chip');
      const o = c.createOscillator(); o.type = 'square'; o.frequency.value = f;
      if (kind === 'chip' && dur > 0.4) { const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 5.5; lg.gain.value = f * 0.008; lfo.connect(lg); lg.connect(o.frequency); lfo.start(t + 0.15); lfo.stop(t + len); }
      o.connect(lp); o.start(t); o.stop(t + len + 0.02);
    } else if (kind === 'flute') {
      const len = dur * 0.98;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vel * 0.5, t + 0.06); g.gain.setValueAtTime(vel * 0.42, t + len * 0.7); g.gain.linearRampToValueAtTime(0.0001, t + len + 0.08);
      this.out(g, true);
      const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f;
      const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 5; lg.gain.value = f * 0.006; lfo.connect(lg); lg.connect(o.frequency); lfo.start(t); lfo.stop(t + len + 0.1);
      const o2 = c.createOscillator(), g2 = c.createGain(); o2.type = 'triangle'; o2.frequency.value = f * 2; g2.gain.value = 0.12; o2.connect(g2); g2.connect(g); o2.start(t); o2.stop(t + len + 0.1);
      o.connect(g); o.start(t); o.stop(t + len + 0.1);
    } else if (kind === 'super') {                      // EDM lead: three detuned saws with a fast filter sweep
      const len = Math.max(0.1, dur * 0.9), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 3;
      lp.frequency.setValueAtTime(900, t); lp.frequency.exponentialRampToValueAtTime(4200, t + 0.03); lp.frequency.exponentialRampToValueAtTime(1500, t + len);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vel * 0.2, t + 0.01); g.gain.setValueAtTime(vel * 0.15, t + len * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.05);
      lp.connect(g); this.out(g, true);
      for (const det of [-14, 0, 14]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; o.connect(lp); o.start(t); o.stop(t + len + 0.08); }
    } else if (kind === 'brass') {
      const len = Math.max(0.1, dur * 0.95);
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 2;
      lp.frequency.setValueAtTime(400, t); lp.frequency.exponentialRampToValueAtTime(2600, t + 0.06); lp.frequency.exponentialRampToValueAtTime(1300, t + len);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vel * 0.28, t + 0.03); g.gain.setValueAtTime(vel * 0.22, t + len * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.05);
      lp.connect(g); this.out(g, true);
      for (const det of [-6, 6]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; o.connect(lp); o.start(t); o.stop(t + len + 0.08); }
    } else if (kind === 'guitar' || kind === 'chug') {   // distorted saw through a waveshaper
      const len = kind === 'chug' ? dur : Math.max(0.1, dur * 0.95);
      if (!this.curve) { const n = 1024, cv = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; cv[i] = Math.tanh(x * 6); } this.curve = cv; }
      const ws = c.createWaveShaper(); ws.curve = this.curve; ws.oversample = '2x';
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = kind === 'chug' ? 900 : 2800; lp.Q.value = 1.2;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vel * (kind === 'chug' ? 0.2 : 0.16), t + 0.006);
      g.gain.setValueAtTime(vel * (kind === 'chug' ? 0.12 : 0.14), t + len * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.03);
      const pre = c.createGain(); pre.gain.value = 0.6; pre.connect(ws); ws.connect(lp); lp.connect(g); this.out(g, kind === 'guitar');
      for (const det of kind === 'chug' ? [-7, 7] : [-10, 0, 10]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; o.connect(pre); o.start(t); o.stop(t + len + 0.05); }
    } else if (kind === 'bass') {
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vel * 0.55, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      this.out(g, false);
      const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.connect(g); o.start(t); o.stop(t + dur + 0.02);
      const o2 = c.createOscillator(), g2 = c.createGain(); o2.type = 'square'; o2.frequency.value = f; g2.gain.value = 0.12; o2.connect(g2); g2.connect(g); o2.start(t); o2.stop(t + dur + 0.02);
    } else if (kind === 'pad') {
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vel, t + dur * 0.3); g.gain.linearRampToValueAtTime(0.0001, t + dur);
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1200; lp.connect(g); this.out(g, true);
      for (const det of [-8, 8]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; o.connect(lp); o.start(t); o.stop(t + dur + 0.05); }
    }
  },
  chord(root, third, t, dur, vel) { for (const iv of [0, third, 7]) this.voice('pad', root + iv, t, dur, vel); },
  kick(t, vel) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(vel, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    o.connect(g); this.out(g, false); o.start(t); o.stop(t + 0.2);
  },
  snare(t, vel) {
    const c = this.ctx, src = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
    src.buffer = this.noise; bp.type = 'bandpass'; bp.frequency.value = 1900; bp.Q.value = 0.7;
    g.gain.setValueAtTime(vel, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    src.connect(bp); bp.connect(g); this.out(g, true); src.start(t, Math.random() * 0.8, 0.16);
  },
  hat(t, vel) {
    const c = this.ctx, src = c.createBufferSource(), hp = c.createBiquadFilter(), g = c.createGain();
    src.buffer = this.noise; hp.type = 'highpass'; hp.frequency.value = 7000;
    g.gain.setValueAtTime(vel, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    src.connect(hp); hp.connect(g); this.out(g, false); src.start(t, Math.random() * 0.8, 0.07);
  },
};

// ------------------------------------------------------------------- SFX ----
// The game logic pushes event names into g.sfx; main.js plays them through here.
const SPAMMY = { dart: 1, hit: 1, gem: 1, coin: 1, out: 1, groan: 1, ball: 1 };
const Sfx = {
  last: {},
  play(name) {
    const M = Music, c = M.ctx;
    if (!c || c.state !== 'running' || !M.sfxBus) return;
    const now = c.currentTime, gap = { dart: 0.05, hit: 0.04, groan: 0.5, gem: 0.04, coin: 0.05 }[name] || 0.06;
    if (this.last[name] && now - this.last[name] < gap) return;
    // V17: at most ~22 of the small repeating sounds a second (a busy fight asked for 80+, and each one costs a phone real work)
    if (SPAMMY[name]) { if (now - (this.winT || 0) > 0.25 || now < this.winT) { this.winT = now; this.winN = 0; } if (++this.winN > 5) return; }
    this.last[name] = now;
    const t = now + 0.005, bus = M.sfxBus;
    const tone = (type, f0, f1, dur, vel, delay) => {
      const o = c.createOscillator(), g = c.createGain(), s = t + (delay || 0);
      o.type = type; o.frequency.setValueAtTime(f0, s); if (f1) o.frequency.exponentialRampToValueAtTime(f1, s + dur);
      g.gain.setValueAtTime(vel, s); g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
      o.connect(g); g.connect(bus); o.start(s); o.stop(s + dur + 0.02);
    };
    const noise = (fType, freq, dur, vel, delay) => {
      const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), s = t + (delay || 0);
      src.buffer = M.noise; f.type = fType; f.frequency.value = freq;
      g.gain.setValueAtTime(vel, s); g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
      src.connect(f); f.connect(g); g.connect(bus); src.start(s, Math.random() * 0.7, dur + 0.02);
    };
    switch (name) {
      case 'dart': noise('bandpass', 1400, 0.05, 0.25); tone('square', 520, 260, 0.04, 0.05); break;       // foam "thwip"
      case 'ball': noise('bandpass', 900, 0.06, 0.25); tone('sine', 300, 180, 0.06, 0.1); break;
      case 'hit': tone('square', 330, 160, 0.06, 0.07); break;
      case 'out': tone('square', 660, 990, 0.07, 0.07); tone('square', 990, 1320, 0.07, 0.06, 0.07); break;   // bandana off
      case 'jam': tone('sawtooth', 120, 80, 0.2, 0.14); noise('lowpass', 600, 0.15, 0.2); break;
      case 'reload': noise('bandpass', 2600, 0.04, 0.18); noise('bandpass', 1800, 0.05, 0.18, 0.08); break;
      case 'tag': tone('sawtooth', 300, 80, 0.5, 0.2); tone('square', 150, 60, 0.5, 0.12); break;
      case 'armor': tone('square', 880, 440, 0.25, 0.12); noise('highpass', 3000, 0.2, 0.15); break;
      case 'level': [523, 659, 784, 1047].forEach((f, i) => tone('square', f, 0, 0.12, 0.09, i * 0.07)); break;
      case 'chest': [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone('triangle', f, 0, 0.22, 0.12, i * 0.08)); noise('highpass', 6000, 0.6, 0.08, 0.1); break;
      case 'evolve': [523, 659, 784, 1047, 784, 1047, 1319, 1568].forEach((f, i) => tone('square', f, 0, 0.14, 0.08, i * 0.07)); break;
      case 'pickup': tone('sine', 880, 1760, 0.08, 0.1); break;
      case 'coin': tone('square', 988, 0, 0.05, 0.05); tone('square', 1319, 0, 0.12, 0.05, 0.05); break;
      case 'gem': tone('sine', 1200 + Math.random() * 400, 0, 0.05, 0.03); break;
      case 'sock': noise('lowpass', 500, 0.25, 0.3); tone('sine', 160, 50, 0.25, 0.25); break;
      case 'special': tone('sawtooth', 220, 880, 0.3, 0.12); noise('highpass', 4000, 0.3, 0.1); break;
      case 'stun': [0, 1, 2].forEach((i) => tone('triangle', 1400 - i * 200, 900, 0.1, 0.08, i * 0.09)); break;
      case 'spit': tone('sine', 200, 420, 0.12, 0.12); break;
      case 'groan': { const f = 90 + Math.random() * 50; tone('sawtooth', f, f * 0.7, 0.6, 0.05); break; }
      case 'alarm': for (let i = 0; i < 4; i++) tone('square', i % 2 ? 700 : 950, 0, 0.18, 0.06, i * 0.2); break;
      case 'lunge': tone('sawtooth', 180, 90, 0.18, 0.06); break;
      case 'announce': [[392, 0], [392, 0.12], [587, 0.24]].forEach(([f, d]) => { tone('square', f, 0, 0.16, 0.08, d); tone('triangle', f / 2, 0, 0.16, 0.08, d); }); break;   // da-da-DAA
      case 'miracle': [523, 659, 784, 1047, 1319, 1568, 2093].forEach((f, i) => tone('sine', f, 0, 0.5, 0.08, i * 0.05)); break;
      case 'freeze': tone('sine', 2000, 400, 0.6, 0.1); noise('highpass', 5000, 0.5, 0.1); break;
      case 'crash': noise('highpass', 2500, 0.25, 0.25); tone('square', 1800, 600, 0.12, 0.05); break;
      case 'stomp': tone('sine', 90, 30, 0.45, 0.3); noise('lowpass', 300, 0.35, 0.35); break;
      case 'fire': noise('highpass', 3200, 0.9, 0.22); noise('bandpass', 700, 0.7, 0.2, 0.1); break;          // battery venting
      case 'thunder': noise('lowpass', 260, 2.2, 0.9); noise('highpass', 2200, 0.18, 0.4); tone('sine', 70, 28, 1.6, 0.4); noise('lowpass', 160, 2.2, 0.6, 0.5); break;
      case 'rain': noise('highpass', 2600, 2.2, 0.05); break;
      case 'wind': noise('bandpass', 420, 3.4, 0.16); break;
      case 'twister': noise('lowpass', 340, 3, 0.55); tone('sawtooth', 58, 92, 2.6, 0.08); break;
      case 'zap': [0, 0.12, 0.24].forEach((d) => tone('sawtooth', 1900, 700, 0.07, 0.05, d)); break;
      case 'boom': noise('lowpass', 420, 0.7, 0.6); tone('sine', 120, 32, 0.6, 0.35); noise('bandpass', 1600, 0.2, 0.25); break;
      case 'empty': tone('square', 1600, 0, 0.02, 0.06); tone('square', 1600, 0, 0.02, 0.06, 0.12); break;   // dry-fire click click
      case 'dartpick': tone('triangle', 1500 + Math.random() * 300, 0, 0.03, 0.04); break;
      case 'zanta': tone('sawtooth', 110, 55, 1.0, 0.2); tone('square', 82, 41, 1.0, 0.12); break;
      case 'win': [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone('square', f, 0, 0.2, 0.1, i * 0.12)); break;
      case 'lose': [392, 370, 349, 330].forEach((f, i) => tone('sawtooth', f, 0, 0.3, 0.08, i * 0.25)); break;
      case 'fart': noise('lowpass', 180, 0.7, 0.5); tone('sawtooth', 70, 45, 0.7, 0.18); tone('square', 55, 38, 0.6, 0.08, 0.1); break;
      case 'pop': noise('bandpass', 1200, 0.1, 0.3); tone('sine', 400, 120, 0.12, 0.15); break;
      case 'bell': [0, 0.18, 0.36].forEach((d) => { tone('triangle', 1568, 0, 0.5, 0.1, d); tone('sine', 3136, 0, 0.3, 0.04, d); }); break;
      case 'whistle': tone('sine', 2600, 2400, 0.25, 0.12); tone('sine', 2600, 2500, 0.35, 0.12, 0.3); break;
      case 'conga': [0, 1, 2, 3, 4, 5, 6].forEach((i) => tone('square', i === 6 ? 784 : 523, 0, 0.09, 0.06, i * 0.13)); break;
    }
  },
};
