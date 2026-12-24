// Loxper world: what time it is. One clock for the whole world, and in every place its own sun: when it gets light, when
// it gets dark, and the colour of the hour. Pure: no DOM, no network, the same time gives the same answer.

export const HOUR = 60; // the clock counts minutes since the midnight before the first day
export const DAY = 24 * HOUR;
export const PACE = 1; // minutes of the clock in a second at the keyboard: a day takes 24 minutes
export const MORNING = 8 * HOUR; // when the first day starts

const mix = (a, b, k) => a + (b - a) * k;
const smooth = (k) => k * k * (3 - 2 * k);
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

// The sun of every place. light, dark: between which hours it gets light, and dark. shades: [hour, multiply, haze, sun]:
// what the picture is multiplied by (it gets darker and takes a colour), what is laid over it as haze, and how much
// brighter the sun makes it. Four places
// are painted at night or without a sun, so there "day" is the unusual one: haze over the night city, full lamps in the
// caves, the sun over the moon's grey ground, a lilac hour on the other side.
export const SUNS = {
  meadow: { light: [5, 7], dark: [19, 21.5], shades: [
    [0, "#435499"], [4.5, "#4a5a9f"], [5.6, "#a67f9c"], [6.4, "#ffc9a6"], [7.6, "#ffffff"], [17.4, "#ffffff"], [18.8, "#ffdca2"], [19.8, "#f09a72"], [20.6, "#8a6798"], [21.6, "#4b5b9f"], [24, "#435499"]] },
  sand: { light: [5, 6.5], dark: [18.5, 20.5], shades: [
    [0, "#3d4c97"], [4.6, "#46549c"], [5.5, "#c98a92"], [6.3, "#ffd2a0"], [7.2, "#ffffff"], [12.5, "#fffdf2"], [17, "#fff4d8"], [18.4, "#ffcf92"], [19.1, "#f3a07c"], [19.8, "#a76f96"], [20.8, "#45529f"], [24, "#3d4c97"]] },
  snow: { light: [7, 9], dark: [15.8, 18], shades: [
    [0, "#40538f"], [6.6, "#4a5c98"], [7.8, "#a99cc4"], [8.6, "#ffd8c4"], [9.6, "#ffffff"], [14.8, "#ffffff"], [16, "#ffd2ae"], [16.9, "#c58db0"], [18, "#5468a6"], [24, "#40538f"]] },
  neon: { light: [6, 8.5], dark: [18, 20.5], shades: [
    [0, "#f2eeff"], [5.4, "#f2eeff"], [6.8, "#ffd6cc", "#1c1016", "#382c30"], [9, "#fff2e2", "#2c2220", "#6e6458"], [13, "#fff8ea", "#322824", "#7e7466"], [16.6, "#ffeccc", "#2c201c", "#6e6050"], [18.6, "#ffc0a8", "#200e18", "#3c2a2c"], [20.2, "#f6e6ff", "#060208", "#0a080a"], [21, "#f2eeff"], [24, "#f2eeff"]] },
  rust: { light: [5.5, 7.5], dark: [18, 20], shades: [
    [0, "#7264a4"], [5, "#7868a6"], [6.2, "#b87f86"], [7, "#ffcba0"], [8.2, "#ffffff"], [16.6, "#fff6e6"], [18.2, "#ffb27c"], [19.1, "#c8705e"], [20.2, "#7a68a4"], [24, "#7264a4"]] },
  harbor: { light: [5, 7.5], dark: [19, 21.2], shades: [
    [0, "#3a5a94"], [4.4, "#42629c"], [5.6, "#8f94b4", "#101820"], [6.6, "#e8d2cc", "#1c2226"], [8, "#ffffff"], [17.6, "#ffffff"], [19, "#ffd6a0"], [19.8, "#ee9a80"], [20.6, "#7d6ca4"], [21.4, "#41609c"], [24, "#3a5a94"]] },
  orbit: { light: [6, 7], dark: [18, 19], shades: [
    [0, "#4a5690"], [5.8, "#4a5690"], [6.5, "#a8acd0"], [7.1, "#ffffff"], [17.9, "#ffffff"], [18.5, "#a2a4cc"], [19.2, "#4a5690"], [24, "#4a5690"]] },
  cave: { light: [6, 7], dark: [20, 21.5], shades: [
    [0, "#5f5a92"], [5.8, "#5f5a92"], [6.6, "#c8b4b8"], [7.4, "#ffffff"], [19.6, "#fff2dc"], [20.6, "#b494a6"], [21.6, "#5f5a92"], [24, "#5f5a92"]] },
  rift: { light: [5, 8], dark: [17, 20], shades: [
    [0, "#5a48a8"], [4.6, "#5a48a8"], [6, "#a07ad8"], [7, "#ffc4ee"], [8.4, "#ffffff"], [16.4, "#ffffff"], [17.8, "#ffd0f0"], [18.8, "#c484e0"], [20.2, "#5a48a8"], [24, "#5a48a8"]] },
};
const shades = Object.fromEntries(Object.entries(SUNS).map(([place, { shades: list }]) => [place, list.map(([hour, multiply, haze = "#000000", sun = "#000000"]) => [hour, rgb(multiply), rgb(haze), rgb(sun)])]));

/** Minutes on the clock → { clock, day (1, 2, 3…), hour (0 to 24), text ("17:40") }. */
export function timeOf(clock) {
  const at = Math.max(0, Number.isFinite(clock) ? clock : MORNING);
  const minutes = Math.floor(at % DAY);
  return { clock: at, day: Math.floor(at / DAY) + 1, hour: (at % DAY) / HOUR, text: `${String(Math.floor(minutes / HOUR)).padStart(2, "0")}:${String(minutes % HOUR).padStart(2, "0")}` };
}

/** How dark it is there: 0 in full daylight, 1 at night. */
export function darkAt(place, hour) {
  const { light, dark } = SUNS[place] ?? SUNS.meadow;
  if (hour <= light[0] || hour >= dark[1]) return 1;
  if (hour >= light[1] && hour <= dark[0]) return 0;
  return hour < light[1] ? 1 - smooth((hour - light[0]) / (light[1] - light[0])) : smooth((hour - dark[0]) / (dark[1] - dark[0]));
}

/** "dawn", "day", "dusk" or "night". */
export function phaseAt(place, hour) {
  const { light, dark } = SUNS[place] ?? SUNS.meadow;
  if (hour < light[0] || hour >= dark[1]) return "night";
  return hour < light[1] ? "dawn" : hour < dark[0] ? "day" : "dusk";
}

/** What comes next, dark or light, and in how many hours: { to: "dark" | "light", hours }. */
export function nextChange(place, hour) {
  const { light, dark } = SUNS[place] ?? SUNS.meadow;
  const [sunrise, sunset] = [(light[0] + light[1]) / 2, (dark[0] + dark[1]) / 2];
  if (hour < sunrise) return { to: "light", hours: sunrise - hour };
  return hour < sunset ? { to: "dark", hours: sunset - hour } : { to: "light", hours: sunrise + 24 - hour };
}

/** The colour of the hour: { multiply, haze, sun }, each [r, g, b]. */
export function gradeAt(place, hour) {
  const list = shades[place] ?? shades.meadow;
  const i = Math.max(1, list.findIndex(([at]) => at >= hour));
  const [a, b] = [list[i - 1], list[i]];
  const k = b[0] > a[0] ? Math.max(0, Math.min(1, (hour - a[0]) / (b[0] - a[0]))) : 0;
  const between = (n) => a[n].map((v, c) => Math.round(mix(v, b[n][c], k)));
  return { multiply: between(1), haze: between(2), sun: between(3) };
}

/** Everything about this moment in this place; the page keeps it in `world.time`, for whoever paints or lives there. */
export function momentOf(clock, place) {
  const time = timeOf(clock);
  return { ...time, dark: darkAt(place, time.hour), phase: phaseAt(place, time.hour) };
}
