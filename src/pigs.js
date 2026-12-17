import * as THREE from 'three';
import { rng } from './util.js';
import { G, add, group } from './kit.js';
import { Q } from './quality.js';
import { ents } from './farms.js';

function makePig(isBlack, scale = 1) {
  const bodyCol = isBlack ? '#3d3532' : '#f7b9c5';
  const snoutCol = isBlack ? '#5b4e49' : '#e88b9d';
  const hoofCol = isBlack ? '#1f1b18' : '#b8727d';

  const g = new THREE.Group();
  const body = group(g, 0, .28, 0);

  // Torso
  add(body, G.box, bodyCol, 0, 0, 0, .72, .52, 1.05);
  // Head & Snout
  add(body, G.box, bodyCol, 0, .1, .56, .5, .44, .44);
  add(body, G.box, snoutCol, 0, .14, .82, .28, .22, .16);
  // Ears
  for (const s of [-1, 1]) {
    add(body, G.box, snoutCol, s * .19, .48, .54, .14, .16, .12);
    add(body, G.box, '#1f1b18', s * .15, .33, .78, .06, .06, .04); // eyes
  }
  // 4 legs
  for (const [lx, lz] of [[-.22, .34], [.22, .34], [-.22, -.34], [.22, -.34]]) {
    add(body, G.box, hoofCol, lx, -.26, lz, .14, .28, .14);
  }
  // Curly tail
  add(body, G.box, snoutCol, 0, .34, -.55, .09, .14, .09);

  g.scale.setScalar(scale);
  return { g, body };
}

const pigs = [];
for (const ent of ents) {
  const f = ent.farm;
  const r = rng(f.num * 313 + 7);
  const count = Q.pigsPerFarm;
  for (let i = 0; i < count; i++) {
    const isBlack = f.blackPig || (f.type === 'brand' && i === 0 && f.id === 'changhua-yonglong');
    const pig = makePig(isBlack, .72 + r() * .16);
    const x = (r() - .5) * 3.8;
    const z = (r() - .5) * 2.0;
    pig.g.position.set(x, 0, z);
    pig.g.rotation.y = r() * Math.PI * 2;
    ent.pen.add(pig.g);
    pigs.push({
      fig: pig,
      farmId: ent.id,
      x,
      z,
      tx: (r() - .5) * 3.8,
      tz: (r() - .5) * 2.0,
      wait: r() * 2,
      ph: r() * 10,
      speed: .9 + r() * .6,
    });
  }
}

export { pigs };
