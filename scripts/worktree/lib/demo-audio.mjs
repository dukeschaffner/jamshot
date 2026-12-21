/**
 * Node port of the layer synth in docs/todo/plans/live-session/loops.js.
 * Every layer is eight bars at 96 BPM (20 s) on the same clock, so any combination of layers loops
 * cleanly. Noise uses a seeded PRNG so seeded audio is identical across runs.
 */
export const LOOP_SECONDS = 20;
export const LOOP_BPM = 96;
const RATE = 22050;
const STEPS = 128;
const STEP_TIME = LOOP_SECONDS / STEPS;
const CHORDS = [[53, 56, 60, 63], [49, 53, 56, 60], [56, 60, 63, 67], [51, 55, 58, 62]];

function prng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** @param {'Guitar'|'Drums'|'Bass'|'Keys'|'Synth'} kind */
export function synthLayer(kind, variant = 0) {
  const random = prng(kind.length * 7919 + variant * 104729);
  const data = new Float32Array(RATE * LOOP_SECONDS);

  function note(step, pitch, length, velocity, type = kind) {
    const start = Math.round(step * STEP_TIME * RATE);
    const omega = 2 * Math.PI * 440 * 2 ** ((pitch - 69) / 12);
    for (let i = 0; i < RATE * length; i++) {
      const t = i / RATE;
      const phase = t * omega;
      let sample;
      switch (type) {
        case 'kick': sample = Math.sin(310 * t + 18 * (1 - Math.exp(-44 * t))); break;
        case 'snare': sample = random() - 0.5 + 0.4 * Math.sin(t * 1150); break;
        case 'hat': sample = random() - 0.5; break;
        case 'Guitar': sample = Math.sin(phase + 1.4 * Math.sin(phase * 2.001) * Math.exp(-9 * t)) + 0.3 * Math.sin(phase * 3); break;
        case 'Bass': sample = Math.sin(phase) + 0.22 * Math.sin(phase * 2); break;
        case 'Keys': sample = 0.6 * (Math.sin(phase) + Math.sin(phase * 1.003)) + 0.18 * Math.sin(phase * 2); break;
        default: sample = Math.sin(phase + 0.2 * Math.sin(35 * t)) + 0.2 * Math.sin(phase * 3);
      }
      const attack = type === 'Keys' ? 12 : type === 'Synth' ? 32 : 550;
      data[(start + i) % data.length] += sample * velocity * Math.min(1, attack * t) * Math.exp((-5 * t) / length);
    }
  }

  for (let bar = 0; bar < 8; bar++) {
    const start = bar * 16;
    const chord = CHORDS[bar % 4];
    if (kind === 'Drums') {
      for (const s of variant ? [0, 4, 8, 12] : [0, 6, 10, bar % 2 ? 15 : 8]) note(start + s, 0, 0.39, 0.85, 'kick');
      for (const s of [4, 12]) note(start + s, 0, 0.21, 0.56, 'snare');
      for (let s = 0; s < 16; s += 2) note(start + s + 0.08, 0, s % 4 ? 0.14 : 0.07, 0.18, 'hat');
    } else if (kind === 'Bass') {
      for (const s of variant ? [0, 3, 7, 9, 12, 14] : [0, 5, 8, 11]) {
        note(start + s, chord[s === 11 ? 2 : 0] - 12, s === 0 ? 1.6 : 0.94, 0.48);
      }
    } else if (kind === 'Keys') {
      for (const s of variant ? [0, 6, 10] : [0, 9]) chord.forEach((p) => note(start + s, p, variant ? 1.2 : 2.7, 0.14));
    } else {
      const pattern = variant ? [2, 5, 7, 10, 14] : [0, 3, 6, 8, 11, 14];
      pattern.forEach((s, i) => note(start + s, chord[(i + (bar % 2)) % 4] + (variant || kind === 'Synth' ? 12 : 0), 1.18, 0.26));
    }
  }
  return data;
}

/** 16-bit mono PCM WAV, peak-normalised to -1 dBFS. */
export function encodeWav(samples, sampleRate = RATE) {
  let peak = 0;
  for (const value of samples) peak = Math.max(peak, Math.abs(value));
  const scale = peak > 0 ? 0.89 / peak : 0;
  const buffer = Buffer.alloc(44 + samples.length * 2);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + samples.length * 2, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) {
    buffer.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i] * scale)) * 32767), 44 + i * 2);
  }
  return buffer;
}
