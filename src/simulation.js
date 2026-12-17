import * as THREE from 'three';
import { $, clamp, rng } from './util.js';
import { scene } from './core.js';
import { G, add, group } from './kit.js';
import { HIGHWAY_CURVE, ents } from './farms.js';
import { pigs } from './pigs.js';
import { Q } from './quality.js';

const state = {
  hover: null,
  sel: null,
  traffic: true,
  pigs: true,
  paused: false,
  tab: 'all',
  found: new Set(),
  tourIndex: -1,
};

let toastTimer = 0;
function toast(html, ms = 2200) {
  const el = $('#toast');
  if (!el) return;
  el.innerHTML = html;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

// Cold-chain & feed trucks driving along western Taiwan highway
const trucks = [];
const TRUCK_COLORS = ['#d95830', '#278a82', '#3b78b8', '#e09b2d', '#4d8f4a'];
for (let i = 0; i < 5; i++) {
  const tg = group(scene);
  add(tg, G.box, '#ffffff', 0, .25, -.4, 1.35, 1.15, 2.2); // refrigerated box
  add(tg, G.box, TRUCK_COLORS[i], 0, .25, 1.05, 1.25, .85, .85); // cab
  for (const [wx, wz] of [[-.65, -.9], [.65, -.9], [-.65, .9], [.65, .9]]) {
    add(tg, G.cyl, '#1f1b18', wx, 0, wz, .25, .26, .25);
  }
  trucks.push({
    g: tg,
    u: i / 5,
    dir: i % 2 === 0 ? 1 : -1,
    spd: .028 + (i % 3) * .006,
  });
}

// Rising particles above biogas & classical-music farms
const sparks = [];
if (Q.particles) {
  const r = rng(909);
  for (const ent of ents) {
    const f = ent.farm;
    if (!f.biogas && !f.music) continue;
    const col = f.biogas ? '#6ee7b7' : '#ffba5c';
    const count = f.biogas && f.music ? 4 : 3;
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(
        G.oct,
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .85 })
      );
      m.scale.setScalar(.24);
      ent.g.add(m);
      sparks.push({
        m,
        x0: (r() - .5) * 3.5,
        z0: (r() - .5) * 3.0,
        ph: r() * 6.28,
        spd: .65 + r() * .45,
      });
    }
  }
}

// Rain system (toggled via #btnRain)
const rain = (() => {
  const N = Q.rainCount;
  const pos = new Float32Array(N * 3);
  const r = rng(333);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (r() - .5) * 260;
    pos[i * 3 + 1] = r() * 140;
    pos[i * 3 + 2] = (r() - .5) * 300;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(
    geo,
    new THREE.PointsMaterial({ color: '#d7eef6', size: .85, transparent: true, opacity: .65 })
  );
  pts.visible = false;
  pts.userData.update = dt => {
    const a = geo.attributes.position.array;
    for (let i = 0; i < N; i++) {
      a[i * 3 + 1] -= 95 * dt;
      a[i * 3] -= 12 * dt;
      if (a[i * 3 + 1] < 0) {
        a[i * 3 + 1] = 140;
        a[i * 3] = (r() - .5) * 260;
      }
    }
    geo.attributes.position.needsUpdate = true;
  };
  scene.add(pts);
  return pts;
})();

const tmpPos = new THREE.Vector3();
const tmpTan = new THREE.Vector3();

function stepSimulation(t, dt) {
  // Pigs wandering inside their farm paddocks
  for (const p of pigs) {
    p.fig.g.visible = state.pigs;
    if (!state.pigs) continue;
    if (p.wait > 0) {
      p.wait -= dt;
      // Gentle grazing head-nod
      p.fig.body.rotation.x = Math.max(0, Math.sin(t * 4 + p.ph)) * .16;
      p.fig.body.position.y = .28;
      continue;
    }
    const dx = p.tx - p.x;
    const dz = p.tz - p.z;
    const dist = Math.hypot(dx, dz);
    if (dist < .12) {
      p.wait = 1.2 + ((p.ph * 7) % 2.4);
      const a = t * 1.9 + p.ph;
      p.tx = clamp(Math.cos(a) * 1.9, -2.0, 2.0);
      p.tz = clamp(Math.sin(a * 1.3) * 1.0, -1.05, 1.05);
      continue;
    }
    const step = Math.min(dist, p.speed * dt);
    p.x += (dx / dist) * step;
    p.z += (dz / dist) * step;
    p.fig.g.position.set(p.x, 0, p.z);
    p.fig.g.rotation.y = Math.atan2(dx, dz);
    p.fig.body.rotation.x = .06;
    p.fig.body.position.y = .28 + Math.abs(Math.sin(t * 10 + p.ph)) * .08;
  }

  // Logistics trucks along western highway
  for (const tr of trucks) {
    tr.g.visible = state.traffic;
    if (!state.traffic) continue;
    tr.u = (tr.u + tr.dir * tr.spd * dt + 1) % 1;
    HIGHWAY_CURVE.getPointAt(tr.u, tmpPos);
    HIGHWAY_CURVE.getTangentAt(tr.u, tmpTan);
    tr.g.position.copy(tmpPos);
    if (tr.dir < 0) tmpTan.negate();
    tr.g.rotation.y = Math.atan2(tmpTan.x, tmpTan.z);
  }

  // Biogas & classical-music particles
  for (const sp of sparks) {
    const k = ((t * sp.spd + sp.ph) % 1);
    sp.m.position.set(sp.x0 + Math.sin(t * 2 + sp.ph) * .3, 2.4 + k * 4.2, sp.z0);
    sp.m.rotation.y = t * 2 + sp.ph;
    sp.m.material.opacity = Math.sin(k * Math.PI) * .85;
  }
}

export { state, toast, rain, stepSimulation };
