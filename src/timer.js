/**
 * Focus / Pomodoro timer state and gentle Web Audio chime for Northstar.
 */

export function formatTimerClock(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = String(Math.floor(safe / 60)).padStart(2, '0');
  const secs = String(safe % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

export function playCompletionChime() {
  try {
    const AudioCtx = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99]; // C5 -> E5 -> G5 soft triad
    const now = ctx.currentTime;

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);

      gain.gain.setValueAtTime(0.0001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.08, now + idx * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.55);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.6);
    });
  } catch {
    // Ignore if audio context is blocked before user gesture
  }
}

export class FocusTimer {
  constructor({ focusMinutes = 25, breakMinutes = 5, onTick, onComplete }) {
    this.focusMinutes = focusMinutes;
    this.breakMinutes = breakMinutes;
    this.mode = 'focus'; // 'focus' | 'break'
    this.remainingSeconds = focusMinutes * 60;
    this.totalSeconds = focusMinutes * 60;
    this.running = false;
    this.intervalId = null;
    this.onTick = onTick;
    this.onComplete = onComplete;
  }

  setDurations(focusMinutes, breakMinutes) {
    this.focusMinutes = Math.max(1, Math.min(180, Number(focusMinutes) || 25));
    this.breakMinutes = Math.max(1, Math.min(60, Number(breakMinutes) || 5));
    if (!this.running) {
      this.reset(this.mode);
    }
  }

  setMode(mode) {
    this.pause();
    this.mode = mode === 'break' ? 'break' : 'focus';
    this.reset(this.mode);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.intervalId = setInterval(() => {
      this.remainingSeconds -= 1;
      if (this.remainingSeconds <= 0) {
        const finishedMode = this.mode;
        this.pause();
        this.remainingSeconds = 0;
        this.onTick?.(this.getSnapshot());
        playCompletionChime();
        this.onComplete?.(finishedMode);
        const nextMode = finishedMode === 'focus' ? 'break' : 'focus';
        this.mode = nextMode;
        this.reset(nextMode);
        return;
      }
      this.onTick?.(this.getSnapshot());
    }, 1000);
    this.onTick?.(this.getSnapshot());
  }

  pause() {
    this.running = false;
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.onTick?.(this.getSnapshot());
  }

  toggle() {
    if (this.running) this.pause();
    else this.start();
  }

  reset(mode = this.mode) {
    this.pause();
    this.mode = mode;
    const mins = mode === 'break' ? this.breakMinutes : this.focusMinutes;
    this.totalSeconds = mins * 60;
    this.remainingSeconds = mins * 60;
    this.onTick?.(this.getSnapshot());
  }

  getSnapshot() {
    const progress =
      this.totalSeconds > 0 ? 1 - this.remainingSeconds / this.totalSeconds : 0;
    return {
      mode: this.mode,
      running: this.running,
      remainingSeconds: this.remainingSeconds,
      totalSeconds: this.totalSeconds,
      formatted: formatTimerClock(this.remainingSeconds),
      progress: Math.max(0, Math.min(1, progress)),
    };
  }
}
