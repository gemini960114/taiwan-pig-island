import * as THREE from 'three';
import { pick } from './util.js';

const G = {
  box:    new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0),
  cyl:    new THREE.CylinderGeometry(1, 1, 1, 10).translate(0, .5, 0),
  cone:   new THREE.ConeGeometry(1, 1, 6).translate(0, .5, 0),
  sphere: new THREE.SphereGeometry(1, 8, 6),
  oct:    new THREE.OctahedronGeometry(1, 0),
};

const MATS = new Map();
function mat(col, extra = {}) {
  const key = col + JSON.stringify(extra);
  if (!MATS.has(key)) {
    MATS.set(key, new THREE.MeshStandardMaterial({ color: col, flatShading: true, roughness: .88, ...extra }));
  }
  return MATS.get(key);
}

const lampMat = new THREE.MeshStandardMaterial({ color: '#fff7dd', emissive: '#ffcf6e', emissiveIntensity: 0, roughness: .3 });
const windowMat = new THREE.MeshStandardMaterial({ color: '#9ed2e6', emissive: '#ffbe66', emissiveIntensity: 0, roughness: .4 });

function group(parent, x = 0, y = 0, z = 0, ry = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  parent.add(g);
  return g;
}

function add(parent, geo, col, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, ry = 0) {
  const m = new THREE.Mesh(geo, col?.isMaterial ? col : mat(col));
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.rotation.y = ry;
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}

const GREENS = ['#6ba353', '#7db663', '#568c48', '#89be6f'];
function tree(parent, x, z, y = 0, s = 1, r = Math.random) {
  const g = group(parent, x, y, z);
  add(g, G.cyl, '#7d5a42', 0, 0, 0, .28 * s, 1.4 * s, .28 * s);
  add(g, G.cone, pick(GREENS, r), 0, 1.1 * s, 0, 1.4 * s, 2.5 * s, 1.4 * s);
  return g;
}

function barn(parent, x, z, y, w, h, d, wallCol, roofCol, ry = 0) {
  const g = group(parent, x, y, z, ry);
  add(g, G.box, wallCol, 0, 0, 0, w, h, d);
  const roof = add(g, G.cyl, roofCol, 0, h, 0, 1, 1, 1);
  roof.geometry = new THREE.CylinderGeometry(0, 1, 1, 4).rotateY(Math.PI / 4).translate(0, .5, 0);
  roof.scale.set(w * .78, h * .46, d * .78);
  return g;
}

export { G, MATS, mat, lampMat, windowMat, group, add, GREENS, tree, barn };
