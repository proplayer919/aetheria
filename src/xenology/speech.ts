import type { Physiology } from "../types";

export function speakAlienPhrase(text: string, physiology?: Physiology): void {
  if (!text) return;
  try {
    const audioWindow = window as unknown as {
      AudioContext?: typeof AudioContext;
      webkitAudioContext?: typeof AudioContext;
    };
    const AudioCtx = audioWindow.AudioContext || audioWindow.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const syllables = text.replace(/[^a-zA-Z\s-]/g, "").split(/[\s-]+/).filter(Boolean).slice(0, 12);
    const baseFreq = physiology?.basePitchHz || 145;
    let now = ctx.currentTime + 0.04;

    syllables.forEach((syl) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      const charSum = syl.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
      const pitchMod = ((charSum % 9) - 4) * 12;

      osc.type = physiology?.vocalWave || "triangle";
      osc.frequency.setValueAtTime(Math.max(60, baseFreq + pitchMod), now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(55, baseFreq + pitchMod * 0.6), now + 0.14);

      filter.type = "bandpass";
      filter.frequency.setValueAtTime(baseFreq * 3.0, now);
      filter.Q.setValueAtTime(3.2, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.11, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.17);
      now += 0.19;
    });
  } catch {
    // Audio is an optional enhancement; ignore unsupported or blocked contexts.
  }
}
