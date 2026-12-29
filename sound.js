// Tågtuta och bromsgnissel, gjort direkt i webbläsaren så att inga ljudfiler behövs.
let ctx;

/** Webbläsare släpper bara fram ljud efter ett klick på sidan. */
export function unlockSound() {
  ctx ??= new (window.AudioContext ?? window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
}

export function brakeSound() {
  if (ctx?.state !== 'running') return;
  const t = ctx.currentTime;
  const tone = (type, from, to, start, length, volume) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t + start);
    osc.frequency.exponentialRampToValueAtTime(to, t + start + length);
    gain.gain.setValueAtTime(0.0001, t + start);
    gain.gain.exponentialRampToValueAtTime(volume, t + start + 0.03);
    gain.gain.setValueAtTime(volume, t + start + length * 0.7);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + start + length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t + start);
    osc.stop(t + start + length);
  };
  for (const f of [311, 370, 466]) tone('sawtooth', f, f * 0.98, 0, 0.7, 0.09);
  for (const f of [2300, 2390, 3150]) tone('triangle', f, f * 0.55, 0.6, 1.1, 0.06);
}
