import * as THREE from 'three';
import { COUNTIES, FARMS, NATIONAL_STATS, TYPES } from './data.js';
import { rng } from './util.js';
import { scene } from './core.js';
import { G, add, barn, group, lampMat, mat, tree, windowMat } from './kit.js';
import { farmGroundY, landHeight } from './world.js';

const ents = [];
const entById = new Map();
const HIT_GEO = new THREE.BoxGeometry(9.5, 6.5, 9.5).translate(0, 3.25, 0);
const HIT_MAT = new THREE.MeshBasicMaterial({ visible: false });

function addFence(g, w, d) {
  const col = '#d7c3a8';
  const posts = [
    [-w / 2, -d / 2], [0, -d / 2], [w / 2, -d / 2],
    [w / 2, 0], [w / 2, d / 2], [0, d / 2],
    [-w / 2, d / 2], [-w / 2, 0],
  ];
  for (const [px, pz] of posts) {
    add(g, G.box, col, px, 0, pz, .18, .75, .18);
  }
  add(g, G.box, col, 0, .52, -d / 2, w, .1, .08);
  add(g, G.box, col, 0, .52, d / 2, w, .1, .08);
  add(g, G.box, col, -w / 2, .52, 0, .08, .1, d);
  add(g, G.box, col, w / 2, .52, 0, .08, .1, d);
}

function addSolarRoof(g, x, y, z, w, d) {
  const p = add(g, G.box, '#24476e', x, y, z, w, .14, d);
  p.rotation.x = .24;
}

function buildFarmCompound(f) {
  const y = farmGroundY(f.x, f.z);
  const r = rng(f.num * 97 + 13);
  const g = group(scene, f.x, y, f.z, (r() - .5) * .35);
  const tMeta = TYPES[f.type];

  // Foundation plinth reaching into terrain so nothing ever floats
  add(g, G.cyl, '#e5dac8', 0, -2.4, 0, 5.2, 2.5, 5.2);
  add(g, G.box, '#f2ece2', 0, .02, 0, 8.6, .22, 8.2);

  // Category-specific low-poly architecture
  if (f.type === 'net') {
    // Hualien Yuli SPF net-house + blue biosecurity moat
    add(g, new THREE.RingGeometry(4.6, 5.6, 28).rotateX(-Math.PI / 2), '#4cb3d4', 0, .16, 0).castShadow = false;
    add(g, G.box, '#ffffff', -1.2, .22, -.8, 4.4, 2.1, 3.4);
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(4.8, 2.35, 3.8).translate(0, 1.18, 0),
      new THREE.MeshStandardMaterial({ color: '#eef7fb', transparent: true, opacity: .62, roughness: .4 })
    );
    canopy.position.set(-1.2, .22, -.8);
    g.add(canopy);
    add(g, G.box, '#7a5cc7', -1.2, 2.55, -.8, 4.9, .18, 3.9);
  } else if (f.type === 'tourism') {
    // Exhibition / visitor center with glowing windows + display barn
    add(g, G.box, '#fbf6ee', -1.5, .22, -1.2, 4.6, 2.4, 3.0);
    add(g, G.box, windowMat, -1.5, .9, .32, 3.4, 1.0, .12);
    add(g, G.box, '#4d8f4a', -1.5, 2.6, -1.2, 5.0, .35, 3.4);
    barn(g, 2.1, -1.4, .22, 2.6, 1.5, 2.2, '#f5efe6', '#d95830');
    tree(g, -3.4, 2.4, .22, .75, r);
  } else if (f.type === 'smart') {
    // Negative-pressure water-curtain closed barn + silver feed silo + IoT mast
    barn(g, -1.1, -1.2, .22, 4.6, 1.75, 2.8, '#f6f3ee', '#3b78b8');
    add(g, G.box, '#3798a8', -3.42, .4, -1.2, .14, 1.1, 2.0); // cooling water pad
    add(g, G.cyl, '#d2d8de', 2.4, .22, -1.8, .7, 3.2, .7);
    add(g, G.cone, '#9aa5b1', 2.4, 3.42, -1.8, .82, .9, .82);
    add(g, G.cyl, '#4a5568', 3.1, .22, .8, .08, 2.6, .08);
    add(g, G.sphere, lampMat, 3.1, 2.9, .8, .22, .22, .22);
  } else if (f.type === 'blackpig') {
    // Timber & charcoal barns for native Taiwan black pigs
    barn(g, -1.2, -1.2, .22, 4.2, 1.7, 2.7, '#efe2d0', '#3a3330');
    add(g, G.box, '#7c5338', 2.1, .22, -1.5, 2.2, 1.4, 2.0);
    add(g, G.box, '#d95830', 2.1, 1.62, -1.5, 2.5, .28, 2.3);
  } else {
    // Brand & biogas modern twin barns
    barn(g, -1.3, -1.3, .22, 4.2, 1.65, 2.6, '#faf4ec', tMeta.color);
    add(g, G.cyl, '#d8dde2', -3.6, .22, -1.8, .55, 2.7, .55);
    add(g, G.cone, '#9aa5b1', -3.6, 2.92, -1.8, .66, .7, .66);
  }

  // Biogas dome bag, anaerobic digester & solar roof strips
  if (f.biogas) {
    addSolarRoof(g, -1.3, 2.45, -1.3, 3.4, 1.2);
    add(g, G.box, '#485966', 2.1, .22, -1.8, 2.4, 1.1, 1.8); // digester tank
    const bag = add(g, G.sphere, '#2b6f63', 2.1, 1.35, -1.8, 1.25, .75, .95); // biogas storage pillow
    bag.scale.set(1.25, .72, .95);
    add(g, G.cyl, '#278a82', 3.4, .22, -1.8, .12, 2.1, .12);
    add(g, G.sphere, lampMat, 3.4, 2.35, -1.8, .24, .24, .24);
  }

  // Music speaker poles for classical-music happy-pig barns
  if (f.music) {
    for (const sx of [-3.3, 3.3]) {
      add(g, G.cyl, '#4a433e', sx, .22, 2.6, .09, 2.2, .09);
      add(g, G.box, '#d95830', sx, 2.35, 2.6, .42, .32, .34);
    }
  }

  // Paddock fence where the low-poly pigs roam
  const pen = group(g, .3, .22, 1.65);
  add(pen, G.box, '#a4c472', 0, -.02, 0, 5.4, .06, 3.2);
  addFence(pen, 5.4, 3.2);

  // Accent beacon sign post
  add(g, G.box, tMeta.color, -3.5, .22, 3.1, .45, 1.6, .45);

  const ent = {
    id: `farm:${f.id}`,
    kind: 'farm',
    farm: f,
    g,
    pen,
    y,
    hit: null,
    tag: null,
  };
  const hit = new THREE.Mesh(HIT_GEO, HIT_MAT);
  hit.userData.ent = ent;
  g.add(hit);
  ent.hit = hit;
  ents.push(ent);
  entById.set(ent.id, ent);
}

FARMS.forEach(buildFarmCompound);

// Giant 3D County Statistics Board on a coastal pier off northwestern Taiwan
const board = (() => {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 460;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;

  const g = group(scene, -74, 0, -64, .52);
  add(g, new THREE.CylinderGeometry(11, 12.5, 3, 18), '#dcd0bc', 0, -1, 0);
  add(g, G.box, '#38424f', -9, .5, 0, 1.1, 8, 1.1);
  add(g, G.box, '#38424f', 9, .5, 0, 1.1, 8, 1.1);
  add(g, G.box, '#1d1d1f', 0, 8.2, -.2, 32, 14.8, 1.1);

  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(30.4, 13.6),
    new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: .42 })
  );
  screen.position.set(0, 15.6, .42);
  g.add(screen);

  let selectedCounty = null;
  function draw(countyName = selectedCounty) {
    selectedCounty = countyName;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#142a26';
    ctx.fillRect(0, 0, 1024, 460);

    ctx.fillStyle = '#ffcf3a';
    ctx.font = '900 34px "Noto Sans TC", sans-serif';
    ctx.fillText('農業部｜全台各縣市養豬頭數排行', 38, 56);

    ctx.fillStyle = '#a8c2ba';
    ctx.font = '700 22px "Space Mono", monospace';
    ctx.fillText(
      `TOTAL ${(NATIONAL_STATS.totalPigs / 10000).toFixed(1)}萬頭  ・  ${NATIONAL_STATS.totalFarms.toLocaleString()} 場  ・  前六大縣市 ${NATIONAL_STATS.top6SharePct}%`,
      38, 94
    );

    const top6 = COUNTIES.slice(0, 6);
    const maxPigs = top6[0].pigs;
    top6.forEach((c, idx) => {
      const y = 148 + idx * 50;
      const active = selectedCounty === c.name;
      if (active) {
        ctx.fillStyle = 'rgba(255, 207, 58, .15)';
        ctx.fillRect(26, y - 34, 972, 42);
      }
      ctx.fillStyle = active ? '#ffcf3a' : '#ffffff';
      ctx.font = '900 26px "Noto Sans TC", sans-serif';
      ctx.fillText(`${c.rank}. ${c.name}`, 40, y - 4);

      const barX = 240, barW = 500;
      ctx.fillStyle = 'rgba(255,255,255,.12)';
      ctx.fillRect(barX, y - 24, barW, 22);
      ctx.fillStyle = active ? '#ffcf3a' : c.color;
      ctx.fillRect(barX, y - 24, Math.max(12, barW * (c.pigs / maxPigs)), 22);

      ctx.fillStyle = active ? '#ffcf3a' : '#d8e6e1';
      ctx.font = '700 22px "Space Mono", monospace';
      ctx.fillText(`${(c.pigs / 10000).toFixed(1)}萬頭 (${c.share}%)`, 762, y - 4);
    });

    tex.needsUpdate = true;
  }
  screen.userData.draw = draw;
  draw();
  document.fonts?.ready?.then(() => draw());
  return screen;
})();

// Western logistics highway curve connecting North -> Central -> South farm corridors
const HIGHWAY_PTS = [
  [-6, -94], [-14, -64], [-22, -32], [-30, -10],
  [-30, 12], [-25, 34], [-26, 54], [-24, 72], [-12, 96],
].map(([x, z]) => new THREE.Vector3(x, Math.max(2.3, landHeight(x, z)) + .25, z));

const HIGHWAY_CURVE = new THREE.CatmullRomCurve3(HIGHWAY_PTS);
{
  const roadPts = HIGHWAY_CURVE.getPoints(90);
  const roadGeo = new THREE.BufferGeometry();
  const verts = [];
  for (let i = 0; i < roadPts.length - 1; i++) {
    const a = roadPts[i], b = roadPts[i + 1];
    const dir = new THREE.Vector3().subVectors(b, a).normalize();
    const perp = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(.85);
    const a1 = a.clone().add(perp), a2 = a.clone().sub(perp);
    const b1 = b.clone().add(perp), b2 = b.clone().sub(perp);
    verts.push(
      a1.x, a1.y, a1.z, a2.x, a2.y, a2.z, b1.x, b1.y, b1.z,
      a2.x, a2.y, a2.z, b2.x, b2.y, b2.z, b1.x, b1.y, b1.z
    );
  }
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  roadGeo.computeVertexNormals();
  const road = new THREE.Mesh(roadGeo, mat('#706a64', { side: THREE.DoubleSide }));
  road.receiveShadow = true;
  scene.add(road);
}

export { ents, entById, board, HIGHWAY_CURVE };
