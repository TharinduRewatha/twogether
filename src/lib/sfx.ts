"use client";
/**
 * Tiny synthesized sound effects (Web Audio API) — no audio files to download.
 * Mute preference is stored locally per device.
 */
type Sound = "tap" | "place" | "lock" | "error" | "match" | "flip" | "win" | "lose" | "key" | "teleport" | "message" | "notify";

let ctx: AudioContext | null = null;
const KEY = "twogether:muted";

export function isMuted() {
  if (typeof window === "undefined") return true;
  return localStorage.getItem(KEY) === "1";
}
export function setMuted(m: boolean) {
  localStorage.setItem(KEY, m ? "1" : "0");
  window.dispatchEvent(new Event("twogether:mute"));
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = "sine", gain = 0.08) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, ctx.currentTime + start);
  g.gain.setValueAtTime(0, ctx.currentTime + start);
  g.gain.linearRampToValueAtTime(gain, ctx.currentTime + start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + dur);
  o.connect(g).connect(ctx.destination);
  o.start(ctx.currentTime + start);
  o.stop(ctx.currentTime + start + dur + 0.02);
}

export function play(sound: Sound) {
  if (typeof window === "undefined" || isMuted()) return;
  try {
    ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === "suspended") void ctx.resume();
    switch (sound) {
      case "tap": return tone(660, 0, 0.06, "triangle", 0.05);
      case "flip": return tone(520, 0, 0.08, "triangle", 0.05);
      case "place": return tone(440, 0, 0.08, "sine");
      case "lock": tone(660, 0, 0.1); return tone(990, 0.07, 0.14);
      case "error": return tone(180, 0, 0.18, "square", 0.04);
      case "match": tone(784, 0, 0.1); return tone(1046, 0.08, 0.16);
      case "key": tone(880, 0, 0.08); tone(1175, 0.06, 0.08); return tone(1568, 0.12, 0.14);
      case "teleport": return [300, 450, 650, 900].forEach((f, i) => tone(f, i * 0.04, 0.08, "sine", 0.05));
      case "message": tone(880, 0, 0.08); return tone(1320, 0.07, 0.1);
      case "notify": tone(700, 0, 0.1); return tone(1050, 0.1, 0.12);
      case "win": return [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, i * 0.1, 0.25, "triangle", 0.07));
      case "lose": return [392, 330, 262].forEach((f, i) => tone(f, i * 0.14, 0.25, "sine", 0.06));
    }
  } catch {
    /* audio not available */
  }
}
