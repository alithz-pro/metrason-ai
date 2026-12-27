/**
 * Theme-Aware Audio Engine.
 *  - Base theme uses authentic Construct 3 .webm sound effects.
 *  - Wizarding, Cyberpunk, and Viking themes use rich procedural Web Audio API synthesis.
 */

import type { ThemeId } from '../themes/themes';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private baseBuffers = new Map<string, HTMLAudioElement>();

  setEnabled(on: boolean) {
    this.enabled = on;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  private getCtx(): AudioContext | null {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playBaseFile(name: string, volume = 0.55) {
    if (!this.enabled || typeof Audio === 'undefined') return;
    let audio = this.baseBuffers.get(name);
    if (!audio) {
      audio = new Audio(`./assets/base/${name}.webm`);
      this.baseBuffers.set(name, audio);
    }
    const clone = audio.cloneNode() as HTMLAudioElement;
    clone.volume = volume;
    void clone.play().catch(() => {});
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume = 0.14,
    delay = 0
  ) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playPlace(theme: ThemeId) {
    if (!this.enabled) return;
    if (theme === 'base') {
      this.playBaseFile('place', 0.6);
      return;
    }
    if (theme === 'wizarding') {
      this.tone(320, 480, 0.14, 'triangle', 0.12);
      this.tone(640, 960, 0.18, 'sine', 0.08, 0.04);
      return;
    }
    if (theme === 'cyberpunk') {
      this.tone(240, 95, 0.12, 'sawtooth', 0.09);
      this.tone(880, 1320, 0.08, 'square', 0.05, 0.02);
      return;
    }
    // Viking heavy stone thud
    this.tone(130, 52, 0.16, 'triangle', 0.2);
    this.tone(210, 110, 0.08, 'square', 0.05);
  }

  playCapCapture(theme: ThemeId) {
    if (!this.enabled) return;
    if (theme === 'base') {
      this.playBaseFile('cap', 0.65);
      return;
    }
    if (theme === 'wizarding') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
        this.tone(f, f * 1.03, 0.24, 'sine', 0.1, i * 0.055)
      );
      return;
    }
    if (theme === 'cyberpunk') {
      [440, 660, 990, 1320].forEach((f, i) =>
        this.tone(f, f * 1.12, 0.14, 'sawtooth', 0.07, i * 0.04)
      );
      return;
    }
    // Viking horn chord
    this.tone(196, 196, 0.32, 'sawtooth', 0.09);
    this.tone(293.66, 293.66, 0.34, 'triangle', 0.12, 0.05);
    this.tone(392, 392, 0.38, 'triangle', 0.1, 0.1);
  }

  playPickup(theme: ThemeId) {
    if (!this.enabled) return;
    if (theme === 'base') {
      this.playBaseFile('click', 0.55);
      return;
    }
    this.tone(360, 620, 0.12, 'sine', 0.1);
  }

  playWin(theme: ThemeId) {
    if (!this.enabled) return;
    if (theme === 'base') {
      this.playBaseFile('win', 0.7);
      return;
    }
    const notes =
      theme === 'cyberpunk'
        ? [392, 523.25, 659.25, 783.99, 1046.5]
        : [261.63, 329.63, 392, 523.25, 659.25];
    notes.forEach((f, i) => this.tone(f, f * 1.01, 0.35, 'triangle', 0.11, i * 0.09));
  }
}

export const soundEngine = new SoundEngine();
