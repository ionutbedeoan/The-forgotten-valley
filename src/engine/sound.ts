// A filtered, looped noise bed with a slow cross-current swell.
export class RiverSound {
  private context?: AudioContext;
  private gain?: GainNode;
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
      source.connect(eq).connect(this.gain).connect(ctx.destination);
      source.start();
    }
    if (enabled) await this.context.resume();
    this.gain?.gain.setTargetAtTime(enabled ? 0.34 : 0, this.context.currentTime, 0.12);
  }
  dispose() {
    void this.context?.close();
  }
}
