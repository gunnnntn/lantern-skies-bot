// Procedural WebAudio: engine hum tied to throttle, wind tied to speed,
// ring chime, touchdown thump and crash crunch. No audio files.
export class FlightAudio {
  constructor() { this.ctx = null; }
  start() {
    if (this.ctx) return;
    const ctx = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.master = ctx.createGain(); this.master.gain.value = 0.5; this.master.connect(ctx.destination);
    this.engine = ctx.createOscillator(); this.engine.type = 'sawtooth';
    this.engineFilter = ctx.createBiquadFilter(); this.engineFilter.type = 'lowpass'; this.engineFilter.frequency.value = 420;
    this.engineGain = ctx.createGain(); this.engineGain.gain.value = 0.0;
    this.engine.connect(this.engineFilter).connect(this.engineGain).connect(this.master);
    this.engine.start();
    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.wind = ctx.createBufferSource(); this.wind.buffer = noise; this.wind.loop = true;
    this.windFilter = ctx.createBiquadFilter(); this.windFilter.type = 'bandpass'; this.windFilter.frequency.value = 700;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    this.wind.connect(this.windFilter).connect(this.windGain).connect(this.master);
    this.wind.start();
  }
  update(plane) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.engine.frequency.setTargetAtTime(52 + plane.throttle * 95 + plane.speed * 0.25, t, 0.08);
    this.engineGain.gain.setTargetAtTime(plane.crashed ? 0 : 0.028 + plane.throttle * 0.05, t, 0.1);
    this.windGain.gain.setTargetAtTime(Math.min(0.14, plane.speed / 900), t, 0.15);
    this.windFilter.frequency.setTargetAtTime(420 + plane.speed * 9, t, 0.15);
  }
  blip(freq, dur = 0.22, type = 'sine', gain = 0.16) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
    o.connect(g).connect(this.master); o.start(); o.stop(this.ctx.currentTime + dur);
  }
  ring() { this.blip(880); setTimeout(() => this.blip(1318, 0.3), 90); }
  landed() { this.blip(196, 0.4, 'triangle', 0.22); setTimeout(() => this.blip(523, 0.35), 140); }
  crash() { this.blip(70, 0.7, 'square', 0.25); }
  stall() { this.blip(1180, 0.12, 'square', 0.05); }
}
