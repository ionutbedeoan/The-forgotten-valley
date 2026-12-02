import type { Weather } from '../world/calendar';

function mountainScore(ctx: AudioContext) {
  const length = 23.2,
    rate = ctx.sampleRate;
  const buffer = ctx.createBuffer(2, Math.ceil(rate * length), rate);
  const melody = [
    [0, 146.83],
    [1.82, 220],
    [3.64, 293.66],
    [5.46, 329.63],
    [7.28, 130.81],
    [9.1, 196],
    [10.92, 261.63],
    [12.74, 329.63],
    [14.56, 110],
    [16.38, 164.81],
    [18.2, 220],
    [20.02, 293.66],
  ];
  for (let ch = 0; ch < 2; ch++) {
    const sound = buffer.getChannelData(ch);
    for (let n = 0; n < melody.length; n++) {
      const [beat, hz] = melody[n];
      const start = Math.floor((beat + 0.024 * ch) * rate);
      for (let j = 0; j < Math.floor(3.12 * rate) && start + j < sound.length; j++) {
        const time = j / rate;
        const tail = Math.min(1, (length - beat - time) * 2.2);
        const env = Math.min(1, time * 38) * Math.exp(-time * (1.55 + (n % 4) * 0.13)) * tail;
        const f = 2 * Math.PI * hz * time;
        const wave = 0.74 * Math.sin(f) + 0.16 * Math.sin(f * 2.002) + 0.085 * Math.sin(f * 3.004);
        sound[start + j] += wave * env * (n % 4 === 0 ? 0.37 : 0.25);
        const echo = start + j + Math.floor(rate * 0.24);
        if (echo < sound.length) sound[echo] += wave * env * 0.085;
      }
    }
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  return source;
}

// A filtered, looped noise bed with a slow cross-current swell.
export class RiverSound {
  private context?: AudioContext;
  private ambient?: GainNode;
  private rain?: GainNode;
  private music?: GainNode;
  private gain?: GainNode;
  private score = true;
  async set(enabled: boolean) {
    if (!this.context && !enabled) return;
    if (!this.context) {
      const ctx = (this.context = new AudioContext());
      const buffer = ctx.createBuffer(2, ctx.sampleRate * 5, ctx.sampleRate);
      for (let channel = 0; channel < 2; channel++) {
        const samples = buffer.getChannelData(channel);
        let last = 0;
        for (let i = 0; i < samples.length; i++) {
          last = 0.94 * last + 0.06 * (Math.random() * 2 - 1);
          samples[i] = last * (0.78 + 0.22 * Math.sin(((2 * Math.PI * i) / samples.length) * (channel + 1)));
        }
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const eq = ctx.createBiquadFilter();
      eq.type = 'lowpass';
      eq.frequency.value = 1700;
      this.gain = ctx.createGain();
      this.gain.gain.value = 0;
      this.ambient = ctx.createGain();
      this.ambient.gain.value = 0.78;
      this.rain = ctx.createGain();
      this.rain.gain.value = 0;
      const air = ctx.createBiquadFilter();
      air.type = 'bandpass';
      air.frequency.value = 1460;
      air.Q.value = 0.49;
      this.music = ctx.createGain();
      this.music.gain.value = this.score ? 0.22 : 0;
      const notes = mountainScore(ctx);
      source.connect(eq).connect(this.ambient).connect(this.gain);
      source.connect(air).connect(this.rain).connect(this.gain);
      notes.connect(this.music).connect(this.gain);
      this.gain.connect(ctx.destination);
      source.start();
      notes.start();
    }
    if (enabled) await this.context.resume();
    this.gain?.gain.setTargetAtTime(enabled ? 0.34 : 0, this.context.currentTime, 0.12);
  }
  setMusic(enabled: boolean) {
    this.score = enabled;
    if (this.context && this.music)
      this.music.gain.setTargetAtTime(enabled ? 0.22 : 0, this.context.currentTime, 0.25);
  }
  scene(distance: number, weather: Weather, covered: boolean) {
    if (!this.context) return;
    const at = this.context.currentTime;
    this.ambient?.gain.setTargetAtTime(
      (0.26 + 0.54 * Math.exp(-Math.max(0, distance) / 18)) * (covered ? 0.45 : 1),
      at,
      1.0,
    );
    this.rain?.gain.setTargetAtTime(
      weather === 'Rain' ? (covered ? 0.24 : 0.7) : weather === 'Snow' ? 0.09 : 0,
      at,
      0.7,
    );
  }
  dispose() {
    void this.context?.close();
  }
}
