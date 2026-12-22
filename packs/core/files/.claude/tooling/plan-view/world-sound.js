// Loxper world: small sounds for what the owner does, made here (no files). Nothing plays before the first key press
// (browsers don't allow it) or when sound is off.

const NOTES = {
  pick: [[523, 0, 0.06], [784, 0.05, 0.08]],
  drop: [[330, 0, 0.06], [220, 0.05, 0.09]],
  load: [[294, 0, 0.05], [392, 0.04, 0.07]],
  place: [[392, 0, 0.06], [587, 0.06, 0.06], [784, 0.12, 0.14]],
  part: [[523, 0.1, 0.09], [659, 0.2, 0.09], [784, 0.3, 0.09], [1047, 0.4, 0.22]],
  complete: [[523, 0, 0.12], [659, 0.13, 0.12], [784, 0.26, 0.12], [1047, 0.39, 0.2], [988, 0.6, 0.12], [1047, 0.73, 0.4]],
  crane: [[147, 0, 0.12], [165, 0.12, 0.12]],
  ride: [[110, 0, 0.08], [147, 0.07, 0.08], [196, 0.14, 0.12]],
  no: [[185, 0, 0.09]],
};
const VOLUME = 0.035;

export function createSound({ enabled = true } = {}) {
  let context = null;
  let on = enabled;
  function play(name) {
    const notes = NOTES[name];
    if (!on || !notes || typeof AudioContext === "undefined") return;
    try {
      context ??= new AudioContext();
      if (context.state === "suspended") context.resume();
      for (const [frequency, at, length] of notes) {
        const start = context.currentTime + at;
        const wave = context.createOscillator();
        const gain = context.createGain();
        wave.type = "square";
        wave.frequency.value = frequency;
        gain.gain.setValueAtTime(VOLUME, start);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
        wave.connect(gain).connect(context.destination);
        wave.start(start);
        wave.stop(start + length);
      }
    } catch {
      on = false; // no sound device: the game goes on without it
    }
  }
  return { play, isOn: () => on, set: (value) => (on = Boolean(value)) };
}
