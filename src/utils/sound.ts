let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  frequency: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.06,
  delay = 0,
): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playKeyTap(): void {
  playTone(420, 0.045, 'triangle', 0.025);
}

export function playHintChime(): void {
  playTone(660, 0.14, 'sine', 0.055, 0);
  playTone(880, 0.18, 'sine', 0.045, 0.07);
}

export function playCorrectChime(): void {
  playTone(523.25, 0.18, 'sine', 0.065, 0);
  playTone(659.25, 0.2, 'sine', 0.065, 0.08);
  playTone(783.99, 0.34, 'triangle', 0.055, 0.16);
}

export function playWrongChime(): void {
  playTone(230, 0.14, 'triangle', 0.05, 0);
  playTone(185, 0.22, 'triangle', 0.05, 0.09);
}

export function playVictoryFanfare(): void {
  playTone(523.25, 0.22, 'sine', 0.065, 0);
  playTone(659.25, 0.22, 'sine', 0.065, 0.1);
  playTone(783.99, 0.22, 'sine', 0.065, 0.2);
  playTone(1046.5, 0.48, 'triangle', 0.07, 0.3);
}

export function speakWord(word: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(word);
    utter.lang = 'en-US';
    utter.rate = 0.92;
    window.speechSynthesis.speak(utter);
  } catch {
    // Ignore speech synthesis errors on unsupported browsers
  }
}
