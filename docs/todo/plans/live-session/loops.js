// Eight bars at 96 BPM. Every part shares one clock, including isolated previews.
const duration = 20;
const rate = 22050;
const steps = 128;
const shapes = {
  Guitar: '#319c80', Drums: '#e0856b', Bass: '#8982cd', Keys: '#579bd5', Synth: '#bd6f96',
};
const chord = [[53,56,60,63], [49,53,56,60], [56,60,63,67], [51,55,58,62]];
const stepTime = duration / steps;
function synth(kind, variant = 0, notes = []) {
  const data = new Float32Array(rate * duration);
  function note(step, pitch, length, velocity, type = kind) {
    const start = Math.round(step * stepTime * rate);
    const omega = 2 * Math.PI * 440 * 2 ** ((pitch - 69) / 12);
    for (let i = 0; i < rate * length; i++) {
      const t = i / rate, phase = t * omega;
      let sample;
      switch (type) {
        case 'kick': sample = Math.sin(310*t + 18*(1-Math.exp(-44*t))); break;
        case 'snare': sample = Math.random() - .5 + .4 * Math.sin(t*1150); break;
        case 'hat': sample = Math.random() - .5; break;
        case 'Guitar': sample = Math.sin(phase + 1.4 * Math.sin(phase*2.001)*Math.exp(-9*t)) + .3*Math.sin(phase*3); break;
        case 'Bass': sample = Math.sin(phase) + .22*Math.sin(phase*2); break;
        case 'Keys': sample = .6*(Math.sin(phase)+Math.sin(phase*1.003)) + .18*Math.sin(phase*2); break;
        default: sample = Math.sin(phase + .2*Math.sin(35*t)) + .2*Math.sin(phase*3);
      }
      const attack = type === 'Keys' ? 12 : type === 'Synth' ? 32 : 550;
      data[(start+i) % data.length] += sample * velocity * Math.min(1, attack*t) * Math.exp(-5*t/length);
    }
  }
  if (notes.length) {
    for (const { step, pitch } of notes) note(step, pitch, 1.2, .34);
    return data;
  }
  for (let bar = 0; bar < 8; bar++) {
    const start = bar * 16, c = chord[bar % 4];
    if (kind === 'Drums') {
      for (const s of variant ? [0,4,8,12] : [0,6,10,bar % 2 ? 15 : 8]) note(start+s, 0, .39, .85, 'kick');
      for (const s of [4,12]) note(start+s, 0, .21, .56, 'snare');
      for (let s = 0; s < 16; s += 2) note(start+s+.08, 0, s % 4 ? .14 : .07, .18, 'hat');
    } else if (kind === 'Bass') {
      for (const s of variant ? [0,3,7,9,12,14] : [0,5,8,11]) note(start+s, c[s === 11 ? 2 : 0]-12, s === 0 ? 1.6 : .94, .48);
    } else if (kind === 'Keys') {
      for (const s of variant ? [0,6,10] : [0,9]) c.forEach(p => note(start+s, p, variant ? 1.2 : 2.7, .14));
    } else {
      const pattern = variant ? [2,5,7,10,14] : [0,3,6,8,11,14];
      pattern.forEach((s,i) => note(start+s, c[(i + bar % 2) % 4] + (variant || kind === 'Synth' ? 12 : 0), 1.18, .26));
    }
  }
  return data;
}

const audio = (() => {
  let context, master, anchor = 0, offset = 0, volume = .62, playing = false;
  const samples = new Map(), sources = new Map();
  function time() {
    return playing ? (context.currentTime - anchor) % duration : offset;
  }
  function register(id, data) {
    const peaks = Array.from({length: 160}, (_, i) => {
      let peak = 0;
      for (let j = Math.floor(i * data.length/160); j < (i+1)*data.length/160; j += 5)
        peak = Math.max(peak, Math.abs(data[j]));
      return peak;
    });
    const max = Math.max(.001, ...peaks);
    const path = peaks.map((peak,i) => {
      const half = Math.round(18 * (peak/max)**.6) + 1;
      return `M${4*i+2} ${20-half}v${half*2}`;
    }).join('');
    samples.set(id, { data, path });
  }
  function sync(mix) {
    if (!playing) return;
    const solo = mix.some(l => l.solo);
    for (const [id, node] of sources) {
      if (!mix.some(l => l.id === id)) {
        node.source.stop();
        sources.delete(id);
      }
    }
    for (const layer of mix) {
      const { id } = layer;
      if (!sources.has(id)) {
        const source = context.createBufferSource(), gain = context.createGain();
        const sample = samples.get(id);
        if (!sample.buffer) {
          sample.buffer = context.createBuffer(1, sample.data.length, rate);
          sample.buffer.copyToChannel(sample.data, 0);
        }
        source.buffer = sample.buffer;
        source.loop = true;
        source.connect(gain).connect(master);
        source.start(0, time());
        sources.set(id, {source, gain});
      }
      const silent = layer.mute || (solo && !layer.solo);
      sources.get(id).gain.gain.setTargetAtTime(silent ? 0 : layer.gain/100, context.currentTime, .008);
    }
  }
  function pause() {
    offset = time();
    playing = false;
    for (const { source } of sources.values()) source.stop();
    sources.clear();
  }
  function play(mix, position = time()) {
    if (!context) {
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = volume;
      master.connect(context.createDynamicsCompressor()).connect(context.destination);
    }
    context.resume();
    pause();
    anchor = context.currentTime - position;
    playing = true;
    sync(mix);
  }
  return {
    time, register, sync, pause, play,
    get playing() { return playing; },
    get volume() { return volume; },
    set volume(value) { volume = value; if (master) master.gain.value = value; },
    seek(mix, value) { if (playing) play(mix, value); else offset = value; },
    wave(id) { return `<svg viewBox="0 0 640 40" preserveAspectRatio="none" aria-hidden="true"><path d="${samples.get(id).path}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>`; },
  };
})();
