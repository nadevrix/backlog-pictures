// Original music and effects, synthesised in the browser from the recipe. No samples and no downloads.
// The tempo is adjusted so the cuts fall on the beat, and every effect is tuned to the chord that is sounding.
import { lineFor } from './host.js';

const RATE = 48000;

// Chords are [bass, notes], in semitones from the root (a MIDI note). "end" is the chord of the last scene.
const SONGS = {
  pulse: { bpm: 112, root: 45, drums: 0.9, bright: 1500, chords: [[0, [12, 15, 19, 22]], [-4, [8, 12, 15, 19]], [3, [10, 15, 19, 22]], [-2, [10, 14, 17, 22]]], end: [3, [15, 19, 22, 26]] },
  warm: { bpm: 92, root: 48, drums: 0.4, bright: 1200, chords: [[0, [12, 16, 19, 23]], [-3, [9, 12, 16, 19]], [-7, [12, 17, 21, 24]], [-5, [11, 14, 19, 23]]], end: [0, [12, 16, 19, 26]] },
  drive: { bpm: 124, root: 40, drums: 1.1, bright: 2100, chords: [[0, [15, 19, 24, 27]], [-4, [15, 20, 24, 27]], [3, [15, 19, 22, 27]], [-2, [14, 17, 22, 26]]], end: [3, [15, 19, 22, 27]] },
};
// Melody phrases: [sixteenth step, chord note]. Note 4 is the first one, an octave higher.
const PHRASES = [[[0, 2], [3, 3], [6, 1], [8, 2], [11, 3], [14, 4]], [[0, 3], [4, 2], [6, 1], [10, 2], [12, 0]]];
const hz = (n) => 440 * 2 ** ((n - 69) / 12);

// Every scene lasts a whole number of beats, so each cut lands on a downbeat. The common tempo is the one near the
// song's own that needs the smallest correction per scene.
export function tempoFor(lengths, bpm) {
  let best = bpm, cost = Infinity;
  for (let k = 0.88; k <= 1.12; k += 0.0025) {
    const beat = 60 / (bpm * k), c = lengths.reduce((a, s) => a + Math.abs(s / beat - Math.round(s / beat)) / s, 0) + Math.abs(k - 1) * 0.3;
    if (c < cost) { cost = c; best = bpm * k; }
  }
  return best;
}

export function scoreFor(recipe) {
  const song = SONGS[recipe.music] || SONGS.pulse, lengths = recipe.scenes.map((s) => s.seconds), starts = [], bars = []; let total = 0, n = 0;
  const beat = 60 / tempoFor(lengths, song.bpm), chord = ([bass, notes]) => ({ bass: song.root + bass, notes: notes.map((x) => song.root + x) });
  lengths.forEach((seconds, i) => {
    const count = Math.max(1, Math.round(seconds / beat)), own = seconds / count; starts.push(total);
    if (i && i === lengths.length - 1) bars.push({ t: total, end: total + seconds, beat: own, final: true, ...chord(song.end) });
    // A bar has 4 beats. A leftover of 1 beat joins the bar before it.
    else for (let b = 0; b < count;) { const size = count - b === 5 ? 5 : Math.min(4, count - b); bars.push({ t: total + b * own, end: total + (b + size) * own, beat: own, ...chord(song.chords[n++ % song.chords.length]) }); b += size; }
    total += seconds;
  });
  return { song, beat, bars, starts, last: lengths.length > 1 ? starts.at(-1) : 0, total, at: (t) => bars.findLast((b) => t >= b.t - 0.02) || bars[0] };
}

export async function renderSound(recipe) {
  const quiet = recipe.music === 'none'; if (quiet && !recipe.scenes.some((s) => s.say)) return null;
  const { song, beat, bars, starts, last, total, at: chordAt } = scoreFor(recipe);
  const ctx = new OfflineAudioContext(2, Math.ceil(total * RATE), RATE);
  let seed = 4711; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const filter = (type, f, to, q = 0.7) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(to); return n; };
  const pan = (v, to) => { const p = ctx.createStereoPanner(); p.pan.value = v; p.connect(to); return p; };

  // Mix: music and effects share one room, so they sound like one recording.
  const master = gain(0.8, ctx.destination); master.gain.setValueAtTime(0.8, Math.max(0, total - 0.7)); master.gain.linearRampToValueAtTime(0, total);
  const limiter = ctx.createDynamicsCompressor(); limiter.threshold.value = -10; limiter.ratio.value = 8; limiter.attack.value = 0.004; limiter.release.value = 0.2; limiter.connect(master);
  const noise = ctx.createBuffer(1, RATE * 2, RATE); { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1; }
  const room = ctx.createConvolver(); { const ir = ctx.createBuffer(2, RATE * 2.4, RATE); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < d.length; i++) { const u = i / d.length; y += (rnd() * 2 - 1 - y) * (0.6 - 0.45 * u); d[i] = y * (1 - u) ** 3.2; } } room.buffer = ir; } room.connect(gain(0.34, limiter));
  const echo = ctx.createDelay(2); echo.delayTime.value = beat * 0.75; const back = gain(0.3, echo); echo.connect(filter('lowpass', 2600, back)); echo.connect(gain(0.32, limiter)); echo.connect(room);
  const bed = gain(1, limiter), duck = gain(1, bed), keys = gain(0.8, bed), low = gain(0.9, bed), drums = gain(song.drums, bed), fx = gain(0.75, limiter);
  duck.connect(room); keys.connect(room); keys.connect(echo); fx.connect(room); drums.connect(gain(0.12, room));

  const shape = (t, a, peak, d, to) => { t = Math.max(0, t); const g = gain(0, to); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); return g; };
  const osc = (type, f, t, len, to, slide) => { t = Math.max(0, t); const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide[0], t + slide[1]); o.connect(to); o.start(t); o.stop(t + len); return o; };
  const hiss = (t, len, to, type, f0, f1, q = 0.8) => { t = Math.max(0, t); const s = ctx.createBufferSource(), f = filter(type, f0, to, q); s.buffer = noise; s.loop = true; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); s.connect(f); s.start(t, rnd()); s.stop(t + len); };
  // Electric piano: a sine whose brightness fades quickly after the attack.
  const key = (n, t, v = 1, len = 1.1, to = keys) => { t = Math.max(0, t); const f = hz(n), o = osc('sine', f, t, len, shape(t, 0.004, 0.16 * v, len - 0.02, to)), m = gain(0); m.gain.setValueAtTime(f * 1.5 * v, t); m.gain.exponentialRampToValueAtTime(f * 0.05, t + 0.25); osc('sine', f * 2, t, len, m); m.connect(o.frequency); };

  if (!quiet) bars.forEach((b, i) => {
    const len = b.end - b.t, lp = filter('lowpass', song.bright * 0.55, duck); lp.frequency.setValueAtTime(song.bright * 0.55, b.t); lp.frequency.linearRampToValueAtTime(song.bright * (b.final ? 1.5 : 1), b.t + len);
    b.notes.forEach((n, j) => { // pad
      const g = gain(0, pan((j / 1.5 - 1) * 0.6, lp)), a = i ? 0.12 : 0.6; g.gain.setValueAtTime(0, b.t); g.gain.linearRampToValueAtTime(0.05, b.t + a); g.gain.setValueAtTime(0.05, Math.max(b.t + a, b.end - 0.1)); g.gain.linearRampToValueAtTime(0, b.end + 0.35);
      for (const d of [-6, 6]) osc('sawtooth', hz(n), b.t, len + 0.4, g).detune.value = d; osc('triangle', hz(n), b.t, len + 0.4, g);
    });
    const phrase = PHRASES[i % 2], beat = b.beat;
    for (let bar = 0; b.t + bar < b.end - 0.05; bar += beat * 4) for (const [step, note] of phrase) { const t = b.t + bar + step * beat / 4; if (t < b.end - 0.08) key((note === 4 ? b.notes[0] + 12 : b.notes[note]) + 12, t, (step ? 0.5 : 0.7) * (b.final ? 1.1 : 1)); }
    const intro = starts.length > 1 && b.t < starts[1] - 0.05;
    for (let k = 0, t = b.t; t < b.end - 0.04; k++, t = b.t + k * beat / 2) {
      const opening = starts.length > 1 && t < starts[1] - 0.05, pause = last && t < last - 0.02 && t >= last - beat - 0.02;
      if (opening || pause) { if (intro && k === 0) osc('sine', hz(b.bass), t, len, shape(t, 0.3, 0.2, len - 0.35, low)); continue; }
      if (k % 2 === 0) { osc('sine', 118, t, 0.3, shape(t, 0.003, 0.75, 0.24, drums), [47, 0.09]); duck.gain.setValueAtTime(0.5, t); duck.gain.linearRampToValueAtTime(1, t + beat * 0.45); }
      if (k % 4 === 2) for (const d of [0, 0.011, 0.024]) hiss(t + d, 0.14, shape(t + d, 0.001, 0.2, d ? 0.12 : 0.02, drums), 'bandpass', 1700, 1300);
      if (k % 2 === 1) hiss(t, 0.06, shape(t, 0.001, 0.13, 0.045, drums), 'highpass', 7600, 8200);
      if ([0, 3, 5, 6].includes(k % 8)) { const g = shape(t, 0.006, 0.42, beat * 0.55, filter('lowpass', 520, low)), n = b.bass + (k % 8 === 5 ? 12 : 0); osc('sine', hz(n), t, beat * 0.6, g); osc('triangle', hz(n), t, beat * 0.6, g); }
    }
  });

  const whoosh = (t) => { hiss(t - 0.3, 0.34, shape(t - 0.3, 0.28, 0.34, 0.06, pan(-0.5, fx)), 'bandpass', 400, 3400); hiss(t, 0.4, shape(t, 0.004, 0.26, 0.36, pan(0.5, fx)), 'bandpass', 2800, 420); };
  // Voice of the host: vowels shaped by formants, sung softly on the notes of the chord. The caption carries the words.
  const VOICE = { a: [820, 1300, 2700], e: [530, 1850, 2600], i: [330, 2250, 3000], o: [520, 900, 2500], u: [350, 800, 2350] }, stage = gain(0.95, limiter); stage.connect(gain(0.35, room));
  const speak = ({ t, d, vowel, onset, rise }, n, start) => {
    const at = start + t, f = hz(n), g = shape(at, 0.018, 0.5, d + 0.05, stage), o = osc('sawtooth', f * 0.96, at, d + 0.09, gain(1), [f * (rise ? 1.35 : 1.02), d * 0.6]), wob = osc('sine', 6, at, d + 0.09, gain(f * 0.012, o.frequency));
    VOICE[vowel].forEach((x, j) => o.connect(filter('bandpass', x, gain([1.1, 0.6, 0.22][j], g), [7, 9, 10][j]))); o.connect(filter('lowpass', 500, gain(0.16, g))); void wob;
    if (/[sfzxh]/.test(onset)) hiss(at - 0.035, 0.07, shape(at - 0.035, 0.012, 0.14, 0.05, stage), 'highpass', 4200, 5600); else if (/[ptkcqbdg]/.test(onset)) hiss(at - 0.012, 0.03, shape(at - 0.012, 0.002, 0.2, 0.022, stage), 'bandpass', 2200, 1400);
  };
  recipe.scenes.forEach((s, i) => {
    if (!s.say) return; const start = starts[i], line = lineFor(s);
    if (s.recording) { // a real voice, cleaned of rumble and a little closer
      const r = s.recording, src = ctx.createBufferSource(), near = ctx.createBiquadFilter(), v = gain(r.gain * 1.5, near); src.buffer = r.buffer; near.type = 'peaking'; near.frequency.value = 3200; near.gain.value = 2.5; near.connect(limiter); near.connect(gain(0.06, room));
      src.connect(filter('highpass', 85, v)); src.start(start + line.lead, r.from, r.length);
    } else line.syllables.forEach((x, j) => { const c = chordAt(start + x.t), near = c.notes.map((n) => { while (n > 69) n -= 12; while (n < 58) n += 12; return n; }).sort((p, q) => p - q); speak(x, near[[1, 2, 1, 0, 2, 3, 1][j % 7] % near.length], start); });
    const under = s.recording ? 0.34 : 0.5; bed.gain.setValueAtTime(1, start); bed.gain.linearRampToValueAtTime(under, start + 0.4); bed.gain.setValueAtTime(under, start + line.end); bed.gain.linearRampToValueAtTime(1, start + line.end + 0.3); // the music steps back
    hiss(start + 0.48, 0.05, shape(start + 0.48, 0.001, 0.7, 0.045, fx), 'bandpass', 2400, 1200); osc('triangle', 900, start + 0.48, 0.08, shape(start + 0.48, 0.001, 0.3, 0.06, fx), [420, 0.04]);
  });
  if (!quiet) recipe.scenes.forEach((s, i) => {
    const start = starts[i], chord = chordAt(start), final = i && start === last;
    if (i) whoosh(start);
    if (final) { hiss(start - beat, beat, shape(start - beat, beat * 0.95, 0.2, 0.04, fx), 'bandpass', 500, 5200); osc('sine', hz(chord.bass - 12), start, 1.7, shape(start, 0.004, 0.7, 1.5, low)); chord.notes.forEach((n, j) => key(n, start + j * 0.012, 0.8, 2.2)); }
    if (s.motion === 'drop') [[0.418, 1], [0.836, 0.4], [1.045, 0.18]].forEach(([d, g]) => { const t = start + d, c = chordAt(t); osc('sine', hz(c.bass) * 2, t, 0.4, shape(t, 0.003, 0.8 * g, 0.34, fx), [hz(c.bass), 0.08]); hiss(t, 0.07, shape(t, 0.001, 0.3 * g, 0.06, fx), 'lowpass', 2400, 500); key(c.notes[0] + 24, t, 0.3 * g, 0.5, fx); });
    for (const x of s.texts) {
      const t = start + x.at + 0.08, c = chordAt(t), top = c.notes.map((n) => n + 24);
      if (x.role === 'headline') { key(top[1], t, 0.5, 0.7, fx); key(top[2], t + 0.05, 0.4, 0.7, fx); }
      if (x.role === 'price') [...top, top[0] + 12].forEach((n, j) => key(n, t + j * beat / 8, 0.75 - j * 0.07, 1.8, fx));
      if (x.role === 'detail') key(top[0], t, 0.25, 0.4, fx);
      if (x.role === 'cta') { key(top[2], t, 0.5, 0.5, fx); key(top[0] + 12, t + 0.07, 0.55, 0.9, fx); }
    }
  });
  // Bring the loudest sample to -1 dB, so every video has the same level and none distorts.
  const out = await ctx.startRendering(), sides = [0, 1].map((c) => out.getChannelData(c)); let top = 0;
  for (const d of sides) for (const x of d) top = Math.max(top, Math.abs(x));
  if (top) for (const d of sides) for (let i = 0; i < d.length; i++) d[i] *= 0.89 / top;
  return out;
}
