import { clamp, fbm, smooth } from './util.js';

export const ISLAND_Z_MIN = -126;
export const ISLAND_Z_MAX = 134;

export function taiwanCenter(z) {
  return -0.11 * z;
}

export function landHeight(x, z) {
  const u = clamp((z - ISLAND_Z_MIN) / (ISLAND_Z_MAX - ISLAND_Z_MIN), 0, 1);
  const cx = taiwanCenter(z);
  const dx = x - cx;

  // Western plains widen smoothly across Changhua–Yunlin–Chiayi–Tainan
  const bulge = Math.exp(-Math.pow((u - 0.50) / 0.34, 2));
  const northTaper = smooth(0.01, 0.14, u);
  const southTaper = smooth(0.99, 0.84, u);
  const wWest = (14 + 46 * bulge) * northTaper * southTaper;
  const wEast = (12 + 30 * Math.exp(-Math.pow((u - 0.48) / 0.36, 2))) * northTaper * southTaper;

  const halfW = dx < 0 ? wWest : wEast;
  const rx = Math.abs(dx) / Math.max(halfW, 1.5);
  const rz = u < 0.08 ? (0.08 - u) / 0.08 : u > 0.93 ? (u - 0.93) / 0.07 : 0;

  const coastRipple = (fbm(x * 0.025 + 5, z * 0.025 + 11) - 0.5) * 0.14;
  const edge = Math.hypot(rx, rz) + coastRipple;
  const islandMask = smooth(1.06, 0.84, edge);

  if (islandMask <= 0.001) return -6;

  // Gentle western plains & foothills
  const plainNoise = (fbm(x * 0.04 + 2, z * 0.04 + 9) - 0.5) * 1.4;
  let h = 3.2 + plainNoise;

  // Central Mountain Range spine (slightly east of centerline)
  const ridgeDist = Math.abs(dx - 6.5);
  const ridgeEnv = Math.exp(-Math.pow(ridgeDist / 13.5, 2)) * smooth(0.08, 0.24, u) * smooth(0.94, 0.78, u);
  const peaks = 24 + 20 * fbm(x * 0.03 + 13, z * 0.03 + 4);
  h += ridgeEnv * peaks;

  // Hualien-Taitung Longitudinal Valley (carved corridor around x ~ 20..29, z ~ -10..60)
  const valleyMask = Math.exp(-Math.pow((dx - 27) / 8.5, 2)) * smooth(0.28, 0.42, u) * smooth(0.84, 0.70, u);
  h = h * (1 - valleyMask * 0.72) + 4.4 * (valleyMask * 0.72);

  // Eastern Coastal Range east of the valley
  const coastRange = Math.exp(-Math.pow((dx - 36.5) / 5.5, 2)) * smooth(0.32, 0.45, u) * smooth(0.80, 0.66, u);
  h += coastRange * (8 + 5 * fbm(x * 0.05, z * 0.05));

  return -6 + islandMask * (h + 6);
}
