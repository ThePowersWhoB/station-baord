/**
 * Web Audio API Synthesizer for In-Browser Sound Notifications
 * Pure synthetic tones — 100% offline, 0 network requests, 0 external audio files.
 */

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!sharedAudioCtx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        sharedAudioCtx = new AudioCtx();
      }
    }
    if (sharedAudioCtx && sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch (e) {
    console.warn('[AUDIO] Failed to initialize AudioContext:', e);
    return null;
  }
}

/**
 * Plays a single synthesized tone with exponential decay
 */
function playTone(
  ctx: AudioContext,
  freq: number,
  startTime: number,
  duration: number,
  maxVolume: number = 0.15,
  type: OscillatorType = 'sine'
) {
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(maxVolume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration);
  } catch (e) {
    console.warn('[AUDIO-TONE-ERR]', e);
  }
}

/**
 * Standard pleasant 3-note ascending chime (C5 -> E5 -> G5)
 * Used for 15-minute and 5-minute event reminders.
 */
export function playChime(volume: number = 0.15): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const vol = Math.max(0.01, Math.min(1.0, volume));

  playTone(ctx, 523.25, now, 0.35, vol * 0.8, 'sine');          // C5
  playTone(ctx, 659.25, now + 0.10, 0.40, vol * 0.9, 'sine');   // E5
  playTone(ctx, 783.99, now + 0.22, 0.65, vol * 1.0, 'sine');   // G5
}

/**
 * Resonant Announcement Fanfare Chord
 * Used when an active event starts ("Planned mandate of the time!").
 */
export function playActiveEventChime(volume: number = 0.15): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const vol = Math.max(0.01, Math.min(1.0, volume));

  // Triad strike with gentle octave bloom
  playTone(ctx, 440.00, now, 0.5, vol * 0.7, 'triangle');       // A4
  playTone(ctx, 554.37, now + 0.08, 0.55, vol * 0.8, 'triangle'); // C#5
  playTone(ctx, 659.25, now + 0.16, 0.65, vol * 0.9, 'sine');    // E5
  playTone(ctx, 880.00, now + 0.28, 0.85, vol * 1.0, 'sine');    // A5
}

/**
 * Attention Alert Chime
 * Used for soon-expiring tasks (re-adjustment needed) or cards in review.
 */
export function playAlertChime(volume: number = 0.15): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const vol = Math.max(0.01, Math.min(1.0, volume));

  playTone(ctx, 659.25, now, 0.25, vol * 0.9, 'sine');         // E5
  playTone(ctx, 587.33, now + 0.12, 0.45, vol * 0.85, 'sine'); // D5
  playTone(ctx, 659.25, now + 0.24, 0.55, vol * 1.0, 'sine');  // E5
}

/**
 * Celebratory Success Chime
 * Used when a task card moves to Done or reaches O&M (Operations & Maintenance).
 */
export function playSuccessChime(volume: number = 0.15): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const vol = Math.max(0.01, Math.min(1.0, volume));

  // Triumphant arpeggio
  playTone(ctx, 523.25, now, 0.25, vol * 0.7, 'triangle');       // C5
  playTone(ctx, 659.25, now + 0.09, 0.28, vol * 0.8, 'triangle'); // E5
  playTone(ctx, 783.99, now + 0.18, 0.35, vol * 0.9, 'triangle'); // G5
  playTone(ctx, 1046.50, now + 0.28, 0.90, vol * 1.0, 'sine');   // C6
}
