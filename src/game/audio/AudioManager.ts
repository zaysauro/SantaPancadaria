/**
 * Procedural WebAudio sound design: every effect and the music loops are
 * synthesised at runtime (no licensed samples needed). Audio only starts after
 * a user gesture, as browsers require.
 */
export type Sfx = 'break' | 'go' | 'stage_clear' | 'oneup' | 'eat' | 'alarm' | 'train' | 'punch' | 'kick' | 'heavy' | 'hit' | 'jump' | 'land' | 'dash' | 'coin' | 'hurt' | 'special' | 'enemy_down' | 'boss_roar' | 'victory' | 'pickup' | 'switch' | 'checkpoint' | 'throw' | 'ui' | 'step' | 'death' | 'slam';
export type Track = 'city' | 'industrial' | 'metro' | 'party' | 'fortress' | 'boss' | 'victory' | 'none';

class Sequencer {
  private timer: number | null = null;
  private nextNoteTime = 0;
  private step = 0;
  constructor(private am: AudioManager, private track: Exclude<Track, 'none'>) {}
  start() {
    this.nextNoteTime = this.am.ctx!.currentTime + 0.05;
    this.step = 0;
    const tick = () => {
      const ctx = this.am.ctx!;
      while (this.nextNoteTime < ctx.currentTime + 0.25) {
        this.schedule(this.step, this.nextNoteTime);
        this.nextNoteTime += this.spb();
        this.step++;
      }
      this.timer = window.setTimeout(tick, 80);
    };
    tick();
  }
  stop() { if (this.timer !== null) { clearTimeout(this.timer); this.timer = null; } }
  private spb() { const bpm = { city: 126, industrial: 118, metro: 132, party: 128, fortress: 140, boss: 150, victory: 110 }[this.track]; return 60 / bpm / 2; } // eighth notes
  private schedule(step: number, t: number) {
    const am = this.am;
    const s16 = step % 32;
    const bar = Math.floor(step / 16) % 4;
    // minor pentatonic-ish progressions per track
    const rootsByTrack: Record<string, number[]> = { boss: [41.2, 41.2, 43.65, 38.9], victory: [65.4, 73.4, 87.3, 98], city: [55, 55, 65.4, 49], industrial: [36.7, 36.7, 43.65, 41.2], metro: [49, 55, 49, 58.3], party: [58.3, 65.4, 73.4, 65.4], fortress: [38.9, 38.9, 41.2, 36.7] };
    const roots = rootsByTrack[this.track];
    const root = roots[bar];
    const dur = this.spb();
    // kick + hat
    if (s16 % 4 === 0) am.kick(t);
    if (this.track !== 'victory' && s16 % 2 === 1) am.hat(t, 0.06);
    if (this.track === 'boss' && s16 % 8 === 4) am.snare(t);
    if (this.track === 'city' && s16 % 8 === 4) am.snare(t, 0.5);
    // bass
    const bassPat = this.track === 'boss' ? [1, 0, 1, 1, 0, 1, 0, 1] : [1, 0, 0, 1, 0, 0, 1, 0];
    if (bassPat[s16 % 8]) am.tone(root * (s16 % 16 === 14 ? 1.5 : 1), t, dur * 0.9, 'triangle', 0.22, 0.01, 0.1);
    // lead arpeggio
    const scale = [1, 1.2, 1.5, 2, 2.4, 3, 4];
    const arps: Record<string, number[]> = { boss: [0, 2, 4, 2, 5, 4, 2, 1], victory: [0, 2, 4, 6, 4, 2, 3, 5], city: [4, 6, 5, 4, 2, 4, 3, 2], industrial: [0, 0, 3, 0, 2, 0, 4, 1], metro: [2, 4, 6, 4, 5, 3, 2, 0], party: [4, 5, 6, 5, 4, 6, 5, 4], fortress: [0, 1, 0, 3, 0, 1, 2, 4] };
    const arp = arps[this.track];
    if (this.track === 'victory' || s16 % 2 === 0 || this.track === 'boss') {
      const idx = arp[(step >> (this.track === 'victory' ? 0 : 1)) % 8];
      const f = root * 2 * scale[idx];
      const lead: OscillatorType = this.track === 'boss' || this.track === 'fortress' ? 'sawtooth' : this.track === 'metro' ? 'triangle' : 'square';
      am.tone(f, t, dur * (this.track === 'victory' ? 1.6 : 0.7), lead, this.track === 'party' ? 0.08 : 0.06, 0.005, 0.12);
    }
    // pad every bar
    if (s16 === 0) {
      am.tone(root * 4, t, dur * 14, 'sine', 0.05, 0.4, 0.8);
      am.tone(root * 4 * 1.2, t, dur * 14, 'sine', 0.04, 0.5, 0.8);
    }
  }
}

export class AudioManager {
  ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private seq: Sequencer | null = null;
  private current: Track = 'none';
  private noiseBuf: AudioBuffer | null = null;
  private pendingTrack: Track = 'none';
  muted = false;
  volume = 0.8;
  private static inst: AudioManager | null = null;

  static get(): AudioManager { return (AudioManager.inst ??= new AudioManager()); }

  private constructor() {
    try {
      this.muted = localStorage.getItem('sp_muted') === '1';
      const v = localStorage.getItem('sp_volume');
      if (v) this.volume = Number(v);
    } catch { /* storage unavailable */ }
  }

  /** Call from any user gesture handler. Safe to call repeatedly. */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain(); this.musicGain.gain.value = 0.55; this.musicGain.connect(this.master);
      this.sfxGain = this.ctx.createGain(); this.sfxGain.gain.value = 1; this.sfxGain.connect(this.master);
      const len = this.ctx.sampleRate * 1;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.applyVolume();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    if (this.pendingTrack !== 'none' && this.current === 'none') { const t = this.pendingTrack; this.pendingTrack = 'none'; this.playMusic(t); }
  }

  get ready() { return !!this.ctx && this.ctx.state === 'running'; }

  setMuted(m: boolean) { this.muted = m; try { localStorage.setItem('sp_muted', m ? '1' : '0'); } catch { /* ignore */ } this.applyVolume(); }
  toggleMute() { this.setMuted(!this.muted); return this.muted; }
  setVolume(v: number) { this.volume = Math.max(0, Math.min(1, v)); try { localStorage.setItem('sp_volume', String(this.volume)); } catch { /* ignore */ } this.applyVolume(); }
  private applyVolume() { if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.02); }

  // ---- primitives
  tone(freq: number, t: number, dur: number, type: OscillatorType, vol: number, attack = 0.005, release = 0.05, dest?: GainNode, slide?: number) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator(); const g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.setValueAtTime(vol, t + Math.max(attack, dur - release)); g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g); g.connect(dest ?? this.musicGain!);
    o.start(t); o.stop(t + dur + 0.02);
  }
  noise(t: number, dur: number, vol: number, filterFreq = 1200, q = 0.7, dest?: GainNode, type: BiquadFilterType = 'bandpass') {
    if (!this.ctx || !this.noiseBuf) return;
    const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = filterFreq; f.Q.value = q;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest ?? this.sfxGain!);
    s.start(t); s.stop(t + dur + 0.02);
  }
  kick(t: number) { this.tone(140, t, 0.18, 'sine', 0.5, 0.001, 0.1, this.musicGain!, 40); }
  snare(t: number, vol = 0.8) { this.noise(t, 0.12, 0.25 * vol, 1800, 0.8, this.musicGain!); this.tone(200, t, 0.08, 'triangle', 0.15 * vol, 0.001, 0.05, this.musicGain!, 120); }
  hat(t: number, vol = 0.1) { this.noise(t, 0.04, vol, 8000, 1.2, this.musicGain!, 'highpass'); }

  // ---- sound effects
  play(s: Sfx) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime; const d = this.sfxGain!;
    switch (s) {
      case 'punch': this.noise(t, 0.09, 0.5, 900, 1); this.tone(160, t, 0.08, 'sine', 0.5, 0.001, 0.05, d, 60); break;
      case 'kick': this.noise(t, 0.11, 0.55, 700, 1); this.tone(130, t, 0.1, 'sine', 0.55, 0.001, 0.06, d, 50); break;
      case 'heavy': this.noise(t, 0.2, 0.7, 500, 0.8); this.tone(110, t, 0.22, 'sine', 0.8, 0.001, 0.1, d, 35); break;
      case 'hit': this.tone(420, t, 0.07, 'square', 0.18, 0.001, 0.03, d, 180); this.noise(t, 0.06, 0.3, 2500, 1); break;
      case 'jump': this.tone(300, t, 0.16, 'sine', 0.25, 0.005, 0.05, d, 640); break;
      case 'land': this.noise(t, 0.07, 0.25, 400, 0.6); break;
      case 'dash': this.noise(t, 0.22, 0.4, 1800, 0.5, d, 'highpass'); this.tone(220, t, 0.2, 'sawtooth', 0.08, 0.01, 0.1, d, 520); break;
      case 'coin': this.tone(988, t, 0.08, 'square', 0.18, 0.002, 0.03); this.tone(1319, t + 0.07, 0.22, 'square', 0.18, 0.002, 0.12, d); break;
      case 'pickup': this.tone(660, t, 0.1, 'triangle', 0.3, 0.002, 0.04, d); this.tone(880, t + 0.1, 0.1, 'triangle', 0.3, 0.002, 0.04, d); this.tone(1320, t + 0.2, 0.25, 'triangle', 0.3, 0.002, 0.15, d); break;
      case 'hurt': this.tone(330, t, 0.25, 'sawtooth', 0.3, 0.002, 0.12, d, 90); this.noise(t, 0.1, 0.3, 600, 0.7); break;
      case 'death': this.tone(300, t, 0.9, 'sawtooth', 0.35, 0.01, 0.5, d, 40); this.noise(t, 0.5, 0.3, 300, 0.5); break;
      case 'special': this.tone(200, t, 0.5, 'sawtooth', 0.25, 0.01, 0.25, d, 1400); this.noise(t, 0.4, 0.5, 2200, 0.6, d, 'highpass'); this.tone(100, t + 0.15, 0.4, 'sine', 0.6, 0.001, 0.25, d, 30); break;
      case 'enemy_down': this.noise(t, 0.3, 0.5, 400, 0.6); this.tone(240, t, 0.35, 'square', 0.15, 0.002, 0.2, d, 60); break;
      case 'boss_roar': for (let i = 0; i < 3; i++) this.tone(70 + i * 3, t, 1.1, 'sawtooth', 0.22, 0.05, 0.5, d, 45); this.noise(t, 0.9, 0.35, 250, 0.4); break;
      case 'slam': this.noise(t, 0.4, 0.8, 200, 0.5, d, 'lowpass'); this.tone(60, t, 0.5, 'sine', 0.9, 0.001, 0.3, d, 25); break;
      case 'victory': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, t + i * 0.12, 0.5, 'square', 0.2, 0.005, 0.25, d)); break;
      case 'switch': this.tone(500, t, 0.08, 'square', 0.15, 0.002, 0.03, d); this.tone(1000, t + 0.06, 0.12, 'square', 0.15, 0.002, 0.08, d); break;
      case 'checkpoint': [660, 880, 1320].forEach((f, i) => this.tone(f, t + i * 0.09, 0.25, 'triangle', 0.25, 0.005, 0.12, d)); break;
      case 'throw': this.noise(t, 0.15, 0.3, 1400, 0.6, d, 'highpass'); break;
      case 'ui': this.tone(880, t, 0.06, 'square', 0.12, 0.002, 0.03, d); break;
      case 'step': this.noise(t, 0.04, 0.12, 500, 0.8); break;
      case 'break': this.noise(t, 0.25, 0.6, 900, 0.5); this.tone(180, t, 0.15, 'square', 0.2, 0.001, 0.1, d, 60); this.noise(t + 0.05, 0.2, 0.3, 3000, 1); break;
      case 'go': [784, 1047, 1319].forEach((f, i) => this.tone(f, t + i * 0.08, 0.18, 'square', 0.2, 0.004, 0.08, d)); break;
      case 'stage_clear': [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, t + i * 0.1, 0.5, 'square', 0.22, 0.005, 0.3, d)); break;
      case 'oneup': [659, 784, 1319, 1568].forEach((f, i) => this.tone(f, t + i * 0.07, 0.25, 'triangle', 0.3, 0.004, 0.12, d)); break;
      case 'eat': this.tone(300, t, 0.08, 'square', 0.15, 0.002, 0.03, d); this.tone(420, t + 0.08, 0.08, 'square', 0.15, 0.002, 0.03, d); this.tone(600, t + 0.16, 0.2, 'triangle', 0.25, 0.002, 0.12, d); break;
      case 'alarm': this.tone(880, t, 0.3, 'square', 0.12, 0.01, 0.1, d, 660); break;
      case 'train': this.noise(t, 1.4, 0.5, 300, 0.4, d, 'lowpass'); this.tone(90, t, 1.2, 'sawtooth', 0.15, 0.1, 0.6, d, 70); break;
    }
  }

  playMusic(track: Track) {
    if (!this.ctx) { this.pendingTrack = track; return; }
    if (track === this.current) return;
    this.seq?.stop(); this.seq = null;
    this.current = track;
    if (track === 'none') return;
    this.seq = new Sequencer(this, track);
    this.seq.start();
  }
  stopMusic() { this.playMusic('none'); }
}
