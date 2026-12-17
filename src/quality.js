const KEY = 'pig-island-quality';
const TIERS = {
  low:    { dpr: 1,   antialias: false, shadow: 1024, terrainSeg: 96,  trees: 240, pigsPerFarm: 2, rainCount: 300,  particles: false },
  medium: { dpr: 1.5, antialias: true,  shadow: 2048, terrainSeg: 140, trees: 520, pigsPerFarm: 3, rainCount: 700,  particles: true },
  high:   { dpr: 2,   antialias: true,  shadow: 2048, terrainSeg: 180, trees: 850, pigsPerFarm: 4, rainCount: 1100, particles: true },
};

function detect() {
  try {
    if (localStorage.getItem(KEY) && TIERS[localStorage.getItem(KEY)]) return localStorage.getItem(KEY);
  } catch {}
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 4;
  const mobile = matchMedia('(max-width: 900px)').matches;
  if (mobile || cores <= 2 || mem <= 2) return 'low';
  if (cores >= 8 && mem >= 8) return 'high';
  return 'medium';
}

const choice = (() => {
  try {
    const v = localStorage.getItem(KEY);
    return TIERS[v] ? v : 'auto';
  } catch { return 'auto'; }
})();
const tier = choice === 'auto' ? detect() : choice;
export const Q = { ...TIERS[tier], tier, choice };
export function setQuality(v) {
  try {
    if (v === 'auto') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, v);
  } catch {}
  location.reload();
}
