// All sound is synthesised with WebAudio — no files, no network. A low room tone and
// filtered rain noise under everything; soft footstep ticks that match the noise radius
// the wardens hear; a pebble's clink; a rising suspicion blip; the alarm sting; the
// ledger's chime. M mutes. Audio starts on the first key or click, as browsers require.

export class Audio {
  constructor() { this.ctx = null; this.muted = false; }
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain(); this.master.gain.value = 0.5; this.master.connect(ctx.destination);
    // rain: looping filtered noise, very quiet
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0); let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = last * 0.72 + w * 0.28; ch[i] = last * 0.5; }
    const rain = ctx.createBufferSource(); rain.buffer = buf; rain.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
    const rg = ctx.createGain(); rg.gain.value = 0.05;
    rain.connect(lp).connect(rg).connect(this.master); rain.start();
    // room tone: two detuned low sines, a held breath
    for (const f of [55, 82.5]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f; g.gain.value = 0.012;
      o.connect(g).connect(this.master); o.start();
    }
  }
  tone(freq, dur, type = 'sine', vol = 0.12, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }
  noiseBurst(dur, freq, vol) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate), ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq;
    const g = ctx.createGain(); g.gain.value = vol;
    src.connect(bp).connect(g).connect(this.master); src.start();
  }
  play(kind) {
    if (!this.ctx || this.muted) return;
    switch (kind) {
      case 'throw': this.noiseBurst(0.12, 1800, 0.05); break;
      case 'clink': this.tone(2400, 0.09, 'triangle', 0.1, 1700); this.tone(3200, 0.06, 'sine', 0.05, 2400, 0.03); break;
      case 'suspect': this.tone(660, 0.16, 'sine', 0.09, 880); break;
      case 'alarm': this.tone(392, 0.5, 'sawtooth', 0.1, 370); this.tone(587, 0.5, 'sawtooth', 0.07, 554, 0.05); break;
      case 'pickup': [523, 659, 784].forEach((f, i) => this.tone(f, 0.35, 'triangle', 0.1, null, i * 0.09)); break;
      case 'hack': [880, 1175, 1568].forEach((f, i) => this.tone(f, 0.18, 'square', 0.035, null, i * 0.06)); break;
      case 'win': [392, 523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.7, 'triangle', 0.1, null, i * 0.13)); break;
      case 'caught': this.tone(196, 0.9, 'sawtooth', 0.12, 98); break;
      case 'step': this.noiseBurst(0.05, 420, 0.028); break;
      case 'sneakStep': this.noiseBurst(0.04, 300, 0.01); break;
    }
  }
}
