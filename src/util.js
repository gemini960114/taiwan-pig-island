export const $ = s => document.querySelector(s);
export const pad = n => String(n).padStart(2, '0');
export const rng = seed => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
export const pick = (a, r = Math.random) => a[Math.floor(r() * a.length)];
export const hash = (x, z) => {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export function noise2(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}
export function fbm(x, z) {
  return noise2(x, z) * .6 + noise2(x * 2.1, z * 2.1) * .3 + noise2(x * 4.3, z * 4.3) * .1;
}
export const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const reduceMotion = typeof matchMedia !== 'undefined'
  ? matchMedia('(prefers-reduced-motion: reduce)').matches
  : false;
