// Timing of a spoken line. The host's mouth and the voice both follow this list, so they always match.
const VOWELS = /[aeiouyáéíóúü]+/gi;
const PAUSE = { ',': 0.14, ';': 0.18, ':': 0.18, '.': 0.26, '!': 0.26, '?': 0.26 };

// One syllable per group of vowels. A silent "e" at the end of a word is skipped and digits are read one by one.
// With a limit in seconds, the whole line is compressed to fit it. "length" is the time it takes without compression.
export function speechFor(text, limit = Infinity) {
  const out = []; let t = 0;
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    const plain = word.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), groups = [...plain.matchAll(VOWELS)].filter((m, i) => !(i && m[0] === 'e' && m.index === plain.replace(/[^a-z]/g, '').length - 1));
    const digits = plain.match(/\d/g) || [];
    const list = groups.length ? groups.map((m) => ({ vowel: m[0][0] === 'y' ? 'i' : m[0][0], onset: plain[m.index - 1] || '' })) : digits.length ? digits.map((d) => ({ vowel: 'oueieaieei'[d], onset: 't' })) : [{ vowel: 'a', onset: plain[0] || '' }];
    for (const s of list) { out.push({ t, d: 0.13, ...s }); t += 0.135; }
    t += 0.045 + (PAUSE[word.at(-1)] || 0); if (/[?]$/.test(word)) out.at(-1).rise = true;
  }
  const k = Math.min(1, limit / Math.max(t, 0.01));
  return { syllables: out.map((s) => ({ ...s, t: s.t * k, d: s.d * k })), length: t };
}
