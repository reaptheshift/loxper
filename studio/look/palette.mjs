/* The person picks a main color, a second one, and how warm the grays are. Everything else is worked out from them, for light and
   for dark, so that text can always be read. */
const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4),
  gam = (v) => Math.round(255 * Math.min(1, Math.max(0, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)));
const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toLch = (hex) => {
  const [r, g, b] = rgbOf(hex).map(lin),
    l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b),
    m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b),
    s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b),
    A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(A, B), Math.atan2(B, A)];
};
const raw = (L, C, H) => {
  const a = C * Math.cos(H),
    b = C * Math.sin(H),
    l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3,
    m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3,
    s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
};
/* A color that the screen can show: if it can't, it gets less strong, never another color */
const lch = (L, C, H) => {
  while (C > 0.001 && raw(L, C, H).some((v) => v < -0.0005 || v > 1.0005)) C -= 0.004;
  return `#${raw(L, Math.max(0, C), H)
    .map((v) => gam(v).toString(16).padStart(2, "0"))
    .join("")}`;
};
const lum = (hex) => {
    const [r, g, b] = rgbOf(hex).map(lin);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  },
  contrast = (a, b) => {
    const x = lum(a),
      y = lum(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
/* The nearest shade of a color that reads on a surface */
const readable = (hex, on, need, step) => {
  let [L, C, H] = toLch(hex),
    c = hex;
  while (contrast(c, on) < need && (step < 0 ? L > 0.05 : L < 0.98)) c = lch((L += step), C, H);
  return c;
};

/* The main color in the dark: never just the same one. A strong color gets as bright as white letters allow, a light one stays,
   and black turns to white. The person can also pick it themselves (darkMain) */
const night = ({ main, darkMain }, page) => {
  if (darkMain) return contrast(darkMain, page) < 3 ? readable(darkMain, page, 3.2, 0.02) : darkMain;
  const [L0, C, H] = toLch(main);
  if (C < 0.035) return lch(Math.max(0.93, L0), Math.min(C, 0.006), H);
  let L = L0,
    c = main;
  if (contrast(main, "#ffffff") >= 4.2) while (contrast(lch(L + 0.005, C * 0.96, H), "#ffffff") >= 4.5) c = lch((L += 0.005), C * 0.96, H);
  return contrast(c, page) < 3 ? readable(c, page, 3.2, 0.02) : c;
};
function tokens(palette, dark) {
  const { main, second, tone } = palette,
    [ML, MC, MH] = toLch(main),
    gh = { cool: 4.55, pure: 0, warm: 1.35 }[tone],
    gc = { cool: 0.006, pure: 0, warm: 0.007 }[tone],
    g = (L, k = 1) => lch(L, gc * k, gh),
    dk = tone === "cool" ? 1.5 : 0.75,
    page = dark ? g(0.185, dk) : "#ffffff";
  const accent = dark ? night(palette, page) : readable(main, page, 1.3, -0.01),
    onOf = (c) => (contrast(c, "#ffffff") >= 4.2 ? "#ffffff" : "#15171a"),
    on = onOf(accent),
    [AL, AC, AH] = toLch(accent);
  const two = dark && contrast(second, page) < 4 ? readable(second, page, 4, 0.02) : second,
    [SL, SC, SH] = toLch(two),
    [c1, c2, c3] = chartColors(palette, dark, page);
  const t = dark
    ? {
        page,
        sub: g(0.215, dk),
        field: g(0.235, dk),
        hover: g(0.25, dk),
        step: g(0.29, dk),
        line: g(0.32, dk),
        rim: g(0.42, dk),
        line2: g(0.56, dk),
        ink: g(0.955),
        soft: g(0.74, dk),
        plate: g(0.93, 0.5),
        tint: lch(0.29, Math.min(0.06, MC * 0.5), MH),
        tint2: lch(0.36, Math.min(0.08, MC * 0.6), MH),
        invert: g(0.955),
        oninvert: g(0.18),
        green: "#5ccb91",
        greenbg: "#193b2a",
        amber: "#f0b75a",
        amberbg: "#443213",
        red: "#ff8b7b",
        redbg: "#4b211c",
        redbtn: "#c23a2a",
      }
    : {
        page,
        sub: g(0.975),
        field: g(0.968),
        hover: g(0.965),
        step: g(0.935, 1.3),
        line: g(0.905, 1.5),
        rim: g(0.85, 1.5),
        line2: g(0.62, 2),
        ink: g(0.215, 2),
        soft: g(0.485, 2),
        plate: g(0.965, 0.5),
        tint: lch(0.955, Math.min(0.035, MC * 0.25), MH),
        tint2: lch(0.91, Math.min(0.06, MC * 0.4), MH),
        invert: g(0.215, 2),
        oninvert: "#ffffff",
        green: "#12724a",
        greenbg: "#dcf3e6",
        amber: "#8a5200",
        amberbg: "#fdeccb",
        red: "#b52a1c",
        redbg: "#fde5e1",
        redbtn: "#c23a2a",
      };
  return {
    ...t,
    accent,
    on,
    c1,
    c2,
    c3,
    deep: lch(Math.max(0.12, AL - (dark ? 0.2 : 0.15)), AC, AH),
    pressed: lch(AL + (AL < 0.3 ? 0.1 : -0.05), AC, AH),
    read: readable(dark ? accent : main, t.tint, 4.6, dark ? 0.02 : -0.02),
    second: two,
    onsecond: onOf(two),
    seconddeep: lch(Math.max(0.12, SL - 0.15), SC, SH),
  };
}

/* Three colors for charts. The first two come from the palette, moved to a middle lightness; the third is searched for. All of
   them have to be far enough apart for everyone, also for people who don't see red and green (simulated, Machado 2009) */
const SEES = [
  null,
  [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
];
const labAs = (hex, m) => {
  let v = rgbOf(hex).map(lin);
  if (m) v = m.map((r) => Math.min(1, Math.max(0, r[0] * v[0] + r[1] * v[1] + r[2] * v[2])));
  const [r, g, b] = v,
    l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b),
    n = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b),
    s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * n - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * n + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * n - 0.808675766 * s,
  ];
};
const apart = (a, b) =>
  Math.min(
    ...SEES.map((m, i) => {
      const x = labAs(a, m),
        y = labAs(b, m);
      return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) * (i ? 100 : 55);
    }),
  );
const chartMemo = new Map();
function chartColors(p, dark, page) {
  const key = [p.main, p.second, dark, page].join();
  if (chartMemo.has(key)) return chartMemo.get(key);
  const [lo, hi] = dark ? [0.56, 0.695] : [0.46, 0.7],
    seat = (hex) => {
      const [L, C, H] = toLch(hex);
      if (C < 0.035) return null;
      let l = Math.min(hi, Math.max(lo, L)),
        c = lch(l, Math.max(0.125, C), H);
      while (contrast(c, page) < 3 && l > lo && !dark) c = lch((l -= 0.01), Math.max(0.125, C), H);
      if (toLch(c)[1] >= 0.102) return c;
      for (l = lo; l <= hi; l += 0.01) if (toLch((c = lch(l, 0.14, H)))[1] >= 0.102 && contrast(c, page) >= 3) return c;
      return null;
    };
  const pool = [];
  for (let h = 0; h < 24; h++)
    for (const L of dark ? [0.58, 0.64, 0.69] : [0.48, 0.56, 0.64, 0.7]) {
      const c = lch(L, 0.15, (h / 24) * 6.2832);
      if (toLch(c)[1] >= 0.105 && contrast(c, page) >= 3) pool.push(c);
    }
  const out = [];
  for (const hex of [p.main, p.second]) {
    const c = seat(hex);
    if (c && out.every((o) => apart(o, c) >= 9)) out.push(c);
  }
  while (out.length < 3)
    out.push(pool.map((c) => [out.length ? Math.min(...out.map((o) => apart(o, c))) : 1, c]).sort((a, b) => b[0] - a[0])[0][1]);
  chartMemo.set(key, out);
  return out;
}

/* part of one color and the rest of the other, the way CSS mixes them with color-mix(in srgb) or color-mix(in oklab) */
function mixed(one, other, part, space = "srgb") {
  const between = (a, b) => a * part + b * (1 - part);
  if (space === "srgb") { const b = rgbOf(other); return `#${rgbOf(one).map((v, i) => Math.round(between(v, b[i])).toString(16).padStart(2, "0")).join("")}`; }
  const [L1, C1, H1] = toLch(one), [L2, C2, H2] = toLch(other), a = between(C1 * Math.cos(H1), C2 * Math.cos(H2)), b = between(C1 * Math.sin(H1), C2 * Math.sin(H2));
  return `#${raw(between(L1, L2), Math.hypot(a, b), Math.atan2(b, a)).map((v) => gam(v).toString(16).padStart(2, "0")).join("")}`;
}

export { tokens, contrast, mixed, readable, lum };
