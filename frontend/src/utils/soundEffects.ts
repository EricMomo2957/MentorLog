import { getStudentSettings } from '../pages/student/StudentSettings';

export type ChimeTone = 'clockIn' | 'clockOut' | 'success' | 'notification';

let sharedAudioCtx: AudioContext | null = null;

const getAudioContext = (): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx) {
        sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
        sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
};

/**
 * Plays a gentle, zero-dependency Web Audio API chime when the student has
 * "Audio Feedback & Chimes" enabled in Student Settings.
 */
export const playPortalChime = (tone: ChimeTone = 'success', forcePlay = false) => {
    try {
        if (!forcePlay && !getStudentSettings().soundEffects) return;
        const ctx = getAudioContext();
        if (!ctx) return;

        const now = ctx.currentTime;
        const sequence: Array<{ freq: number; start: number; dur: number }> =
            tone === 'clockIn'
                ? [
                      { freq: 523.25, start: 0, dur: 0.12 },     // C5
                      { freq: 659.25, start: 0.09, dur: 0.18 },  // E5
                  ]
                : tone === 'clockOut'
                ? [
                      { freq: 659.25, start: 0, dur: 0.12 },     // E5
                      { freq: 523.25, start: 0.09, dur: 0.2 },   // C5
                  ]
                : tone === 'notification'
                ? [{ freq: 740.0, start: 0, dur: 0.14 }]
                : [
                      { freq: 587.33, start: 0, dur: 0.1 },      // D5
                      { freq: 880.0, start: 0.08, dur: 0.16 },   // A5
                  ];

        sequence.forEach((note) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(note.freq, now + note.start);

            gain.gain.setValueAtTime(0.0001, now + note.start);
            gain.gain.exponentialRampToValueAtTime(0.08, now + note.start + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.dur);

            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now + note.start);
            osc.stop(now + note.start + note.dur + 0.02);
        });
    } catch {
        // Ignore browser autoplay restrictions silently
    }
};
