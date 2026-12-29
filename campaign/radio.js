'use strict';
// The campaign's radio (user's play notes, 2026-12-29: "music variety ... extremely repetitive"). Six more songs of our own, a mood for
// every mission, and a memory: the next song is always the one you have not heard for longest.
Object.assign(Music.SONGS, {
  latebus: { name: 'Late Bus', bpm: 92, bar: 4, edm: true, drums: true, beat: 'half', synth: 'flute', form: [0, 1, 2, 1], prog: ['Dm', 'Bb', 'Gm', 'A'], notes:
    'A4:1.5 F4:.5 D4:2 Bb4:1.5 A4:.5 F4:2 G4:1 Bb4:1 D5:1.5 C5:.5 C#5:3 R:1 ' +
    'D5:1.5 C5:.5 A4:2 Bb4:1 D5:1 F5:2 E5:.5 D5:.5 Bb4:1 G4:2 A4:3 R:1' },
  mysterymeat: { name: 'Mystery Meat', bpm: 108, bar: 4, edm: true, drums: true, beat: 'funk', synth: 'brass', form: [1, 2, 0, 1, 2], prog: ['Em', 'Em', 'A', 'B'], notes:
    'E4:.5 R:.5 E4:.25 G4:.25 R:.5 A4:.5 B4:.5 R:1 E4:.5 R:.5 D4:.5 E4:.5 R:2 A4:.5 R:.5 C#5:.5 E5:.5 R:.5 C#5:.5 A4:1 B4:.5 A4:.5 F#4:.5 D#4:.5 R:2 ' +
    'B4:.5 R:.5 B4:.25 D5:.25 R:.5 E5:1 D5:.5 B4:.5 G4:.5 A4:.5 B4:.5 E4:.5 R:2 A4:.5 C#5:.5 R:.5 E5:1 C#5:.5 A4:1 F#4:.5 A4:.5 B4:1 D#5:1 R:1' },
  eightam: { name: 'Eight AM Math', bpm: 152, bar: 4, edm: true, drums: true, beat: 'march', synth: 'chip', form: [1, 2, 3, 2], prog: ['C', 'G', 'Am', 'F'], notes:
    'C5:.5 E5:.5 G5:.5 E5:.5 C5:1 G4:1 B4:.5 D5:.5 G5:.5 D5:.5 B4:1 G4:1 A4:.5 C5:.5 E5:.5 C5:.5 A5:1 E5:1 F5:.5 E5:.5 D5:.5 C5:.5 A4:1 R:1 ' +
    'G5:1 E5:.5 G5:.5 C6:1 G5:1 F5:.5 D5:.5 B4:.5 D5:.5 G5:2 E5:.5 E5:.5 C5:.5 E5:.5 A5:1 G5:1 F5:.5 G5:.5 A5:.5 B5:.5 C6:1 R:1' },
  lightsout: { name: 'Lights Out', bpm: 84, bar: 4, edm: true, drums: true, beat: 'half', synth: 'bell', form: [3, 0, 1, 2], prog: ['Am', 'F', 'Dm', 'E'], notes:
    'E5:1 A4:.5 C5:.5 E5:2 F5:1 C5:.5 A4:.5 F4:2 D5:1 F5:1 A5:1 F5:1 E5:1 G#4:1 B4:2 ' +
    'A5:1.5 G5:.5 E5:1 C5:1 A5:1 G5:.5 F5:.5 C5:2 D5:.5 E5:.5 F5:1 D5:1 A4:1 G#4:1 B4:1 E5:2' },
  sockhop: { name: 'Sock Hop', bpm: 138, bar: 4, edm: true, drums: true, beat: 'funk', synth: 'chip', form: [0, 1, 2, 1, 2], prog: ['F', 'Dm', 'Bb', 'C'], notes:
    'C5:.75 A4:.75 F4:.5 A4:1 C5:1 D5:.75 A4:.75 F4:.5 D4:2 Bb4:.5 D5:.5 F5:1 D5:.5 Bb4:.5 F4:1 G4:.5 C5:.5 E5:.5 G5:.5 E5:1 C5:1 ' +
    'F5:.5 F5:.5 R:.5 E5:.5 C5:1 A4:1 D5:.5 D5:.5 R:.5 C5:.5 A4:1 F4:1 Bb4:.75 D5:.75 F5:.5 G5:1 F5:1 E5:.5 D5:.5 C5:.5 Bb4:.5 G4:1 R:1' },
  lastbus: { name: 'All Aboard', bpm: 164, key: 'Gm', bar: 4, lead: 'guitar', drums: true, heavy: true, loops: 3, notes:
    'G3:.5 G3:.5 Bb3:.5 G3:.5 C4:.5 G3:.5 D4:.5 C4:.5 G3:.5 G3:.5 Bb3:.5 G3:.5 F4:.5 D4:.5 C4:1 Eb4:.5 Eb4:.5 D4:.5 Eb4:.5 G4:.5 F4:.5 Eb4:.5 D4:.5 F4:.5 F4:.5 D4:.5 C4:.5 D4:2 ' +
    'G4:1 Bb4:.5 A4:.5 G4:1 D4:1 Eb4:.5 G4:.5 Bb4:1 A4:.5 G4:.5 F4:1 C4:.5 Eb4:.5 G4:1 F4:.5 Eb4:.5 D4:1 F4:.5 A4:.5 C5:1 Bb4:1 A4:1 ' +
    'D5:1 Bb4:.5 G4:.5 D5:1 C5:.5 Bb4:.5 C5:.5 Bb4:.5 G4:1 Eb4:1 G4:1 F4:.5 G4:.5 A4:.5 Bb4:.5 C5:1 A4:1 G4:3 R:1' },
});
const Radio = (() => {
  // what suits which mission: Friday night, snacks, professor, generators, interns, last bus. The rest of the list comes after these
  const MOOD = [['lightsout', 'became', 'nightshift', 'heavybattle', 'latebus'], ['sockhop', 'drive', 'eightam', 'angryduck', 'foam'], ['mysterymeat', 'chase', 'flywheel', 'awake', 'sockhop'], ['latebus', 'ghostland', 'lightsout', 'became', 'nightshift'], ['eightam', 'awake', 'mysterymeat', 'angryduck', 'flywheel'], ['lastbus', 'chase', 'lastdart', 'heavybattle', 'fullauto', 'drive']];
  const heard = {}; let n = 0; const note = () => { if (Music.song) heard[Music.song.id] = ++n; };
  const order = (L) => L.map((id) => [heard[id] || Math.random(), id]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  { const ad = Music.advance; Music.advance = function (skip) { note(); const now = this.song.id; ad.call(this, skip); if (this.song.id !== now) note(); }; }
  // a new mission starts with a new song: one of its own that can play at once, while a recorded one is fetched
  function mission(k) {
    const all = Object.keys(Music.songs); if (!all.length || !Music.song) return; note();
    const now = Music.song.id, have = Music.playlist.filter((id) => id !== now), mood = order((MOOD[k] || []).filter((id) => have.includes(id) && !heard[id])),      // songs you have not heard yet: this mission's first, then the others
      rest = order(have.filter((id) => !mood.includes(id)));
    const ready = (id) => !Music.songs[id].file || Music.blobs[id], first = mood.concat(rest).find(ready), L = [first].concat(mood.concat(rest).filter((id) => id !== first));
    // recorded and our own songs take turns
    const a = L.slice(1).filter((id) => Music.songs[id].file), b = L.slice(1).filter((id) => !Music.songs[id].file), mix = [first]; while (a.length || b.length) { if (a.length) mix.push(a.shift()); if (b.length) mix.push(b.shift()); }
    Music.playlist = [now].concat(mix); Music.plIdx = 0; Music.advance(true);
  }
  return { mission, MOOD, heard };
})();
