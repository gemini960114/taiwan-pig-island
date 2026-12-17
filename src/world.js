import * as THREE from 'three';
import { FARMS } from './data.js';
import { fbm, hash, pick, rng } from './util.js';
import { scene } from './core.js';
import { G, GREENS, add, barn, group, lampMat, tree } from './kit.js';
import { Q } from './quality.js';
import { landHeight } from './terrainMath.js';

const water = new THREE.Mesh(
  new THREE.PlaneGeometry(1800, 1800),
  new THREE.MeshStandardMaterial({ color: '#45a5b8', roughness: .35 })
);
water.rotation.x = -Math.PI / 2;
water.receiveShadow = true;
scene.add(water);

function farmGroundY(x, z) {
  return Math.max(2.0, landHeight(x, z));
}

// Taiwan main island terrain + mountain forest + rural settlements
{
  const geo = new THREE.PlaneGeometry(460, 460, Q.terrainSeg, Q.terrainSeg)
    .rotateX(-Math.PI / 2)
    .toNonIndexed();
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, landHeight(pos.getX(i), pos.getZ(i)));
  }

  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const sand = new THREE.Color('#e8d6a8');
  const plain = new THREE.Color('#b6d48a');
  const hill = new THREE.Color('#83b366');
  const mountain = new THREE.Color('#5a8b4d');
  const peak = new THREE.Color('#6f8b67');

  for (let i = 0; i < pos.count; i += 3) {
    const y = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
    const n = hash(pos.getX(i) * .12, pos.getZ(i) * .12) * .08;
    if (y < 1.3) c.copy(sand);
    else if (y < 6.5) c.copy(plain).lerp(hill, (y - 1.3) / 5.2);
    else if (y < 20) c.copy(hill).lerp(mountain, (y - 6.5) / 13.5);
    else c.copy(mountain).lerp(peak, Math.min(1, (y - 20) / 18));
    c.offsetHSL(0, 0, n - .04);
    for (let k = 0; k < 3; k++) colors.set([c.r, c.g, c.b], (i + k) * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const terrain = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 })
  );
  terrain.receiveShadow = true;
  scene.add(terrain);

  // Instanced forest trees avoiding farm compounds
  const N = Q.trees;
  const crowns = new THREE.InstancedMesh(
    G.cone,
    new THREE.MeshStandardMaterial({ color: '#ffffff', flatShading: true, roughness: .9 }),
    N
  );
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const ps = new THREE.Vector3();
  const r = rng(42);

  let placed = 0, tries = 0;
  while (placed < N && tries < N * 12) {
    tries++;
    const x = (r() - .5) * 160;
    const z = (r() - .5) * 265;
    const y = landHeight(x, z);
    if (y < 2.2 || y > 36) continue;
    if (FARMS.some(f => Math.hypot(f.x - x, f.z - z) < 9.5)) continue;
    const s = 1.1 + r() * 1.3;
    m4.compose(ps.set(x, y - .25, z), q, sc.set(s, s * (1.7 + r()), s));
    crowns.setMatrixAt(placed, m4);
    crowns.setColorAt(placed, new THREE.Color(pick(GREENS, r)).offsetHSL(0, 0, -.03));
    placed++;
  }
  crowns.count = placed;
  crowns.castShadow = true;
  scene.add(crowns);

  // Small rural houses scattered away from farms
  for (let i = 0, guard = 0; i < 32 && guard < 400; guard++) {
    const x = (r() - .5) * 120;
    const z = (r() - .5) * 230;
    const y = landHeight(x, z);
    if (y < 2.2 || y > 8) continue;
    if (FARMS.some(f => Math.hypot(f.x - x, f.z - z) < 11)) continue;
    barn(scene, x, z, y - .15, 2.4, 1.8, 2.0, '#fbf6ee', pick(['#d95830', '#c46c45', '#e09b2d'], r), r() * Math.PI);
    i++;
  }
}

// Offshore islets (Penghu, Changhua offshore wind turbines, Guishan Island, Green/Orchid Islands)
const spinners = [];
function islet(x, z, rad, kind) {
  const r = rng(Math.round(Math.abs(x * 13 + z * 7)) + 1);
  const g = group(scene, x, 0, z);
  add(g, new THREE.CylinderGeometry(rad * 1.4, rad * 1.4, .1, 18), '#7cc3c9', 0, .02, 0).castShadow = false;
  add(g, new THREE.CylinderGeometry(rad, rad * 1.18, 3.6, 16), '#eadbb8', 0, -2.2, 0);
  add(g, new THREE.CylinderGeometry(rad * .86, rad * .95, .7, 16), '#a8cd88', 0, 1.2, 0);
  const T = 1.9;
  if (kind === 'trees') {
    for (let i = 0; i < rad * .9; i++) {
      const a = r() * 6.28, d = r() * rad * .7;
      tree(g, Math.cos(a) * d, Math.sin(a) * d, T, .6 + r() * .4, r);
    }
  }
  if (kind === 'turbines') {
    for (let i = 0; i < 2; i++) {
      const tx = -2.4 + i * 4.8;
      add(g, G.cyl, '#ffffff', tx, T, 0, .4, 12, .4);
      const hub = group(g, tx, T + 12, .5);
      for (let b = 0; b < 3; b++) {
        add(hub, G.box, '#ffffff', 0, 0, 0, .45, 5.5, .14).rotation.z = b * Math.PI * 2 / 3;
      }
      spinners.push(hub);
    }
  }
  if (kind === 'lighthouse') {
    for (let i = 0; i < 5; i++) {
      add(g, G.cyl, i % 2 ? '#ffffff' : '#d95830', 0, T + i * 1.8, 0, 2.3 - i * .18, 1.8, 2.3 - i * .18);
    }
    add(g, G.cyl, lampMat, 0, T + 9, 0, 1.5, 1.2, 1.5);
    add(g, G.cone, '#38424f', 0, T + 10.2, 0, 2.1, 1.2, 2.1);
  }
  if (kind === 'beach') {
    for (let i = 0; i < 3; i++) {
      const ux = -3.6 + i * 3.6;
      add(g, G.cyl, '#6f655d', ux, T, 0, .1, 2.4, .1);
      add(g, G.cone, pick(['#d95830', '#f2b33d', '#ffffff'], r), ux, T + 2.0, 0, 3.2, .8, 3.2);
    }
  }
}

[
  [-86, 12, 9, 'lighthouse'],  // 澎湖漁翁島燈塔
  [-74, 24, 7, 'beach'],       // 澎湖望安
  [-66, -34, 6.5, 'turbines'], // 彰化外海離岸風機
  [-58, -68, 6, 'turbines'],   // 竹苗外海離岸風機
  [48, -86, 6.5, 'trees'],     // 龜山島
  [54, 76, 7, 'trees'],        // 綠島
  [44, 114, 7.5, 'trees'],     // 蘭嶼
].forEach(a => islet(...a));

// Cargo & cold-chain ships sailing around Taiwan
const boats = [];
for (let i = 0; i < 7; i++) {
  const r = rng(700 + i);
  const b = group(scene);
  add(b, G.box, '#ffffff', 0, -.2, 0, 3.4, .9, 1.5);
  add(b, G.box, pick(['#d95830', '#278a82', '#3b78b8'], r), 0, .7, 0, 3.45, .22, 1.55);
  if (r() < .5) {
    add(b, G.cyl, '#6f655d', .2, .7, 0, .1, 3.8, .1);
    add(b, new THREE.ConeGeometry(.85, 3.0, 3).translate(0, 1.5, 0), '#fbf6ee', .8, 1.1, 0, .85, 1, .2);
  } else {
    add(b, G.box, '#fbf6ee', -.3, .7, 0, 1.5, 1.0, 1.1);
  }
  boats.push({
    b,
    a: 95 + r() * 24,
    c: 145 + r() * 22,
    ang: r() * 6.28,
    spd: (r() < .5 ? -1 : 1) * (.014 + r() * .018),
  });
}

export { water, landHeight, farmGroundY, spinners, islet, boats };
